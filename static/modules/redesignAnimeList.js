import { createOrEditAnimeHTML } from './animeHTML.js';

let anime_library;

export function initRedesignModule(anime_library_link) {
    anime_library = anime_library_link
}

export function redesignAnimeList() {
    const animeList = document.getElementById('animeList');
    const tableMax = document.getElementById('radio-type-max-table');

    const isCompact = Boolean(tableMax?.checked);

    if (isCompact) {
        animeList.classList.add('compact')
    } else {
        animeList.classList.remove('compact')
    }

    animeList.querySelectorAll('.series[animeId]').forEach((animeEl) => {
        if (isCompact) {
            animeEl.classList.add('compact');
        } else {
            animeEl.classList.remove('compact');
        }

        // One-time upgrade path: old compact cards were rendered without actions/menu.
        // If we switch to list view and the element is missing the expected controls,
        // rebuild only that card.
        if (!isCompact && !animeEl.querySelector('.series-actions')) {
            const animeId = animeEl.getAttribute('animeId');
            const dataContent = anime_library.getById(Number(animeId));
            createOrEditAnimeHTML(dataContent, animeId, true);
        }
    });
}