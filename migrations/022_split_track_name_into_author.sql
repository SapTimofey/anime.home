-- 022_split_track_name_into_author.sql
-- Splits track_name by single '-' into track_author and track_name.

START TRANSACTION;

SET @track_table_exists := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.TABLES
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'track'
);

SET @track_name_exists := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'track'
      AND COLUMN_NAME = 'track_name'
);

SET @track_author_exists := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'track'
      AND COLUMN_NAME = 'track_author'
);

SET @can_split_track_name := IF(
    @track_table_exists = 1 AND @track_name_exists = 1 AND @track_author_exists = 1,
    1,
    0
);

SET @sql_split_track_name := IF(
    @can_split_track_name = 1,
    'UPDATE track
     SET
       track_author = CASE
         WHEN (LENGTH(TRIM(track_name)) - LENGTH(REPLACE(TRIM(track_name), ''-'', ''''))) = 1
           THEN TRIM(SUBSTRING_INDEX(TRIM(track_name), ''-'', 1))
         ELSE track_author
       END,
       track_name = CASE
         WHEN (LENGTH(TRIM(track_name)) - LENGTH(REPLACE(TRIM(track_name), ''-'', ''''))) = 1
           THEN TRIM(SUBSTRING_INDEX(TRIM(track_name), ''-'', -1))
         ELSE TRIM(track_name)
       END
     WHERE track_name IS NOT NULL
       AND track_author IS NULL',
    'SELECT 1'
);

PREPARE stmt_split_track_name FROM @sql_split_track_name;
EXECUTE stmt_split_track_name;
DEALLOCATE PREPARE stmt_split_track_name;

COMMIT;