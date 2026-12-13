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

-- Test window: CURDATE()+2 to CURDATE()+5
-- Room 101: Cancelled booking on +2..+5 -> FREE
-- Room 102: CheckedIn -1..+2 (exclusive check-out on +2) -> FREE
-- Room 201: Confirmed +5..+8 (exclusive check-in on +5) -> FREE
-- Room 202: CheckedIn 0..+3 (overlaps +2..+3) -> BOOKED (excluded)
-- Room 302: Confirmed +3..+7 (overlaps +3..+5) -> BOOKED (excluded)
-- Room 104: Maintenance -> EXCLUDED
SET @req_check_in  = DATE_ADD(CURDATE(), INTERVAL 2 DAY);
SET @req_check_out = DATE_ADD(CURDATE(), INTERVAL 5 DAY);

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
