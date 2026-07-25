-- 007_add_created_at_to_anime.sql
-- Add a new column 'created_at' to the 'anime' table to store the creation timestamp based on the earliest watched_date from related seasons and films.

SET @created_at_exists := (
	SELECT COUNT(*)
	FROM INFORMATION_SCHEMA.COLUMNS
	WHERE TABLE_SCHEMA = DATABASE()
	  AND TABLE_NAME = 'anime'
	  AND COLUMN_NAME = 'created_at'
);

SET @sql_created_at := IF(
	@created_at_exists = 0,
	'ALTER TABLE anime ADD COLUMN created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP',
	'SELECT 1'
);

PREPARE stmt_created_at FROM @sql_created_at;
EXECUTE stmt_created_at;
DEALLOCATE PREPARE stmt_created_at;

UPDATE anime AS a
LEFT JOIN (
	SELECT ranked.anime_id, ranked.parsed_date
	FROM (
		SELECT
			s.anime_id,
			COALESCE(
				STR_TO_DATE(
					REPLACE(REPLACE(JSON_UNQUOTE(JSON_EXTRACT(s.watched_date, '$[0][0].date')), 'T', ' '), 'Z', ''),
					'%Y-%m-%d %H:%i:%s.%f'
				),
				STR_TO_DATE(
					REPLACE(REPLACE(JSON_UNQUOTE(JSON_EXTRACT(s.watched_date, '$[0][0].date')), 'T', ' '), 'Z', ''),
					'%Y-%m-%d %H:%i:%s'
				)
			) AS parsed_date,
			ROW_NUMBER() OVER (
				PARTITION BY s.anime_id
				ORDER BY s.season_id
			) AS rn
		FROM season AS s
		WHERE s.season_number = '1 сезон'
		  AND s.watched_date IS NOT NULL
		  AND JSON_TYPE(s.watched_date) = 'ARRAY'
		  AND JSON_LENGTH(s.watched_date) > 0
		  AND JSON_LENGTH(JSON_EXTRACT(s.watched_date, '$[0]')) > 0
		  AND JSON_UNQUOTE(JSON_EXTRACT(s.watched_date, '$[0][0].date')) IS NOT NULL
	) AS ranked
	WHERE ranked.rn = 1
	  AND ranked.parsed_date IS NOT NULL
) AS s1
	ON s1.anime_id = a.anime_id
LEFT JOIN (
	SELECT ranked.anime_id, ranked.parsed_date
	FROM (
		SELECT
			f.anime_id,
			COALESCE(
				STR_TO_DATE(
					REPLACE(REPLACE(JSON_UNQUOTE(JSON_EXTRACT(f.watched_date, '$[0]')), 'T', ' '), 'Z', ''),
					'%Y-%m-%d %H:%i:%s.%f'
				),
				STR_TO_DATE(
					REPLACE(REPLACE(JSON_UNQUOTE(JSON_EXTRACT(f.watched_date, '$[0]')), 'T', ' '), 'Z', ''),
					'%Y-%m-%d %H:%i:%s'
				)
			) AS parsed_date,
			ROW_NUMBER() OVER (
				PARTITION BY f.anime_id
				ORDER BY f.film_id
			) AS rn
		FROM film AS f
		WHERE f.watched_date IS NOT NULL
		  AND JSON_TYPE(f.watched_date) = 'ARRAY'
		  AND JSON_LENGTH(f.watched_date) > 0
		  AND JSON_UNQUOTE(JSON_EXTRACT(f.watched_date, '$[0]')) IS NOT NULL
	) AS ranked
	WHERE ranked.rn = 1
	  AND ranked.parsed_date IS NOT NULL
) AS f1
	ON f1.anime_id = a.anime_id
SET a.created_at = COALESCE(s1.parsed_date, f1.parsed_date, a.created_at)
WHERE COALESCE(s1.parsed_date, f1.parsed_date) IS NOT NULL;