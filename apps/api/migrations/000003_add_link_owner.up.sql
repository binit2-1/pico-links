ALTER TABLE links
    ADD COLUMN user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    ADD COLUMN anonymous_id UUID;

CREATE INDEX idx_links_user_id
    ON links (user_id)
    WHERE user_id IS NOT NULL;

CREATE INDEX idx_links_anonymous_id
    ON links (anonymous_id)
    WHERE anonymous_id IS NOT NULL;

ALTER TABLE links 
    ADD CONSTRAINT links_owner_check 
    CHECK(
        user_id IS NULL OR anonymous_id IS NULL
    );