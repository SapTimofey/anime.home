-- 013_drop_legacy_season_watch_fields.sql
-- Drops legacy season JSON fields after migration to watch_* normalized tables.

START TRANSACTION;

SET @season_watched_date_exists := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'season'
      AND COLUMN_NAME = 'watched_date'
);

SET @sql_drop_season_watched_date := IF(
    @season_watched_date_exists = 1,
    'ALTER TABLE season DROP COLUMN watched_date',
    'SELECT 1'
);

PREPARE stmt_drop_season_watched_date FROM @sql_drop_season_watched_date;
EXECUTE stmt_drop_season_watched_date;
DEALLOCATE PREPARE stmt_drop_season_watched_date;

SET @season_voice_acting_exists := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'season'
      AND COLUMN_NAME = 'voice_acting'
);

SET @sql_drop_season_voice_acting := IF(
    @season_voice_acting_exists = 1,
    'ALTER TABLE season DROP COLUMN voice_acting',
    'SELECT 1'
);

PREPARE stmt_drop_season_voice_acting FROM @sql_drop_season_voice_acting;
EXECUTE stmt_drop_season_voice_acting;
DEALLOCATE PREPARE stmt_drop_season_voice_acting;

COMMIT;
