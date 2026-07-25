-- 006_add_index_to_film.sql
-- Add a new column 'watched_index' to the 'film' table to store the calculated index based on the watched_date.

SET @watched_index_exists := (
	SELECT COUNT(*)
	FROM INFORMATION_SCHEMA.COLUMNS
	WHERE TABLE_SCHEMA = DATABASE()
	  AND TABLE_NAME = 'film'
	  AND COLUMN_NAME = 'watched_index'
);

SET @sql_watched_index := IF(
	@watched_index_exists = 0,
	'ALTER TABLE film ADD COLUMN watched_index INT DEFAULT NULL',
	'SELECT 1'
);

PREPARE stmt_watched_index FROM @sql_watched_index;
EXECUTE stmt_watched_index;
DEALLOCATE PREPARE stmt_watched_index;

UPDATE film AS f
LEFT JOIN (
	SELECT
 		ranked.item_id AS film_id,
		ranked.calculated_index
	FROM (
		SELECT
			source.item_type,
			source.item_id,
			ROW_NUMBER() OVER (
				ORDER BY source.parsed_date, source.item_type, source.item_id
			) AS calculated_index
		FROM (
			SELECT
				'season' AS item_type,
				season_id AS item_id,
				COALESCE(
					STR_TO_DATE(
						REPLACE(REPLACE(JSON_UNQUOTE(JSON_EXTRACT(watched_date, '$[0][0].date')), 'T', ' '), 'Z', ''),
						'%Y-%m-%d %H:%i:%s.%f'
					),
					STR_TO_DATE(
						REPLACE(REPLACE(JSON_UNQUOTE(JSON_EXTRACT(watched_date, '$[0][0].date')), 'T', ' '), 'Z', ''),
						'%Y-%m-%d %H:%i:%s'
					)
				) AS parsed_date
			FROM season
			WHERE watched_date IS NOT NULL
			  AND JSON_TYPE(watched_date) = 'ARRAY'
			  AND JSON_LENGTH(watched_date) > 0
			  AND JSON_UNQUOTE(JSON_EXTRACT(watched_date, '$[0][0].date')) IS NOT NULL
			  AND COALESCE(
					STR_TO_DATE(
						REPLACE(REPLACE(JSON_UNQUOTE(JSON_EXTRACT(watched_date, '$[0][0].date')), 'T', ' '), 'Z', ''),
						'%Y-%m-%d %H:%i:%s.%f'
					),
					STR_TO_DATE(
						REPLACE(REPLACE(JSON_UNQUOTE(JSON_EXTRACT(watched_date, '$[0][0].date')), 'T', ' '), 'Z', ''),
						'%Y-%m-%d %H:%i:%s'
					)
				) IS NOT NULL

			UNION ALL

			SELECT
				'film' AS item_type,
				film_id AS item_id,
				COALESCE(
					STR_TO_DATE(
						REPLACE(REPLACE(JSON_UNQUOTE(JSON_EXTRACT(watched_date, '$[0]')), 'T', ' '), 'Z', ''),
						'%Y-%m-%d %H:%i:%s.%f'
					),
					STR_TO_DATE(
						REPLACE(REPLACE(JSON_UNQUOTE(JSON_EXTRACT(watched_date, '$[0]')), 'T', ' '), 'Z', ''),
						'%Y-%m-%d %H:%i:%s'
					)
				) AS parsed_date
			FROM film
			WHERE watched_date IS NOT NULL
			  AND JSON_TYPE(watched_date) = 'ARRAY'
			  AND JSON_LENGTH(watched_date) > 0
			  AND JSON_UNQUOTE(JSON_EXTRACT(watched_date, '$[0]')) IS NOT NULL
			  AND COALESCE(
					STR_TO_DATE(
						REPLACE(REPLACE(JSON_UNQUOTE(JSON_EXTRACT(watched_date, '$[0]')), 'T', ' '), 'Z', ''),
						'%Y-%m-%d %H:%i:%s.%f'
					),
					STR_TO_DATE(
						REPLACE(REPLACE(JSON_UNQUOTE(JSON_EXTRACT(watched_date, '$[0]')), 'T', ' '), 'Z', ''),
						'%Y-%m-%d %H:%i:%s'
					)
				) IS NOT NULL
		) AS source
	) AS ranked
	WHERE ranked.item_type = 'film'
) AS ranked
	ON ranked.film_id = f.film_id
SET f.watched_index = ranked.calculated_index;

UPDATE season AS s
LEFT JOIN (
	SELECT
		ranked.item_id AS season_id,
		ranked.calculated_index
	FROM (
		SELECT
			source.item_type,
			source.item_id,
			ROW_NUMBER() OVER (
				ORDER BY source.parsed_date, source.item_type, source.item_id
			) AS calculated_index
		FROM (
			SELECT
				'season' AS item_type,
				season_id AS item_id,
				COALESCE(
					STR_TO_DATE(
						REPLACE(REPLACE(JSON_UNQUOTE(JSON_EXTRACT(watched_date, '$[0][0].date')), 'T', ' '), 'Z', ''),
						'%Y-%m-%d %H:%i:%s.%f'
					),
					STR_TO_DATE(
						REPLACE(REPLACE(JSON_UNQUOTE(JSON_EXTRACT(watched_date, '$[0][0].date')), 'T', ' '), 'Z', ''),
						'%Y-%m-%d %H:%i:%s'
					)
				) AS parsed_date
			FROM season
			WHERE watched_date IS NOT NULL
			  AND JSON_TYPE(watched_date) = 'ARRAY'
			  AND JSON_LENGTH(watched_date) > 0
			  AND JSON_UNQUOTE(JSON_EXTRACT(watched_date, '$[0][0].date')) IS NOT NULL
			  AND COALESCE(
					STR_TO_DATE(
						REPLACE(REPLACE(JSON_UNQUOTE(JSON_EXTRACT(watched_date, '$[0][0].date')), 'T', ' '), 'Z', ''),
						'%Y-%m-%d %H:%i:%s.%f'
					),
					STR_TO_DATE(
						REPLACE(REPLACE(JSON_UNQUOTE(JSON_EXTRACT(watched_date, '$[0][0].date')), 'T', ' '), 'Z', ''),
						'%Y-%m-%d %H:%i:%s'
					)
				) IS NOT NULL

			UNION ALL

			SELECT
				'film' AS item_type,
				film_id AS item_id,
				COALESCE(
					STR_TO_DATE(
						REPLACE(REPLACE(JSON_UNQUOTE(JSON_EXTRACT(watched_date, '$[0]')), 'T', ' '), 'Z', ''),
						'%Y-%m-%d %H:%i:%s.%f'
					),
					STR_TO_DATE(
						REPLACE(REPLACE(JSON_UNQUOTE(JSON_EXTRACT(watched_date, '$[0]')), 'T', ' '), 'Z', ''),
						'%Y-%m-%d %H:%i:%s'
					)
				) AS parsed_date
			FROM film
			WHERE watched_date IS NOT NULL
			  AND JSON_TYPE(watched_date) = 'ARRAY'
			  AND JSON_LENGTH(watched_date) > 0
			  AND JSON_UNQUOTE(JSON_EXTRACT(watched_date, '$[0]')) IS NOT NULL
			  AND COALESCE(
					STR_TO_DATE(
						REPLACE(REPLACE(JSON_UNQUOTE(JSON_EXTRACT(watched_date, '$[0]')), 'T', ' '), 'Z', ''),
						'%Y-%m-%d %H:%i:%s.%f'
					),
					STR_TO_DATE(
						REPLACE(REPLACE(JSON_UNQUOTE(JSON_EXTRACT(watched_date, '$[0]')), 'T', ' '), 'Z', ''),
						'%Y-%m-%d %H:%i:%s'
					)
				) IS NOT NULL
		) AS source
	) AS ranked
	WHERE ranked.item_type = 'season'
) AS ranked
	ON ranked.season_id = s.season_id
SET s.watched_index = ranked.calculated_index;
