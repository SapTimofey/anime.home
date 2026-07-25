import { showAnimeInfo } from './modalWindows/animeInfoModal.js';
import { editContent } from './editContent.js';
import { showConfirmModal } from './modalWindows/confirmModal.js';
import { showAnimeModal } from './modalWindows/animeModal.js';

const LAZY_IMAGE_PLACEHOLDER_SRC = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==';
const DEFAULT_POSTER_COLORS = ['#777', '#555'];

function getPosterGradientColors(dataContent) {
    const rawColors = dataContent?.anime_previews?.[0]?.color;
    if (!Array.isArray(rawColors)) {
        return DEFAULT_POSTER_COLORS;
    }

    const validColors = rawColors
        .map((value) => String(value || '').trim())
        .filter((value) => /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value));

    if (validColors.length >= 2) {
        return [validColors[0], validColors[1]];
    }

    if (validColors.length === 1) {
        return [validColors[0], DEFAULT_POSTER_COLORS[1]];
    }

    return DEFAULT_POSTER_COLORS;
}

let lazyPosterObserver;
function getLazyPosterObserver() {
    if (lazyPosterObserver) return lazyPosterObserver;
    if (!('IntersectionObserver' in window)) return null;

    lazyPosterObserver = new IntersectionObserver(
        (entries, observer) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                const img = entry.target;
                const src = img.dataset?.src;
                if (src) {
                    img.src = src;
                    delete img.dataset.src;
                }
                observer.unobserve(img);
            });
        },
        {
            root: null,
            rootMargin: '250px 0px',
            threshold: 0.01,
        }
    );

    return lazyPosterObserver;
}

function ensurePosterLoading(animeElement, dataContent) {
    const container = animeElement.querySelector('.anime-thumbnail-container');
    const img = animeElement.querySelector('img.anime-thumbnail');

    if (container) {
        const colors = getPosterGradientColors(dataContent);
        container.style.background = `
            radial-gradient(ellipse at top, ${colors[0]}, transparent),
            radial-gradient(ellipse at bottom, ${colors[1]}, transparent)`;
    }

    if (!img) {
        container?.classList.add('has-broken');
        return;
    }

    img.loading = 'lazy';
    img.decoding = 'async';

    const observer = getLazyPosterObserver();
    const dataSrc = img.dataset?.src;
    if (!dataSrc) return;

    if (observer) {
        observer.observe(img);
        return;
    }

    img.src = dataSrc;
    delete img.dataset.src;
}

export function createOrEditAnimeHTML(dataContent, animeId, isEdit = false) {
    const animeHTML = createHTML(dataContent, animeId);
    
    // Создаем контейнер для преобразования строки в DOM
    const wrapper = document.createElement('div');
    wrapper.innerHTML = animeHTML;
    const animeElement = wrapper.firstElementChild;

    animeElement.querySelector('img.anime-thumbnail')?.addEventListener('error', (e) => {
        if (e.target?.dataset?.src) return;
        if (typeof e.target?.src === 'string' && e.target.src.startsWith('data:')) return;
        e.target.classList.add('is-broken');
        const container = e.target.closest('.anime-thumbnail-container');
        container.classList.add('has-broken');
        const colors = getPosterGradientColors(dataContent);
        container.style.background = `
            radial-gradient(ellipse at top, ${colors[0]}, transparent),
            radial-gradient(ellipse at bottom, ${colors[1]}, transparent)`;
    });

    attachAnimeEventHandlers(animeElement, animeId);

    insertAnimeHTML(animeElement, animeId, isEdit)
    ensurePosterLoading(animeElement, dataContent);
}

function createHTML(dataContent, animeId) {
    const {title, original_title, anime_previews, rating, seasons, films} = dataContent;
    const tableMax = document.getElementById('radio-type-max-table');
    const isCompact = Boolean(tableMax?.checked);

    let seasonHTML = '';
    let filmHTML = '';
    let seriesCount = 0;
    let filmsCount = 0;

    const anime_preview_url = anime_previews[0]?.image || '';

    seasons.forEach(season => {
        const seasonName = season.season_name;
        const seasonNumber = season.season_number;
        const seasonEpisodes = season.episode_count;
        const announcementDate = season.announcement_date;
        const tracks = season.tracks;
        const status = season.status;
        let isWatching = false;
        let isOngoingComplete = false;
        let isWatchedComplete = false;

        if (status === 'released' || status === 'ongoing') {
            seriesCount += status === 'released' ? seasonEpisodes : 0;
            let openingTracksHTML = '';
            let endingTracksHTML = '';

            let lastDate = '';
            let lastRangeText = '';
            let rewatchCount = season.watched_date?.length > 1 ? season.watched_date.length - 1 : 0;

            if (Array.isArray(season.watched_date)) {
                const lastViewBlock = season.watched_date[season.watched_date.length - 1];
                if (Array.isArray(lastViewBlock) && lastViewBlock.length > 0) {
                    const lastEntry = lastViewBlock[lastViewBlock.length - 1];
                    const from = lastEntry.from;
                    const to = lastEntry.to;
                    if (from === undefined || to === undefined) {
                        lastRangeText = `<span class="episode-info">серия ? / ${seasonEpisodes}</span>`;
                    } else { 
                        if (Number(to) !== seasonEpisodes) isWatching = true;
                        else isWatchedComplete = true;
                        lastRangeText = from === to
                            ? `<span class="episode-info">серия ${from} / ${seasonEpisodes}</span>`
                            : `<span class="episode-info">серии ${from}–${to} / ${seasonEpisodes}</span>`;
                    }
                    
                    const date = new Date(lastEntry.date).toLocaleDateString();
                    if (Number(to) === seasonEpisodes) {
                        lastDate = `<span class="date-highlight">${date}</span>`;
                    } else {
                        lastDate = `<span class="date-highlight partial">${date}</span>`;
                    }
                }
            }

            let progressText;
            if (status === 'ongoing') {
                const today = new Date();
                const startDate = new Date(announcementDate.split('T')[0]);
                const differenceInDays = Math.floor((today - startDate) / (1000 * 60 * 60 * 24));
                const releasedSeasonEpisodes = Math.max(0, Math.floor(differenceInDays / 7));
                const nextDate = new Date(startDate);
                nextDate.setDate(startDate.getDate() + (releasedSeasonEpisodes + 1) * 7);

                if (seasonEpisodes && seasonEpisodes.toString() !== '?' && releasedSeasonEpisodes >= seasonEpisodes) {
                    isOngoingComplete = true;
                }

                progressText = seasonEpisodes
                    ? `вышло: <span class="episode-count">${Math.min(releasedSeasonEpisodes, seasonEpisodes)} / ${seasonEpisodes}</span> серий`
                    : `вышло: <span class="episode-count">${releasedSeasonEpisodes} / ?</span> серий`;
            }


            tracks.forEach(track => {
                if (track.track_type === 'Opening') {
                    if (!track.track_url) {
                        openingTracksHTML += `
                            <div class="track-list track-opening">
                                <li data-tooltip="${track.track_name}${track.track_author ? ' — ' + track.track_author : ''}">OP ${track.track_number}</li>
                            </div>
                        `;
                    } else {
                        openingTracksHTML += `
                            <div class="track-list track-opening">
                                <li data-tooltip="${track.track_name}${track.track_author ? ' — ' + track.track_author : ''}">
                                    <a href="${track.track_url}" target="_blank">
                                        OP ${track.track_number}
                                        <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
                                            <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
                                        </svg>
                                    </a>
                                </li>
                            </div>
                        `;
                    }
                } else {
                    if (!track.track_url) {
                        endingTracksHTML += `
                            <div class="track-list track-ending">
                                <li data-tooltip="${track.track_name}${track.track_author ? ' — ' + track.track_author : ''}">ED ${track.track_number}</li>
                            </div>
                        `;
                    } else {
                        endingTracksHTML += `
                            <div class="track-list track-ending">
                                <li data-tooltip="${track.track_name}${track.track_author ? ' — ' + track.track_author : ''}">
                                    <a href="${track.track_url}" target="_blank">
                                        ED ${track.track_number}
                                        <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                                            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path>
                                            <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path>
                                        </svg>
                                    </a>
                                </li>
                            </div>
                        `;
                    }
                }
            });

            const watchStatusClass = isWatchedComplete
                ? 'status-watched'
                : isWatching
                    ? 'status-watching'
                    : 'status-not-watched';
            const seasonStatusClass = status === 'released'
                ? 'status-released'
                : status === 'announcement'
                    ? 'status-announcement'
                    : isOngoingComplete
                        ? 'status-released'
                        : 'status-ongoing';
            let finalHTML = '';
            if (status === 'released') {
                finalHTML = `
                    <p data-tooltip="${seasonName ? seasonName : 'Без названия'}" data-tooltip-additional="${seasonStatusClass} ${watchStatusClass}">
                        ${seasonNumber}:
                        ${lastDate
                            ? ` ${lastRangeText}${lastDate}`
                            : ''}
                    </p>
                `;
            } else if (status === 'ongoing') {
                finalHTML = `
                    <p data-tooltip="${seasonName ? seasonName : 'Без названия'}" data-tooltip-additional="${seasonStatusClass} ${watchStatusClass}">
                        ${seasonNumber}:
                        ${lastDate ? ` ${lastRangeText}${lastDate}<br>` : ''}
                        ${progressText ? '<span class="episode-info ongoing">' + progressText + '</span>' : ''}
                    </p>
                `;
            }
            seasonHTML += `
                <div class="block-section__content block-accent-status ${seasonStatusClass} ${watchStatusClass}">
                    ${finalHTML}
                `;
            if (openingTracksHTML || endingTracksHTML || rewatchCount > 0) {
                seasonHTML += `
                        <div class="meta">
                            ${openingTracksHTML ? openingTracksHTML : ''}
                            ${endingTracksHTML ? endingTracksHTML : ''}
                            ${rewatchCount > 0 ? `<span class="rewatch-count">Повторов: ${rewatchCount}</span>` : ''}
                        </div>
                    </div>
                `;
            } else {
                seasonHTML += `</div>`;
            }
        } else if (status === 'announcement'){
            seasonHTML += `
                <div class="block-section__content block-accent-status status-announcement status-not-watched">
                    <p data-tooltip="${seasonName ? seasonName : 'Без названия'}" data-tooltip-additional="status-announcement status-not-watched">
                        ${seasonNumber}: ${seasonEpisodes ? seasonEpisodes + ` серий` : `<span class="episode-info unknown">? серий</span>`} - Анонс:<span class="date-highlight announcement">${announcementDate}</span>
                    </p>
                </div>
            `;
        }
    });

    films.forEach(film => {
        filmsCount++;

        const title = film.title;
        let lastDate = '';
        let rewatchCount = film.watched_date?.length > 1 ? film.watched_date.length - 1 : 0;

        if (Array.isArray(film.watched_date)) {
            const lastViewBlock = film.watched_date[film.watched_date.length - 1];
            lastDate = new Date(lastViewBlock).toLocaleDateString();
        }
        filmHTML += `
            <div class="block-section__content block-accent status-film">
                <p data-tooltip="${title ? title : 'Без названия'}">
                    Полнометражный фильм<span class="date-highlight">${lastDate}</span>
                </p>
            `;
        if (rewatchCount > 0) {
            filmHTML += `
                    <div class="meta">
                        <span class="rewatch-count">Повторов: ${rewatchCount}</span>
                    </div>
                </div>
            `;
        } else {
            filmHTML += `</div>`;
        }
            
    });

    const ratingHTML = rating
        ? `<div class="star-rating-display" data-rating="${rating}"></div>`
        : ''
    
    const originalTitleHTML = original_title
        ? `<h3 class="original-title">${original_title}</h3>`
        : ''
    
    const HTMLStrings = {
        index: null,
        seasonHTML: seasonHTML,
        filmHTML: filmHTML,
        ratingHTML: ratingHTML,
        originalTitleHTML: originalTitleHTML,
        animePreviewHTML: anime_preview_url
            ? `<img src="${LAZY_IMAGE_PLACEHOLDER_SRC}" data-src="${anime_preview_url}" alt="${title}" class="anime-thumbnail" loading="lazy" decoding="async">`
            : '',
        title: title
    }

    HTMLStrings.seriesCountHTML = '';
    if (seriesCount || filmsCount) {
        HTMLStrings.seriesCountHTML += `
                <div class="series-meta">
                    ${seriesCount ? `<span class="meta-badge">${seriesCount} серий</span>` : ''}
                    ${filmsCount ? `<span class="meta-badge">${filmsCount} фильм${filmsCount > 1 ? 'ов' : ''}</span>` : ''}
                </div>
            `;
    }

    // Обработка режимов отображения
    if (!isCompact) {
        HTMLStrings.seasonHTML = HTMLStrings.seasonHTML 
            ? `<div class="block-section stack-xs">
                    <h3 class="block-section__title">Сезоны</h3>
                    ${HTMLStrings.seasonHTML}
                </div>` 
            : '';
        
        HTMLStrings.filmHTML = HTMLStrings.filmHTML 
            ? `<div class="block-section stack-xs">
                    <h3 class="block-section__title">Фильмы</h3>
                    ${HTMLStrings.filmHTML}
                </div>` 
            : '';
    }

    return createRowHTML({
        ...HTMLStrings,
    }, animeId, isCompact);
}

function createRowHTML(HTMLStrings = {}, animeId, isCompact = false) {
    const {
        index,
        seasonHTML = '',
        filmHTML = '',
        animePreviewHTML = '',
        ratingHTML = '',
        originalTitleHTML = '',
        seriesCountHTML = '',
        title
    } = HTMLStrings;

    const hasIndex = index !== null && index !== undefined && index !== '';
    const indexNumber = hasIndex ? Number(index) : NaN;
    const indexText = Number.isFinite(indexNumber) ? `#${indexNumber}` : '#-';

    return `
        <div class="block series${isCompact ? ' compact' : ''}" animeId="${animeId}">
            <div class="series-index">${indexText}</div>
            <div class="anime-thumbnail-container">
                ${animePreviewHTML}
            </div>
            <div class="series-main">
                <div class="series-header">
                    ${ratingHTML}
                    <div class="series-title">
                        <h2 class="title text-two-lines" data-tooltip="${title}">${title}</h2>
                        ${originalTitleHTML}
                        ${seriesCountHTML}
                    </div>
                </div>
            </div>
            <div class="series-extra">
                ${seasonHTML}
                ${filmHTML}
            </div>
            <div class="series-actions">
                <button class="actions-menu">⋮</button>
                <div class="series-menu">
                    <button class="menu-icon edit-button" data-tooltip="Редактировать аниме" data-tooltip-position="left">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M16.4745 5.40801L18.5917 7.52524M17.8358 3.54289L12.1086 9.27005C11.8131 9.56562 11.6116 9.94206 11.5296 10.3519L11 13L13.6481 12.4704C14.0579 12.3884 14.4344 12.1869 14.7299 11.8914L20.4571 6.16423C21.181 5.44037 21.181 4.26676 20.4571 3.5429C19.7332 2.81904 18.5596 2.81903 17.8358 3.54289Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>

                            <path d="M19 15V18C19 19.1046 18.1046 20 17 20H6C4.89543 20 4 19.1046 4 18V7C4 5.89543 4.89543 5 6 5H9" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                    </button>
                    <button class="menu-icon delete-button" data-tooltip="Удалить аниме" data-tooltip-position="left">
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M19 15V18C19 19.1046 18.1046 20 17 20H6C4.89543 20 4 19.1046 4 18V7C4 5.89543 4.89543 5 6 5H9" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                            <path d="M 12.986 2.696 L 21.304 11.014 M 21.304 2.696 L 12.986 11.014" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                    </button>
                </div>
            </div>
        </div>
    `;
}

function insertAnimeHTML(element, animeId, isEdit) {
    const container = document.getElementById('animeList');
    if (isEdit) {
        const currentElement = container.querySelector(`[animeId="${animeId}"]`);
        const currentIndexText = currentElement?.querySelector('.series-index')?.textContent;
        if (currentIndexText) {
            const newIndexElement = element.querySelector('.series-index');
            if (newIndexElement) newIndexElement.textContent = currentIndexText;
        }
        currentElement?.replaceWith(element);
    } else {
        container.insertAdjacentElement('afterbegin', element);
    }
}

function attachAnimeEventHandlers(element, animeId) {
    element.querySelectorAll('.anime-thumbnail-container, .title').forEach(el => {
        el.addEventListener('click', () => {
            // e.stopPropagation();
            showAnimeInfo(animeId)
        });
    });
    element.querySelector(`.edit-button`)
        .addEventListener('click', () => {
            // e.stopPropagation();
            editContent(animeId);
            showAnimeModal('Редактирование аниме', animeId);
        });
    element.querySelector(`.delete-button`)
        .addEventListener('click', () => {
            // e.stopPropagation();
            showConfirmModal(animeId);
        });
    // element.querySelector('.actions-menu')
    //     ?.addEventListener('click', (e) => {
    //         e.stopPropagation();
    //         element.querySelector('.series-menu').classList.toggle('open');
    //     });
}