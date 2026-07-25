-- 008_migrate_genres_and_themes.sql
-- Fill genre/theme by dictionary keys and link anime by dictionary values from details JSON.

DROP TEMPORARY TABLE IF EXISTS tmp_genre_dict;
CREATE TEMPORARY TABLE tmp_genre_dict (
    dict_key VARCHAR(255) PRIMARY KEY,
    dict_value VARCHAR(255) NOT NULL
);

INSERT INTO tmp_genre_dict (dict_key, dict_value)
VALUES
    ('avant_garde', 'Авангард'),
    ('action', 'Боевик'),
    ('gourmet', 'Гурман'),
    ('drama', 'Драма'),
    ('comedy', 'Комедия'),
    ('mystic', 'Мистика'),
    ('everyday', 'Повседневность'),
    ('adventure', 'Приключения'),
    ('romance', 'Романтика'),
    ('sport', 'Спорт'),
    ('supernatural', 'Сверхъестественное'),
    ('thriller', 'Триллер'),
    ('horror', 'Ужасы'),
    ('fantastic', 'Фантастика'),
    ('fantasy', 'Фэнтези'),
    ('ecchi', 'Этти'),
    ('erotic', 'Эротика');

DROP TEMPORARY TABLE IF EXISTS tmp_theme_dict;
CREATE TEMPORARY TABLE tmp_theme_dict (
    dict_key VARCHAR(255) PRIMARY KEY,
    dict_value VARCHAR(255) NOT NULL
);

INSERT INTO tmp_theme_dict (dict_key, dict_value)
VALUES
    ('CGDCT', 'CGDCT'),
    ('anthropomorphism', 'Антропоморфизм'),
    ('fighting', 'Боевые искусства'),
    ('vampire', 'Вампиры'),
    ('adult', 'Взрослые персонажи'),
    ('videogames', 'Видеоигры'),
    ('military', 'Военное'),
    ('survival', 'Выживание'),
    ('harem', 'Гарем'),
    ('races', 'Гонки'),
    ('urban_fantasy', 'Городское фэнтези'),
    ('gag_humor', 'Гаг-юмор'),
    ('demons', 'Демоны'),
    ('detective', 'Детектив'),
    ('josei', 'Дзёсэй'),
    ('cruelty', 'Жестокость'),
    ('taking_care_of_children', 'Забота о детях'),
    ('villain', 'Злодейка'),
    ('game', 'Игры'),
    ('games_with_high_stakes', 'Игра с высокими ставками'),
    ('idols_women', 'Идолы (Жен.)'),
    ('idols_men', 'Идолы (Муж.)'),
    ('visual_art', 'Изобразительное искусство'),
    ('performing_arts', 'Исполнительское искусство'),
    ('historical', 'История'),
    ('isekai', 'Исэкай'),
    ('iyashikei', 'Иясикэй'),
    ('commands_sport', 'Командный спорт'),
    ('space', 'Космос'),
    ('crossdressing', 'Кроссдрессинг'),
    ('otaku_culture', 'Культура отаку'),
    ('love_polygon', 'Любовный многоугольник'),
    ('magic', 'Магия'),
    ('magical_sex_change', 'Магическая смена пола'),
    ('maho_shojo', 'Махо-сёдзё'),
    ('medicine', 'Медицина'),
    ('mecha', 'Меха'),
    ('mythology', 'Мифология'),
    ('music', 'Музыка'),
    ('educational', 'Образовательное'),
    ('organization_of_crime', 'Организованная преступность'),
    ('parody', 'Пародия'),
    ('pets', 'Питомцы'),
    ('police', 'Полиция'),
    ('psychology', 'Психология'),
    ('time_travel', 'Путешествие во времени'),
    ('job', 'Работа'),
    ('reverse_harem', 'Реверс-гарем'),
    ('reincarnation', 'Реинкарнация'),
    ('romantic_subtext', 'Романтический подтекст'),
    ('samurai', 'Самураи'),
    ('shojo', 'Сёдзё'),
    ('shonen', 'Сёнен'),
    ('boys_love', 'Сёнен-ай'),
    ('combat_sport', 'Спортивные единоборства'),
    ('strategic_games', 'Стратегические игры'),
    ('superpower', 'Суперсила'),
    ('seinen', 'Сэйнэн'),
    ('awarded', 'Удостоено наград'),
    ('hooligans', 'Хулиганы'),
    ('school', 'Школа'),
    ('show_business', 'Шоу-бизнес'),
    ('yuri', 'Юри'),
    ('yaoi', 'Яой');

-- 1) Fill dictionaries with keys from constants.js maps.
INSERT IGNORE INTO genres (name)
SELECT d.dict_key
FROM tmp_genre_dict AS d;

INSERT IGNORE INTO themes (name)
SELECT d.dict_key
FROM tmp_theme_dict AS d;

-- 2) Fill anime_genre links by matching details.genres values to dictionary values.
INSERT IGNORE INTO anime_genres (anime_id, genre_id)
SELECT DISTINCT
    a.anime_id,
  g.id
FROM anime AS a
JOIN JSON_TABLE(
    COALESCE(JSON_EXTRACT(a.details, '$.genres'), JSON_ARRAY()),
    '$[*]'
    COLUMNS (
        value_name VARCHAR(255) PATH '$' NULL ON EMPTY NULL ON ERROR
    )
) AS jg
JOIN tmp_genre_dict AS gd
  ON gd.dict_value COLLATE utf8mb4_unicode_ci = TRIM(jg.value_name) COLLATE utf8mb4_unicode_ci
JOIN genres AS g
  ON g.name COLLATE utf8mb4_unicode_ci = gd.dict_key COLLATE utf8mb4_unicode_ci
WHERE jg.value_name IS NOT NULL AND TRIM(jg.value_name) <> '';

-- 3) Fill anime_theme links by matching details.themes values to dictionary values.
-- 3a) themes as array.
INSERT IGNORE INTO anime_themes (anime_id, theme_id)
SELECT DISTINCT
    a.anime_id,
  t.id
FROM anime AS a
JOIN JSON_TABLE(
    CASE
        WHEN JSON_TYPE(JSON_EXTRACT(a.details, '$.themes')) = 'ARRAY'
            THEN JSON_EXTRACT(a.details, '$.themes')
        ELSE JSON_ARRAY()
    END,
    '$[*]'
    COLUMNS (
        value_name VARCHAR(255) PATH '$' NULL ON EMPTY NULL ON ERROR
    )
) AS jt
JOIN tmp_theme_dict AS td
  ON td.dict_value COLLATE utf8mb4_unicode_ci = TRIM(jt.value_name) COLLATE utf8mb4_unicode_ci
JOIN themes AS t
  ON t.name COLLATE utf8mb4_unicode_ci = td.dict_key COLLATE utf8mb4_unicode_ci
WHERE jt.value_name IS NOT NULL AND TRIM(jt.value_name) <> '';

-- 3b) themes as single string value.
INSERT IGNORE INTO anime_themes (anime_id, theme_id)
SELECT DISTINCT
    a.anime_id,
    t.id
FROM anime AS a
JOIN tmp_theme_dict AS td
  ON td.dict_value COLLATE utf8mb4_unicode_ci = TRIM(JSON_UNQUOTE(JSON_EXTRACT(a.details, '$.themes'))) COLLATE utf8mb4_unicode_ci
JOIN themes AS t
  ON t.name COLLATE utf8mb4_unicode_ci = td.dict_key COLLATE utf8mb4_unicode_ci
WHERE JSON_TYPE(JSON_EXTRACT(a.details, '$.themes')) = 'STRING'
  AND TRIM(JSON_UNQUOTE(JSON_EXTRACT(a.details, '$.themes'))) <> '';

DROP TEMPORARY TABLE IF EXISTS tmp_genre_dict;
DROP TEMPORARY TABLE IF EXISTS tmp_theme_dict;
