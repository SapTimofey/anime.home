-- 019_migrate_watch_data_from_film.sql
-- Migrates film.watched_date and film.voice_acting into normalized watch tables.

START TRANSACTION;

-- 1) Seed allowed voice acting keys from constants dictionary.
INSERT IGNORE INTO voice_actings (name)
VALUES
    ('Ancord'),
    ('AniBaza'),
    ('AniDUB'),
    ('AniLibria'),
    ('AniLiberty'),
    ('AniMaunt'),
    ('AnimeVost'),
    ('AniStar'),
    ('Aquanime'),
    ('AniLane'),
    ('Dream_Cast'),
    ('FumoDub'),
    ('SHIZA_Project'),
    ('Studio_Band'),
    ('DEEP'),
    ('RuAnime_DEEP'),
    ('AniStar_DEEP'),
    ('OnWave'),
    ('PVA_SHOW'),
    ('TVShows'),
    ('Crunchyroll');

-- 2) Migrate watch sessions (one session per top-level watched_date array item).
-- watch_iteration is zero-based per film: 0 = first watch, 1+ = rewatches.
DROP TEMPORARY TABLE IF EXISTS tmp_watch_session_map;

INSERT INTO watch_sessions (film_id, watch_iteration)
SELECT
    f.film_id,
    ws.session_order - 1 AS watch_iteration
FROM film AS f
CROSS JOIN JSON_TABLE(
    f.watched_date,
    '$[*]' COLUMNS (
        session_order FOR ORDINALITY,
        watched_at VARCHAR(64) PATH '$' NULL ON EMPTY
    )
) AS ws
WHERE f.watched_date IS NOT NULL
  AND JSON_TYPE(f.watched_date) = 'ARRAY'
  AND JSON_LENGTH(f.watched_date) > 0
  AND ws.watched_at IS NOT NULL
    AND ws.watched_at <> ''
    AND NOT EXISTS (
            SELECT 1
            FROM watch_sessions AS existing
            WHERE existing.film_id = f.film_id
                AND existing.watch_iteration = ws.session_order - 1
    );

CREATE TEMPORARY TABLE tmp_watch_session_map AS
SELECT
    created.id AS watch_session_id,
    created.film_id,
        ws.session_order
FROM film AS f
JOIN JSON_TABLE(
        f.watched_date,
        '$[*]' COLUMNS (
                session_order FOR ORDINALITY,
                watched_at VARCHAR(64) PATH '$' NULL ON EMPTY
        )
) AS ws
        ON 1 = 1
JOIN watch_sessions AS created
        ON created.film_id = f.film_id
     AND created.watch_iteration = ws.session_order - 1
WHERE f.watched_date IS NOT NULL
    AND JSON_TYPE(f.watched_date) = 'ARRAY'
    AND JSON_LENGTH(f.watched_date) > 0
    AND ws.watched_at IS NOT NULL
    AND ws.watched_at <> '';

-- 3) Migrate watch segments.
-- For films watched_date is a one-level dates array, so each session has one segment: from=1, to=1.
INSERT INTO watch_segments (watch_session_id, episode_from, episode_to, `date`)
SELECT DISTINCT
    map.watch_session_id,
    1 AS episode_from,
    1 AS episode_to,
    COALESCE(
        STR_TO_DATE(
            REPLACE(REPLACE(ws.watched_at, 'T', ' '), 'Z', ''),
            '%Y-%m-%d %H:%i:%s.%f'
        ),
        STR_TO_DATE(
            REPLACE(REPLACE(ws.watched_at, 'T', ' '), 'Z', ''),
            '%Y-%m-%d %H:%i:%s'
        ),
        STR_TO_DATE(ws.watched_at, '%Y-%m-%d')
    ) AS parsed_watch_date
FROM film AS f
JOIN JSON_TABLE(
    f.watched_date,
    '$[*]' COLUMNS (
        session_order FOR ORDINALITY,
        watched_at VARCHAR(64) PATH '$' NULL ON EMPTY
    )
) AS ws
    ON 1 = 1
JOIN tmp_watch_session_map AS map
    ON map.film_id = f.film_id
   AND map.session_order = ws.session_order
WHERE f.watched_date IS NOT NULL
  AND JSON_TYPE(f.watched_date) = 'ARRAY'
  AND JSON_LENGTH(f.watched_date) > 0
  AND ws.watched_at IS NOT NULL
  AND ws.watched_at <> ''
  AND COALESCE(
        STR_TO_DATE(
            REPLACE(REPLACE(ws.watched_at, 'T', ' '), 'Z', ''),
            '%Y-%m-%d %H:%i:%s.%f'
        ),
        STR_TO_DATE(
            REPLACE(REPLACE(ws.watched_at, 'T', ' '), 'Z', ''),
            '%Y-%m-%d %H:%i:%s'
        ),
        STR_TO_DATE(ws.watched_at, '%Y-%m-%d')
  ) IS NOT NULL
  AND NOT EXISTS (
      SELECT 1
      FROM watch_segments AS existing
      WHERE existing.watch_session_id = map.watch_session_id
        AND existing.episode_from = 1
        AND existing.episode_to = 1
        AND existing.`date` = COALESCE(
            STR_TO_DATE(
                REPLACE(REPLACE(ws.watched_at, 'T', ' '), 'Z', ''),
                '%Y-%m-%d %H:%i:%s.%f'
            ),
            STR_TO_DATE(
                REPLACE(REPLACE(ws.watched_at, 'T', ' '), 'Z', ''),
                '%Y-%m-%d %H:%i:%s'
            ),
            STR_TO_DATE(ws.watched_at, '%Y-%m-%d')
        )
  );

-- 4) Migrate session voice acting by aligning array index with session order.
INSERT INTO watch_session_voice_acting (watch_session_id, voice_acting_id)
SELECT DISTINCT
    map.watch_session_id,
    va.id AS voice_acting_id
FROM film AS f
JOIN JSON_TABLE(
    f.voice_acting,
    '$[*]' COLUMNS (
        session_order FOR ORDINALITY,
        voice_key VARCHAR(255) PATH '$' NULL ON EMPTY
    )
) AS v
    ON 1 = 1
JOIN tmp_watch_session_map AS map
    ON map.film_id = f.film_id
   AND map.session_order = v.session_order
JOIN voice_actings AS va
    ON va.name COLLATE utf8mb4_unicode_ci = v.voice_key COLLATE utf8mb4_unicode_ci
WHERE f.voice_acting IS NOT NULL
  AND JSON_TYPE(f.voice_acting) = 'ARRAY'
  AND JSON_LENGTH(f.voice_acting) > 0
  AND v.voice_key IS NOT NULL
    AND v.voice_key <> ''
    AND NOT EXISTS (
            SELECT 1
            FROM watch_session_voice_acting AS existing
            WHERE existing.watch_session_id = map.watch_session_id
                AND existing.voice_acting_id = va.id
    );

DROP TEMPORARY TABLE IF EXISTS tmp_watch_session_map;

COMMIT;
