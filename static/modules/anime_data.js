class AnimeData {
	constructor({
		title,
		original_title = '',
		anime_url = '',
		anime_previews = [],
		seasons = [],
		films = [],
		details = {},
		characters = {},
	}) {
		this.title = title;
		this.original_title = original_title;
		this.anime_url = anime_url;
		this.anime_previews = anime_previews.map(preview => new AnimePreview(preview));
		this.seasons = seasons.map(season => new Season(season));
		this.films = films.map(film => new Film(film));
		this.details = new Details(details);

		// characters: { anime_id: [Character, ...], ... }
		this.characters = {};
		for (const animeId in characters) {
			this.characters[animeId] = characters[animeId].map(char => new Character(char));
		}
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

	getCharacterCountsForAnime(targetAnimeId) {
	    // Приведение targetAnimeId к строке для корректного сравнения
	    targetAnimeId = Number(targetAnimeId);

	    // Проверка существования ключа
	    if (!this.characters.hasOwnProperty(targetAnimeId)) {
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
	constructor({ color = '', image, season }) {
		this.color = Array.isArray(color) ? color : (color ? [color] : []);
		this.image = image;
		this.season = season;
	}
}

class Season {
	constructor({
		status,
		announcement_date = '',
		season_number,
		season_name = '',
		episode_count = 0,
		watched_date = [],
		voice_acting = [],
		type = 'TV',
		studio = '',
		rating = 0,
		tracks = [],
	}) {
		this.status = status;
		this.announcement_date = announcement_date;
		this.season_number = season_number;
		this.season_name = season_name;
		this.episode_count = episode_count;
		this.watched_date = watched_date.map(group =>
			group.map(dateObj => new WatchedDate(dateObj))
		);
		this.voice_acting = voice_acting;
		this.type = type;
		this.studio = studio;
		this.rating = rating;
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

	renderReleasedBlock(seasonName = '', episodes = '', seasonVoiceActing = '', watched_date = '') {
        return `
			<div class="row-1 released-block" style="border-left: 5px solid rgb(0, 200, 83); padding-left: 10px; border-radius: 10px;">
				<div style="flex-direction: column; gap: 12px; padding: 16px; background: #2b2b2b; border-radius: 12px; box-shadow: 0 0 10px rgba(0,0,0,0.5); position: relative; z-index: 999;">
					<label style="color: #aaa;">Название сезона</label>
					<input type="text" placeholder="Название сезона" value="${seasonName}" class="input-field">

					<label style="color: #aaa;">Количество серий</label>
					<input type="number" placeholder="Количество серий" value="${episodes}" class="input-field" oninput="this.closest('.season-fields').querySelectorAll('.released-block .watch-dates-container, .repeat-view .watch-dates-container').forEach(container => {updateWatchProgress(container, 'released-block')})">

					<label style="color: #aaa;">Озвучка</label>
					<div class="dropdown-container" style="position: relative; z-index: 999;">
						<input type="text" placeholder="Озвучка" value="${seasonVoiceActing ? voiceActing[seasonVoiceActing] : ''}" data-value="${seasonVoiceActing}" class="input-field">
						<div class="dropdown-list scrollable-container" style="background: #333; border: 1px solid #555; display: none;">
							${voiceActingHTML}
						</div>
					</div>
				</div>
				<div class="watch-dates-container" style="margin-top: 10px; flex-direction: column; gap: 12px; padding: 16px; background: #2b2b2b; border-radius: 12px; box-shadow: 0 0 10px rgba(0,0,0,0.5); position: relative; z-index: 1; width: 100%">
					<div style="display: flex; align-items: center; gap: 20px">
						<label style="color: #aaa;">Даты просмотра</label>
						<span class="watch-progress" style="color: #aaa; font-size: 12px;">${episodes || 0} / ${episodes || '?'} серий</span>
					</div>

					<button class="add-icon-button" onclick="addWatchDate(this, {}, 'released-block')" title="Добавить" style="right: 10px; left: auto">
						<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#42a5f5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
							<line x1="12" y1="5" x2="12" y2="19" />
							<line x1="5" y1="12" x2="19" y2="12" />
						</svg>
					</button>

					<div class="watch-date-row" style="display: flex; gap: 8px; align-items: center;">
						<input type="date" class="input-field watch-date" value='${watched_date}'>
					</div>
				</div>
			</div>
        `;
    }

    renderOngoingBlock(title, seasonName = '', episodes = '', announcement_date = '', seasonVoiceActing = '', watched_date = '') {
        return `
            <div class="row-1 ongoing-block" style="border-left: 5px solid #2196f3; padding-left: 10px; border-radius: 10px;">
				<div style="flex-direction: column; gap: 12px; padding: 16px; background: #263238; border-radius: 12px; box-shadow: 0 0 10px rgba(0,0,0,0.5);">
					<label style="color: #aaa;">Название сезона</label>
					<input type="text" placeholder="Название сезона" value="${seasonName}" class="input-field">

					<label style="color: #aaa;">Количество серий, если известно</label>
					<input type="number" placeholder="Количество серий" value="${episodes}" class="input-field" oninput="this.closest('.season-fields').querySelectorAll('.ongoing-block .watch-dates-container, .repeat-view .watch-dates-container').forEach(container => {updateWatchProgress(container, 'ongoing-block')});">

					<label style="color: #aaa;">Дата выхода первой серии</label>
					<input type="date" placeholder="Дата выхода первой серии" value="${announcement_date}" class="input-field">

					<div class="segmented-toggle-watch status-switch">
						<input id="radio-not-watch-${title}" name="watch-${title}" type="radio" value="notWatch" ${this.watched_date.length > 0 ? '' : 'checked'} onchange="switchWatch('notWatch', this)">
						<label for="radio-not-watch-${title}">Не смотрю</label>

						<input id="radio-watch-${title}" name="watch-${title}" type="radio" value="watch" ${this.watched_date.length > 0 ? 'checked' : ''} onchange="switchWatch('watch', this)">
						<label for="radio-watch-${title}">Смотрю</label>

						<span class="slider"></span>
					</div>

					<div class="watch-fields" style="display: ${this.watched_date.length > 0 ? 'block' : 'none'}">
						<label style="color: #aaa;">Озвучка</label>
						<div class="dropdown-container" style="position: relative; z-index: 999;">
							<input type="text" placeholder="Озвучка" value="${seasonVoiceActing ? voiceActing[seasonVoiceActing] : ''}" data-value="${seasonVoiceActing}" class="input-field">
							<div class="dropdown-list scrollable-container" style="background: #333; border: 1px solid #555; display: none;">
								${voiceActingHTML}
							</div>
						</div>
					</div>
				</div>

				<div class="watch-fields" style="width: 100%; display: ${this.watched_date.length > 0 ? 'block' : 'none'}">
					<div class="watch-dates-container" style="margin-top: 10px; flex-direction: column; gap: 12px; padding: 16px; background: #263238; border-radius: 12px; box-shadow: 0 0 10px rgba(0,0,0,0.5); position: relative; z-index: 1">
						<div style="display: flex; align-items: center; gap: 20px">
							<label style="color: #aaa;">Даты просмотра</label>
							<span class="watch-progress" style="color: #aaa; font-size: 12px;">${episodes || 0} / ${episodes || '?'} серий</span>
						</div>

						<button class="add-icon-button" onclick="addWatchDate(this, {}, 'ongoing-block')" title="Добавить" style="right: 10px; left: auto">
							<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#42a5f5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
								<line x1="12" y1="5" x2="12" y2="19" />
								<line x1="5" y1="12" x2="19" y2="12" />
							</svg>
						</button>

						<div class="watch-date-row" style="display: flex; gap: 8px; align-items: center;">
							<input type="date" class="input-field watch-date" value='${watched_date}'>
						</div>
					</div>
				</div>
			</div>
        `;
    }

    renderAnnouncementBlock(episodes = '', announcement_date = '') {
        return `
			<div class="row-1 announcement-block" style="flex-direction: column; gap: 12px; padding: 16px; background: #1e1e1e; border-radius: 12px; box-shadow: 0 0 10px rgba(0,0,0,0.5);">
				<label style="color: #aaa;">Количество серий (если известно)</label>
				<input type="number" placeholder="Количество серий, если известно" value="${episodes}" class="input-field">

				<label style="color: #aaa;">Дата анонса</label>
				<input type="text" placeholder="Дата анонса в произвольном виде" value="${announcement_date}" class="input-field">
			</div>
        `;
    }

    renderInfoBlock(title, type = 'TV') {
        return `
            <div class="row-1 info-block" style="margin-top: 10px; flex-direction: column; gap: 12px; padding: 16px; background: #2b2b2b; border-radius: 12px; box-shadow: 0 0 10px rgba(0,0,0,0.5);">
				<div class="segmented-toggle-type status-switch" style="max-width: 400px; margin: 0 auto;">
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

				<label style="color: #aaa;">ID сезона в AniList</label>
				<span style="margin-left: 5px; font-weight: bold; font-size: 16px; color: #ff4b2b;">Временно не поддерживается</span>
				<label style="color: #aaa;">Ваша оценка</label>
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

    renderTabs() {
        return `
			<div class="tab-container mt-20">

				<div class="tab-switch">
					<button class="tab-btn active" data-tab="opening">Openings</button>
					<button class="tab-btn" data-tab="ending">Endings</button>
					<button class="tab-btn" data-tab="repeat">Повторные просмотры</button>
					<div class="tab-slider"></div>
				</div>

				<div class="tab-content">

					<div class="tab-panel opening opening-panel">
						<div class="empty-tab-message">
							<span style="font-size: 16px; color: #aaa;">🔍 Здесь пока ничего нет</span>
						</div>
					</div>

					<div class="tab-panel ending ending-panel" style="display: none;">
						<div class="empty-tab-message">
							<span style="font-size: 16px; color: #aaa;">🔍 Здесь пока ничего нет</span>
						</div>
					</div>

					<div class="tab-panel repeat-view-container repeat-panel" style="display: none;">
						<div class="empty-tab-message">
							<span style="font-size: 16px; color: #aaa;">🔍 Здесь пока ничего нет</span>
						</div>
					</div>

				</div>
			</div>
        `;
    }

    render(title, season, part, seasonCount) {
		const voice_acting = this.voice_acting.length > 0 ? this.voice_acting[0] || '' : '';
	    const watched_date = this.watched_date.length > 0 && this.watched_date[0].length === 1 && Number(this.watched_date[0][0].from) === 1 && Number(this.watched_date[0][0].to) === Number(this.episode_count)
			? new Date(this.watched_date[0][0].date).toLocaleDateString().split('.').reverse().join('-')
			: '';
		const announcement_date = this.status === 'ongoing' ? new Date(this.announcement_date).toLocaleDateString().split('.').reverse().join('-') : '';

        return `
            <div class="season-fields">
                ${part ? `<input type="hidden" name="part" value="${part}">` : ''}
                <input type="hidden" name="season" value="${season}">
                <h2 style="text-align: center">${title}</h2>
                ${this.renderStatusSwitch(title)}
                ${this.status === 'released' ? this.renderReleasedBlock(this.season_name, this.episode_count || '', voice_acting, watched_date) : this.renderReleasedBlock()}
                ${this.status === 'ongoing' ? this.renderOngoingBlock(title, this.season_name, this.episode_count || '', announcement_date, voice_acting, watched_date) : this.renderOngoingBlock(title)}
                ${this.status === 'announcement' ? this.renderAnnouncementBlock(this.episode_count || '', this.announcement_date) : this.renderAnnouncementBlock()}
                ${this.renderInfoBlock(title, this.type)}
                ${this.renderTabs()}
				<div class="dropdown-add-container">
					<button class="add-icon-button" onclick="toggleDropdown(this)" title="Добавить">
						<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#42a5f5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
							<line x1="12" y1="5" x2="12" y2="19" />
							<line x1="5" y1="12" x2="19" y2="12" />
						</svg>
					</button>
					<div style="width: auto; padding: 5px; flex-direction: column; gap: 5px;max-height: 200px; position: absolute; top: 60px;" class="dropdown-list scrollable-container">
						<button onclick="addOpening(this)">Добавить Opening</button>
						<button onclick="addEnding(this)">Добавить Ending</button>
						<button onclick="addSeason({season: ${season}, part: ${part ? part + 1 : 2}})">Добавить продолжение сезона</button>
						<button onclick="addRepeatView(this)">Добавить повторный просмотр</button>
					</div>
				</div>
				<button class="remove-season" onclick="removeSeason(this)" title="Убрать сезон" aria-label="Удалить сезон">
					<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" fill="currentColor" viewBox="0 0 24 24">
						<path d="M9 3V4H4V6H5V19C5 20.1 5.9 21 7 21H17C18.1 21 19 20.1 19 19V6H20V4H15V3H9ZM7 6H17V19H7V6ZM9 8V17H11V8H9ZM13 8V17H15V8H13Z" fill="#dc3545"/>
					</svg>
				</button>
            </div>
        `;
    }

    renderStatusSwitch(title) {
        return `
			<div class="segmented-toggle-status status-switch">
				<input id="radio-released-${title}" name="status-${title}" type="radio" value="released" ${this.status === 'released' ? 'checked' : ''} onchange="switchBlock('released', this)">
				<label for="radio-released-${title}">Вышел</label>

				<input id="radio-ongoing-${title}" name="status-${title}" type="radio" value="ongoing" ${this.status === 'ongoing' ? 'checked' : ''} onchange="switchBlock('ongoing', this)">
				<label for="radio-ongoing-${title}">Онгоинг</label>

				<input id="radio-announcement-${title}" name="status-${title}" type="radio" value="announcement" ${this.status === 'announcement' ? 'checked' : ''} onchange="switchBlock('announcement', this)">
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
	constructor({ track_type, track_number, track_name, track_url = '' }) {
		this.track_type = track_type;
		this.track_number = track_number;
		this.track_name = track_name;
		this.track_url = track_url;
	}
}

class Film {
	constructor({ title = '', watched_date = [], voice_acting = [], studio = '', rating = 0}) {
		this.title = title;
		this.watched_date = watched_date;
		this.voice_acting = voice_acting;
		this.studio = studio;
		this.rating = rating;
	}

	getRating() {
		return this.rating;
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