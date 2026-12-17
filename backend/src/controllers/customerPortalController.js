/**
 * Customer Portal Controller (Strictly Scoped to Authenticated Customer)
 * Enforces data isolation so a CUSTOMER can ONLY view/modify their own
 * profile, reservations, invoices, and service requests.
 */
const { pool } = require('../config/db');
const { getServiceRequestsCollection } = require('../config/mongodb');
const { updateRegisteredUserProfile } = require('../services/authService');
const { isPositiveInt, isCheckOutAfterCheckIn, isValidPhone } = require('../utils/validators');

const VALID_CATEGORIES = ['Housekeeping', 'Room Service', 'Maintenance', 'Concierge', 'Laundry', 'IT Support'];
const VALID_PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];

function getScopedCustomerId(req, res) {
  const cid = Number(req.user?.customer_id);
  if (!isPositiveInt(cid)) {
    res.status(403).json({
      success: false,
      message: 'No customer profile linked to this account.'
    });
    return null;
  }
  return cid;
}

async function getMyDashboard(req, res, next) {
  const customerId = getScopedCustomerId(req, res);
  if (!customerId) return;

  try {
    const [reservations] = await pool.query(
      `SELECT r.res_id, r.room_no, rt.type_name, r.check_in, r.check_out,
              DATEDIFF(r.check_out, r.check_in) AS total_nights,
              rt.price_per_night,
              (DATEDIFF(r.check_out, r.check_in) * rt.price_per_night) AS total_bill,
              r.status
       FROM Reservation r
       INNER JOIN Room rm ON r.room_no = rm.room_no
       INNER JOIN RoomType rt ON rm.type_id = rt.type_id
       WHERE r.customer_id = ?
       ORDER BY r.check_in DESC, r.res_id DESC`,
      [customerId]
    );

    const activeStays = reservations.filter((r) => r.status === 'Confirmed' || r.status === 'CheckedIn').length;
    const completedStays = reservations.filter((r) => r.status === 'CheckedOut').length;
    const totalSpent = reservations
      .filter((r) => r.status !== 'Cancelled')
      .reduce((sum, r) => sum + Number(r.total_bill || 0), 0);

    res.json({
      success: true,
      data: {
        customer_id: customerId,
        total_reservations: reservations.length,
        active_stays: activeStays,
        completed_stays: completedStays,
        total_spent: totalSpent,
        recent_reservations: reservations.slice(0, 5)
      }
    });
  } catch (err) {
    next(err);
  }
}

async function getMyReservations(req, res, next) {
  const customerId = getScopedCustomerId(req, res);
  if (!customerId) return;

  try {
    const [rows] = await pool.query(
      `SELECT r.res_id, r.customer_id, rm.room_no, rm.floor, rt.type_name, rt.price_per_night,
              r.check_in, r.check_out,
              DATEDIFF(r.check_out, r.check_in) AS total_nights,
              (DATEDIFF(r.check_out, r.check_in) * rt.price_per_night) AS total_bill,
              r.status
       FROM Reservation r
       INNER JOIN Room rm ON r.room_no = rm.room_no
       INNER JOIN RoomType rt ON rm.type_id = rt.type_id
       WHERE r.customer_id = ?
       ORDER BY r.check_in DESC, r.res_id DESC`,
      [customerId]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

async function createMyReservation(req, res, next) {
  const customerId = getScopedCustomerId(req, res);
  if (!customerId) return;

  // Reject attempts to book on behalf of another customer_id
  if (req.body.customer_id !== undefined && Number(req.body.customer_id) !== customerId) {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Customers can only create reservations for their own account.'
    });
  }

  const { room_no, check_in, check_out } = req.body || {};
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

    const [customers] = await conn.query(
      'SELECT customer_id, name FROM Customer WHERE customer_id = ?',
      [customerId]
    );
    if (customers.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Customer profile not found.' });
    }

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

    const [insertRes] = await conn.query(
      `INSERT INTO Reservation (customer_id, room_no, check_in, check_out, status)
       VALUES (?, ?, ?, ?, 'Confirmed')`,
      [customerId, Number(room_no), check_in, check_out]
    );

    await conn.commit();

    const [created] = await pool.query(
      'SELECT * FROM vw_customer_bill WHERE res_id = ? AND customer_id = ?',
      [insertRes.insertId, customerId]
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

async function cancelMyReservation(req, res, next) {
  const customerId = getScopedCustomerId(req, res);
  if (!customerId) return;

  const resId = Number(req.params.id);
  if (!isPositiveInt(resId)) {
    return res.status(400).json({ success: false, message: 'Invalid reservation ID.' });
  }

  try {
    const [existing] = await pool.query(
      'SELECT res_id, customer_id, status FROM Reservation WHERE res_id = ?',
      [resId]
    );
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Reservation not found.' });
    }
    if (Number(existing[0].customer_id) !== customerId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only cancel your own reservations.'
      });
    }
    if (existing[0].status === 'Cancelled') {
      return res.status(400).json({ success: false, message: 'Reservation is already cancelled.' });
    }
    if (existing[0].status !== 'Confirmed') {
      return res.status(409).json({
        success: false,
        message: `Cannot cancel Reservation #${resId} with status '${existing[0].status}'.`
      });
    }

    await pool.query(
      "UPDATE Reservation SET status = 'Cancelled' WHERE res_id = ? AND customer_id = ?",
      [resId, customerId]
    );
    res.json({
      success: true,
      message: `Reservation #${resId} cancelled successfully.`,
      data: { res_id: resId, status: 'Cancelled' }
    });
  } catch (err) {
    next(err);
  }
}

async function getMyInvoices(req, res, next) {
  const customerId = getScopedCustomerId(req, res);
  if (!customerId) return;

  try {
    const [rows] = await pool.query(
      'SELECT * FROM vw_customer_bill WHERE customer_id = ? ORDER BY res_id DESC',
      [customerId]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

async function getMyInvoiceById(req, res, next) {
  const customerId = getScopedCustomerId(req, res);
  if (!customerId) return;

  const resId = Number(req.params.id);
  if (!isPositiveInt(resId)) {
    return res.status(400).json({ success: false, message: 'Invalid reservation ID.' });
  }

  try {
    const [rows] = await pool.query(
      'SELECT * FROM vw_customer_bill WHERE res_id = ?',
      [resId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Invoice not found.' });
    }
    if (Number(rows[0].customer_id) !== customerId) {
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

async function getMyProfile(req, res, next) {
  const customerId = getScopedCustomerId(req, res);
  if (!customerId) return;

  try {
    const [rows] = await pool.query(
      'SELECT customer_id, name, phone, email FROM Customer WHERE customer_id = ?',
      [customerId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Customer profile not found.' });
    }
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    next(err);
  }
}

async function updateMyProfile(req, res, next) {
  const customerId = getScopedCustomerId(req, res);
  if (!customerId) return;

  const name = String(req.body?.name || '').trim();
  const phone = String(req.body?.phone || '').trim();

  if (name.length < 2 || name.length > 100) {
    return res.status(400).json({ success: false, message: 'Name must be between 2 and 100 characters.' });
  }
  if (!isValidPhone(phone)) {
    return res.status(400).json({ success: false, message: 'Valid phone number (7–15 digits) is required.' });
  }

  try {
    const [result] = await pool.query(
      'UPDATE Customer SET name = ?, phone = ? WHERE customer_id = ?',
      [name, phone, customerId]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Customer profile not found.' });
    }
    updateRegisteredUserProfile(req.user.email, { name, phone });

    res.json({
      success: true,
      message: 'Profile updated successfully.',
      data: { customer_id: customerId, name, phone, email: req.user.email }
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        success: false,
        message: 'Another customer already uses that phone number.'
      });
    }
    next(err);
  }
}

async function getMyServiceRequests(req, res, next) {
  const customerId = getScopedCustomerId(req, res);
  if (!customerId) return;

  try {
    // Determine which reservation_ids belong to this customer
    let myResIds = [];
    try {
      const [rows] = await pool.query(
        'SELECT res_id FROM Reservation WHERE customer_id = ?',
        [customerId]
      );
      myResIds = rows.map((r) => Number(r.res_id));
    } catch (mysqlErr) {
      return next(mysqlErr);
    }

    if (myResIds.length === 0) {
      return res.json({ success: true, data: [] });
    }

    const col = await getServiceRequestsCollection();
    const docs = await col
      .find({ reservation_id: { $in: myResIds } }, { projection: { _id: 0 } })
      .sort({ created_at: -1, request_id: -1 })
      .toArray();

    res.json({ success: true, data: docs });
  } catch (err) {
    next(err);
  }
}

async function createMyServiceRequest(req, res, next) {
  const customerId = getScopedCustomerId(req, res);
  if (!customerId) return;

  const { reservation_id, category, description, priority = 'Medium' } = req.body || {};
  if (!isPositiveInt(reservation_id)) {
    return res.status(400).json({ success: false, message: 'Valid reservation_id is required.' });
  }
  if (!VALID_CATEGORIES.includes(category)) {
    return res.status(400).json({
      success: false,
      message: `category must be one of: ${VALID_CATEGORIES.join(', ')}.`
    });
  }
  const desc = String(description || '').trim();
  if (desc.length < 3 || desc.length > 500) {
    return res.status(400).json({ success: false, message: 'description must be between 3 and 500 characters.' });
  }
  if (!VALID_PRIORITIES.includes(priority)) {
    return res.status(400).json({
      success: false,
      message: `priority must be one of: ${VALID_PRIORITIES.join(', ')}.`
    });
  }

  try {
    const [resRows] = await pool.query(
      'SELECT res_id, customer_id, room_no, status FROM Reservation WHERE res_id = ?',
      [Number(reservation_id)]
    );
    if (resRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Reservation not found.' });
    }
    if (Number(resRows[0].customer_id) !== customerId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only submit service requests for your own reservations.'
      });
    }
    if (resRows[0].status === 'Cancelled' || resRows[0].status === 'CheckedOut') {
      return res.status(409).json({
        success: false,
        message: `Cannot create a service request for a ${resRows[0].status} reservation.`
      });
    }

    const now = new Date();
    const reqId = `SR${Date.now().toString().slice(-6)}${Math.floor(10 + Math.random() * 90)}`;
    const doc = {
      request_id: reqId,
      reservation_id: Number(reservation_id),
      room_no: Number(resRows[0].room_no),
      category,
      description: desc,
      priority,
      status: 'Pending',
      created_at: now,
      updated_at: now
    };

    const col = await getServiceRequestsCollection();
    await col.insertOne(doc);

    const { _id, ...cleanDoc } = doc;
    res.status(201).json({
      success: true,
      message: `Service request ${reqId} submitted.`,
      data: cleanDoc
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getMyDashboard,
  getMyReservations,
  createMyReservation,
  cancelMyReservation,
  getMyInvoices,
  getMyInvoiceById,
  getMyProfile,
  updateMyProfile,
  getMyServiceRequests,
  createMyServiceRequest
};
