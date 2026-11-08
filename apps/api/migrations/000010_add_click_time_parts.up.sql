-- clicked_at already holds the full instant (date + time, stored as UTC).
-- These generated columns break it into parts so stats queries can group by
-- day / month / year / hour without repeating EXTRACT everywhere.
-- Postgres computes them on insert; the app never writes them.
-- All parts are in UTC. For a user's local timezone, query
-- clicked_at AT TIME ZONE '<tz>' instead.
ALTER TABLE click_events
    ADD COLUMN click_date    DATE     GENERATED ALWAYS AS ((clicked_at AT TIME ZONE 'UTC')::date) STORED,
    ADD COLUMN click_year    SMALLINT GENERATED ALWAYS AS (EXTRACT(YEAR   FROM clicked_at AT TIME ZONE 'UTC')::smallint) STORED,
    ADD COLUMN click_month   SMALLINT GENERATED ALWAYS AS (EXTRACT(MONTH  FROM clicked_at AT TIME ZONE 'UTC')::smallint) STORED, -- 1-12
    ADD COLUMN click_day     SMALLINT GENERATED ALWAYS AS (EXTRACT(DAY    FROM clicked_at AT TIME ZONE 'UTC')::smallint) STORED, -- 1-31
    ADD COLUMN click_hour    SMALLINT GENERATED ALWAYS AS (EXTRACT(HOUR   FROM clicked_at AT TIME ZONE 'UTC')::smallint) STORED, -- 0-23
    ADD COLUMN click_weekday SMALLINT GENERATED ALWAYS AS (EXTRACT(ISODOW FROM clicked_at AT TIME ZONE 'UTC')::smallint) STORED; -- 1=Mon .. 7=Sun

-- Per-link daily / monthly rollups.
CREATE INDEX idx_click_events_link_date
    ON click_events (link_code, click_date);
