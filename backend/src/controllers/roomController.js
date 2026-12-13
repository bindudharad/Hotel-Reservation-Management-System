const { pool } = require('../config/db');
const { isPositiveInt, isNonNegativeInt, isCheckOutAfterCheckIn } = require('../utils/validators');

const VALID_ROOM_STATUSES = ['Available', 'Occupied', 'Maintenance'];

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

    const [result] = await pool.query('UPDATE Room SET status = ? WHERE room_no = ?', [status, roomNo]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: `Room ${roomNo} not found.` });
    }

    res.json({ success: true, message: `Room ${roomNo} status updated to ${status}.` });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getRoomTypes,
  getRooms,
  createRoom,
  updateRoomStatus
};
