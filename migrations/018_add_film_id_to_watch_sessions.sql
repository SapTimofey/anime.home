-- 018_add_film_id_to_watch_sessions.sql
-- Adds watch_sessions.film_id and ensures a session is linked to season or film.

START TRANSACTION;

SET @watch_sessions_film_id_exists := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'watch_sessions'
      AND COLUMN_NAME = 'film_id'
);

SET @sql_add_watch_sessions_film_id := IF(
    @watch_sessions_film_id_exists = 0,
    'ALTER TABLE watch_sessions ADD COLUMN film_id INT NULL DEFAULT NULL AFTER season_id',
    'SELECT 1'
);

PREPARE stmt_add_watch_sessions_film_id FROM @sql_add_watch_sessions_film_id;
EXECUTE stmt_add_watch_sessions_film_id;
DEALLOCATE PREPARE stmt_add_watch_sessions_film_id;

ALTER TABLE watch_sessions
    MODIFY COLUMN season_id INT NULL DEFAULT NULL,
    MODIFY COLUMN film_id INT NULL DEFAULT NULL;

SET @watch_sessions_film_index_exists := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'watch_sessions'
      AND INDEX_NAME = 'idx_watch_sessions_film_id'
);

SET @sql_add_watch_sessions_film_index := IF(
    @watch_sessions_film_index_exists = 0,
    'ALTER TABLE watch_sessions ADD INDEX idx_watch_sessions_film_id (film_id)',
    'SELECT 1'
);

PREPARE stmt_add_watch_sessions_film_index FROM @sql_add_watch_sessions_film_index;
EXECUTE stmt_add_watch_sessions_film_index;
DEALLOCATE PREPARE stmt_add_watch_sessions_film_index;

SET @watch_sessions_film_fk_exists := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'watch_sessions'
      AND CONSTRAINT_NAME = 'fk_watch_sessions_film'
      AND CONSTRAINT_TYPE = 'FOREIGN KEY'
);

SET @sql_add_watch_sessions_film_fk := IF(
    @watch_sessions_film_fk_exists = 0,
    'ALTER TABLE watch_sessions ADD CONSTRAINT fk_watch_sessions_film FOREIGN KEY (film_id) REFERENCES film(film_id) ON DELETE CASCADE',
    'SELECT 1'
);

PREPARE stmt_add_watch_sessions_film_fk FROM @sql_add_watch_sessions_film_fk;
EXECUTE stmt_add_watch_sessions_film_fk;
DEALLOCATE PREPARE stmt_add_watch_sessions_film_fk;

SET @watch_sessions_has_target_check_exists := (
    SELECT COUNT(*)
    FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'watch_sessions'
      AND CONSTRAINT_NAME = 'chk_watch_sessions_has_target'
      AND CONSTRAINT_TYPE = 'CHECK'
);

SET @sql_add_watch_sessions_has_target_check := IF(
    @watch_sessions_has_target_check_exists = 0,
    'ALTER TABLE watch_sessions ADD CONSTRAINT chk_watch_sessions_has_target CHECK (season_id IS NOT NULL OR film_id IS NOT NULL)',
    'SELECT 1'
);

PREPARE stmt_add_watch_sessions_has_target_check FROM @sql_add_watch_sessions_has_target_check;
EXECUTE stmt_add_watch_sessions_has_target_check;
DEALLOCATE PREPARE stmt_add_watch_sessions_has_target_check;

COMMIT;
