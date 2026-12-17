const { pool } = require('../config/db');
const { isPositiveInt, isCheckOutAfterCheckIn } = require('../utils/validators');

const VALID_STATUS_TRANSITIONS = {
  Confirmed: ['CheckedIn', 'Cancelled'],
  CheckedIn: ['CheckedOut'],
  CheckedOut: [],
  Cancelled: []
};

function isValidStatusTransition(fromStatus, toStatus) {
  return (VALID_STATUS_TRANSITIONS[fromStatus] || []).includes(toStatus);
}

async function getReservations(req, res, next) {
  try {
    const { status, month } = req.query;
    let sql = `
      SELECT r.res_id, c.customer_id, c.name AS customer_name, c.phone,
             rm.room_no, rm.floor, rt.type_name, rt.price_per_night,
             r.check_in, r.check_out,
             DATEDIFF(r.check_out, r.check_in) AS total_nights,
             (DATEDIFF(r.check_out, r.check_in) * rt.price_per_night) AS total_bill,
             r.status
      FROM Reservation r
      INNER JOIN Customer c  ON r.customer_id = c.customer_id
      INNER JOIN Room rm     ON r.room_no = rm.room_no
      INNER JOIN RoomType rt ON rm.type_id = rt.type_id
      WHERE 1 = 1
    `;
    const params = [];

    if (status) {
      sql += ' AND r.status = ?';
      params.push(status);
    }
    if (month === 'current') {
      sql += ' AND YEAR(r.check_in) = YEAR(CURDATE()) AND MONTH(r.check_in) = MONTH(CURDATE())';
    }

    sql += ' ORDER BY r.check_in DESC, r.res_id DESC';
    const [rows] = await pool.query(sql, params);
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

async function createReservation(req, res, next) {
  const { room_no, check_in, check_out } = req.body;
  let customer_id = req.body.customer_id;

  if (req.user && req.user.role === 'CUSTOMER') {
    if (customer_id !== undefined && Number(customer_id) !== Number(req.user.customer_id)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Customers can only book for their own account.'
      });
    }
    customer_id = req.user.customer_id;
  }

  if (!isPositiveInt(customer_id)) {
    return res.status(400).json({ success: false, message: 'Valid customer_id is required.' });
  }
  if (!isPositiveInt(room_no)) {
    return res.status(400).json({ success: false, message: 'Valid room_no is required.' });
  }
  if (!isCheckOutAfterCheckIn(check_in, check_out)) {
    return res.status(400).json({
      success: false,
      message: 'check_out date must be strictly after check_in date (YYYY-MM-DD).'
    });
  }

  let conn;
  try {
    conn = await pool.getConnection();
    await conn.beginTransaction();

    // 1. Verify customer exists
    const [customers] = await conn.query(
      'SELECT customer_id, name FROM Customer WHERE customer_id = ?',
      [Number(customer_id)]
    );
    if (customers.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Customer not found.' });
    }

    // 2. Lock room row and check operational status
    const [rooms] = await conn.query(
      'SELECT room_no, status FROM Room WHERE room_no = ? FOR UPDATE',
      [Number(room_no)]
    );
    if (rooms.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: `Room ${room_no} not found.` });
    }
    if (rooms[0].status === 'Maintenance') {
      await conn.rollback();
      return res.status(409).json({
        success: false,
        message: `Room ${room_no} is currently under Maintenance and cannot be booked.`
      });
    }

    // 3. Date-overlap check (cancelled reservations do not block availability; checkout is exclusive)
    const [conflicts] = await conn.query(
      `SELECT res_id, check_in, check_out
       FROM Reservation
       WHERE room_no = ?
         AND status <> 'Cancelled'
         AND check_in < ?
         AND check_out > ?`,
      [Number(room_no), check_out, check_in]
    );

    if (conflicts.length > 0) {
      await conn.rollback();
      return res.status(409).json({
        success: false,
        message: `Room ${room_no} is already booked for overlapping dates (${conflicts[0].check_in} to ${conflicts[0].check_out}).`
      });
    }

    // 4. Insert reservation
    const [insertRes] = await conn.query(
      `INSERT INTO Reservation (customer_id, room_no, check_in, check_out, status)
       VALUES (?, ?, ?, ?, 'Confirmed')`,
      [Number(customer_id), Number(room_no), check_in, check_out]
    );

    await conn.commit();

    const [created] = await pool.query(
      'SELECT * FROM vw_customer_bill WHERE res_id = ?',
      [insertRes.insertId]
    );

    res.status(201).json({
      success: true,
      message: 'Reservation confirmed successfully.',
      data: created[0]
    });
  } catch (err) {
    if (conn) {
      try {
        await conn.rollback();
      } catch (_) {
        // ignore rollback error
      }
    }
    next(err);
  } finally {
    if (conn) conn.release();
  }
}

async function checkInReservation(req, res, next) {
  const resId = Number(req.params.id);
  if (!isPositiveInt(resId)) {
    return res.status(400).json({ success: false, message: 'Invalid reservation ID.' });
  }

  let conn;
  try {
    conn = await pool.getConnection();
    await conn.beginTransaction();

    const [existing] = await conn.query(
      'SELECT res_id, room_no, status FROM Reservation WHERE res_id = ? FOR UPDATE',
      [resId]
    );
    if (existing.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Reservation not found.' });
    }

    const current = existing[0];
    if (!isValidStatusTransition(current.status, 'CheckedIn')) {
      await conn.rollback();
      return res.status(409).json({
        success: false,
        message: `Cannot check in Reservation #${resId} from status '${current.status}'. Only Confirmed reservations can be checked in.`
      });
    }

    const [rooms] = await conn.query(
      'SELECT room_no, status FROM Room WHERE room_no = ? FOR UPDATE',
      [current.room_no]
    );
    if (rooms.length > 0 && rooms[0].status === 'Maintenance') {
      await conn.rollback();
      return res.status(409).json({
        success: false,
        message: `Room ${current.room_no} is under Maintenance and cannot be checked in.`
      });
    }

    const [activeCheckIns] = await conn.query(
      "SELECT res_id FROM Reservation WHERE room_no = ? AND status = 'CheckedIn' AND res_id <> ?",
      [current.room_no, resId]
    );
    if (activeCheckIns.length > 0) {
      await conn.rollback();
      return res.status(409).json({
        success: false,
        message: `Room ${current.room_no} already has an active CheckedIn reservation (#${activeCheckIns[0].res_id}).`
      });
    }

    await conn.query("UPDATE Reservation SET status = 'CheckedIn' WHERE res_id = ?", [resId]);
    await conn.query("UPDATE Room SET status = 'Occupied' WHERE room_no = ?", [current.room_no]);
    await conn.commit();

    res.json({
      success: true,
      message: `Reservation #${resId} checked in successfully. Room ${current.room_no} marked Occupied.`,
      data: { res_id: resId, room_no: current.room_no, status: 'CheckedIn' }
    });
  } catch (err) {
    if (conn) {
      try {
        await conn.rollback();
      } catch (_) {
        // ignore rollback error
      }
    }
    next(err);
  } finally {
    if (conn) conn.release();
  }
}

async function checkOutReservation(req, res, next) {
  const resId = Number(req.params.id);
  if (!isPositiveInt(resId)) {
    return res.status(400).json({ success: false, message: 'Invalid reservation ID.' });
  }

  let conn;
  try {
    conn = await pool.getConnection();
    await conn.beginTransaction();

    const [existing] = await conn.query(
      'SELECT res_id, room_no, status FROM Reservation WHERE res_id = ? FOR UPDATE',
      [resId]
    );
    if (existing.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Reservation not found.' });
    }

    const current = existing[0];
    if (!isValidStatusTransition(current.status, 'CheckedOut')) {
      await conn.rollback();
      return res.status(409).json({
        success: false,
        message: `Cannot check out Reservation #${resId} from status '${current.status}'. Only CheckedIn reservations can be checked out.`
      });
    }

    const [rooms] = await conn.query(
      'SELECT room_no, status FROM Room WHERE room_no = ? FOR UPDATE',
      [current.room_no]
    );

    await conn.query("UPDATE Reservation SET status = 'CheckedOut' WHERE res_id = ?", [resId]);

    const [otherCheckedIn] = await conn.query(
      "SELECT res_id FROM Reservation WHERE room_no = ? AND status = 'CheckedIn' AND res_id <> ?",
      [current.room_no, resId]
    );
    if (otherCheckedIn.length === 0 && rooms.length > 0 && rooms[0].status !== 'Maintenance') {
      await conn.query("UPDATE Room SET status = 'Available' WHERE room_no = ?", [current.room_no]);
    }

    await conn.commit();

    res.json({
      success: true,
      message: `Reservation #${resId} checked out successfully. Room ${current.room_no} marked Available.`,
      data: { res_id: resId, room_no: current.room_no, status: 'CheckedOut' }
    });
  } catch (err) {
    if (conn) {
      try {
        await conn.rollback();
      } catch (_) {
        // ignore rollback error
      }
    }
    next(err);
  } finally {
    if (conn) conn.release();
  }
}

async function cancelReservation(req, res, next) {
  const resId = Number(req.params.id);
  if (!isPositiveInt(resId)) {
    return res.status(400).json({ success: false, message: 'Invalid reservation ID.' });
  }

  let conn;
  try {
    conn = await pool.getConnection();
    await conn.beginTransaction();

    const [existing] = await conn.query(
      'SELECT res_id, customer_id, status FROM Reservation WHERE res_id = ? FOR UPDATE',
      [resId]
    );
    if (existing.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Reservation not found.' });
    }
    if (req.user && req.user.role === 'CUSTOMER' && Number(existing[0].customer_id) !== Number(req.user.customer_id)) {
      await conn.rollback();
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only cancel your own reservations.'
      });
    }
    if (existing[0].status === 'Cancelled') {
      await conn.rollback();
      return res.status(400).json({ success: false, message: 'Reservation is already cancelled.' });
    }
    if (!isValidStatusTransition(existing[0].status, 'Cancelled')) {
      await conn.rollback();
      return res.status(409).json({
        success: false,
        message: `Cannot cancel Reservation #${resId} with status '${existing[0].status}'. Only Confirmed reservations can be cancelled.`
      });
    }

    await conn.query("UPDATE Reservation SET status = 'Cancelled' WHERE res_id = ? AND status = 'Confirmed'", [resId]);
    await conn.commit();

    res.json({
      success: true,
      message: `Reservation #${resId} cancelled successfully.`,
      data: { res_id: resId, status: 'Cancelled' }
    });
  } catch (err) {
    if (conn) {
      try {
        await conn.rollback();
      } catch (_) {
        // ignore rollback error
      }
    }
    next(err);
  } finally {
    if (conn) conn.release();
  }
}

async function getBillByReservation(req, res, next) {
  try {
    const resId = Number(req.params.id);
    if (!isPositiveInt(resId)) {
      return res.status(400).json({ success: false, message: 'Invalid reservation ID.' });
    }

    const [rows] = await pool.query('SELECT * FROM vw_customer_bill WHERE res_id = ?', [resId]);
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Reservation bill not found.' });
    }
    if (req.user && req.user.role === 'CUSTOMER' && Number(rows[0].customer_id) !== Number(req.user.customer_id)) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only view your own invoices.'
      });
    }

    res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  VALID_STATUS_TRANSITIONS,
  isValidStatusTransition,
  getReservations,
  createReservation,
  checkInReservation,
  checkOutReservation,
  cancelReservation,
  getBillByReservation
};
