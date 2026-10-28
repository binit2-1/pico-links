CREATE TABLE IF NOT EXISTS links (
    code TEXT PRIMARY KEY,
    original_url TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ,
    click_count BIGINT NOT NULL DEFAULT 0
);

CREATE INDEX idx_links_expires_at
    ON links (expires_at)
    WHERE expires_at IS NOT NULL;