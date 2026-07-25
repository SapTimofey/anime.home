-- 015_seed_ru_localizations.sql
-- Seeds localization tables with Russian values from the dictionaries in constants.js.

START TRANSACTION;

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

DROP TEMPORARY TABLE IF EXISTS tmp_voice_acting_dict;
CREATE TEMPORARY TABLE tmp_voice_acting_dict (
    dict_key VARCHAR(255) PRIMARY KEY,
    dict_value VARCHAR(255) NOT NULL
);

INSERT INTO tmp_voice_acting_dict (dict_key, dict_value)
VALUES
    ('Ancord', 'Ancord'),
    ('AniBaza', 'AniBaza'),
    ('AniDUB', 'AniDUB'),
    ('AniLibria', 'AniLibria'),
    ('AniLiberty', 'AniLiberty (AniLibria)'),
    ('AniMaunt', 'AniMaunt'),
    ('AnimeVost', 'AnimeVost'),
    ('AniStar', 'AniStar'),
    ('Aquanime', 'Aquanime'),
    ('AniLane', 'AniLane'),
    ('Dream_Cast', 'Dream Cast'),
    ('FumoDub', 'FumoDub'),
    ('SHIZA_Project', 'SHIZA Project'),
    ('Studio_Band', 'Studio Band'),
    ('DEEP', 'DEEP'),
    ('RuAnime_DEEP', 'РуАниме / DEEP'),
    ('AniStar_DEEP', 'AniStar / DEEP'),
    ('OnWave', 'OnWave'),
    ('PVA_SHOW', 'ПВА ШОУ'),
    ('TVShows', 'TVShows'),
    ('Crunchyroll', 'Crunchyroll');

INSERT IGNORE INTO genres_localization (genre_id, local, name)
SELECT g.id, 'ru', d.dict_value
FROM genres AS g
JOIN tmp_genre_dict AS d
    ON d.dict_key COLLATE utf8mb4_unicode_ci = g.name COLLATE utf8mb4_unicode_ci;

INSERT IGNORE INTO themes_localization (theme_id, local, name)
SELECT t.id, 'ru', d.dict_value
FROM themes AS t
JOIN tmp_theme_dict AS d
    ON d.dict_key COLLATE utf8mb4_unicode_ci = t.name COLLATE utf8mb4_unicode_ci;

INSERT IGNORE INTO voice_actings_localization (voice_acting_id, local, name)
SELECT va.id, 'ru', d.dict_value
FROM voice_actings AS va
JOIN tmp_voice_acting_dict AS d
    ON d.dict_key COLLATE utf8mb4_unicode_ci = va.name COLLATE utf8mb4_unicode_ci;

DROP TEMPORARY TABLE IF EXISTS tmp_genre_dict;
DROP TEMPORARY TABLE IF EXISTS tmp_theme_dict;
DROP TEMPORARY TABLE IF EXISTS tmp_voice_acting_dict;

COMMIT;