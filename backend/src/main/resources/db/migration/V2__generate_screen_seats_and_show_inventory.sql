-- V2: create a complete physical seat map for every screen and inventory for every show.
-- 12 seats per row, with spreadsheet-style row labels: A..Z, AA.. etc.
WITH screen_seat_numbers AS (
    SELECT
        sc.id AS screen_id,
        gs.n AS seat_index,
        ((gs.n - 1) / 12 + 1)::int AS row_number,
        ((gs.n - 1) % 12 + 1)::int AS seat_column
    FROM screens sc
    CROSS JOIN LATERAL generate_series(1, GREATEST(COALESCE(sc.total_seats, 0), 0)) AS gs(n)
),
numbered AS (
    SELECT
        screen_id,
        seat_index,
        row_number,
        seat_column,
        CASE
            WHEN row_number <= 26 THEN CHR(64 + row_number)
            ELSE CHR(64 + ((row_number - 1) / 26)) || CHR(65 + ((row_number - 1) % 26))
        END AS row_label
    FROM screen_seat_numbers
)
INSERT INTO seats (seat_number, seat_row, seat_col, seat_type, screen_id)
SELECT n.row_label || n.seat_column::text, n.row_label, n.seat_column, 'REGULAR', n.screen_id
FROM numbered n
WHERE NOT EXISTS (
    SELECT 1 FROM seats existing
    WHERE existing.screen_id = n.screen_id
      AND existing.seat_number = n.row_label || n.seat_column::text
);

-- Every show gets its own availability record for every physical seat on its screen.
INSERT INTO show_seats (show_id, seat_id, status)
SELECT sh.id, st.id, 'AVAILABLE'
FROM shows sh
JOIN seats st ON st.screen_id = sh.screen_id
WHERE NOT EXISTS (
    SELECT 1 FROM show_seats ss
    WHERE ss.show_id = sh.id AND ss.seat_id = st.id
);
