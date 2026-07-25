-- 020_drop_legacy_film_watch_fields.sql
-- Drops legacy film JSON fields after migration to watch_* normalized tables.

START TRANSACTION;

SET @film_watched_date_exists := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'film'
      AND COLUMN_NAME = 'watched_date'
);

SET @sql_drop_film_watched_date := IF(
    @film_watched_date_exists = 1,
    'ALTER TABLE film DROP COLUMN watched_date',
    'SELECT 1'
);

PREPARE stmt_drop_film_watched_date FROM @sql_drop_film_watched_date;
EXECUTE stmt_drop_film_watched_date;
DEALLOCATE PREPARE stmt_drop_film_watched_date;

SET @film_voice_acting_exists := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'film'
      AND COLUMN_NAME = 'voice_acting'
);

SET @sql_drop_film_voice_acting := IF(
    @film_voice_acting_exists = 1,
    'ALTER TABLE film DROP COLUMN voice_acting',
    'SELECT 1'
);

PREPARE stmt_drop_film_voice_acting FROM @sql_drop_film_voice_acting;
EXECUTE stmt_drop_film_voice_acting;
DEALLOCATE PREPARE stmt_drop_film_voice_acting;

COMMIT;
