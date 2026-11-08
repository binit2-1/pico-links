-- Clicks are counted from click_events. links.click_count could fall behind (cache
-- hits only bumped a Redis counter that never reached Postgres), so it is removed.
-- Totals from before click_events existed are not kept.
ALTER TABLE links DROP COLUMN IF EXISTS click_count;

-- Per-link totals count human clicks only; keep that lookup on an index.
CREATE INDEX IF NOT EXISTS idx_click_events_link_human
    ON click_events (link_code)
    WHERE NOT is_bot;
