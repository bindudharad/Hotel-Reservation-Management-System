const { pool } = require('../config/db');
const { isPositiveInt, isNonNegativeInt, isCheckOutAfterCheckIn } = require('../utils/validators');

const VALID_ROOM_STATUSES = ['Available', 'Occupied', 'Maintenance'];

/**
 * Safe public hotel catalog & pricing endpoint for the homepage.
 * Exposes ONLY RoomType rates and public property category counts —
 * zero revenue, customer PII, reservation data, or internal occupancy telemetry.
 */
async function getPublicOverview(req, res, next) {
  try {
    const [roomTypes] = await pool.query(
      'SELECT type_id, type_name, price_per_night FROM RoomType ORDER BY price_per_night ASC'
    );
    const [[floorStats]] = await pool.query(
      'SELECT COUNT(DISTINCT floor) AS total_floors FROM Room'
    );

    const prices = roomTypes.map((rt) => Number(rt.price_per_night)).filter((n) => Number.isFinite(n));
    res.json({
      success: true,
      data: {
        room_types: roomTypes.map((rt) => ({
          type_id: rt.type_id,
          type_name: rt.type_name,
          price_per_night: Number(rt.price_per_night)
        })),
        total_categories: roomTypes.length,
        total_floors: Number(floorStats?.total_floors || 0),
        min_price: prices.length ? Math.min(...prices) : 0,
        max_price: prices.length ? Math.max(...prices) : 0
      }
    });
  } catch (err) {
    next(err);
  }
}

async function getRoomTypes(req, res, next) {
  try {
    const [rows] = await pool.query(
      'SELECT type_id, type_name, price_per_night FROM RoomType ORDER BY price_per_night ASC'
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

async function getRooms(req, res, next) {
  try {
    const { type_id, status, search, check_in, check_out } = req.query;

    // Bonus Query integration: filter rooms free between check_in and check_out
    if (check_in || check_out) {
      if (!isCheckOutAfterCheckIn(check_in, check_out)) {
        return res.status(400).json({
          success: false,
          message: 'Valid check_in and check_out dates (check_out > check_in) are required.'
        });
      }

      let sql = `
        SELECT rm.room_no, rm.type_id, rt.type_name, rm.floor, rt.price_per_night, rm.status
        FROM Room rm
        INNER JOIN RoomType rt ON rm.type_id = rt.type_id
        WHERE rm.status <> 'Maintenance'
          AND rm.room_no NOT IN (
            SELECT r.room_no
            FROM Reservation r
            WHERE r.status <> 'Cancelled'
              AND r.check_in < ?
              AND r.check_out > ?
          )
      `;
      const params = [check_out, check_in];

      if (type_id) {
        sql += ' AND rm.type_id = ?';
        params.push(Number(type_id));
      }
      if (search && search.trim()) {
        sql += ' AND (CAST(rm.room_no AS CHAR) LIKE ? OR rt.type_name LIKE ?)';
        const pattern = `%${search.trim()}%`;
        params.push(pattern, pattern);
      }
      sql += ' ORDER BY rm.room_no ASC';

      const [rows] = await pool.query(sql, params);
      return res.json({ success: true, data: rows });
    }

    let sql = `
      SELECT rm.room_no, rm.type_id, rt.type_name, rm.floor, rt.price_per_night, rm.status
      FROM Room rm
      INNER JOIN RoomType rt ON rm.type_id = rt.type_id
      WHERE 1 = 1
    `;
    const params = [];

    if (type_id) {
      sql += ' AND rm.type_id = ?';
      params.push(Number(type_id));
    }
    if (status && VALID_ROOM_STATUSES.includes(status)) {
      sql += ' AND rm.status = ?';
      params.push(status);
    }
    if (search && search.trim()) {
      sql += ' AND (CAST(rm.room_no AS CHAR) LIKE ? OR rt.type_name LIKE ?)';
      const pattern = `%${search.trim()}%`;
      params.push(pattern, pattern);
    }

    sql += ' ORDER BY rm.room_no ASC';
    const [rows] = await pool.query(sql, params);
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

async function createRoom(req, res, next) {
  try {
    const { room_no, type_id, floor, status = 'Available' } = req.body;

    if (!isPositiveInt(room_no)) {
      return res.status(400).json({ success: false, message: 'room_no must be a positive integer.' });
    }
    if (!isPositiveInt(type_id)) {
      return res.status(400).json({ success: false, message: 'Valid type_id is required.' });
    }
    if (!isNonNegativeInt(floor)) {
      return res.status(400).json({ success: false, message: 'floor must be a non-negative integer.' });
    }
    if (!VALID_ROOM_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid room status.' });
    }
    if (status === 'Occupied') {
      return res.status(409).json({
        success: false,
        message: "Cannot create a new room with status 'Occupied' without an active CheckedIn reservation. Use 'Available' or 'Maintenance'."
      });
    }

    const [types] = await pool.query('SELECT type_id FROM RoomType WHERE type_id = ?', [Number(type_id)]);
    if (types.length === 0) {
      return res.status(404).json({ success: false, message: 'Selected room type does not exist.' });
    }

    await pool.query(
      'INSERT INTO Room (room_no, type_id, floor, status) VALUES (?, ?, ?, ?)',
      [Number(room_no), Number(type_id), Number(floor), status]
    );

    const [created] = await pool.query(
      `SELECT rm.room_no, rm.type_id, rt.type_name, rm.floor, rt.price_per_night, rm.status
       FROM Room rm INNER JOIN RoomType rt ON rm.type_id = rt.type_id
       WHERE rm.room_no = ?`,
      [Number(room_no)]
    );

    res.status(201).json({ success: true, message: 'Room created successfully.', data: created[0] });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ success: false, message: `Room ${req.body.room_no} already exists.` });
    }
    next(err);
  }
}

async function validateRoomStatusTransition(roomNo, targetStatus) {
  if (targetStatus === 'Occupied') {
    const [activeCheckIns] = await pool.query(
      "SELECT res_id FROM Reservation WHERE room_no = ? AND status = 'CheckedIn'",
      [roomNo]
    );
    if (activeCheckIns.length === 0) {
      return `Cannot manually mark Room ${roomNo} as Occupied without an active CheckedIn reservation. Check in a confirmed reservation instead.`;
    }
  }

  if (targetStatus === 'Maintenance' || targetStatus === 'Available') {
    const [activeCheckIns] = await pool.query(
      "SELECT res_id FROM Reservation WHERE room_no = ? AND status = 'CheckedIn'",
      [roomNo]
    );
    if (activeCheckIns.length > 0) {
      return `Cannot mark Room ${roomNo} as ${targetStatus} while Reservation #${activeCheckIns[0].res_id} is CheckedIn. Check out the guest first.`;
    }
  }
  return null;
}

async function updateRoomStatus(req, res, next) {
  try {
    const roomNo = Number(req.params.roomNo);
    const { status } = req.body;

    if (!isPositiveInt(roomNo)) {
      return res.status(400).json({ success: false, message: 'Invalid room number.' });
    }
    if (!VALID_ROOM_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Status must be one of: ${VALID_ROOM_STATUSES.join(', ')}.`
      });
    }

    const conflictMessage = await validateRoomStatusTransition(roomNo, status);
    if (conflictMessage) {
      return res.status(409).json({ success: false, message: conflictMessage });
    }

    const [result] = await pool.query('UPDATE Room SET status = ? WHERE room_no = ?', [status, roomNo]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: `Room ${roomNo} not found.` });
    }

    res.json({ success: true, message: `Room ${roomNo} status updated to ${status}.` });
  } catch (err) {
    next(err);
  }
}

async function updateRoom(req, res, next) {
  try {
    const roomNo = Number(req.params.roomNo);
    const { type_id, floor, status } = req.body || {};

    if (!isPositiveInt(roomNo)) {
      return res.status(400).json({ success: false, message: 'Invalid room number.' });
    }
    if (!isPositiveInt(type_id)) {
      return res.status(400).json({ success: false, message: 'Valid type_id is required.' });
    }
    if (!isNonNegativeInt(floor)) {
      return res.status(400).json({ success: false, message: 'floor must be a non-negative integer.' });
    }
    if (!VALID_ROOM_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Status must be one of: ${VALID_ROOM_STATUSES.join(', ')}.`
      });
    }

    const [types] = await pool.query('SELECT type_id FROM RoomType WHERE type_id = ?', [Number(type_id)]);
    if (types.length === 0) {
      return res.status(404).json({ success: false, message: 'Selected room type does not exist.' });
    }

    const conflictMessage = await validateRoomStatusTransition(roomNo, status);
    if (conflictMessage) {
      return res.status(409).json({ success: false, message: conflictMessage });
    }

    const [result] = await pool.query(
      'UPDATE Room SET type_id = ?, floor = ?, status = ? WHERE room_no = ?',
      [Number(type_id), Number(floor), status, roomNo]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: `Room ${roomNo} not found.` });
    }

    const [updated] = await pool.query(
      `SELECT rm.room_no, rm.type_id, rt.type_name, rm.floor, rt.price_per_night, rm.status
       FROM Room rm INNER JOIN RoomType rt ON rm.type_id = rt.type_id
       WHERE rm.room_no = ?`,
      [roomNo]
    );
    res.json({ success: true, message: `Room ${roomNo} updated successfully.`, data: updated[0] });
  } catch (err) {
    next(err);
  }
}

async function updateRoomTypePrice(req, res, next) {
  try {
    const typeId = Number(req.params.typeId);
    const price = Number(req.body?.price_per_night);

    if (!isPositiveInt(typeId)) {
      return res.status(400).json({ success: false, message: 'Invalid room type ID.' });
    }
    if (!Number.isFinite(price) || price <= 0 || price > 500000) {
      return res.status(400).json({ success: false, message: 'price_per_night must be a positive number.' });
    }

    const [result] = await pool.query(
      'UPDATE RoomType SET price_per_night = ? WHERE type_id = ?',
      [Number(price.toFixed(2)), typeId]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Room type not found.' });
    }

    const [rows] = await pool.query(
      'SELECT type_id, type_name, price_per_night FROM RoomType WHERE type_id = ?',
      [typeId]
    );
    res.json({ success: true, message: 'Room type rate updated successfully.', data: rows[0] });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getPublicOverview,
  getRoomTypes,
  getRooms,
  createRoom,
  updateRoom,
  updateRoomStatus,
  updateRoomTypePrice
};
