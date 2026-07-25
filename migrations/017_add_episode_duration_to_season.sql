-- 017_add_episode_duration_to_season.sql
-- Adds season.episode_duration as INT NULL DEFAULT 24.
-- Backfills 24 for non-announcement rows and NULL for announcement rows.

START TRANSACTION;

SET @episode_duration_exists := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'season'
      AND COLUMN_NAME = 'episode_duration'
);

SET @sql_add_episode_duration := IF(
    @episode_duration_exists = 0,
    'ALTER TABLE season ADD COLUMN episode_duration INT NULL',
    'SELECT 1'
);

PREPARE stmt_add_episode_duration FROM @sql_add_episode_duration;
EXECUTE stmt_add_episode_duration;
DEALLOCATE PREPARE stmt_add_episode_duration;

UPDATE season
SET episode_duration = CASE
    WHEN status = 'announcement' THEN NULL
    ELSE 24
END;

SET @episode_duration_exists_after := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'season'
      AND COLUMN_NAME = 'episode_duration'
);

SET @sql_set_episode_duration_nullable_default := IF(
    @episode_duration_exists_after = 1,
    'ALTER TABLE season MODIFY COLUMN episode_duration INT NULL DEFAULT 24',
    'SELECT 1'
);

PREPARE stmt_set_episode_duration_nullable_default FROM @sql_set_episode_duration_nullable_default;
EXECUTE stmt_set_episode_duration_nullable_default;
DEALLOCATE PREPARE stmt_set_episode_duration_nullable_default;

COMMIT;
