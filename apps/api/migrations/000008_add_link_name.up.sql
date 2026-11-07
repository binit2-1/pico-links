-- Optional, user-editable label for a link. NULL means "no name": the UI falls back
-- to the short URL. Names are trimmed by the API; empty strings are stored as NULL.
ALTER TABLE links
    ADD COLUMN name TEXT;

ALTER TABLE links
    ADD CONSTRAINT links_name_length_check
    CHECK (name IS NULL OR char_length(name) BETWEEN 1 AND 80);
