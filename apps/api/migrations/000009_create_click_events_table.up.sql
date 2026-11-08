-- One row per redirect. Powers time series, referrers, countries, devices and
-- unique-visitor KPIs. links.click_count stays as the cheap running total.
CREATE TABLE IF NOT EXISTS click_events (
    id           BIGSERIAL PRIMARY KEY,
    link_code    TEXT NOT NULL REFERENCES links(code) ON DELETE CASCADE,
    clicked_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    referrer     TEXT,   -- host only, e.g. "twitter.com"; NULL = direct
    country      TEXT,   -- ISO 3166-1 alpha-2 from the CF-IPCountry header
    device       TEXT,   -- mobile / desktop / tablet / bot
    browser      TEXT,
    os           TEXT,
    visitor_hash TEXT,   -- sha256(ip + user agent + daily salt); never the raw IP
    is_bot       BOOLEAN NOT NULL DEFAULT FALSE
);

-- Per-link time series and breakdowns.
CREATE INDEX idx_click_events_link_clicked_at
    ON click_events (link_code, clicked_at DESC);

-- Account-wide queries filter by time before joining to links.
CREATE INDEX idx_click_events_clicked_at
    ON click_events (clicked_at DESC);
