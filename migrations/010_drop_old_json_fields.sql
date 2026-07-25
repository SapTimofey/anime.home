-- 010_drop_old_json_fields.sql
-- Final cleanup after data migration:
-- 1) remove details.genres/details.themes (migrated to normalized tables),
-- 2) drop anime.preview_images (migrated to anime_previews).

START TRANSACTION;

-- Remove migrated keys from details JSON while keeping other fields untouched.
UPDATE anime
SET details = CASE
		WHEN details IS NULL THEN NULL
		ELSE JSON_REMOVE(details, '$.genres', '$.themes')
END;

-- Optional normalization: if details became an empty object, store NULL.
UPDATE anime
SET details = NULL
WHERE JSON_TYPE(details) = 'OBJECT'
	AND JSON_LENGTH(details) = 0;

-- Drop source previews JSON column after successful transfer to anime_previews.
SET @preview_images_exists := (
	SELECT COUNT(*)
	FROM INFORMATION_SCHEMA.COLUMNS
	WHERE TABLE_SCHEMA = DATABASE()
	  AND TABLE_NAME = 'anime'
	  AND COLUMN_NAME = 'preview_images'
);

SET @sql_drop_preview_images := IF(
	@preview_images_exists = 1,
	'ALTER TABLE anime DROP COLUMN preview_images',
	'SELECT 1'
);

PREPARE stmt_drop_preview_images FROM @sql_drop_preview_images;
EXECUTE stmt_drop_preview_images;
DEALLOCATE PREPARE stmt_drop_preview_images;

-- Drop legacy details JSON column after successful migration to normalized tables.
SET @details_exists := (
	SELECT COUNT(*)
	FROM INFORMATION_SCHEMA.COLUMNS
	WHERE TABLE_SCHEMA = DATABASE()
	  AND TABLE_NAME = 'anime'
	  AND COLUMN_NAME = 'details'
);

SET @sql_drop_details := IF(
	@details_exists = 1,
	'ALTER TABLE anime DROP COLUMN details',
	'SELECT 1'
);

PREPARE stmt_drop_details FROM @sql_drop_details;
EXECUTE stmt_drop_details;
DEALLOCATE PREPARE stmt_drop_details;

COMMIT;
