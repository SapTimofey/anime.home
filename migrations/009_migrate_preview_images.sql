-- 009_migrate_preview_images.sql
-- Migrate previews from anime.preview_images (JSON array) into anime_previews.
-- Re-runnable: protected by migration history marker and duplicate check.

CREATE TABLE IF NOT EXISTS migration_history (
	migration_name VARCHAR(255) PRIMARY KEY,
	executed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

START TRANSACTION;

INSERT INTO anime_previews (anime_id, season, image, colors)
SELECT
	a.anime_id,
	NULLIF(TRIM(jp.season), '') AS season,
	jp.image,
	CASE
		WHEN jp.color IS NULL OR JSON_TYPE(jp.color) = 'NULL' THEN NULL
		ELSE jp.color
	END AS colors
FROM anime AS a
JOIN JSON_TABLE(
	CASE
		WHEN JSON_TYPE(a.preview_images) = 'ARRAY' THEN a.preview_images
		ELSE JSON_ARRAY()
	END,
	'$[*]'
	COLUMNS (
		season VARCHAR(255) PATH '$.season' NULL ON EMPTY NULL ON ERROR,
		image VARCHAR(255) PATH '$.image' NULL ON EMPTY NULL ON ERROR,
		color JSON PATH '$.color' NULL ON EMPTY NULL ON ERROR
	)
) AS jp
WHERE jp.image IS NOT NULL
  AND TRIM(jp.image) <> ''
  AND NOT EXISTS (
	  SELECT 1
	  FROM migration_history AS mh
	  WHERE mh.migration_name = '009_migrate_preview_images.sql'
	)
  AND NOT EXISTS (
	  SELECT 1
	  FROM anime_previews AS ap
	  WHERE ap.anime_id = a.anime_id
		AND ap.image COLLATE utf8mb4_unicode_ci = jp.image COLLATE utf8mb4_unicode_ci
		AND (
			(ap.season IS NULL AND NULLIF(TRIM(jp.season), '') IS NULL)
			OR ap.season COLLATE utf8mb4_unicode_ci = NULLIF(TRIM(jp.season), '') COLLATE utf8mb4_unicode_ci
		)
  );

INSERT INTO migration_history (migration_name)
SELECT '009_migrate_preview_images.sql'
WHERE NOT EXISTS (
	SELECT 1
	FROM migration_history
	WHERE migration_name = '009_migrate_preview_images.sql'
);

COMMIT;
