import { genres, themes, filters, featureAvailability } from './constants.js';
import { searchAnime } from './search.js';
import {
    sortByAddedIndex,
    sortByWatchedIndex,
    sortByAnimeRating,
    sortByAnimeSeriesCount,
    sortByAnimeTitle,
    reverseAnimeList
} from './sort.js';
import { redesignAnimeList } from './redesignAnimeList.js';
import { initSegSlider } from './utils.js';

let anime_library;

export function initRightPanel(anime_library_link) {
    anime_library = anime_library_link;
    fillGenresAndThemes();

    const toggleGenreButton = document.getElementById('toggleGenreButton');
    const toggleThemeButton = document.getElementById('toggleThemeButton');
    const genreContainer = document.getElementById('genreFilterContainer');
    const themeContainer = document.getElementById('themeFilterContainer');

    // Добавляем обработчик события
    toggleGenreButton.addEventListener('click', () => handleToggle(toggleGenreButton, genreContainer));
    toggleThemeButton.addEventListener('click', () => handleToggle(toggleThemeButton, themeContainer));

    // Обработчики для переключения вида
    initSegSlider(document.getElementById('segmentedToggleViewType'));
    document.getElementById('radio-type-list')?.addEventListener('change', redesignAnimeList);
    document.getElementById('radio-type-max-table')?.addEventListener('change', redesignAnimeList);
    document.getElementById('radio-type-min-table')?.addEventListener('change', redesignAnimeList);
    
    // Обработчики сортировки
    document.getElementById('radio-0')?.addEventListener('change', () => sortByWatchedIndex(anime_library));
    document.getElementById('radio-1')?.addEventListener('change', () => sortByAddedIndex(anime_library));
    document.getElementById('radio-2')?.addEventListener('change', () => sortByAnimeTitle(anime_library));
    document.getElementById('radio-3')?.addEventListener('change', () => sortByAnimeRating(anime_library));
    document.getElementById('radio-4')?.addEventListener('change', () => sortByAnimeSeriesCount(anime_library));
    
    initSegSlider(document.getElementById('segmentedToggleSortDirection'));
    document.getElementById('radio-5')?.addEventListener('change', reverseAnimeList);
    document.getElementById('radio-6')?.addEventListener('change', reverseAnimeList);

    document.getElementById('ongoingCheckbox')?.addEventListener('change', (e) => handleFilterChange(e.target, 'status'));
    document.getElementById('announcementCheckbox')?.addEventListener('change', (e) => handleFilterChange(e.target, 'status'));
}

function hideUnavailableTaxonomyFilters() {
    const genreSection = document.getElementById('genreFilterContainer')?.closest('.block-section');
    const themeSection = document.getElementById('themeFilterContainer')?.closest('.block-section');

    if (genreSection && !featureAvailability.genres) {
        genreSection.classList.add('hidden');
        filters.genres = [];
    }

    if (themeSection && !featureAvailability.themes) {
        themeSection.classList.add('hidden');
        filters.themes = [];
    }
}

function handleToggle(button, container) {
    // Если блок свернут (имеет класс hidden)
    if (container.classList.contains('hidden')) {
        // Разворачиваем блок
        container.classList.remove('hidden');
        button.textContent = 'Свернуть';
        button.classList.add('is-open');
    } else {
        container.classList.add('hidden');
        button.textContent = 'Развернуть';
        button.classList.remove('is-open');
    }
}

function fillGenresAndThemes() {
    hideUnavailableTaxonomyFilters();
    if (!featureAvailability.genres && !featureAvailability.themes) {
        return;
    }

    const genreFilterContainer = document.getElementById('genreFilterContainer');
    const themeFilterContainer = document.getElementById('themeFilterContainer');

    if (!genreFilterContainer || !themeFilterContainer) {
        return;
    }

    if (featureAvailability.genres) {
        for (const genre in genres) {
            const label = document.createElement('label');
            label.classList.add('neon-checkbox');

            const input = document.createElement('input');
            input.type = 'checkbox';
            input.value = genre;

            const span = document.createElement('span');
            span.textContent = genres[genre];

            // Добавляем обработчик изменения состояния чекбокса
            input.onchange = function() {
                handleFilterChange(input, 'genres');
            }

            label.appendChild(input);
            label.appendChild(span);
            genreFilterContainer.appendChild(label);
        }
    }

    if (featureAvailability.themes) {
        for (const theme in themes) {
            const label = document.createElement('label');
            label.classList.add('neon-checkbox');

            const input = document.createElement('input');
            input.type = 'checkbox';
            input.value = theme;

            const span = document.createElement('span');
            span.textContent = themes[theme];

            // Добавляем обработчик изменения состояния чекбокса
            input.onchange = function() {
                handleFilterChange(input, 'themes');
            }

            label.appendChild(input);
            label.appendChild(span);
            themeFilterContainer.appendChild(label);
        }
    }
}

export function handleFilterChange(input, filterType) {
    const value = input.value;
    const isChecked = input.checked;

    if (isChecked) {
        // Добавляем значение в список, если его там нет
        if (!filters[filterType].includes(value)) {
            filters[filterType].push(value);
        }
    } else {
        // Удаляем значение из списка
        filters[filterType] = filters[filterType].filter(item => item !== value);
    }

    searchAnime(anime_library);
}
