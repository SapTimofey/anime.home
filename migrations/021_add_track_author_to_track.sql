-- 021_add_track_author_to_track.sql
-- Adds optional track_author field to track table.

START TRANSACTION;

SET @track_author_exists := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'track'
      AND COLUMN_NAME = 'track_author'
);

SET @sql_add_track_author := IF(
    @track_author_exists = 0,
    'ALTER TABLE track ADD COLUMN track_author VARCHAR(255) NULL DEFAULT NULL',
    'SELECT 1'
);

PREPARE stmt_add_track_author FROM @sql_add_track_author;
EXECUTE stmt_add_track_author;
DEALLOCATE PREPARE stmt_add_track_author;

COMMIT;