-- ============================================================================
-- Hotel Reservation Management System - BONUS QUERY
-- Find rooms free between two given dates using date-overlap logic.
--
-- Overlap condition:
--   existing_check_in < requested_check_out
--   AND existing_check_out > requested_check_in
--
-- Rules:
--   1. Cancelled reservations do NOT block room availability.
--   2. Rooms under 'Maintenance' are excluded.
--   3. Check-out dates are exclusive (new reservation can start on previous
--      reservation's check-out date).
-- ============================================================================

USE hotel_reservation_db;

-- Example test window (current month 12th to 15th):
-- Room 101 has a Cancelled reservation on 12th-15th -> should appear FREE!
-- Room 201 has a Confirmed reservation on 15th-18th -> check-out 15th is exclusive -> should appear FREE!
-- Room 204 has a Confirmed reservation on 10th-12th -> check-out 12th is exclusive -> should appear FREE!
-- Room 104 is in 'Maintenance' -> should be EXCLUDED!
SET @req_check_in  = DATE_FORMAT(CURDATE(), '%Y-%m-12');
SET @req_check_out = DATE_FORMAT(CURDATE(), '%Y-%m-15');

SELECT
    rm.room_no,
    rt.type_name,
    rm.floor,
    rt.price_per_night,
    rm.status
FROM Room rm
INNER JOIN RoomType rt ON rm.type_id = rt.type_id
WHERE rm.status <> 'Maintenance'
  AND rm.room_no NOT IN (
      SELECT r.room_no
      FROM Reservation r
      WHERE r.status <> 'Cancelled'
        AND r.check_in  < @req_check_out
        AND r.check_out > @req_check_in
  )
ORDER BY rm.room_no ASC;
