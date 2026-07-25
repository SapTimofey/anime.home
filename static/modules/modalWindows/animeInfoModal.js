import { closeModal, openModal } from "./modalUtils.js";
import { fetchCharactersInBatchesUnified, addCharactersToContainer, showAnimeInfoCharacter } from "./animeInfoCharactersModal.js";
import { voiceActing, genres, themes } from "../constants.js";
import { getDayDeclension, applyPreviewBackground, applyBrokenPreview, getPreviewColors, clearBrokenPreview } from "../utils.js";

let anime_library;

const previewImageCache = new Map();
const MAX_PREVIEW_CACHE_ITEMS = 60;

function clearPreviewCache() {
    for (const entry of previewImageCache.values()) {
        try {
            if (entry?.objectUrl) URL.revokeObjectURL(entry.objectUrl);
        } catch {
            // ignore
        }
    }
    previewImageCache.clear();
}

function touchPreviewCache(url) {
    const entry = previewImageCache.get(url);
    if (!entry) return;
    entry.lastUsed = Date.now();
}

function trimPreviewCache() {
    if (previewImageCache.size <= MAX_PREVIEW_CACHE_ITEMS) return;

    const entries = Array.from(previewImageCache.entries());
    entries.sort((a, b) => (a[1].lastUsed ?? 0) - (b[1].lastUsed ?? 0));

    const toRemove = Math.max(0, previewImageCache.size - MAX_PREVIEW_CACHE_ITEMS);
    for (let i = 0; i < toRemove; i++) {
        const [url, entry] = entries[i];
        try {
            if (entry?.objectUrl) URL.revokeObjectURL(entry.objectUrl);
        } catch {
            // ignore
        }
        previewImageCache.delete(url);
    }
}

async function getCachedPreviewSrc(url) {
    if (!url || url === 'null') return null;

    const cached = previewImageCache.get(url);
    if (cached?.objectUrl) {
        touchPreviewCache(url);
        return cached.objectUrl;
    }

    try {
        const response = await fetch(url, { cache: 'force-cache' });
        if (!response.ok) throw new Error(`Failed to fetch preview: ${response.status}`);
        const blob = await response.blob();
        const objectUrl = URL.createObjectURL(blob);
        const prev = previewImageCache.get(url);
        if (prev?.objectUrl && prev.objectUrl !== objectUrl) {
            try {
                URL.revokeObjectURL(prev.objectUrl);
            } catch {
                // ignore
            }
        }
        previewImageCache.set(url, { objectUrl, lastUsed: Date.now() });
        trimPreviewCache();
        return objectUrl;
    } catch (error) {
        // Fallback to direct URL (browser cache might still help)
        console.warn('Preview cache failed, fallback to direct URL:', error);
        return url;
    }
}

function prefetchPreview(url) {
    if (!url || url === 'null') return;
    if (previewImageCache.has(url)) {
        touchPreviewCache(url);
        return;
    }
    // fire-and-forget
    void getCachedPreviewSrc(url);
}

export function initAnimeInfoModal(anime_library_link) {
    anime_library = anime_library_link;
    document.getElementById('closeAnimeInfoBtn')?.addEventListener('click', closeAnimeInfo);
}

export function showAnimeInfo(animeId) {
    openModal('animeInfo');
    renderAnimeInfoModal(animeId);
}

function closeAnimeInfo() {
    clearPreviewCache();
    closeModal('animeInfo');
}

function renderAnimeInfoModal(animeId) {
    const animeInfoContainer = document.getElementById('animeInfo');
    const dataContent = anime_library.getById(Number(animeId));
    const animeTitle = dataContent.title;
    const animeOriginalTitle = dataContent.original_title;
    const animeURL = dataContent.anime_url;
    const animePreviews = dataContent.anime_previews;
    let characters = dataContent.characters;

    if (characters[Number(animeId)]) {
        fetchCharactersInBatchesUnified(characters[Number(animeId)]?.slice(0, 6), 15, 1000)
            .then(charactersInfo => {
                characters[Number(animeId)].forEach((character, index) => {
                    character['info'] = charactersInfo[index];
                })
                addCharactersToContainer(characters[Number(animeId)].slice(0, 6), 'characterContainer');
            })
            .catch(error => {
                console.error('Ошибка при получении персонажей:', error);
            });
    }

    let animeGenres = [];
    let animeThemes = [];
    if (dataContent.details !== null) {
        animeGenres = dataContent.details.genres || [];
        animeThemes = dataContent.details.themes || [];
    }

    const modalContent = animeInfoContainer.querySelector('.modal-content');
    const h2 = modalContent.querySelector('h2');
    h2.textContent = animeTitle;

    const seasons = [];
    let seriesCount = 0;
    let filmsCount = 0;

    dataContent.seasons.forEach(season => {
        const {
            season_name: seasonName,
            season_number: seasonNumber,
            episode_count: seasonEpisodes,
            episode_duration: seasonEpisodeDuration,
            watched_date: seasonDate,
            announcement_date: announcementDate,
            tracks,
            status,
            voice_acting: seasonVoiceActing,
            type,
            studio,
            rating,
        } = season;

        if (status === 'released') seriesCount += seasonEpisodes;

        let statusText;
        let seriesText;
        let episodeDurationText;
        // let isOngoingComplete = false;
        // let isWatching = false;
        let watchGridHTML = '';
        if (status === 'released') {
            watchGridHTML = `
                <div class="watch-grid">
                    ${renderWatchDates(seasonDate, seasonEpisodes, seasonVoiceActing)}
                </div>
            `;
            const lastSeasonDate = Array.isArray(seasonDate) && seasonDate.length > 0
                ? seasonDate[seasonDate.length - 1]
                : null;

            const watchedEpisodes = new Set();
            lastSeasonDate.forEach(entry => {
                for (let i = Number(entry.from); i <= Number(entry.to); i++) {
                    watchedEpisodes.add(i);
                }
            });

            const completenessNote = watchedEpisodes.size < seasonEpisodes ? 'просмотр не завершён' : 'просмотрено';
            // isWatching = watchedEpisodes.size < seasonEpisodes;
            const { timeAgoString } = getDayDeclension(lastSeasonDate[lastSeasonDate.length - 1]?.date);

            statusText = timeAgoString ? `<span style="color: var(--text-dim)">${timeAgoString} назад | ${completenessNote}</span>` : `<span style="color: var(--text-dim)">${completenessNote}</span>`;
            seriesText = `${seasonEpisodes} серий`;
            episodeDurationText = seasonEpisodeDuration ? `Продолжительность серии: ${seasonEpisodeDuration} мин` : '';
        } else if (status === 'announcement') {
            const { timeAgoString, isPast } = getDayDeclension(announcementDate);
            const announcementString = isPast
                ? `Должен был выйти ${timeAgoString} назад`
                : `До выхода ${timeAgoString}`;
            
            statusText = `<span>Анонс: ${announcementDate} - ${announcementString}</span>`;
            seriesText = seasonEpisodes ? `${seasonEpisodes} серий` : 'Количество серий неизвестно';
            episodeDurationText = '';
        } else {
            const today = new Date();
            const startDate = new Date(announcementDate.split('T')[0]);
            const differenceInDays = Math.floor((today - startDate) / (1000 * 60 * 60 * 24));
            const releasedSeasonEpisodes = Math.max(0, Math.floor(differenceInDays / 7));
            const nextDate = new Date(startDate);
            nextDate.setDate(startDate.getDate() + (releasedSeasonEpisodes + 1) * 7);

            // isOngoingComplete = releasedSeasonEpisodes >= seasonEpisodes;
            seriesText = seasonEpisodes
                ? `Вышло: ${Math.min(releasedSeasonEpisodes, seasonEpisodes)}/${seasonEpisodes}`
                : `Вышло: ${releasedSeasonEpisodes}/?`;

            statusText = (seasonEpisodes && releasedSeasonEpisodes >= seasonEpisodes)
                ? ''
                : `<span>Следующая серия: ${nextDate.toLocaleDateString()}</span>`;
            
            episodeDurationText = seasonEpisodeDuration ? `Продолжительность серии: ${seasonEpisodeDuration} мин` : '';

            // если что-то уже смотрел
            if (Array.isArray(seasonDate) && seasonDate.length > 0) {
                watchGridHTML = `
                    <div class="watch-grid">
                        ${renderWatchDates(seasonDate, seasonEpisodes || null, seasonVoiceActing)}
                    </div>
                `;
                // isWatching = true;
            } else {
                watchGridHTML = `
                    <div class="watch-grid">
                        <div class="watch-tile stack-xs">
                            <span>Ещё не смотрел</span>
                        </div>
                    </div>
                `;
            }
        }

        let openingTracksHTML = '';
        let endingTracksHTML = '';
        let rewatchCount = season.watched_date?.length > 1 ? season.watched_date.length - 1 : 0;

        tracks.forEach(track => {
            if (track.track_type === 'Opening') {
                if (!track.track_url) {
                    openingTracksHTML += `
                        <ul class="track-list track-opening">
                            <li>
                                <span class="track-type">OP ${track.track_number}</span>
                                <span class="track-type-hidden">OP ${track.track_number}</span>
                                <span class="track-name">${track.track_name}</span>
                                ${track.track_author
                                    ? `
                                        <span class="track-separator">•</span>
                                        <span class="track-author">${track.track_author}</span>
                                    `
                                    : ''
                                }
                            </li>
                        </ul>
                    `;
                } else {
                    openingTracksHTML += `
                        <ul class="track-list track-opening">
                            <li>
                                <a href="${track.track_url}" target="_blank">
                                    <span class="track-type">OP ${track.track_number}</span>
                                    <span class="track-type-hidden">OP ${track.track_number}</span>
                                    <span class="track-name">${track.track_name}</span>
                                    ${track.track_author
                                        ? `
                                            <span class="track-separator">•</span>
                                            <span class="track-author">${track.track_author}</span>
                                        `
                                        : ''
                                    }
                                    <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="feather feather-link">
                                        <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
                                        <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
                                    </svg>
                                </a>
                            </li>
                        </ul>
                    `;
                }
            } else {
                if (!track.track_url) {
                    endingTracksHTML += `
                        <ul class="track-list track-ending">
                            <li>
                                <span class="track-type">ED ${track.track_number}</span>
                                <span class="track-type-hidden">ED ${track.track_number}</span>
                                <span class="track-name">${track.track_name}</span>
                                ${track.track_author
                                    ? `
                                        <span class="track-separator">•</span>
                                        <span class="track-author">${track.track_author}</span>
                                    `
                                    : ''
                                }
                            </li>
                        </ul>
                    `;
                } else {
                    endingTracksHTML += `
                        <ul class="track-list track-ending">
                            <li>
                                <a href="${track.track_url}" target="_blank">
                                    <span class="track-type">ED ${track.track_number}</span>
                                    <span class="track-type-hidden">ED ${track.track_number}</span>
                                    <span class="track-name">${track.track_name}</span>
                                    ${track.track_author
                                        ? `
                                            <span class="track-separator">•</span>
                                            <span class="track-author">${track.track_author}</span>
                                        `
                                        : ''
                                    }
                                    <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="feather feather-link">
                                        <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
                                        <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
                                    </svg>
                                </a>
                            </li>
                        </ul>
                    `;
                }
            }
        });

        let metaHTML = '';
        if (openingTracksHTML || endingTracksHTML || rewatchCount > 0) {
            metaHTML = `
                <div class="meta">
                    ${openingTracksHTML ? openingTracksHTML : ''}
                    ${endingTracksHTML ? endingTracksHTML : ''}
                    ${rewatchCount > 0 ? `<span class="rewatch-count">Повторов: ${rewatchCount}</span>` : ''}
                </div>
            `;
        }
        
        // const classByStatus = isWatching
        //     ? 'status-watching'
        //     : status === 'released'
        //         ? 'status-watched'
        //         : isOngoingComplete
        //             ? 'status-released'
        //             : 'status-ongoing';

        seasons.push(`
            <div class="block-accent">
                <div class="block-section stack-xs">
                    <h3 class="block-section__title">${seasonNumber}${seasonName ? `: "${seasonName}"` : ''}</h3>

                    <div class="block-section__content">
                        ${rating ? `<div class="star-rating-display" data-rating="${rating}"></div>` : ''}
                        <div class="meta">
                            <p>${seriesText}</p>
                            ${episodeDurationText ? `<p>${episodeDurationText}</p>` : ''}
                            <p>Тип: ${type || 'не указано'}</p>
                            <p>Студия: ${studio || 'не указано'}</p>
                        </div>
                        ${metaHTML}
                        ${statusText}
                    </div>
                    ${watchGridHTML}
                </div>
            </div>
        `);

    });

    dataContent.films.forEach(film => {
        const { title, watched_date, voice_acting, studio, rating } = film;
        filmsCount++;
        const watchGridHTML = `
            <div class="watch-grid">
                ${renderWatchDatesFilms(watched_date, voice_acting)}
            </div>
        `;
        const { timeAgoString } = getDayDeclension(watched_date[watched_date.length - 1]);
        const statusText = timeAgoString ? `<span style="color: var(--text-dim)">${timeAgoString} назад</span>` : '';

        let rewatchCount = watched_date?.length > 1 ? watched_date.length - 1 : 0;
        let metaHTML = '';
        if (rewatchCount > 0) {
            metaHTML = `
                <div class="meta">
                    <span class="rewatch-count">Повторов: ${rewatchCount}</span>
                </div>
            `;
        }

        seasons.push(`
            <div class="block-accent">
                <div class="block-section stack-xs">
                    <h3 class="block-section__title">Полнометражный фильм${title ? `: "${title}"` : ''}</h3>
                    <div class="block-section__content">
                        ${rating ? `<div class="star-rating-display" data-rating="${rating}"></div>` : ''}
                        <div class="meta">
                            <p>Студия: ${studio || 'не указано'}</p>
                        </div>
                        ${metaHTML}
                        ${statusText}
                    </div>
                    ${watchGridHTML}
                </div>
            </div>
        `);
    });

    let currentPreviewIndex = 0;
    let previewRequestId = 0;

    let originalTitleHTML = '';
    if (animeOriginalTitle && animeOriginalTitle !== '' && animeOriginalTitle !== 'null' && animeOriginalTitle !== animeTitle) {
        originalTitleHTML = `
            <div class="block-section__content is-row">
                <h4 class="block-section__title">Оригинальное название</h4>
                <span>${animeOriginalTitle}</span>
            </div>
        `;
    }

    let genresHTML = '';
    if (animeGenres.length > 0) {
        genresHTML = `
            <div class="block-section__content is-row">
                <h4 class="block-section__title">Жанры</h4>
                <div class="meta">
                    ${animeGenres.map(genre => `<p class="tag genre-tag">${genres[genre]}</p>`).join(' ')}
                </div>
            </div>
        `;
    }

    let themesHTML = '';
    if (animeThemes.length > 0) {
        themesHTML = `
            <div class="block-section__content is-row">
                <h4 class="block-section__title">Темы</h4>
                <div class="meta">
                    ${animeThemes.map(theme => `<p class="tag theme-tag">${themes[theme]}</p>`).join(' ')}
                </div>
            </div>
        `;
    }

    let animeUrlHTML = '';
    if (animeURL && animeURL !== '' && animeURL !== 'null') {
        animeUrlHTML = `
            <div class="block-section__content is-row">
                <h4 class="block-section__title">Ссылка на аниме</h4>
                <div class="meta">
                    <ul class="anime-link">
                        <li><a href="${animeURL}" target="_blank">${animeURL.split('//')[1].split('/')[0]}</a></li>
                        <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="feather feather-link">
                            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
                            <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
                        </svg>
                    </ul>
                </div>
            </div>
        `;
    }

    let seriesFilmsCountHTML = '';
    if (seriesCount > 0 || filmsCount > 0) {
        seriesFilmsCountHTML = `
            <div class="block-section__content is-row">
                <h4 class="block-section__title">Всего в аниме</h4>
                <div class="meta">
                    ${seriesCount ? `<p>Серий: ${seriesCount}</p>` : ''}
                    ${filmsCount ? `<p>Фильмов: ${filmsCount}</p>` : ''}
                </div>
            </div>
        `;
    }
    const isThereInfo = originalTitleHTML || animeUrlHTML || genresHTML || themesHTML || seriesFilmsCountHTML
        ? 'd-block' : 'd-none';
    const isThereCharacters = Array.isArray(characters[Number(animeId)]) && characters[Number(animeId)].length > 0
        ? 'd-block' : 'd-none';

    const animeFields = `
        <div class="block-accent ${isThereInfo}">
            <div class="block-section stack-xs">
                ${originalTitleHTML}
                ${animeUrlHTML}
                ${genresHTML}
                ${themesHTML}
                ${seriesFilmsCountHTML}
            </div>
        </div>
        <div class="block-accent ${isThereCharacters}">
            <div class="block-section stack-xs">
                <h3 class="block-section__title">Персонажи</h3>

                <div id="characterContainer" class="characters-container"></div>

                <div class="d-flex justify-center">
                    <button id="allCharactersBtn" class="neon-btn secondary">Все персонажи</button>
                </div>
            </div>
        </div>
    `;

    const detailsContainer = document.getElementById('details');
    const previewContainer = document.getElementById('preview').querySelector('.anime-thumbnail-container');
    const seasonsAndFilmsContainer = document.getElementById('seasonsAndFilms');
    const switcherPreview = document.getElementById('switcherPreview');
    const currentPreviewIndexLabel = document.getElementById('currentPreviewIndex');

    detailsContainer.innerHTML = animeFields;
    seasonsAndFilmsContainer.innerHTML = seasons.join('');
    if (animePreviews.length <= 1) {
        switcherPreview.classList.toggle('hidden', true);
    } else {
        switcherPreview.classList.toggle('hidden', false);
    }
    currentPreviewIndexLabel.innerHTML = `
        <span class="number">1</span>
        <span class="separator">/</span>
        <span class="total">${animePreviews.length}</span>
    `;

    // Always render image container; if poster is missing/broken we mark it as broken (no default_preview fallback)
    if (animePreviews.length > 0) {
        previewContainer.innerHTML = `<img class="anime-thumbnail" alt="${animeTitle}">`;
        document.getElementById('prevArea').addEventListener('click', () => updatePreview(currentPreviewIndex - 1));
        document.getElementById('nextArea').addEventListener('click', () => updatePreview(currentPreviewIndex + 1));
    } else {
        previewContainer.innerHTML = `<img class="anime-thumbnail" alt="${animeTitle}">`;
        const fallbackColors = getPreviewColors(null);
        const img = previewContainer.querySelector('img');
        applyBrokenPreview(previewContainer, img, fallbackColors);
    }

    const previewImg = previewContainer.querySelector('img');
    if (previewImg) {
        previewImg.decoding = 'async';
        previewImg.addEventListener('error', (e) => {
            const img = e.target;
            if (!img) return;
            // If we intentionally left src empty or a bad URL happened, treat as broken
            const activePreview = animePreviews[currentPreviewIndex];
            const colors = getPreviewColors(activePreview);
            applyBrokenPreview(previewContainer, img, colors);
        });
        previewImg.addEventListener('load', (e) => {
            const img = e.target;
            if (!img) return;
            clearBrokenPreview(previewContainer, img);
        });
    }

    document.getElementById('allCharactersBtn').onclick = function () {
        showAnimeInfoCharacter(characters, Number(animeId));
    };

    const updatePreview = async (index) => {
        if (index < 0 || index >= animePreviews.length) return;
        currentPreviewIndex = index;
        const requestId = ++previewRequestId;

        const preview = animePreviews[currentPreviewIndex];
        const colors = getPreviewColors(preview);
        applyPreviewBackground(previewContainer, colors);

        const imgElement = previewContainer.querySelector('img');
        if (imgElement) {
            const url = preview?.image && preview.image !== 'null' ? preview.image : null;
            if (!url) {
                imgElement.removeAttribute('src');
                applyBrokenPreview(previewContainer, imgElement, colors);
            } else {
                clearBrokenPreview(previewContainer, imgElement);
                const cachedSrc = await getCachedPreviewSrc(url);
                if (requestId !== previewRequestId) return;
                if (!cachedSrc) {
                    imgElement.removeAttribute('src');
                    applyBrokenPreview(previewContainer, imgElement, colors);
                } else {
                    imgElement.src = cachedSrc;
                }
            }
        }

        currentPreviewIndexLabel.innerHTML = `
            <span class="number">${currentPreviewIndex + 1}</span>
            <span class="separator">/</span>
            <span class="total">${animePreviews.length}</span>
        `;

        // Prefetch neighbor images for smoother switching
        prefetchPreview(animePreviews[currentPreviewIndex + 1]?.image);
        prefetchPreview(animePreviews[currentPreviewIndex - 1]?.image);
    };

    void updatePreview(currentPreviewIndex);
    document.querySelectorAll('.star-rating-display').forEach(el => {
        const rating = parseInt(el.dataset.rating);
        renderStaticStarRating(el, rating);
    });
}

function renderWatchDates(watched, totalEpisodes = null, voiceActingArray = []) {
    if (!Array.isArray(watched) || watched.length === 0) return '';

    return watched.map((viewingBlock, index) => {
        const isFirst = index === 0;
        const title = isFirst
            ? 'Первый просмотр'
            : `Повторный просмотр №${index}`;

        // Собираем просмотренные серии
        const watchedEpisodes = new Set();
        viewingBlock.forEach(entry => {
            for (let i = Number(entry.from); i <= Number(entry.to); i++) {
                watchedEpisodes.add(i);
            }
        });

        // Генерация пометки
        let completenessNote = '';
        if (totalEpisodes) {
            const watchedCount = watchedEpisodes.size;
            completenessNote = ` <span style="color: #aaa">${watchedCount < totalEpisodes ? 'Не полностью' : 'Полностью'}</span>`;
        }

        // Озвучка
        const vaKey = Array.isArray(voiceActingArray) && voiceActingArray.length > index ? voiceActingArray[index] : null;
        const vaLabel = vaKey && voiceActing[vaKey] ? voiceActing[vaKey] : 'Озвучка не указана';

        const entries = viewingBlock.map(entry => {
            const isSingle = entry.from === entry.to;
            const fromTo = isSingle
                ? `Серия ${entry.from}`
                : `Серии ${entry.from}–${entry.to}`;
            const date = new Date(entry.date).toLocaleDateString();
            return `<p class="block-accent neutral"><span class="episode-info">${fromTo}</span><span class="date-highlight">${date}</span></p>`;
        }).join('');

        return `
            <div class="watch-tile stack-xs">
                <h4 class="block-section__title">${title}</h4>
                <div class="meta">
                    <p>${completenessNote}</p>
                    <p>${vaLabel}</p>
                </div>
                ${entries}
            </div>
        `;
    }).join('');
}

function renderWatchDatesFilms(watched, voiceActingArray = []) {
    if (!Array.isArray(watched) || watched.length === 0) return '';

    return watched.map((date, index) => {
        const isFirst = index === 0;
        const title = isFirst
            ? 'Первый просмотр'
            : `Повторный просмотр №${index}`;

        // Озвучка
        const vaKey = Array.isArray(voiceActingArray) && voiceActingArray.length > index ? voiceActingArray[index] : null;
        const vaLabel = vaKey && voiceActing[vaKey] ? voiceActing[vaKey] : 'Озвучка не указана';

        return `
            <div class="watch-tile stack-xs">
                <h4 class="block-section__title">${title}</h4>
                <div class="meta">
                    <p>${vaLabel}</p>
                </div>
                <p class="block-accent neutral"><span class="date-highlight">${new Date(date).toLocaleDateString()}</span></p>
            </div>
        `;
    }).join('');
}

function renderStaticStarRating(container, rating10) {
    const rating5 = rating10 / 2; // переводим в 5-балльную шкалу
    container.innerHTML = '';

    for (let i = 1; i <= 5; i++) {
        const star = document.createElement('span');
        star.classList.add('star');

        if (rating5 >= i) {
            star.classList.add('full');
        } else if (rating5 >= i - 0.5) {
            star.classList.add('half');
        }

        container.appendChild(star);
    }

    if (rating10 === 0) {
        container.innerHTML = '<span style="font-size: 90%; color: #999;">Без оценки</span>';
    }
}