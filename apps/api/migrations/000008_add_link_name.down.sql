ALTER TABLE links
    DROP CONSTRAINT IF EXISTS links_name_length_check;

ALTER TABLE links
    DROP COLUMN IF EXISTS name;
