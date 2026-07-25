import { anime_library } from '../animeLibrary.js';
import { openModal, closeModal } from './modalUtils.js';
import { initSegSlider } from '../utils.js';
import { genres, themes, voiceActing } from '../constants.js';

import { createBarChartForRating } from '../charts/ratingChart.js';
import { createGenreBarChart } from '../charts/genreChart.js';
import { createThemeBarChart } from '../charts/themeChart.js';
import { createBarChartForWatchedAnime } from '../charts/watchedChart.js';
import { createBarChartForVoiceActing } from '../charts/voiceActingChart.js';

export function initStatisticsModal() {
    document.getElementById('numberOfAnimeWatched')?.addEventListener('click', showStatisticsModal);
    document.getElementById('closeInfoBtn')?.addEventListener('click', closeStatisticsModal);
    initSegSlider(document.getElementById('statisticsTabs'));

    // Вкладки
    document.getElementById('generalTab')?.addEventListener('click', (e) => {openTab(e, 'generalStatisticsTab'); createGeneralStatisticsTab();});
    document.getElementById('watchedTab')?.addEventListener('click', (e) => {openTab(e, 'watchedAnimeDiagramContainer'); createBarChartForWatchedAnime()});
    document.getElementById('genreTab')?.addEventListener('click', (e) => {openTab(e, 'genreDiagramContainer'); createGenreBarChart(anime_library)});
    document.getElementById('themeTab')?.addEventListener('click', (e) => {openTab(e, 'themeDiagramContainer'); createThemeBarChart(anime_library)});
    document.getElementById('ratingTab')?.addEventListener('click', (e) => {openTab(e, 'ratingDiagramContainer'); createBarChartForRating()});
    document.getElementById('voiceActingTab')?.addEventListener('click', (e) => {openTab(e, 'voiceActingDiagramContainer'); createBarChartForVoiceActing()});
    document.getElementById('tracksTab')?.addEventListener('click', (e) => {openTab(e, 'allTracks'); addAllTracks()});
}

function showStatisticsModal() {
    openModal('statisticsModal');
    createGeneralStatisticsTab();
}

function closeStatisticsModal() {
    closeModal('statisticsModal');
}

function openTab(evt, tabName) {
    const modalRoot = evt.currentTarget.closest('.modal') || document.getElementById('statisticsModal');
    if (!modalRoot) return;

    const tabContent = modalRoot.getElementsByClassName('tab-content');
    for (let i = 0; i < tabContent.length; i++) {
        tabContent[i].classList.toggle('hidden', true);
    }

    const tabLinks = modalRoot.getElementsByClassName('tab-links');
    for (let i = 0; i < tabLinks.length; i++) {
        tabLinks[i].classList.remove('active');
    }

    const currentTab = modalRoot.querySelector(`#${tabName}`);
    if (!currentTab) return;

    currentTab.classList.toggle('hidden', false);
    evt.currentTarget.classList.add("active");
}

function createGeneralStatisticsTab() {
    const stats = anime_library.getGeneralStatistics();
    const generalStatistics = document.getElementById('generalStatistics');
    const animeFactsPanel = document.getElementById('animeFactsPanel');
    const collectionPanel = document.getElementById('collectionPanel');

    generalStatistics.innerHTML = `
        <h1 class="statistics-section__title">За все время</h1>
        <div class="statistics-section">
            <div class="block-accent">
                <div class="stat-card">
                    <h3 class="stat-card__title">Количество аниме</h3>
                    <span class="stat-value">${stats.totalAnime}</span>
                </div>
            </div>
            <div class="block-accent">
                <div class="stat-card">
                    <h3 class="stat-card__title">Количество серий</h3>
                    <span class="stat-value">${stats.totalSeries}</span>
                </div>
            </div>
            <div class="block-accent">
                <div class="stat-card">
                    <h3 class="stat-card__title">Количество фильмов</h3>
                    <span class="stat-value">${stats.totalFilms}</span>
                </div>
            </div>
            <div class="block-accent">
                <div class="stat-card">
                    <h3 class="stat-card__title">Время просмотра</h3>
                    <span class="stat-value">${stats.totalWatchTimeFormatted}</span>
                </div>
            </div>
        </div>
    `;

    animeFactsPanel.innerHTML = `
        <h1 class="statistics-section__title">Интересные факты</h1>
        <div class="statistics-section">
            <div class="block-accent">
                <div class="stat-card">
                    <h3 class="stat-card__title">Самый насыщенный год</h3>
                    <span class="stat-value">${stats.busiestYear}</span>
                </div>
            </div>
            <div class="block-accent">
                <div class="stat-card">
                    <h3 class="stat-card__title">Любимый жанр</h3>
                    <span class="stat-value">${genres[stats.favoriteGenre] || stats.favoriteGenre}</span>
                </div>
            </div>
            <div class="block-accent">
                <div class="stat-card">
                    <h3 class="stat-card__title">Любимая тема</h3>
                    <span class="stat-value">${themes[stats.favoriteTheme] || stats.favoriteTheme}</span>
                </div>
            </div>
            <div class="block-accent">
                <div class="stat-card">
                    <h3 class="stat-card__title">Любимая студия озвучки</h3>
                    <span class="stat-value">${voiceActing[stats.favoriteVoiceActing] || stats.favoriteVoiceActing}</span>
                </div>
            </div>
        </div>
    `;

    collectionPanel.innerHTML = `
        <h1 class="statistics-section__title">Коллекция</h1>
        <div class="statistics-section">
            ${Object.entries(stats.typesCount).map(([type, count]) => `
                <div class="block-accent">
                    <div class="stat-card">
                        <h3 class="stat-card__title">${type}</h3>
                        <span class="stat-value">${count}</span>
                    </div>
                </div>
            `).join('')}
        </div>
    `;

    // const renderCards = (list, isOngoing) => {
    //     if (list.length === 0) {
    //         return `
    //             <div class="statistics-section">
    //                 <div class="block-accent bottom stat-card">
    //                     <span>Нет данных для отображения.</span>
    //                 </div>
    //             </div>
    //         `;
    //     }

    //     return `
    //         <div class="statistics-section">
    //             ${list.map(item => `
    //                 <div class="block-accent bottom stat-card">
    //                     <h2 class="text-two-lines" data-tooltip="${item.animeTitle}">${item.animeTitle}</h2>

    //                     <p class="stat-line">
    //                         <span class="stat-label">Сезон</span>
    //                         <span class="stat-value">${item.seasonTitle}</span>
    //                     </p>
    //                     <p class="stat-line">
    //                         <span class="stat-label">Дата начала</span>
    //                         <span class="stat-value">${item.startDate || 'неизвестно'}</span>
    //                     </p>
    //                     ${isOngoing
    //                         ? `<p class="stat-line">
    //                             <span class="stat-label">Серии</span>
    //                             <span class="stat-value">${item.airedEpisodes}/${item.episodes}</span>
    //                         </p>`
    //                         : `<p class="stat-line">
    //                             <span class="stat-label">Эпизодов</span>
    //                             <span class="stat-value">${item.episodes}</span>
    //                         </p>`
    //                     }
    //                 </div>
    //             `).join('')}
    //         </div>
    //     `;
    // };

    // document.getElementById('ongoingPanel').innerHTML = `
    //     <h1 class="statistics-section__title">Сейчас выходят</h1>
    //     ${renderCards(stats.ongoingTop, true)}
    // `;

    // document.getElementById('announcementPanel').innerHTML = `
    //     <h1 class="statistics-section__title">Анонсированы</h1>
    //     ${renderCards(stats.announcementTop, false)}
    // `;
}

function addAllTracks() {
    const tracksStats = anime_library.getTracksStatistics();
    const tracksContainer = document.getElementById('allTracksContainer');
    const totalTracksCountEl = document.getElementById('totalTracksCount');

    const opCountEl = document.getElementById('opCount');
    const edCountEl = document.getElementById('edCount');
    tracksContainer.innerHTML = '';

    tracksStats.animeTracks.forEach(animeData => {
        const trackContainer = document.createElement('div');
        trackContainer.classList.add('block-section');

        const animeTitle = document.createElement('h4');
        animeTitle.classList.add('anime-title');
        animeTitle.textContent = animeData.title;
        trackContainer.appendChild(animeTitle);

        animeData.seasons.forEach(season => {
            const seasonName = season.seasonName;
            const seasonNumber = season.seasonNumber;
            const tracks = season.tracks;

            if (tracks.length) {
                const seasonContainer = document.createElement('div');
                seasonContainer.classList.add('block-section__content', 'season-row');

                const meta = document.createElement('div');
                meta.classList.add('meta');

                const seasonHeader = document.createElement('label');
                seasonHeader.classList.add('season-title');
                seasonHeader.textContent = `${seasonNumber}${seasonName ? ` — "${seasonName}"` : ''}`;
                seasonContainer.appendChild(seasonHeader);

                tracks.forEach(track => {
                    const type = track.track_type;
                    if (type === 'Opening') {
                        const tracksList = document.createElement('div');
                        tracksList.classList.add('track-list', 'track-opening');

                        if (track.track_url) {
                            tracksList.innerHTML = `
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
                            `;
                            
                        } else {
                            tracksList.innerHTML = `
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
                            `;
                        }
                        
                        meta.appendChild(tracksList);
                    } else {
                        const tracksList = document.createElement('ul');
                        tracksList.classList.add('track-list', 'track-ending');

                        if (track.track_url) {
                            tracksList.innerHTML = `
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
                            `;
                        } else {
                            tracksList.innerHTML = `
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
                            `;
                        }

                        meta.appendChild(tracksList);
                    }
                    seasonContainer.appendChild(meta);
                });
                trackContainer.appendChild(seasonContainer);
            }
        });

        const hasTracks = trackContainer.querySelector('.track-list') !== null;
        if (hasTracks) tracksContainer.appendChild(trackContainer);
    });

    totalTracksCountEl.textContent = `${tracksStats.totalTrackCount}`;
    opCountEl.textContent = `${tracksStats.opCount}`;
    edCountEl.textContent = `${tracksStats.edCount}`;
}
