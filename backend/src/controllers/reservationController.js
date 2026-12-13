const { pool } = require('../config/db');
const { isPositiveInt, isCheckOutAfterCheckIn } = require('../utils/validators');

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
  const { customer_id, room_no, check_in, check_out } = req.body;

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

async function cancelReservation(req, res, next) {
  try {
    const resId = Number(req.params.id);
    if (!isPositiveInt(resId)) {
      return res.status(400).json({ success: false, message: 'Invalid reservation ID.' });
    }

    const [existing] = await pool.query('SELECT res_id, status FROM Reservation WHERE res_id = ?', [resId]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Reservation not found.' });
    }
    if (existing[0].status === 'Cancelled') {
      return res.status(400).json({ success: false, message: 'Reservation is already cancelled.' });
    }

    await pool.query("UPDATE Reservation SET status = 'Cancelled' WHERE res_id = ?", [resId]);
    res.json({ success: true, message: `Reservation #${resId} cancelled successfully.` });
  } catch (err) {
    next(err);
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

    res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getReservations,
  createReservation,
  cancelReservation,
  getBillByReservation
};
