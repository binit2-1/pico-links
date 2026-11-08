DROP INDEX IF EXISTS idx_click_events_link_date;

ALTER TABLE click_events
    DROP COLUMN IF EXISTS click_weekday,
    DROP COLUMN IF EXISTS click_hour,
    DROP COLUMN IF EXISTS click_day,
    DROP COLUMN IF EXISTS click_month,
    DROP COLUMN IF EXISTS click_year,
    DROP COLUMN IF EXISTS click_date;
