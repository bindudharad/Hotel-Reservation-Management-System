const { pool } = require('../config/db');

async function getDashboardSummary(req, res, next) {
  try {
    const [[roomStats]] = await pool.query(`
      SELECT
        COUNT(*) AS total_rooms,
        SUM(CASE WHEN status = 'Available' THEN 1 ELSE 0 END) AS available_rooms,
        SUM(CASE WHEN status = 'Occupied' THEN 1 ELSE 0 END) AS occupied_rooms,
        SUM(CASE WHEN status = 'Maintenance' THEN 1 ELSE 0 END) AS maintenance_rooms
      FROM Room
    `);

    const [[custStats]] = await pool.query('SELECT COUNT(*) AS total_customers FROM Customer');

    const [[resStats]] = await pool.query(`
      SELECT
        COUNT(*) AS total_reservations,
        SUM(CASE WHEN r.status <> 'Cancelled' THEN DATEDIFF(r.check_out, r.check_in) * rt.price_per_night ELSE 0 END) AS total_revenue
      FROM Reservation r
      INNER JOIN Room rm ON r.room_no = rm.room_no
      INNER JOIN RoomType rt ON rm.type_id = rt.type_id
    `);

    const [recentReservations] = await pool.query(`
      SELECT res_id, customer_name, room_no, type_name, check_in, check_out,
             total_nights, total_bill, reservation_status AS status
      FROM vw_customer_bill
      ORDER BY res_id DESC
      LIMIT 6
    `);

    const [occupancyByType] = await pool.query(`
      SELECT rt.type_name,
             COUNT(rm.room_no) AS total_rooms,
             SUM(CASE WHEN rm.status = 'Available' THEN 1 ELSE 0 END) AS available_rooms,
             SUM(CASE WHEN rm.status = 'Occupied' THEN 1 ELSE 0 END) AS occupied_rooms,
             SUM(CASE WHEN rm.status = 'Maintenance' THEN 1 ELSE 0 END) AS maintenance_rooms
      FROM RoomType rt
      LEFT JOIN Room rm ON rt.type_id = rm.type_id
      GROUP BY rt.type_id, rt.type_name
      ORDER BY rt.price_per_night ASC
    `);

    const [revenueByType] = await pool.query(`
      SELECT rt.type_name,
             COUNT(r.res_id) AS total_reservations,
             COALESCE(SUM(CASE WHEN r.status <> 'Cancelled'
               THEN DATEDIFF(r.check_out, r.check_in) * rt.price_per_night ELSE 0 END), 0) AS revenue
      FROM RoomType rt
      LEFT JOIN Room rm ON rt.type_id = rm.type_id
      LEFT JOIN Reservation r ON rm.room_no = r.room_no
      GROUP BY rt.type_id, rt.type_name
      ORDER BY revenue DESC, rt.type_name ASC
    `);

    res.json({
      success: true,
      data: {
        ...roomStats,
        total_customers: custStats.total_customers,
        total_reservations: resStats.total_reservations,
        total_revenue: Number(resStats.total_revenue || 0),
        recent_reservations: recentReservations,
        occupancy_by_type: occupancyByType,
        revenue_by_type: revenueByType
      }
    });
  } catch (err) {
    next(err);
  }
}

async function getBillingList(req, res, next) {
  try {
    const [rows] = await pool.query('SELECT * FROM vw_customer_bill ORDER BY res_id DESC');
    res.json({ success: true, data: rows });
  } catch (err) {
    next(err);
  }
}

async function getReports(req, res, next) {
  try {
    // Query 3: Reservations & revenue per room type
    const [roomTypeReport] = await pool.query(`
      SELECT rt.type_id, rt.type_name, rt.price_per_night,
             COUNT(r.res_id) AS total_reservations,
             COALESCE(SUM(CASE WHEN r.status <> 'Cancelled'
               THEN DATEDIFF(r.check_out, r.check_in) * rt.price_per_night ELSE 0 END), 0) AS revenue
      FROM RoomType rt
      LEFT JOIN Room rm ON rt.type_id = rm.type_id
      LEFT JOIN Reservation r ON rm.room_no = r.room_no
      GROUP BY rt.type_id, rt.type_name, rt.price_per_night
      ORDER BY total_reservations DESC, rt.type_name ASC
    `);

    // Query 4: Customers with > 1 reservation
    const [repeatCustomers] = await pool.query(`
      SELECT c.customer_id, c.name, c.phone, c.email,
             COUNT(r.res_id) AS reservation_count
      FROM Customer c
      INNER JOIN Reservation r ON c.customer_id = r.customer_id
      GROUP BY c.customer_id, c.name, c.phone, c.email
      HAVING COUNT(r.res_id) > 1
      ORDER BY reservation_count DESC
    `);

    // Query 6: Rooms never booked
    const [neverBookedRooms] = await pool.query(`
      SELECT rm.room_no, rt.type_name, rm.floor, rt.price_per_night, rm.status
      FROM Room rm
      INNER JOIN RoomType rt ON rm.type_id = rt.type_id
      LEFT JOIN Reservation r ON rm.room_no = r.room_no
      WHERE r.res_id IS NULL
      ORDER BY rm.room_no ASC
    `);

    // Query 7: Highest bill customer
    const [highestBill] = await pool.query(`
      SELECT c.customer_id, c.name, c.email, r.res_id, r.room_no,
             (DATEDIFF(r.check_out, r.check_in) * rt.price_per_night) AS bill_amount
      FROM Reservation r
      INNER JOIN Customer c  ON r.customer_id = c.customer_id
      INNER JOIN Room rm     ON r.room_no = rm.room_no
      INNER JOIN RoomType rt ON rm.type_id = rt.type_id
      WHERE r.status <> 'Cancelled'
        AND (DATEDIFF(r.check_out, r.check_in) * rt.price_per_night) = (
          SELECT MAX(DATEDIFF(r2.check_out, r2.check_in) * rt2.price_per_night)
          FROM Reservation r2
          INNER JOIN Room rm2     ON r2.room_no = rm2.room_no
          INNER JOIN RoomType rt2 ON rm2.type_id = rt2.type_id
          WHERE r2.status <> 'Cancelled'
        )
    `);

    // Query 8: Current month reservations
    const [currentMonthReservations] = await pool.query(`
      SELECT r.res_id, c.name AS customer_name, r.room_no, rt.type_name,
             r.check_in, r.check_out, r.status
      FROM Reservation r
      INNER JOIN Customer c  ON r.customer_id = c.customer_id
      INNER JOIN Room rm     ON r.room_no = rm.room_no
      INNER JOIN RoomType rt ON rm.type_id = rt.type_id
      WHERE YEAR(r.check_in) = YEAR(CURDATE())
        AND MONTH(r.check_in) = MONTH(CURDATE())
      ORDER BY r.check_in ASC
    `);

    // Query 9: Above average price rooms
    const [aboveAvgRooms] = await pool.query(`
      SELECT rm.room_no, rt.type_name, rm.floor, rt.price_per_night, rm.status
      FROM Room rm
      INNER JOIN RoomType rt ON rm.type_id = rt.type_id
      WHERE rt.price_per_night > (SELECT AVG(price_per_night) FROM RoomType)
      ORDER BY rt.price_per_night DESC, rm.room_no ASC
    `);

    res.json({
      success: true,
      data: {
        room_type_report: roomTypeReport,
        repeat_customers: repeatCustomers,
        never_booked_rooms: neverBookedRooms,
        highest_bill: highestBill,
        current_month_reservations: currentMonthReservations,
        above_avg_rooms: aboveAvgRooms
      }
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getDashboardSummary,
  getBillingList,
  getReports
};
