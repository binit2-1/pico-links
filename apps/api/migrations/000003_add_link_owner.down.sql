ALTER TABLE links
    DROP CONSTRAINT IF EXISTS links_owner_check;

DROP INDEX IF EXISTS idx_links_user_id;
DROP INDEX IF EXISTS idx_links_anonymous_id;

ALTER TABLE links
    DROP COLUMN IF EXISTS anonymous_id,
    DROP COLUMN IF EXISTS user_id;