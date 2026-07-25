import { SERVER_IP, SERVER_PORT, errorHTML } from './constants.js';
import { createOrEditAnimeHTML } from './animeHTML.js';
import { showAnimeInfo } from './modalWindows/animeInfoModal.js';
import { createNewAnimeData, fillStatisticsBlocks } from './utils.js';
import { sortByAddedIndex } from './sort.js';

export async function loadAnime(anime_library) {
    const container = document.getElementById('animeList');

    const animeList = await fetchAnimeData();

    if (!animeList) return;

    container.innerHTML = '';

    animeList.forEach(anime => {
        const animeData = createNewAnimeData(anime, anime.anime_id);
        anime_library.add(animeData, anime.anime_id);
        
        createOrEditAnimeHTML(animeData, anime.anime_id, false);
    });

    // Initialize visible numbering and default order on first page load.
    sortByAddedIndex(anime_library);
    fillStatisticsBlocks(anime_library, showAnimeInfo);
}

async function fetchAnimeData() {
    let animeList = null;
    const url = `${SERVER_IP}:${SERVER_PORT}/getAnime`;
    try {
        const animeResponse = await fetch(url);
        if (!animeResponse.ok) {
            const error = new Error(`Ошибка данных: ${animeResponse.status} ${animeResponse.statusText || ''}`.trim());
            error.details = `${url}\nHTTP ${animeResponse.status} ${animeResponse.statusText || ''}`.trim();
            throw error;
        }

        animeList = await animeResponse.json();
        return animeList.sort((a, b) => a.anime_id - b.anime_id);
    } catch (error) {
        console.error('Произошла ошибка:', error);
        const details = error?.details || `${url}\n${error?.name || 'Error'}: ${error?.message || error}`;
        document.getElementById('animeList').innerHTML = errorHTML('Ошибка загрузки списка аниме', details);
        return animeList;
    }
}
