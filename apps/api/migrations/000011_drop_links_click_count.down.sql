DROP INDEX IF EXISTS idx_click_events_link_human;

ALTER TABLE links ADD COLUMN IF NOT EXISTS click_count BIGINT NOT NULL DEFAULT 0;

UPDATE links l
   SET click_count = c.n
  FROM (SELECT link_code, COUNT(*) AS n FROM click_events WHERE NOT is_bot GROUP BY link_code) c
 WHERE c.link_code = l.code;
