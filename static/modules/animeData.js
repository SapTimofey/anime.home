import { getVoiceActingHTML } from './constants.js';

export class AnimeData {
	constructor({
		added_index,
		index,
		anime_id,
		title,
		original_title = '',
		anime_url = '',
		created_at = null,
		anime_previews = [],
		seasons = [],
		films = [],
		details = {},
		characters = {},
	}) {
		const normalizedAddedIndex = Number(added_index ?? index);
		this.added_index = Number.isFinite(normalizedAddedIndex) ? normalizedAddedIndex : 0;
		this.anime_id = anime_id;
		this.title = title;
		this.original_title = original_title;
		this.anime_url = anime_url;
		this.created_at = created_at;
		this.anime_previews = anime_previews.map(preview => new AnimePreview(preview));
		this.seasons = seasons.map(season => new Season(season));
		this.films = films.map(film => new Film(film));
		this.watched_index = this.getMaxWatchedIndex();
		this.details = new Details(details);

		// characters: { anime_id: [Character, ...], ... }
		this.characters = {};
		for (const animeId in characters) {
			this.characters[animeId] = characters[animeId].map(char => new Character(char));
		}
	}

	getMaxWatchedIndex() {
		const watchedIndexes = [...this.seasons, ...this.films]
			.map(item => item.watched_index)
			.filter(value => value !== null && value !== undefined && value !== '')
			.map(value => Number(value))
			.filter(Number.isFinite);

		return watchedIndexes.length ? Math.max(...watchedIndexes) : null;
	}

	getTotalSeriesCount() {
	    return this.seasons.reduce((total, season) => {
	        return total + season.getSeriesCount();
	    }, 0);
	}

	getMiddleRating() {
		let sum = 0;
		let count = 0;

		this.seasons.forEach(season => {
			const rating = season.getRating();

			if (rating !== 0) {
				sum += rating;
				count += 1;
			}
		})
		this.films.forEach(film => {
			const rating = film.getRating();

			if (rating !== 0) {
				sum += rating;
				count += 1;
			}
		})
		return count ? Number((sum / count).toFixed(2)) : 0;
	}

	getTracksCount() {
		return this.seasons.reduce((total, season) => {
	        return total + season.getTrackCount();
	    }, 0);
	}

	getGenres() {
		return this.details.genres || [];
	}

	getThemes() {
		return this.details.themes || [];
	}

	getVoiceActing() {
		return [
			...this.seasons.flatMap(season => season.getVoiceActing()),
			...this.films.flatMap(film => film.getVoiceActing())
		].filter(va => va);
	}

	getTracks() {
		return this.seasons.flatMap(season => season.getTracks().map(track => ({
			season_number: season.season_number,
			season_name: season.season_name,
			track
		})));
	}

	getTypes() {
		return [
			...this.seasons.map(season => season.getType()),
			...this.films.map(() => 'Film')
		];
	}

	getCharacterCountsForAnime(targetAnimeId) {
	    // Приведение targetAnimeId к строке для корректного сравнения
	    targetAnimeId = Number(targetAnimeId);

	    // Проверка существования ключа
		if (!Object.prototype.hasOwnProperty.call(this.characters, targetAnimeId)) {
			return { unique: 0, nonUnique: 0 };
		}

	    const targetCharacters = this.characters[targetAnimeId];
	    const otherCharacterIds = new Set();

	    // Сбор id персонажей из других ключей
		for (const animeId in this.characters) {
			if (Number(animeId) === targetAnimeId) continue;
	        this.characters[Number(animeId)].forEach(character => {
	            otherCharacterIds.add(character.character_id);
	        });
	    }
		
	    // Подсчет уникальных персонажей
	    const uniqueCount = targetCharacters.filter(
	        character => !otherCharacterIds.has(character.character_id)
	    ).length;

	    const nonUniqueCount = targetCharacters.length - uniqueCount;

	    return { unique: uniqueCount, nonUnique: nonUniqueCount };
	}
}

class AnimePreview {
	constructor({ color = '', colors = null, image, season }) {
		const previewColors = colors ?? color;
		this.color = Array.isArray(previewColors) ? previewColors : (previewColors ? [previewColors] : []);
		this.image = image;
		this.season = season;
	}
}

export class Season {
	constructor({
		status,
		announcement_date = '',
		season_number,
		season_name = '',
		episode_count = 0,
		episode_duration = null,
		watched_date = [],
		voice_acting = [],
		type = 'TV',
		studio = '',
		rating = 0,
		watched_index = null,
		tracks = [],
	}) {
		this.status = status;
		this.announcement_date = announcement_date;
		this.season_number = season_number;
		this.season_name = season_name;
		this.episode_count = episode_count;
		const normalizedEpisodeDuration = Number(episode_duration);
		this.episode_duration = Number.isFinite(normalizedEpisodeDuration) && normalizedEpisodeDuration > 0
			? normalizedEpisodeDuration
			: null;
		this.watched_date = (watched_date || []).map(group =>
			group.map(dateObj => new WatchedDate(dateObj))
		);
		this.voice_acting = voice_acting;
		this.type = type;
		this.studio = studio;
		this.rating = rating;
		this.watched_index = watched_index;
		this.tracks = tracks.map(track => new Track(track));
	}

	getSeriesCount() {
		return this.status === 'released' ? this.episode_count : 0
	}

	getRating() {
		return this.rating;
	}

	getTrackCount() {
		return this.tracks.length;
	}

	getTracks() {
		return this.tracks;
	}

	getWatchedIntervals() {
		return (this.watched_date || []).flatMap((group, repeatIndex) =>
			group.map(interval => ({
				...interval,
				repeatIndex,
				episodes: Number(interval.to) - Number(interval.from) + 1
			}))
		);
	}

	getWatchedEpisodesCount() {
		return this.getWatchedIntervals().reduce((total, interval) => total + interval.episodes, 0);
	}

	getVoiceActing() {
		return this.voice_acting || [];
	}

	getType() {
		return this.type;
	}

	renderReleasedBlock(title, seasonName = '', episodes = '', watched_date = '', duration = '') {
        return `
			<div class="released-block season-tab block-section hidden">
				<div class="block-accent input-section full-width">
					<label>Название сезона</label>
					<input class="input-field input" type="text" placeholder="Название сезона" value="${seasonName}">

					<div class="d-grid grid-cols-2 gap-xs">
						<label>Количество серий</label>
						<label>Длительность серии</label>

						<input class="input-field input" type="number" placeholder="Количество серий" value="${episodes}" min="1">
						<input class="input-field input" type="number" placeholder="Длительность серии в минутах" value="${duration || 24}" min="1">
					</div>

					<label>Озвучка</label>
					<div class="custom-select-container" id="${title}ReleaseVoiceActingSelector">
						<div class="custom-select-selected" data-value="">
							<span>Озвучка</span>
							<svg class="custom-select-arrow" width="12" height="8" viewBox="0 0 12 8">
							<path d="M1 1l5 5 5-5" stroke="currentColor" fill="none"/>
							</svg>
						</div>
						<div class="custom-select-dropdown scrollable-container has-scroll">
							<div data-value="">Не выбрано</div>
							${getVoiceActingHTML()}
						</div>
						<input type="hidden" name="voiceActing" value="">
					</div>
				</div>
				<div class="watch-dates-container block-accent input-section full-width">
					<h3 class="block-section__title">
						Даты просмотра
						<span class="watch-progress meta-badge">${episodes || 0} / ${episodes || '?'} серий</span>
					</h3>

					<button class="neon-circle-btn primary sm" data-tooltip="Добавить дату просмотра" data-tooltip-position="left" style="right: 0; top: -5px;">
						<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24">
							<line x1="12" y1="5" x2="12" y2="19" />
							<line x1="5" y1="12" x2="19" y2="12" />
						</svg>
					</button>

					<div class="watch-date-row">
						<input type="date" class="input-field watch-date input" value='${watched_date}'>
					</div>
				</div>
			</div>
        `;
    }

    renderOngoingBlock(title, seasonName = '', episodes = '', announcement_date = '', watched_date = '', duration = '') {
        return `
            <div class="ongoing-block season-tab block-section hidden">
				<div class="block-accent input-section full-width">
					<label>Название сезона</label>
					<input class="input-field input" type="text" placeholder="Название сезона" value="${seasonName}">

					<div class="d-grid grid-cols-2 gap-xs">
						<label>Количество серий, если известно</label>
						<label>Длительность серии</label>

						<input class="input-field input" type="number" placeholder="Количество серий" value="${episodes}" min="1">
						<input class="input-field input" type="number" placeholder="Длительность серии в минутах" value="${duration || 24}" min="1">
					</div>

					<label>Дата выхода первой серии</label>
					<input class="input-field input" type="date" placeholder="Дата выхода первой серии" value="${announcement_date}">

					<div class="segmented-toggle-watch segmented-slider">
						<input id="radio-not-watch-${title}" name="watch-${title}" type="radio" value="notWatch" ${this.watched_date.length > 0 ? '' : 'checked'}>
						<label for="radio-not-watch-${title}">Не смотрю</label>

						<input id="radio-watch-${title}" name="watch-${title}" type="radio" value="watch" ${this.watched_date.length > 0 ? 'checked' : ''}>
						<label for="radio-watch-${title}">Смотрю</label>

						<span class="slider"></span>
					</div>

					<div class="watch-fields input-section full-width ${this.watched_date.length > 0 ? '' : 'hidden'}">
						<label>Озвучка</label>
						<div class="custom-select-container" id="${title}OngoingVoiceActingSelector">
							<div class="custom-select-selected" data-value="">
								<span>Озвучка</span>
								<svg class="custom-select-arrow" width="12" height="8" viewBox="0 0 12 8">
								<path d="M1 1l5 5 5-5" stroke="currentColor" fill="none"/>
								</svg>
							</div>
							<div class="custom-select-dropdown scrollable-container has-scroll">
								<div data-value="">Не выбрано</div>
								${getVoiceActingHTML()}
							</div>
							<input type="hidden" name="voiceActing" value="">
						</div>
					</div>
				</div>

				<div class="watch-fields block-accent ${this.watched_date.length > 0 ? '' : 'hidden'}">
					<div class="watch-dates-container input-section full-width">
						<h3 class="block-section__title">
							Даты просмотра
							<span class="watch-progress meta-badge">${episodes || 0} / ${episodes || '?'} серий</span>
						</h3>

						<button class="neon-circle-btn primary sm" data-tooltip="Добавить дату просмотра" data-tooltip-position="left" style="right: 0; top: -5px;">
							<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24">
								<line x1="12" y1="5" x2="12" y2="19" />
								<line x1="5" y1="12" x2="19" y2="12" />
							</svg>
						</button>

						<div class="watch-date-row">
							<input type="date" class="input-field watch-date input" value='${watched_date}'>
						</div>
					</div>
				</div>
			</div>
        `;
    }

    renderAnnouncementBlock(episodes = '', announcement_date = '') {
        return `
			<div class="announcement-block season-tab block-section hidden">
				<div class="input-section full-width">
					<label>Количество серий (если известно)</label>
					<input class="input-field input" type="number" placeholder="Количество серий, если известно" value="${episodes}" min="1">

					<label>Дата анонса</label>
					<input class="input-field input" type="text" placeholder="Дата анонса в произвольном виде" value="${announcement_date}">
				</div>
			</div>
        `;
    }

    renderInfoBlock(title, type = 'TV') {
        return `
            <div class="info-block block-section input-section full-width">
				<div class="segmented-toggle-type segmented-slider">
					<input id="radio-tv-${title}" name="type-${title}" type="radio" value="TV" ${type === 'TV' ? 'checked' : ''}>
					<label for="radio-tv-${title}">TV сериал</label>

					<input id="radio-special-${title}" name="type-${title}" type="radio" value="Special" ${type === 'Special' ? 'checked' : ''}>
					<label for="radio-special-${title}">Спецвыпуск</label>

					<input id="radio-ona-${title}" name="type-${title}" type="radio" value="ONA" ${type === 'ONA' ? 'checked' : ''}>
					<label for="radio-ona-${title}">ONA</label>

					<input id="radio-ova-${title}" name="type-${title}" type="radio" value="OVA" ${type === 'OVA' ? 'checked' : ''}>
					<label for="radio-ova-${title}">OVA</label>

					<span class="slider"></span>
				</div>

				<div class="star-rating">
					<div class="stars">
						<input type="radio" id="star10-${title}" name="rating-${title}" value="10">
						<label for="star10-${title}" data-value="10"></label>

						<input type="radio" id="star9-${title}" name="rating-${title}" value="9">
						<label for="star9-${title}" data-value="9"></label>

						<input type="radio" id="star8-${title}" name="rating-${title}" value="8">
						<label for="star8-${title}" data-value="8"></label>

						<input type="radio" id="star7-${title}" name="rating-${title}" value="7">
						<label for="star7-${title}" data-value="7"></label>

						<input type="radio" id="star6-${title}" name="rating-${title}" value="6">
						<label for="star6-${title}" data-value="6"></label>

						<input type="radio" id="star5-${title}" name="rating-${title}" value="5">
						<label for="star5-${title}" data-value="5"></label>

						<input type="radio" id="star4-${title}" name="rating-${title}" value="4">
						<label for="star4-${title}" data-value="4"></label>

						<input type="radio" id="star3-${title}" name="rating-${title}" value="3">
						<label for="star3-${title}" data-value="3"></label>

						<input type="radio" id="star2-${title}" name="rating-${title}" value="2">
						<label for="star2-${title}" data-value="2"></label>

						<input type="radio" id="star1-${title}" name="rating-${title}" value="1">
						<label for="star1-${title}" data-value="1"></label>
					</div>
					<div class="star-numbers">
						<span data-value="1">1</span>
						<span data-value="2">2</span>
						<span data-value="3">3</span>
						<span data-value="4">4</span>
						<span data-value="5">5</span>
						<span data-value="6">6</span>
						<span data-value="7">7</span>
						<span data-value="8">8</span>
						<span data-value="9">9</span>
						<span data-value="10">10</span>
					</div>
				</div>
			</div>
        `;
    }

    renderTabs(title) {
        return `
			<div class="tab-container stack-sm">

				<div class="segmented-toggle-tab segmented-slider">
					<input id="radio-opening-${title}" name="tab-${title}" type="radio" value="Opening" checked>
					<label for="radio-opening-${title}">Opening</label>

					<input id="radio-ending-${title}" name="tab-${title}" type="radio" value="Ending">
					<label for="radio-ending-${title}">Ending</label>

					<input id="radio-repeat-${title}" name="tab-${title}" type="radio" value="Repeat">
					<label for="radio-repeat-${title}">Повторы</label>

					<span class="slider"></span>
				</div>

				<div class="opening-panel season-tab hidden">
					<div class="empty-tab-message block-section full-width text-center">
						<span>Здесь пока ничего нет</span>
					</div>
				</div>

				<div class="ending-panel season-tab hidden">
					<div class="empty-tab-message block-section full-width text-center">
						<span>Здесь пока ничего нет</span>
					</div>
				</div>

				<div class="repeat-panel season-tab hidden">
					<div class="empty-tab-message block-section full-width text-center">
						<span>Здесь пока ничего нет</span>
					</div>
				</div>

			</div>
        `;
    }

    render(title, season, part) {
	    const watched_date = this.watched_date.length > 0 && this.watched_date[0].length === 1 && Number(this.watched_date[0][0].from) === 1 && Number(this.watched_date[0][0].to) === Number(this.episode_count)
			? new Date(this.watched_date[0][0].date).toLocaleDateString().split('.').reverse().join('-')
			: '';
		const announcement_date = this.status === 'ongoing' ? new Date(this.announcement_date).toLocaleDateString().split('.').reverse().join('-') : '';
		const episode_duration = this.episode_duration || '';

        return `
            <div class="season-fields block">
                ${part ? `<input type="hidden" name="part" value="${part}">` : ''}
                <input type="hidden" name="season" value="${season}">
                <h2 class="heading-reset text-center">${title}</h2>
                ${this.renderStatusSwitch(title)}
				${this.status === 'released' ? this.renderReleasedBlock(title, this.season_name || '', this.episode_count || '', watched_date, episode_duration) : this.renderReleasedBlock(title, '', '', '', episode_duration)}
				${this.status === 'ongoing' ? this.renderOngoingBlock(title, this.season_name || '', this.episode_count || '', announcement_date, watched_date, episode_duration) : this.renderOngoingBlock(title, '', '', '', '', episode_duration)}
                ${this.status === 'announcement' ? this.renderAnnouncementBlock(this.episode_count || '', this.announcement_date) : this.renderAnnouncementBlock()}
                ${this.renderInfoBlock(title, this.type)}
                ${this.renderTabs(title)}
				<button class="dropdown-btn neon-circle-btn primary" style="left: 10px; top: 10px;" data-tooltip="Добавить">
					<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24">
						<line x1="12" y1="5" x2="12" y2="19" />
						<line x1="5" y1="12" x2="19" y2="12" />
					</svg>
				</button>
				<div class="dropdown-list block">
					<button class="add-opening-button neon-btn secondary">Добавить Opening</button>
					<button class="add-ending-button neon-btn secondary">Добавить Ending</button>
					<button class="add-season-continuation-button neon-btn secondary">Добавить продолжение сезона</button>
					<button class="add-repeat-view-button neon-btn secondary">Добавить повторный просмотр</button>
				</div>
				<button class="remove-btn neon-circle-btn destructive" style="right: 10px; top: 10px;" data-tooltip="Убрать сезон" aria-label="Удалить сезон">
					<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24">
						<path d="M18 6L6 18M6 6l12 12" stroke-linecap="round" stroke-linejoin="round"/>
					</svg>
				</button>
            </div>
        `;
    }

    renderStatusSwitch(title) {
        return `
			<div class="segmented-toggle-status segmented-slider">
				<input id="radio-released-${title}" name="status-${title}" type="radio" value="released" ${this.status === 'released' ? 'checked' : ''}>
				<label for="radio-released-${title}">Вышел</label>

				<input id="radio-ongoing-${title}" name="status-${title}" type="radio" value="ongoing" ${this.status === 'ongoing' ? 'checked' : ''}>
				<label for="radio-ongoing-${title}">Онгоинг</label>

				<input id="radio-announcement-${title}" name="status-${title}" type="radio" value="announcement" ${this.status === 'announcement' ? 'checked' : ''}>
				<label for="radio-announcement-${title}">Анонс</label>

				<span class="slider"></span>
			</div>
        `;
    }
}

class WatchedDate {
	constructor({ from, to, date }) {
		this.from = from;
		this.to = to;
		this.date = date;
	}
}

class Track {
	constructor({ track_type, track_number, track_name, track_author = null, track_url = '' }) {
		this.track_type = track_type;
		this.track_number = track_number;
		this.track_name = track_name;
		this.track_author = track_author;
		this.track_url = track_url;
	}
}

class Film {
	constructor({ title = '', watched_date = [], watched_index = null, voice_acting = [], studio = '', rating = 0}) {
		this.title = title;
		this.watched_date = watched_date;
		this.watched_index = watched_index;
		this.voice_acting = voice_acting;
		this.studio = studio;
		this.rating = rating;
	}

	getRating() {
		return this.rating;
	}

	getWatchEntries() {
		return (this.watched_date || []).map((date, repeatIndex) => ({
			date,
			repeatIndex
		}));
	}

	getVoiceActing() {
		return this.voice_acting || [];
	}
}

class Details {
	constructor({ genres = [], themes = [] }) {
		this.genres = Array.isArray(genres) ? genres : (genres ? [genres] : []);
		this.themes = Array.isArray(themes) ? themes : (themes ? [themes] : []);
	}
}

class Character {
	constructor({ character_id, roles = [] }) {
		this.character_id = character_id;
		this.roles = roles.map(role => new Role(role));
	}
}

class Role {
	constructor({ season, role }) {
		this.season = season;
		this.role = role;
	}
}
