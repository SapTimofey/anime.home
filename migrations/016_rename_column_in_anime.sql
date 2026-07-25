-- 016_rename_column_in_anime.sql
-- Renames anime.anime_index to anime.added_index for consistency with naming.

START TRANSACTION;

SET @anime_index_exists := (
		SELECT COUNT(*)
		FROM INFORMATION_SCHEMA.COLUMNS
		WHERE TABLE_SCHEMA = DATABASE()
			AND TABLE_NAME = 'anime'
			AND COLUMN_NAME = 'anime_index'
);

SET @added_index_exists := (
		SELECT COUNT(*)
		FROM INFORMATION_SCHEMA.COLUMNS
		WHERE TABLE_SCHEMA = DATABASE()
			AND TABLE_NAME = 'anime'
			AND COLUMN_NAME = 'added_index'
);

SET @sql_rename_anime_index := IF(
		@anime_index_exists = 1 AND @added_index_exists = 0,
		'ALTER TABLE anime RENAME COLUMN anime_index TO added_index',
		'SELECT 1'
);

PREPARE stmt_rename_anime_index FROM @sql_rename_anime_index;
EXECUTE stmt_rename_anime_index;
DEALLOCATE PREPARE stmt_rename_anime_index;

COMMIT;