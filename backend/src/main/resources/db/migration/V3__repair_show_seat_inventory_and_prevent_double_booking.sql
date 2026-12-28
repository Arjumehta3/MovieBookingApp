-- V3: repair per-show seat inventory and make it safe to lock one row per seat.
-- A show_seats row is the lockable source of truth for one (show, physical seat).

-- Older databases may have duplicate inventory rows if they were created before
-- the unique constraint was installed. Keep one row per (show_id, seat_id), and
-- preserve the most restrictive state when merging duplicates.
WITH ranked AS (
    SELECT
        id,
        FIRST_VALUE(status) OVER (
            PARTITION BY show_id, seat_id
            ORDER BY CASE status WHEN 'BOOKED' THEN 0 WHEN 'HOLD' THEN 1 ELSE 2 END, id
        ) AS merged_status,
        ROW_NUMBER() OVER (PARTITION BY show_id, seat_id ORDER BY id) AS row_num
    FROM show_seats
)
UPDATE show_seats ss
SET status = ranked.merged_status
FROM ranked
WHERE ss.id = ranked.id AND ranked.row_num = 1;

DELETE FROM show_seats ss
USING (
    SELECT id,
           ROW_NUMBER() OVER (PARTITION BY show_id, seat_id ORDER BY id) AS row_num
    FROM show_seats
) duplicates
WHERE ss.id = duplicates.id AND duplicates.row_num > 1;

-- Ensure SELECT ... FOR UPDATE always addresses exactly one inventory row.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conrelid = 'show_seats'::regclass
          AND conname = 'uq_show_seats_show_seat'
    ) THEN
        ALTER TABLE show_seats
            ADD CONSTRAINT uq_show_seats_show_seat UNIQUE (show_id, seat_id);
    END IF;
END $$;

-- Backfill any inventory rows that were absent when older shows were created.
INSERT INTO show_seats (show_id, seat_id, status)
SELECT sh.id, st.id, 'AVAILABLE'
FROM shows sh
JOIN seats st ON st.screen_id = sh.screen_id
ON CONFLICT (show_id, seat_id) DO NOTHING;

-- Existing confirmed/held bookings must also block their seats in show_seats.
UPDATE show_seats ss
SET status = 'BOOKED'
WHERE EXISTS (
    SELECT 1
    FROM bookings b
    JOIN booking_seats bs ON bs.booking_id = b.id
    WHERE b.show_id = ss.show_id
      AND bs.seat_id = ss.seat_id
      AND b.status IN ('CONFIRMED', 'HOLD')
);

-- Repair stale BOOKED rows left behind by cancelled/expired legacy bookings.
UPDATE show_seats ss
SET status = 'AVAILABLE', hold_expires_at = NULL
WHERE ss.status = 'BOOKED'
  AND NOT EXISTS (
      SELECT 1
      FROM bookings b
      JOIN booking_seats bs ON bs.booking_id = b.id
      WHERE b.show_id = ss.show_id
        AND bs.seat_id = ss.seat_id
        AND b.status IN ('CONFIRMED', 'HOLD')
  );
