const { pool } = require('../config/db');

async function getDashboardSummary(req, res, next) {
  try {
    // Date-aware occupancy derived from active reservations overlapping CURDATE()
    const [[roomStats]] = await pool.query(`
      SELECT
        COUNT(*) AS total_rooms,
        SUM(CASE WHEN rm.status = 'Maintenance' THEN 1 ELSE 0 END) AS maintenance_rooms,
        SUM(
          CASE
            WHEN rm.status <> 'Maintenance' AND EXISTS (
              SELECT 1 FROM Reservation r
              WHERE r.room_no = rm.room_no
                AND (
                  r.status = 'CheckedIn'
                  OR (r.status = 'Confirmed' AND r.check_in <= CURDATE() AND r.check_out > CURDATE())
                )
            ) THEN 1 ELSE 0
          END
        ) AS occupied_rooms
      FROM Room rm
    `);

    const totalRooms = Number(roomStats?.total_rooms || 0);
    const maintenanceRooms = Number(roomStats?.maintenance_rooms || 0);
    const operationalRooms = Math.max(0, totalRooms - maintenanceRooms);
    const occupiedRooms = Number(roomStats?.occupied_rooms || 0);
    const availableRooms = Math.max(0, operationalRooms - occupiedRooms);
    const occupancyRate =
      operationalRooms > 0 ? Number(((occupiedRooms / operationalRooms) * 100).toFixed(1)) : 0;

    const [[custStats]] = await pool.query('SELECT COUNT(*) AS total_customers FROM Customer');

    const [[resStats]] = await pool.query(`
      SELECT
        COUNT(*) AS total_reservations,
        COALESCE(SUM(CASE WHEN r.status = 'CheckedOut'
          THEN DATEDIFF(r.check_out, r.check_in) * rt.price_per_night ELSE 0 END), 0) AS realized_revenue,
        COALESCE(SUM(CASE WHEN r.status IN ('Confirmed', 'CheckedIn')
          THEN DATEDIFF(r.check_out, r.check_in) * rt.price_per_night ELSE 0 END), 0) AS confirmed_booking_value,
        COALESCE(SUM(CASE WHEN r.status <> 'Cancelled'
          THEN DATEDIFF(r.check_out, r.check_in) * rt.price_per_night ELSE 0 END), 0) AS total_booking_value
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
             SUM(CASE WHEN rm.status = 'Maintenance' THEN 1 ELSE 0 END) AS maintenance_rooms,
             SUM(
               CASE
                 WHEN rm.status <> 'Maintenance' AND EXISTS (
                   SELECT 1 FROM Reservation r
                   WHERE r.room_no = rm.room_no
                     AND (
                       r.status = 'CheckedIn'
                       OR (r.status = 'Confirmed' AND r.check_in <= CURDATE() AND r.check_out > CURDATE())
                     )
                 ) THEN 1 ELSE 0
               END
             ) AS occupied_rooms,
             SUM(
               CASE
                 WHEN rm.status <> 'Maintenance' AND NOT EXISTS (
                   SELECT 1 FROM Reservation r
                   WHERE r.room_no = rm.room_no
                     AND (
                       r.status = 'CheckedIn'
                       OR (r.status = 'Confirmed' AND r.check_in <= CURDATE() AND r.check_out > CURDATE())
                     )
                 ) THEN 1 ELSE 0
               END
             ) AS available_rooms
      FROM RoomType rt
      LEFT JOIN Room rm ON rt.type_id = rm.type_id
      GROUP BY rt.type_id, rt.type_name
      ORDER BY rt.price_per_night ASC
    `);

    const [revenueByType] = await pool.query(`
      SELECT rt.type_name,
             COUNT(r.res_id) AS total_reservations,
             COALESCE(SUM(CASE WHEN r.status = 'CheckedOut'
               THEN DATEDIFF(r.check_out, r.check_in) * rt.price_per_night ELSE 0 END), 0) AS realized_revenue,
             COALESCE(SUM(CASE WHEN r.status IN ('Confirmed', 'CheckedIn')
               THEN DATEDIFF(r.check_out, r.check_in) * rt.price_per_night ELSE 0 END), 0) AS confirmed_booking_value,
             COALESCE(SUM(CASE WHEN r.status <> 'Cancelled'
               THEN DATEDIFF(r.check_out, r.check_in) * rt.price_per_night ELSE 0 END), 0) AS total_booking_value
      FROM RoomType rt
      LEFT JOIN Room rm ON rt.type_id = rm.type_id
      LEFT JOIN Reservation r ON rm.room_no = r.room_no
      GROUP BY rt.type_id, rt.type_name
      ORDER BY realized_revenue DESC, total_booking_value DESC, rt.type_name ASC
    `);

    const realizedRevenue = Number(resStats?.realized_revenue || 0);
    const confirmedBookingValue = Number(resStats?.confirmed_booking_value || 0);
    const totalBookingValue = Number(resStats?.total_booking_value || 0);

    res.json({
      success: true,
      data: {
        total_rooms: totalRooms,
        maintenance_rooms: maintenanceRooms,
        operational_rooms: operationalRooms,
        occupied_rooms: occupiedRooms,
        available_rooms: availableRooms,
        occupancy_rate: occupancyRate,
        total_customers: Number(custStats?.total_customers || 0),
        total_reservations: Number(resStats?.total_reservations || 0),
        realized_revenue: realizedRevenue,
        confirmed_booking_value: confirmedBookingValue,
        total_booking_value: totalBookingValue,
        total_revenue: realizedRevenue,
        recent_reservations: recentReservations,
        occupancy_by_type: occupancyByType,
        revenue_by_type: revenueByType.map((r) => ({
          ...r,
          revenue: Number(r.realized_revenue || 0)
        }))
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
    // Query 3: Reservations & revenue breakdown per room type
    const [roomTypeReport] = await pool.query(`
      SELECT rt.type_id, rt.type_name, rt.price_per_night,
             COUNT(r.res_id) AS total_reservations,
             COALESCE(SUM(CASE WHEN r.status = 'CheckedOut'
               THEN DATEDIFF(r.check_out, r.check_in) * rt.price_per_night ELSE 0 END), 0) AS realized_revenue,
             COALESCE(SUM(CASE WHEN r.status IN ('Confirmed', 'CheckedIn')
               THEN DATEDIFF(r.check_out, r.check_in) * rt.price_per_night ELSE 0 END), 0) AS confirmed_booking_value,
             COALESCE(SUM(CASE WHEN r.status <> 'Cancelled'
               THEN DATEDIFF(r.check_out, r.check_in) * rt.price_per_night ELSE 0 END), 0) AS total_booking_value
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

    // Query 7: Highest bill customer (non-cancelled individual reservation bill)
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
        room_type_report: roomTypeReport.map((r) => ({
          ...r,
          revenue: Number(r.realized_revenue || 0)
        })),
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
