# Миграции базы данных

**[022] - 2026-07-25**

Этот каталог содержит SQL-миграции для поэтапного перехода от JSON-полей к более нормализованной структуре данных.

Все миграции должны выполняться строго по порядку, так как каждая последующая миграция может зависеть от предыдущих.

## Требования

- MySQL 8.0+ (используются `JSON_TABLE`, оконные функции и `DROP COLUMN IF EXISTS`)
- Резервная копия базы перед запуском
- Запуск строго по порядку файлов

## Порядок и этапы миграции

### [000_create_migration_history.sql](000_create_migration_history.sql)

Создает таблицу `migration_history` (если она отсутствует) и добавляет в нее запись о самой миграции `000_create_migration_history.sql`.

Этот шаг фиксирует базовую (исходную) версию схемы БД для последующих миграций.

### [001_create_basic_tables.sql](001_create_basic_tables.sql)

Создает базовые таблицы, если они отсутствуют:
- `anime`
- `character`
- `character_anime`
- `film`
- `season`
- `track`

### [002_create_anime_previews.sql](002_create_anime_previews.sql)

Создает таблицу `anime_previews`:
- связь с `anime` через `anime_id`
- поля `season`, `image`, `colors`
- каскадное удаление по внешнему ключу

### [003_create_genres_and_themes.sql](003_create_genres_and_themes.sql)

Создает справочники:
- `genres`
- `themes`

Оба справочника содержат уникальные названия.

### [004_create_anime_genres_and_themes.sql](004_create_anime_genres_and_themes.sql)

Создает таблицы связей многие-ко-многим:
- `anime_genres` между `anime` и `genres`
- `anime_themes` между `anime` и `themes`

### [005_add_index_to_season.sql](005_add_index_to_season.sql)

Добавляет в таблицу `season` поле `watched_index` и заполняет его:
- индекс рассчитывается по первой дате просмотра из JSON-поля `watched_date`
- нумерация единая для `season` и `film` (даты сравниваются между двумя таблицами)
- порядок вычисляется через `ROW_NUMBER()`

### [006_add_index_to_film.sql](006_add_index_to_film.sql)

Добавляет в таблицу `film` поле `watched_index` и заполняет его:
- индекс рассчитывается по первой дате просмотра из JSON-поля `watched_date`
- нумерация единая для `season` и `film` (даты сравниваются между двумя таблицами)
- порядок вычисляется через `ROW_NUMBER()`

### [007_add_created_at_to_anime.sql](007_add_created_at_to_anime.sql)

Добавляет в таблицу `anime` поле `created_at` и пытается восстановить дату создания:
- сначала берется первая дата просмотра из 1 сезона (`season`)
- если ее нет, берется первая дата просмотра из `film`
- если обе недоступны, остается `CURRENT_TIMESTAMP`

### [008_migrate_genres_and_themes.sql](008_migrate_genres_and_themes.sql)

Переносит жанры и темы из `anime.details` (JSON) в нормализованные таблицы:
- создает временные словари соответствий ключ -> отображаемое имя
- заполняет справочники
- заполняет таблицы связей для жанров и тем
- поддерживает повторный запуск через `INSERT IGNORE`

### [009_migrate_preview_images.sql](009_migrate_preview_images.sql)

Переносит превью из `anime.preview_images` (JSON-массив) в `anime_previews`:
- использует `JSON_TABLE` для распаковки
- оборачивает перенос в транзакцию
- фиксирует выполнение в `migration_history`
- содержит защиту от повторной вставки дублей

### [010_drop_old_json_fields.sql](010_drop_old_json_fields.sql)

Финальная очистка после переноса:
- удаляет `details.genres` и `details.themes`
- при пустом `details` заменяет его на `NULL`
- удаляет колонку `anime.preview_images`
- удаляет legacy-колонку `anime.details`

### [011_create_watch_tables.sql](011_create_watch_tables.sql)

Создает таблицы для нормализованного хранения просмотров сезонов и озвучек:
- `watch_sessions` (привязка к `season`, поле `watch_iteration` для номера просмотра: `0` — первый, `1+` — пересмотры)
- `watch_segments` (диапазоны серий и дата просмотра внутри сессии)
- `voice_actings` (справочник ключей озвучек)
- `watch_session_voice_acting` (связь сессии и озвучки)

### [012_migrate_watch_data_from_season.sql](012_migrate_watch_data_from_season.sql)

Переносит данные из JSON-полей `season.watched_date` и `season.voice_acting` в новые таблицы:
- создает сессии просмотров по верхнему уровню массива `watched_date`
- переносит сегменты (`from`, `to`, `date`) в `watch_segments`
- сопоставляет озвучку по индексу сессии
- заполняет `voice_actings` ключами из словаря `voiceActing`

### [013_drop_legacy_season_watch_fields.sql](013_drop_legacy_season_watch_fields.sql)

Удаляет legacy-поля сезона после успешного переноса просмотров в `watch_*` таблицы:
- `season.watched_date`
- `season.voice_acting`

### [014_create_localization_tables.sql](014_create_localization_tables.sql)

Создает таблицы локализаций для справочников:
- `genres_localization`
- `themes_localization`
- `voice_actings_localization`

Каждая таблица содержит:
- ссылку на базовый справочник по внешнему ключу
- поле `local` (например, `ru`)
- локализованное имя `name`
- уникальность пары (сущность, локаль)

### [015_seed_ru_localizations.sql](015_seed_ru_localizations.sql)

Заполняет таблицы локализаций русскими значениями из словарей:
- жанры -> `genres_localization`
- темы -> `themes_localization`
- озвучки -> `voice_actings_localization`

Особенности:
- временные словари создаются во временных таблицах
- используется `INSERT IGNORE` для безопасного повторного запуска

### [016_rename_column_in_anime.sql](016_rename_column_in_anime.sql)

Переименовывает колонку в таблице `anime`:
- `anime_index` -> `added_index`

Миграция выполнена в идемпотентном виде:
- переименование выполняется только если `anime_index` существует
- и `added_index` еще не создана

### [017_add_episode_duration_to_season.sql](017_add_episode_duration_to_season.sql)

Добавляет колонку `episode_duration` в таблицу `season`:
- тип: `INT`
- разрешены `NULL`
- значение по умолчанию: `24`

Заполняет значение для существующих записей:
- для `season.status = 'announcement'` устанавливается `NULL`
- для остальных записей устанавливается `24`

### [018_add_film_id_to_watch_sessions.sql](018_add_film_id_to_watch_sessions.sql)

Расширяет таблицу `watch_sessions` для хранения сессий просмотров фильмов:
- добавляет колонку `film_id` (nullable, `DEFAULT NULL`)
- меняет `season_id` на nullable, `DEFAULT NULL`
- добавляет внешний ключ `watch_sessions.film_id -> film.film_id` с `ON DELETE CASCADE`
- добавляет ограничение `CHECK`, что хотя бы одно из полей `season_id` или `film_id` должно быть заполнено

### [019_migrate_watch_data_from_film.sql](019_migrate_watch_data_from_film.sql)

Переносит данные из JSON-полей `film.watched_date` и `film.voice_acting` в новые таблицы:
- создает сессии просмотров по верхнему уровню массива `watched_date`
- переносит даты просмотров в `watch_segments` (для фильмов всегда `from = 1`, `to = 1`)
- сопоставляет озвучку по индексу сессии
- заполняет `voice_actings` ключами из словаря `voiceActing`

### [020_drop_legacy_film_watch_fields.sql](020_drop_legacy_film_watch_fields.sql)

Удаляет legacy-поля фильма после успешного переноса просмотров в `watch_*` таблицы:
- `film.watched_date`
- `film.voice_acting`

### [021_add_track_author_to_track.sql](021_add_track_author_to_track.sql)

Добавляет колонку `track_author` в таблицу `track`:
- тип: `VARCHAR(255)`
- разрешены `NULL`
- значение по умолчанию: `NULL`

### [022_split_track_name_into_author.sql](022_split_track_name_into_author.sql)

Отделяет автора из названия трека в таблице `track`:
- если в `track_name` есть ` — `, то все до него считается автором и переносится в `track_author`, а все после — в `track_name`
- если нет, то автор остается `NULL`

## Рекомендованный сценарий запуска

1. Сделать бэкап базы.
2. Запустить миграции по порядку: `000` -> `022`. Это можно сделать через команду:

   - Локально:
   ```bash
   npm run migrate
   ```

   - Через Docker:
   ```bash
   docker compose exec app npm run migrate
   ```

   - Через интерфейс:
   1. Перейти в `http://localhost:{APP_PORT}` (заменить `{APP_PORT}` на порт из `.env` или `3000`, если переменная не задана).
   2. Открыть модальное окно администрирования, вкладка "База данных".

   При таких запусках все миграции будут выполнены в правильном порядке автоматически.

3. Проверить, что новые таблицы заполнены корректно.

## Проверки после миграции

- Есть записи в `anime_previews`.
- Есть записи в таблицах связей жанров и тем.
- Колонка `anime.preview_images` удалена.
- Колонка `anime.details` удалена.
- Есть записи в `watch_sessions`, `watch_segments` и `watch_session_voice_acting`.
- В `watch_sessions.watch_iteration` для каждого сезона нумерация идет с `0`.
- В таблице `season` удалены legacy-колонки `watched_date` и `voice_acting`.
- Есть записи в `genres_localization`, `themes_localization`, `voice_actings_localization`.
- В таблице `anime` отсутствует `anime_index` и присутствует `added_index`.
- В таблице `season` присутствует `episode_duration` (nullable, `DEFAULT 24`).
- Для `season.status = 'announcement'` в `episode_duration` хранится `NULL`, для остальных — `24`.
- В таблице `watch_sessions` присутствует `film_id` (nullable, `DEFAULT NULL`).
- В таблице `watch_sessions` `season_id` имеет `DEFAULT NULL`.
- Для каждой записи `watch_sessions` заполнено хотя бы одно поле: `season_id` или `film_id`.
- Есть записи с `watch_sessions.film_id IS NOT NULL`, перенесенные из `film.watched_date`.
- Для записей фильмов в `watch_segments` значения `episode_from` и `episode_to` равны `1`.
- В таблице `film` удалены legacy-колонки `watched_date` и `voice_acting`.
- В таблице `track` есть колонка `track_author`.
