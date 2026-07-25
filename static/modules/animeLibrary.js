const SERIES_DURATION_MINUTES = 24;
const FILM_DURATION_MINUTES = 90;

function getEpisodeDurationMinutes(season) {
	const parsed = Number(season?.episode_duration);
	return Number.isFinite(parsed) && parsed > 0 ? parsed : SERIES_DURATION_MINUTES;
}

function formatMinutes(minutes) {
	const hours = Math.floor(minutes / 60);
	const remainingMinutes = minutes % 60;
	const parts = [];

	if (hours > 0) parts.push(`${hours} ч`);
	if (remainingMinutes > 0 || parts.length === 0) parts.push(`${remainingMinutes} мин`);

	return parts.join(' ');
}

function getDateParts(value) {
	if (!value) return null;

	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return null;

	return {
		date,
		year: String(date.getFullYear()),
		month: String(date.getMonth() + 1).padStart(2, '0'),
		day: String(date.getDate()).padStart(2, '0'),
		label: `${String(date.getDate()).padStart(2, '0')}.${String(date.getMonth() + 1).padStart(2, '0')}.${date.getFullYear()}`
	};
}

function formatRuDate(value) {
	const parts = getDateParts(value);
	if (!parts) return 'неизвестно';

	return parts.date.toLocaleDateString('ru-RU', {
		year: 'numeric',
		month: '2-digit',
		day: '2-digit'
	});
}

function getMostFrequentKey(entries) {
	let topKey = '—';
	let topValue = -1;

	Object.entries(entries).forEach(([key, value]) => {
		if (value > topValue) {
			topKey = key;
			topValue = value;
		}
	});

	return topKey;
}

function ensureTooltipBucket(buckets, index, title) {
	if (!buckets[index].has(title)) {
		buckets[index].set(title, {
			title,
			seasons: [],
			films: []
		});
	}

	return buckets[index].get(title);
}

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

	set(anime, id) {
		if (id !== undefined && this.mapById.has(id)) {
			this.mapById.set(id, anime);
		}
	}

	delete(id) {
		const anime = this.mapById.get(id);
		if (!anime) return;

		this.list = this.list.filter(a => a !== anime);
		this.mapById.delete(id);
	}

	getById(id) {
		return this.mapById.get(id);
	}

	getNextIndex() {
		return this.list.length > 0 ? Math.max(...this.list.map(anime => anime.added_index || 0)) + 1 : 0;
	}

	getIndexById(id) {
		const anime = this.mapById.get(id);
		if (!anime) return -1;
		return anime.added_index;
	}

	getLastWatchedIndex({ excludeAnimeId = null } = {}) {
		let lastIndex = 0;

		this.list.forEach((anime) => {
			if (excludeAnimeId !== null && Number(anime?.anime_id) === Number(excludeAnimeId)) {
				return;
			}

			[...(anime?.seasons || []), ...(anime?.films || [])].forEach((item) => {
				const watchedIndex = Number(item?.watched_index);
				if (Number.isFinite(watchedIndex)) {
					lastIndex = Math.max(lastIndex, watchedIndex);
				}
			});
		});

		return lastIndex;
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
			animeId : null,
			title: '',
			date: new Date(0)
		};

		this.list.forEach(anime => {
			anime.seasons.forEach(season => {
				season.getWatchedIntervals().forEach(entry => {
					const date = new Date(entry.date);
					if (date >= lastWatched.date) {
						lastWatched = {
							anime,
							animeId: anime.anime_id,
							title: `${anime.title}: ${season.season_number}${season.season_name ? ` "${season.season_name}"` : ""} [${entry.from}–${entry.to}]`,
							date
						};
					}
				});
			});

			anime.films.forEach(film => {
				film.getWatchEntries().forEach(entry => {
					const date = new Date(entry.date);
					if (date > lastWatched.date) {
						lastWatched = {
							anime,
							animeId: anime.anime_id,
							title: `${anime.title}: Полнометражный фильм "${film.title}"`,
							date
						};
					}
				});
			});
		});

		return lastWatched.anime ? lastWatched : null;
	}

	getTotalSeriesCount() {
		let totalSeriesCount = 0;
		this.list.forEach(anime => {
			anime.seasons.forEach(season => {
				if (season.status === 'released') {
					totalSeriesCount += season.episode_count || 0;
				}
			});
		});
		return totalSeriesCount;
	}

	getTotalFilmsCount() {
		let totalFilmsCount = 0;
		this.list.forEach(anime => {
			totalFilmsCount += anime.films.length;
		});
		return totalFilmsCount;
	}

	/**
	 * Получает общее время просмотра в минутах
	 * @returns {number} Общее время просмотра в минутах
	 */
	getTotalWatchTime() {
		let totalSeriesTimeMinutes = 0;
		let totalFilmsCount = 0;
		this.list.forEach(anime => {
			anime.seasons.forEach(season => {
				totalSeriesTimeMinutes += season.getWatchedEpisodesCount() * getEpisodeDurationMinutes(season);
			});
			totalFilmsCount += anime.films.length;
		});
		const filmsTimeMinutes = totalFilmsCount * FILM_DURATION_MINUTES;
		const totalMinutes = totalSeriesTimeMinutes + filmsTimeMinutes;
		return totalMinutes;
	}

	/**
	 * Получает общее время просмотра в формате "X ч Y мин"
	 * @returns {string} Форматированное время просмотра
	 */
	getTotalWatchTimeFormatted() {
		return formatMinutes(this.getTotalWatchTime());
	}

	calculateAiredEpisodes(startDate, totalEpisodes) {
		if (!startDate) return 0;

		const start = new Date(startDate);
		const now = new Date();
		const diffDays = Math.floor((now - start) / (1000 * 60 * 60 * 24));
		const aired = Math.floor(diffDays / 7) + 1;

		return totalEpisodes !== '?' ? Math.min(aired, totalEpisodes) : aired;
	}

	getGeneralStatistics() {
		const yearCount = {};
		const genreCount = {};
		const themeCount = {};
		const voiceActingCount = {};
		const ongoingSeasons = [];
		const announcementSeasons = [];
		const typesCount = {
			'TV': 0,
			'OVA': 0,
			'ONA': 0,
			'Film': 0,
			'Special': 0,
		};

		this.list.forEach(anime => {
			anime.seasons.forEach(season => {
				season.getWatchedIntervals().forEach(interval => {
					const dateParts = getDateParts(interval.date);
					if (dateParts) {
						yearCount[dateParts.year] = (yearCount[dateParts.year] || 0) + 1;
					}
				});

				if (!season.announcement_date) return;

				const isOngoing = season.status === 'ongoing';
				const seasonInfo = {
					animeTitle: anime.title,
					seasonTitle: season.season_number,
					episodes: season.episode_count || '?',
					airedEpisodes: isOngoing ? this.calculateAiredEpisodes(season.announcement_date, season.episode_count || '?') : null,
					startDate: isOngoing ? formatRuDate(season.announcement_date) : season.announcement_date,
				};

				if (isOngoing) {
					ongoingSeasons.push(seasonInfo);
				} else if (season.status === 'announcement') {
					announcementSeasons.push(seasonInfo);
				}
			});

			anime.films.forEach(film => {
				film.getWatchEntries().forEach(entry => {
					const dateParts = getDateParts(entry.date);
					if (dateParts) {
						yearCount[dateParts.year] = (yearCount[dateParts.year] || 0) + 1;
					}
				});
			});

			anime.getGenres().forEach(genre => {
				genreCount[genre] = (genreCount[genre] || 0) + 1;
			});

			anime.getThemes().forEach(theme => {
				themeCount[theme] = (themeCount[theme] || 0) + 1;
			});

			anime.getVoiceActing().forEach(va => {
				voiceActingCount[va] = (voiceActingCount[va] || 0) + 1;
			});

			anime.getTypes().forEach(type => {
				typesCount[type] = (typesCount[type] || 0) + 1;
			});

		});

		return {
			totalAnime: this.getWatchedAnimeCount(),
			totalSeries: this.getTotalSeriesCount(),
			totalFilms: this.getTotalFilmsCount(),
			totalWatchTimeFormatted: this.getTotalWatchTimeFormatted(),
			busiestYear: getMostFrequentKey(yearCount),
			favoriteGenre: getMostFrequentKey(genreCount),
			favoriteTheme: getMostFrequentKey(themeCount),
			favoriteVoiceActing: getMostFrequentKey(voiceActingCount),
			typesCount: typesCount,
			ongoingTop: ongoingSeasons
				.filter(season => !Number.isNaN(season.airedEpisodes))
				.sort((a, b) => b.airedEpisodes - a.airedEpisodes)
				.slice(0, 3),
			announcementTop: announcementSeasons
				.filter(season => season.startDate)
				.sort((a, b) => new Date(a.startDate) - new Date(b.startDate))
				.slice(0, 3)
		};
	}

	getGenreStatistics(genreLabels) {
		const values = new Array(genreLabels.length).fill(0);
		const items = new Array(genreLabels.length).fill(null).map(() => new Set());

		this.list.forEach(anime => {
			anime.getGenres().forEach(genre => {
				const index = genreLabels.indexOf(genre);
				if (index === -1) return;

				values[index] += 1;
				items[index].add(anime.title);
			});
		});

		return {
			values,
			items: items.map(titles => Array.from(titles)),
			headers: items.map(titles => ({
				summary: this.list.length ? `${((titles.size / this.list.length) * 100).toFixed(1)}%` : '0.0%'
			}))
		};
	}

	getThemeStatistics(themeLabels) {
		const values = new Array(themeLabels.length).fill(0);
		const items = new Array(themeLabels.length).fill(null).map(() => new Set());

		this.list.forEach(anime => {
			anime.getThemes().forEach(theme => {
				const index = themeLabels.indexOf(theme);
				if (index === -1) return;

				values[index] += 1;
				items[index].add(anime.title);
			});
		});

		return {
			values,
			items: items.map(titles => Array.from(titles)),
			headers: items.map((titles, index) => ({
				summary: this.list.length ? `${((values[index] / this.list.length) * 100).toFixed(1)}%` : '0.0%'
			}))
		};
	}

	getRatingStatistics(type = 'all') {
		const ratings = Array.from({ length: 10 }, (_, index) => index + 1);
		const values = new Array(ratings.length).fill(0);
		const items = new Array(ratings.length).fill(null).map(() => new Set());

		this.list.forEach(anime => {
			anime.seasons.filter(season => season.type === type || type === 'all').forEach(season => {
				if (season.rating === 0) return;

				const index = ratings.indexOf(season.rating);
				if (index === -1) return;

				values[index] += 1;
				items[index].add(anime.title);
			});

			if (type === 'all' || type === 'Film') {
				anime.films.forEach(film => {
					if (film.rating === 0) return;

					const index = ratings.indexOf(film.rating);
					if (index === -1) return;

					values[index] += 1;
					items[index].add(anime.title);
				});
			}
		});

		return {
			ratings,
			values,
			items: items.map(titles => Array.from(titles)),
			headers: items.map((titles, index) => ({
				summary: this.list.length ? `${((values[index] / this.list.length) * 100).toFixed(1)}%` : '0.0%'
			}))
		};
	}

	getVoiceActingStatistics(voiceActingKeys) {
		const values = new Array(voiceActingKeys.length).fill(0);

		this.list.forEach(anime => {
			anime.seasons.forEach(season => {
				season.getVoiceActing().forEach(item => {
					const index = voiceActingKeys.indexOf(item);
					if (index !== -1) values[index] += 1;
				});
			});

			anime.films.forEach(film => {
				film.getVoiceActing().forEach(item => {
					const index = voiceActingKeys.indexOf(item);
					if (index !== -1) values[index] += 1;
				});
			});
		});

		return values;
	}

	getWatchedStatistics(selectedYear, selectedMonth = '') {
		if (!selectedYear) return null;

		const labels = [];
		const displayLabels = [];
		const dataSeries = [];
		const dataSeriesMinutes = [];
		const dataFilms = [];
		const tooltipBuckets = [];

		if (selectedMonth) {
			const daysInMonth = new Date(Number(selectedYear), Number(selectedMonth), 0).getDate();
			for (let day = 1; day <= daysInMonth; day += 1) {
				const dayLabel = String(day).padStart(2, '0');
				labels.push(`${dayLabel}.${selectedMonth}.${selectedYear}`);
				displayLabels.push(`${dayLabel}.${selectedMonth}`);
				dataSeries.push(0);
				dataSeriesMinutes.push(0);
				dataFilms.push(0);
				tooltipBuckets.push(new Map());
			}
		} else {
			for (let month = 1; month <= 12; month += 1) {
				labels.push(`${String(month).padStart(2, '0')}.${selectedYear}`);
				dataSeries.push(0);
				dataSeriesMinutes.push(0);
				dataFilms.push(0);
				tooltipBuckets.push(new Map());
			}
		}

		this.list.forEach(anime => {
			anime.seasons.forEach(season => {
				if (season.status !== 'released' && season.status !== 'ongoing') return;
				const seasonEpisodeDuration = getEpisodeDurationMinutes(season);

				season.getWatchedIntervals().forEach(interval => {
					const dateParts = getDateParts(interval.date);
					if (!dateParts || dateParts.year !== selectedYear) return;
					if (selectedMonth && dateParts.month !== selectedMonth) return;

					const label = selectedMonth ? dateParts.label : `${dateParts.month}.${dateParts.year}`;
					const index = labels.indexOf(label);
					if (index === -1) return;

					dataSeries[index] += interval.episodes;
					dataSeriesMinutes[index] += interval.episodes * seasonEpisodeDuration;
					const bucket = ensureTooltipBucket(tooltipBuckets, index, anime.title);
					bucket.seasons.push({
						seasonNumber: season.season_number,
						seasonName: season.season_name,
						from: interval.from,
						to: interval.to,
						episodes: interval.episodes,
						repeatIndex: interval.repeatIndex
					});
				});
			});

			anime.films.forEach(film => {
				film.getWatchEntries().forEach(entry => {
					const dateParts = getDateParts(entry.date);
					if (!dateParts || dateParts.year !== selectedYear) return;
					if (selectedMonth && dateParts.month !== selectedMonth) return;

					const label = selectedMonth ? dateParts.label : `${dateParts.month}.${dateParts.year}`;
					const index = labels.indexOf(label);
					if (index === -1) return;

					dataFilms[index] += 1;
					const bucket = ensureTooltipBucket(tooltipBuckets, index, anime.title);
					bucket.films.push({
						title: film.title,
						repeatIndex: entry.repeatIndex
					});
				});
			});
		});

		const tooltipEntries = tooltipBuckets.map(bucket => Array.from(bucket.values()));
		const tooltipHeaders = tooltipEntries.map((entries, index) => ({
			animeCount: entries.length,
			time: formatMinutes(dataSeriesMinutes[index] + dataFilms[index] * FILM_DURATION_MINUTES)
		}));

		const totals = !selectedMonth ? {
			animeCount: tooltipEntries.reduce((total, entries) => total + entries.length, 0),
			seriesCount: dataSeries.reduce((total, value) => total + value, 0),
			filmsCount: dataFilms.reduce((total, value) => total + value, 0)
		} : null;

		if (totals) {
			totals.time = formatMinutes(
				dataSeriesMinutes.reduce((total, value) => total + value, 0) + totals.filmsCount * FILM_DURATION_MINUTES
			);
		}

		return {
			labels,
			displayLabels,
			dataSeries,
			dataFilms,
			tooltipEntries,
			tooltipHeaders,
			totals
		};
	}

	getWatchComparisonStatistics(selectedYear, selectedMonth = '') {
		if (!selectedYear) return null;

		const previousYear = String(Number(selectedYear) - 1);
		const periodAYear = selectedYear;
		const periodAMonth = selectedMonth;
		const periodBYear = selectedMonth
			? (selectedMonth === '01' ? previousYear : selectedYear)
			: previousYear;
		const periodBMonth = selectedMonth
			? (selectedMonth === '01' ? '12' : String(Number(selectedMonth) - 1).padStart(2, '0'))
			: '';

		const pointsCount = selectedMonth
			? new Date(Number(periodAYear), Number(periodAMonth), 0).getDate()
			: 12;
		const daysInPeriodB = selectedMonth
			? new Date(Number(periodBYear), Number(periodBMonth), 0).getDate()
			: 0;

		const currentEpisodes = new Array(pointsCount).fill(0);
		const currentSeriesMinutes = new Array(pointsCount).fill(0);
		const currentFilms = new Array(pointsCount).fill(0);
		const previousEpisodes = new Array(pointsCount).fill(0);
		const previousSeriesMinutes = new Array(pointsCount).fill(0);
		const previousFilms = new Array(pointsCount).fill(0);
		const currentAnimeByPoint = new Array(pointsCount).fill(null).map(() => new Set());
		const previousAnimeByPoint = new Array(pointsCount).fill(null).map(() => new Set());
		const currentAnimeAll = new Set();
		const previousAnimeAll = new Set();

		this.list.forEach(anime => {
			anime.seasons.forEach(season => {
				if (season.status !== 'released' && season.status !== 'ongoing') return;
				const seasonEpisodeDuration = getEpisodeDurationMinutes(season);

				season.getWatchedIntervals().forEach(interval => {
					const dateParts = getDateParts(interval.date);
					if (!dateParts) return;

					const index = selectedMonth ? Number(dateParts.day) - 1 : Number(dateParts.month) - 1;
					if (index < 0 || index >= pointsCount) return;

					if (!selectedMonth) {
						if (dateParts.year === selectedYear) {
							currentEpisodes[index] += interval.episodes;
							currentSeriesMinutes[index] += interval.episodes * seasonEpisodeDuration;
							currentAnimeByPoint[index].add(anime.title);
							currentAnimeAll.add(anime.title);
						} else if (dateParts.year === previousYear) {
							previousEpisodes[index] += interval.episodes;
							previousSeriesMinutes[index] += interval.episodes * seasonEpisodeDuration;
							previousAnimeByPoint[index].add(anime.title);
							previousAnimeAll.add(anime.title);
						}
						return;
					}

					if (dateParts.year === periodAYear && dateParts.month === periodAMonth) {
						currentEpisodes[index] += interval.episodes;
						currentSeriesMinutes[index] += interval.episodes * seasonEpisodeDuration;
						currentAnimeByPoint[index].add(anime.title);
						currentAnimeAll.add(anime.title);
					} else if (dateParts.year === periodBYear && dateParts.month === periodBMonth) {
						if (index >= daysInPeriodB) return;
						previousEpisodes[index] += interval.episodes;
						previousSeriesMinutes[index] += interval.episodes * seasonEpisodeDuration;
						previousAnimeByPoint[index].add(anime.title);
						previousAnimeAll.add(anime.title);
					}
				});
			});

			anime.films.forEach(film => {
				film.getWatchEntries().forEach(entry => {
					const dateParts = getDateParts(entry.date);
					if (!dateParts) return;

					const index = selectedMonth ? Number(dateParts.day) - 1 : Number(dateParts.month) - 1;
					if (index < 0 || index >= pointsCount) return;

					if (!selectedMonth) {
						if (dateParts.year === selectedYear) {
							currentFilms[index] += 1;
							currentAnimeByPoint[index].add(anime.title);
							currentAnimeAll.add(anime.title);
						} else if (dateParts.year === previousYear) {
							previousFilms[index] += 1;
							previousAnimeByPoint[index].add(anime.title);
							previousAnimeAll.add(anime.title);
						}
						return;
					}

					if (dateParts.year === periodAYear && dateParts.month === periodAMonth) {
						currentFilms[index] += 1;
						currentAnimeByPoint[index].add(anime.title);
						currentAnimeAll.add(anime.title);
					} else if (dateParts.year === periodBYear && dateParts.month === periodBMonth) {
						if (index >= daysInPeriodB) return;
						previousFilms[index] += 1;
						previousAnimeByPoint[index].add(anime.title);
						previousAnimeAll.add(anime.title);
					}
				});
			});
		});

		const metricsA = this.buildComparisonMetrics(currentEpisodes, currentSeriesMinutes, currentFilms, currentAnimeAll);
		const metricsB = this.buildComparisonMetrics(previousEpisodes, previousSeriesMinutes, previousFilms, previousAnimeAll);
		const points = currentEpisodes.map((episodes, index) => ({
			metricsA: {
				episodes,
				films: currentFilms[index],
				animeCount: currentAnimeByPoint[index].size,
				timeMinutes: currentSeriesMinutes[index] + currentFilms[index] * FILM_DURATION_MINUTES
			},
			metricsB: {
				episodes: previousEpisodes[index],
				films: previousFilms[index],
				animeCount: previousAnimeByPoint[index].size,
				timeMinutes: previousSeriesMinutes[index] + previousFilms[index] * FILM_DURATION_MINUTES
			}
		}));

		const totalsA = currentEpisodes.map((episodes, index) => episodes + currentFilms[index]);
		const totalsB = previousEpisodes.map((episodes, index) => episodes + previousFilms[index]);

		if (selectedMonth && daysInPeriodB > 0 && daysInPeriodB < pointsCount) {
			for (let index = daysInPeriodB; index < pointsCount; index += 1) {
				totalsB[index] = null;
			}
		}

		return {
			periodAYear,
			periodAMonth,
			periodBYear,
			periodBMonth,
			pointsCount,
			daysInPeriodB,
			metricsA,
			metricsB,
			points,
			totalsA,
			totalsB
		};
	}

	buildComparisonMetrics(episodes, seriesMinutes, films, animeTitles) {
		const totalEpisodes = episodes.reduce((sum, value) => sum + value, 0);
		const totalFilms = films.reduce((sum, value) => sum + value, 0);
		const totalSeriesMinutes = seriesMinutes.reduce((sum, value) => sum + value, 0);

		return {
			episodes: totalEpisodes,
			films: totalFilms,
			animeCount: animeTitles.size,
			timeMinutes: totalSeriesMinutes + totalFilms * FILM_DURATION_MINUTES
		};
	}

	getTracksStatistics() {
		let totalTrackCount = 0;
		let opCount = 0;
		let edCount = 0;

		const animeTracks = this.list
			.slice()
			.reverse()
			.map(anime => {
				const seasons = anime.getTracks().reduce((accumulator, item) => {
					const key = `${item.season_number}:::${item.season_name}`;
					if (!accumulator.has(key)) {
						accumulator.set(key, {
							seasonNumber: item.season_number,
							seasonName: item.season_name,
							tracks: []
						});
					}

					accumulator.get(key).tracks.push(item.track);
					totalTrackCount += 1;
					if (item.track.track_type === 'Opening') {
						opCount += 1;
					} else {
						edCount += 1;
					}

					return accumulator;
				}, new Map());

				return {
					title: anime.title,
					seasons: Array.from(seasons.values())
				};
			})
			.filter(anime => anime.seasons.some(season => season.tracks.length > 0));

		return {
			totalTrackCount,
			opCount,
			edCount,
			animeTracks
		};
	}

	getTotalAnimeCount() {
		return this.list.length;
	}

	getWatchedAnimeCount() {
		return this.list.filter(anime => anime.watched_index !== null).length;
	}
}

export const anime_library = new AnimeLibrary();
