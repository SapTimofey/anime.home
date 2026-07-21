class AnimeLibrary {
	constructor() {
		this.list = [];
		this.mapById = new Map();
	}

	add(anime, id) {
		this.list.push(anime);
		if (id !== undefined) {
			this.mapById.set(id, anime);
		}
	}

	getById(id) {
		return this.mapById.get(id);
	}

	/**
     * Получает все числовые идентификаторы аниме из библиотеки
     * @returns {number[]} Массив числовых ID
     */
	getAllId() {
    	return Array.from(this.mapById.keys()).map(key => Number(key));
	}

	getLastWatchedAnime() {
		let lastWatched = {
			anime: null,
			title: '',
			date: new Date(0)
		};

		this.list.forEach(anime => {
			// Проверка сезонов
			anime.seasons.forEach(season => {
				const allEntries = season.watched_date?.flat() || [];
				allEntries.forEach(entry => {
					const date = new Date(entry.date);
					if (date > lastWatched.date) {
						lastWatched = {
							anime,
							title: `${anime.title}: ${season.season_number}${season.season_name ? ` "${season.season_name}"` : ""} [${entry.from}–${entry.to}]`,
							date
						};
					}
				});
			});

			// Проверка фильмов
			anime.films.forEach(film => {
				const date = new Date(film.watched_date);
				if (date > lastWatched.date) {
					lastWatched = {
						anime,
						title: `${anime.title}: Полнометражный фильм "${film.title}"`,
						date
					};
				}
			});
		});

		return lastWatched.anime ? lastWatched : null;
	}
}
