# Структура данных для класса `AnimeData`

Документ описывает фактический формат входного объекта, который передается в `new AnimeData(...)` из файла `static/modules/animeData.js`.

---

## Корневой объект `AnimeDataPayload`

| Поле | Тип | Обязательное | Значение по умолчанию в классе | Описание |
|---|---|---|---|---|
| `added_index` | `number` | Нет | Нормализуется из `added_index ?? index`, иначе `0` | Позиция аниме в списке (фактически сохраняется как `this.added_index`) |
| `index` | `number` | Нет | Используется как fallback для `added_index` | Устаревший alias для индекса |
| `anime_id` | `number` | Да | - | Уникальный ID аниме |
| `title` | `string` | Да | - | Название аниме |
| `original_title` | `string` | Нет | `''` | Оригинальное название |
| `anime_url` | `string` | Нет | `''` | Ссылка на страницу аниме |
| `created_at` | `string \| null` | Нет | `null` | Дата создания записи |
| `anime_previews` | `Array<AnimePreviewInput>` | Нет | `[]` | Превью по сезонам |
| `seasons` | `Array<SeasonInput>` | Нет | `[]` | Сезоны аниме |
| `films` | `Array<FilmInput>` | Нет | `[]` | Связанные фильмы |
| `details` | `DetailsInput` | Нет | `{}` | Жанры и темы |
| `characters` | `Record<number \| string, Array<CharacterInput>>` | Нет | `{}` | Персонажи по ключу `anime_id` |

---

## Вложенные структуры

### `AnimePreviewInput`

| Поле | Тип | Обязательное | Значение по умолчанию в классе | Описание |
|---|---|---|---|---|
| `color` | `string \| Array<string>` | Нет | `''` -> `[]` | Один цвет или массив цветов (HEX) |
| `colors` | `Array<string> \| null` | Нет | `null` | Приоритетный alias для `color`, если передан |
| `image` | `string` | Да | - | Путь или URL к постеру |
| `season` | `string` | Да | - | Подпись сезона для превью |

### `SeasonInput`

| Поле | Тип | Обязательное | Значение по умолчанию в классе | Описание |
|---|---|---|---|---|
| `status` | `'released' \| 'ongoing' \| 'announcement' \| string` | Да | - | Статус сезона |
| `announcement_date` | `string` | Нет | `''` | Дата анонса/старта |
| `season_number` | `string` | Да | - | Номер сезона (например, `1 сезон`) |
| `season_name` | `string` | Нет | `''` | Название сезона |
| `episode_count` | `number` | Нет | `0` | Количество эпизодов |
| `episode_duration` | `number \| null` | Нет | `null` | Длительность серии в минутах; приводится к числу и валидируется (> 0) |
| `watched_date` | `Array<Array<WatchedDateInput>>` | Нет | `[]` | История просмотров группами |
| `voice_acting` | `Array<string \| null>` | Нет | `[]` | Озвучки |
| `type` | `'TV' \| 'OVA' \| 'ONA' \| 'Special' \| string` | Нет | `'TV'` | Тип релиза |
| `studio` | `string` | Нет | `''` | Студия |
| `rating` | `number` | Нет | `0` | Рейтинг от 0 до 10 |
| `watched_index` | `number \| null` | Нет | `null` | Индекс последнего/минимального просмотра для сортировки |
| `tracks` | `Array<TrackInput>` | Нет | `[]` | Opening/Ending |

### `WatchedDateInput`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `from` | `number` | Да | Начальный эпизод диапазона |
| `to` | `number` | Да | Конечный эпизод диапазона |
| `date` | `string` | Да | Дата просмотра (обычно ISO 8601) |

### `TrackInput`

| Поле | Тип | Обязательное | Значение по умолчанию в классе | Описание |
|---|---|---|---|---|
| `track_type` | `'Opening' \| 'Ending' \| string` | Да | - | Тип трека |
| `track_number` | `number` | Да | - | Номер трека |
| `track_name` | `string` | Да | - | Название трека |
| `track_author` | `string \| null` | Нет | `null` | Автор/исполнитель трека |
| `track_url` | `string` | Нет | `''` | Ссылка на трек |

### `FilmInput`

| Поле | Тип | Обязательное | Значение по умолчанию в классе | Описание |
|---|---|---|---|---|
| `title` | `string` | Нет | `''` | Название фильма |
| `watched_date` | `Array<string>` | Нет | `[]` | Даты просмотра |
| `watched_index` | `number \| null` | Нет | `null` | Индекс просмотра для сортировки |
| `voice_acting` | `Array<string \| null>` | Нет | `[]` | Озвучки |
| `studio` | `string` | Нет | `''` | Студия |
| `rating` | `number` | Нет | `0` | Рейтинг от 0 до 10 |

### `DetailsInput`

| Поле | Тип | Обязательное | Значение по умолчанию в классе | Описание |
|---|---|---|---|---|
| `genres` | `Array<string> \| string` | Нет | `[]` | Жанры (строка будет превращена в массив из 1 элемента) |
| `themes` | `Array<string> \| string` | Нет | `[]` | Темы (строка будет превращена в массив из 1 элемента) |

### `CharacterInput`

| Поле | Тип | Обязательное | Значение по умолчанию в классе | Описание |
|---|---|---|---|---|
| `character_id` | `number` | Да | - | ID персонажа |
| `roles` | `Array<RoleInput>` | Нет | `[]` | Роли персонажа по сезонам/фильмам |

### `RoleInput`

| Поле | Тип | Обязательное | Описание |
|---|---|---|---|
| `season` | `string` | Да | Сезон/часть, где появляется персонаж |
| `role` | `'main' \| 'supporting' \| 'background' \| string` | Да | Тип роли |

---

## Пример корректного payload

```jsonc
{
  "added_index": 12,
  "anime_id": 217,
  "title": "Квартет из альтернативного мира",
  "original_title": "Isekai Quartet",
  "anime_url": "https://animego.online/217-kvartet-iz-alternativnogo-mira.html",
  "created_at": "2026-07-20T14:33:10.000Z",
  "anime_previews": [
    {
      "colors": ["#ef8b0e", "#474440", "#d6d2be", "#f8f7f4", "#998d81"],
      "image": "uploads/kvartet_iz_alternativnogo_mira_1_sezon_2025_05_22_15_04_07.jpg",
      "season": "1 сезон"
    },
    {
      "color": ["#3c2d2e", "#ece4d3", "#ecb93f", "#c2331f", "#89695a"],
      "image": "uploads/kvartet_iz_alternativnogo_mira_2_sezon_2025_05_22_15_04_07.jpg",
      "season": "2 сезон"
    }
  ],
  "seasons": [
    {
      "status": "released",
      "season_number": "1 сезон",
      "season_name": "",
      "episode_count": 12,
      "episode_duration": 24,
      "watched_index": 6,
      "watched_date": [
        [{ "from": 1, "to": 12, "date": "2024-08-28T00:00:00.000Z" }],
        [{ "from": 1, "to": 12, "date": "2025-05-14T00:00:00.000Z" }]
      ],
      "voice_acting": [null, "AniLibria"],
      "type": "TV",
      "studio": "",
      "rating": 10,
      "tracks": [
        {
          "track_type": "Opening",
          "track_number": 1,
          "track_name": "Isekai Quartet",
          "track_author": null,
          "track_url": ""
        }
      ]
    }
  ],
  "films": [
    {
      "title": "Другой мир",
      "watched_date": ["2024-08-28T00:00:00.000Z"],
      "watched_index": 7,
      "voice_acting": ["AniLibria"],
      "studio": "",
      "rating": 9
    }
  ],
  "details": {
    "genres": ["Комедия", "Фэнтези"],
    "themes": ["Исэкай", "Пародия"]
  },
  "characters": {
    "217": [
      {
        "character_id": 88572,
        "roles": [
          { "season": "TV: 1 сезон", "role": "main" },
          { "season": "Фильм: Другой мир", "role": "main" }
        ]
      },
      {
        "character_id": 88574,
        "roles": [
          { "season": "TV: 1 сезон", "role": "supporting" },
          { "season": "TV: 2 сезон", "role": "background" }
        ]
      }
    ]
  }
}
```

---

## Важные замечания по соответствию классу

1. `characters` должен быть объектом (`Record`), а не массивом.
2. В корневом объекте строго обязательны `anime_id` и `title`; индекс задается через `added_index` (или legacy `index`).
3. Класс сохраняет только `added_index`; поле `index` используется только как fallback на этапе инициализации.
4. Для `details.genres` и `details.themes` класс автоматически нормализует одиночную строку в массив.
5. Для `anime_previews` поддерживаются оба формата палитры: `colors` и `color`.