import { genres, themes, filters } from './constants.js';

let lastAnimeLibrary = null;

function statusLabel(status) {
    if (status === 'ongoing') return 'Сейчас выходит';
    if (status === 'released') return 'Вышло';
    if (status === 'announcement') return 'Анонсировано';
    return status;
}

function syncRightPanelCheckbox(filterType, key, checked) {
    if (filterType === 'genres') {
        const container = document.getElementById('genreFilterContainer');
        const input = container?.querySelector(`input[type="checkbox"][value="${key}"]`);
        if (input) input.checked = checked;
        return;
    }

    if (filterType === 'themes') {
        const container = document.getElementById('themeFilterContainer');
        const input = container?.querySelector(`input[type="checkbox"][value="${key}"]`);
        if (input) input.checked = checked;
        return;
    }

    if (filterType === 'status') {
        const statusCheckboxes = [
            document.getElementById('ongoingCheckbox'),
            document.getElementById('announcementCheckbox')
        ];

        statusCheckboxes.forEach((checkbox) => {
            if (checkbox && checkbox.value === key) {
                checkbox.checked = checked;
            }
        });
    }
}

function setFilterEnabled(filterType, key, enabled) {
    if (!filters[filterType]) return;

    if (enabled) {
        if (!filters[filterType].includes(key)) filters[filterType].push(key);
    } else {
        filters[filterType] = filters[filterType].filter(item => item !== key);
    }

    syncRightPanelCheckbox(filterType, key, enabled);
}

function clearAllFilters() {
    Object.keys(filters).forEach(type => {
        filters[type] = [];
    });

    // Синхронизация правой панели
    document.querySelectorAll('#genreFilterContainer input[type="checkbox"]').forEach(input => {
        input.checked = false;
    });
    document.querySelectorAll('#themeFilterContainer input[type="checkbox"]').forEach(input => {
        input.checked = false;
    });
    const ongoingCheckbox = document.getElementById('ongoingCheckbox');
    if (ongoingCheckbox) ongoingCheckbox.checked = false;
    const announcementCheckbox = document.getElementById('announcementCheckbox');
    if (announcementCheckbox) announcementCheckbox.checked = false;

    const searchInput = document.getElementById('searchInput');
    if (searchInput) searchInput.value = '';
}

// Делегирование: клики по тегам снимают фильтр; кнопки очистки сбрасывают всё
document.addEventListener('click', (e) => {
    const clearBtn = e.target.closest('[data-action="clear-filters"], #clearFiltersBtn');
    if (clearBtn) {
        clearAllFilters();
        if (lastAnimeLibrary) searchAnime(lastAnimeLibrary);
        return;
    }

    const tag = e.target.closest('p.tag[data-filter-type][data-filter-key]');
    if (!tag) return;

    const filterType = tag.dataset.filterType;
    const key = tag.dataset.filterKey;
    if (!filterType || !key) return;

    setFilterEnabled(filterType, key, false);
    if (lastAnimeLibrary) searchAnime(lastAnimeLibrary);
});

function createFiltersRow(title, items, className, filterType) {
    const filtersHTML = document.createElement('div');
    filtersHTML.classList.add('block-section__content', 'is-row');

    const filtersTitle = document.createElement('h3');
    filtersTitle.classList.add('block-section__title');
    filtersTitle.textContent = title;
    filtersHTML.appendChild(filtersTitle);

    const filtersValues = document.createElement('div');
    filtersValues.classList.add('meta');
    filtersHTML.appendChild(filtersValues);

    items.forEach(({ key, label }) => {
        const p = document.createElement('p');
        p.classList.add('tag', className);
        p.dataset.filterType = filterType;
        p.dataset.filterKey = key;
        p.setAttribute('data-tooltip', 'Убрать из фильтра');

        const span = document.createElement('span');
        span.textContent = label;
        p.appendChild(span);

        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 24 24');
        svg.setAttribute('fill', 'none');
        svg.setAttribute('stroke', 'currentColor');
        svg.setAttribute('stroke-width', '4');

        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', 'M18 6L6 18M6 6l12 12');
        path.setAttribute('stroke-linecap', 'round');
        path.setAttribute('stroke-linejoin', 'round');

        svg.appendChild(path);
        p.appendChild(svg);

        filtersValues.appendChild(p);
    });
    
    return filtersHTML;
}

function clearSearchHighlights(root) {
    if (!root) return;

    const highlights = root.querySelectorAll('.search-highlight');
    if (highlights.length === 0) return;

    highlights.forEach((el) => {
        el.replaceWith(document.createTextNode(el.textContent || ''));
    });
}

function renderActiveFilters(filtersField) {
    filtersField.innerHTML = '';

    if (filters.genres.length !== 0) {
        const items = filters.genres
            .filter((key) => key in genres)
            .map((key) => ({ key, label: genres[key] }));
        const filtersRow = createFiltersRow('Жанры:', items, 'genre-tag', 'genres');
        filtersField.appendChild(filtersRow);
    }

    if (filters.themes.length !== 0) {
        const items = filters.themes
            .filter((key) => key in themes)
            .map((key) => ({ key, label: themes[key] }));
        const filtersRow = createFiltersRow('Темы:', items, 'theme-tag', 'themes');
        filtersField.appendChild(filtersRow);
    }

    if (filters.status.length !== 0) {
        const items = filters.status.map((key) => ({ key, label: statusLabel(key) }));
        const filtersRow = createFiltersRow('Статус:', items, 'status-tag', 'status');
        filtersField.appendChild(filtersRow);
    }

    if (filtersField.children.length > 0) {
        filtersField.classList.remove('hidden');
        const HTMLString = `
            <h2 class="block-section__title">
                Фильтры:
                <button class="neon-btn sm" id="clearFiltersBtn" data-action="clear-filters" data-tooltip="Очистить фильтры">Очистить</button>
            </h2>
        `;
        filtersField.insertAdjacentHTML('afterbegin', HTMLString);
    } else {
        filtersField.classList.add('hidden');
    }
}

export function searchAnime(anime_library) {
    lastAnimeLibrary = anime_library;
    const input = document.getElementById('searchInput');
    const filter = (input?.value || '').trim().toLowerCase();
    const filtersField = document.getElementById('filtersField');
    renderActiveFilters(filtersField);

    const hasTextFilter = filter.length > 0;
    const hasAnyFilter = filters.genres.length > 0 || filters.themes.length > 0 || filters.status.length > 0;
    const animeList = document.getElementById('animeList');
    const animeElements = Array.from(animeList.querySelectorAll('.series[animeId]'));

    let anyVisible = false;
    const notFoundElement = document.getElementById('notFound');
    if (notFoundElement) notFoundElement.remove();

    if (!hasTextFilter && !hasAnyFilter) {
        animeElements.forEach((animeEl) => {
            clearSearchHighlights(animeEl);
            animeEl.classList.remove('hidden');
        });
        return;
    }

    animeElements.forEach((animeEl) => {
        const animeId = Number(animeEl.getAttribute('animeId'));
        if (!Number.isFinite(animeId)) return;

        const data = anime_library.getById(animeId);
        if (!data) return;
        const animeGenres = Array.isArray(data?.details?.genres) ? data.details.genres : [];
        const animeThemes = Array.isArray(data?.details?.themes) ? data.details.themes : [];

        const genreMatch = filters.genres.length === 0 ||
            filters.genres.every((g) => animeGenres.includes(g));

        const themeMatch = filters.themes.length === 0 ||
            filters.themes.every((t) => animeThemes.includes(t));

        const statusMatch = checkStatusMatch(data);

        const shouldShow = genreMatch && themeMatch && statusMatch &&
            highlightMatches(animeEl, data, filter, hasTextFilter);

        animeEl.classList.toggle('hidden', !shouldShow);
        if (shouldShow) anyVisible = true;
    });

    if (!anyVisible) {
        animeList.insertAdjacentHTML('afterbegin', notFoundHTML);
    }
}
function checkStatusMatch(data) {
    if (filters.status.length === 0) return true;

    return filters.status.some((targetStatus) => {
        // Проверка сезонов
        const seasonMatch = data.seasons.some((season) => season.status === targetStatus);

        // Проверка фильмов (статус released)
        const filmMatch = targetStatus === 'released' &&
            data.films.some((film) => film.watched_date?.length > 0);

        return seasonMatch || filmMatch;
    });
}

// Подсветка совпадений и проверка наличия matches
function highlightMatches(animeEl, data, filter, hasTextFilter = filter.length > 0) {
    let foundMatch = false;

    // Очистка предыдущей подсветки
    clearSearchHighlights(animeEl);

    if (!hasTextFilter) {
        return true;
    }

    // Проверка основных заголовков
    const titleEl = animeEl.querySelector('.title');
    if (titleEl && matchingValues(data.title, filter)) {
        titleEl.innerHTML = highlightMatch(data.title, filter);
        foundMatch = true;
    }

    const origTitleEl = animeEl.querySelector('.original-title');
    if (!foundMatch && origTitleEl && matchingValues(data.original_title, filter)) {
        origTitleEl.innerHTML = highlightMatch(data.original_title, filter);
        foundMatch = true;
    }

    // Поиск в сезонах
    if (!foundMatch) {
        const seasonBlocks = animeEl.querySelectorAll('.season > div');
        data.seasons.forEach((season, idx) => {
            if (!foundMatch && seasonBlocks[idx]) {
                foundMatch = checkSeasonMatches(seasonBlocks[idx], season, filter);
            }
        });
    }

    // Поиск в фильмах
    if (!foundMatch) {
        const filmBlocks = animeEl.querySelectorAll('.film-entry');
        data.films.forEach((film, idx) => {
            if (!foundMatch && filmBlocks[idx]) {
                foundMatch = checkFilmMatches(filmBlocks[idx], film, filter);
            }
        });
    }

    return foundMatch;
}

// Проверка совпадений в сезоне
function checkSeasonMatches(seasonEl, seasonData, filter) {
    // Элементы сезона
    const dateEl = seasonEl.querySelector('p');
    const trackEls = seasonEl.querySelectorAll('.track-list a');

    // Проверка полей
    const fields = [
        seasonData.announcement_date,
        seasonData.season_name,
        seasonData.watched_date
    ];

    if (fields.some(field => matchingValues(field, filter))) {
        dateEl.innerHTML = highlightMatch(dateEl.textContent, filter);
        return true;
    }

    // Проверка треков
    for (let i = 0; i < seasonData.tracks.length; i++) {
        if (matchingValues(seasonData.tracks[i].track_name, filter) && trackEls[i]) {
            trackEls[i].innerHTML = highlightMatch(trackEls[i].textContent, filter);
            return true;
        }
    }

    return false;
}

// Проверка совпадений в фильме
function checkFilmMatches(filmEl, filmData, filter) {
    const fields = [
        filmData.title,
        filmData.watched_date
    ];

    if (fields.some(field => matchingValues(field, filter))) {
        filmEl.querySelector('p').innerHTML = highlightMatch(filmEl.textContent, filter);
        return true;
    }
    return false;
}

// Вспомогательные функции (без изменений)
function matchingValues(text, filter) {
    if (!filter) return true;
    if (text === null || text === undefined) return false;

    // Преобразование в строку для нестроковых значений
    const textString = typeof text === 'string' ? text : String(text);

    return textString.toLowerCase().includes(filter);
}

function highlightMatch(text, filter) {
    const rawText = text === null || text === undefined ? '' : String(text);
    if (!filter) return rawText;

    const escapedFilter = filter.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (!escapedFilter) return rawText;

    const regex = new RegExp(`(${escapedFilter})`, 'gi');
    return rawText.replace(regex, '<span class="search-highlight">$1</span>');
}

const notFoundHTML = `
    <div class="block stack-xs" id="notFound">
        <div class="block-accent warning d-flex gap-xs items-center">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M21 21L16.5143 16.5065M19 10.5C19 15.1944 15.1944 19 10.5 19C5.80558 19 2 15.1944 2 10.5C2 5.80558 5.80558 2 10.5 2C15.1944 2 19 5.80558 19 10.5Z" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>
            <h2 class="heading-reset">По выбранным фильтрам ничего не найдено</h2>
        </div>
        <div class="block-section stack-xs pos-relative">
            <div class="d-flex items-center gap-xs">
                <span>Попробуйте изменить или сбросить фильтры</span>
                <button class="neon-btn sm" data-action="clear-filters" data-tooltip="Очистить фильтры">Очистить</button>
            </div>
        </div>
    </div>
`;
