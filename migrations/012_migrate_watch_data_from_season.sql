-- 012_migrate_watch_data_from_season.sql
-- Migrates season.watched_date and season.voice_acting into normalized watch tables.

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
-- watch_iteration is zero-based per season: 0 = first watch, 1+ = rewatches.
DROP TEMPORARY TABLE IF EXISTS tmp_watch_session_map;

INSERT INTO watch_sessions (season_id, watch_iteration)
SELECT
    s.season_id,
    ws.session_order - 1 AS watch_iteration
FROM season AS s
CROSS JOIN JSON_TABLE(
    s.watched_date,
    '$[*]' COLUMNS (
        session_order FOR ORDINALITY,
        session_payload JSON PATH '$'
    )
) AS ws
WHERE s.watched_date IS NOT NULL
  AND JSON_TYPE(s.watched_date) = 'ARRAY'
    AND JSON_LENGTH(s.watched_date) > 0
    AND NOT EXISTS (
            SELECT 1
            FROM watch_sessions AS existing
            WHERE existing.season_id = s.season_id
                AND existing.watch_iteration = ws.session_order - 1
    );

CREATE TEMPORARY TABLE tmp_watch_session_map AS
SELECT
    created.id AS watch_session_id,
    created.season_id,
        ws.session_order
FROM season AS s
JOIN JSON_TABLE(
        s.watched_date,
        '$[*]' COLUMNS (
                session_order FOR ORDINALITY,
                session_payload JSON PATH '$'
        )
) AS ws
        ON 1 = 1
JOIN watch_sessions AS created
        ON created.season_id = s.season_id
     AND created.watch_iteration = ws.session_order - 1
WHERE s.watched_date IS NOT NULL
    AND JSON_TYPE(s.watched_date) = 'ARRAY'
    AND JSON_LENGTH(s.watched_date) > 0;

-- 3) Migrate watch segments (from/to/date inside each session payload).
INSERT INTO watch_segments (watch_session_id, episode_from, episode_to, `date`)
SELECT DISTINCT
    map.watch_session_id,
    CAST(seg.episode_from AS UNSIGNED) AS episode_from,
    CAST(seg.episode_to AS UNSIGNED) AS episode_to,
    COALESCE(
        STR_TO_DATE(
            REPLACE(REPLACE(seg.segment_date, 'T', ' '), 'Z', ''),
            '%Y-%m-%d %H:%i:%s.%f'
        ),
        STR_TO_DATE(
            REPLACE(REPLACE(seg.segment_date, 'T', ' '), 'Z', ''),
            '%Y-%m-%d %H:%i:%s'
        ),
        STR_TO_DATE(seg.segment_date, '%Y-%m-%d')
    ) AS parsed_segment_date
FROM season AS s
JOIN JSON_TABLE(
    s.watched_date,
    '$[*]' COLUMNS (
        session_order FOR ORDINALITY,
        session_payload JSON PATH '$'
    )
) AS ws
    ON 1 = 1
JOIN JSON_TABLE(
    ws.session_payload,
    '$[*]' COLUMNS (
        episode_from VARCHAR(32) PATH '$.from' NULL ON EMPTY,
        episode_to VARCHAR(32) PATH '$.to' NULL ON EMPTY,
        segment_date VARCHAR(64) PATH '$.date' NULL ON EMPTY
    )
) AS seg
    ON 1 = 1
JOIN tmp_watch_session_map AS map
    ON map.season_id = s.season_id
   AND map.session_order = ws.session_order
WHERE s.watched_date IS NOT NULL
  AND JSON_TYPE(s.watched_date) = 'ARRAY'
  AND JSON_LENGTH(s.watched_date) > 0
  AND seg.segment_date IS NOT NULL
  AND seg.segment_date <> ''
  AND seg.episode_from IS NOT NULL
  AND seg.episode_to IS NOT NULL
  AND CAST(seg.episode_from AS UNSIGNED) > 0
  AND CAST(seg.episode_to AS UNSIGNED) > 0
  AND COALESCE(
        STR_TO_DATE(
            REPLACE(REPLACE(seg.segment_date, 'T', ' '), 'Z', ''),
            '%Y-%m-%d %H:%i:%s.%f'
        ),
        STR_TO_DATE(
            REPLACE(REPLACE(seg.segment_date, 'T', ' '), 'Z', ''),
            '%Y-%m-%d %H:%i:%s'
        ),
        STR_TO_DATE(seg.segment_date, '%Y-%m-%d')
  ) IS NOT NULL
  AND NOT EXISTS (
      SELECT 1
      FROM watch_segments AS existing
      WHERE existing.watch_session_id = map.watch_session_id
        AND existing.episode_from = CAST(seg.episode_from AS UNSIGNED)
        AND existing.episode_to = CAST(seg.episode_to AS UNSIGNED)
        AND existing.`date` = COALESCE(
            STR_TO_DATE(
                REPLACE(REPLACE(seg.segment_date, 'T', ' '), 'Z', ''),
                '%Y-%m-%d %H:%i:%s.%f'
            ),
            STR_TO_DATE(
                REPLACE(REPLACE(seg.segment_date, 'T', ' '), 'Z', ''),
                '%Y-%m-%d %H:%i:%s'
            ),
            STR_TO_DATE(seg.segment_date, '%Y-%m-%d')
        )
  );

-- 4) Migrate session voice acting by aligning array index with session order.
INSERT INTO watch_session_voice_acting (watch_session_id, voice_acting_id)
SELECT DISTINCT
    map.watch_session_id,
    va.id AS voice_acting_id
FROM season AS s
JOIN JSON_TABLE(
    s.voice_acting,
    '$[*]' COLUMNS (
        session_order FOR ORDINALITY,
        voice_key VARCHAR(255) PATH '$' NULL ON EMPTY
    )
) AS v
    ON 1 = 1
JOIN tmp_watch_session_map AS map
    ON map.season_id = s.season_id
   AND map.session_order = v.session_order
JOIN voice_actings AS va
    ON va.name COLLATE utf8mb4_unicode_ci = v.voice_key COLLATE utf8mb4_unicode_ci
WHERE s.voice_acting IS NOT NULL
  AND JSON_TYPE(s.voice_acting) = 'ARRAY'
  AND JSON_LENGTH(s.voice_acting) > 0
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
