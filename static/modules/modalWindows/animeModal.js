import { SERVER_IP, SERVER_PORT, workers, voiceActing} from '../constants.js';
import { openModal, closeModal } from './modalUtils.js';
import { addSeason, addFilm, resetSeasonFilmZIndex } from './animeModalUtils.js';
import { showAnimeInfo } from './animeInfoModal.js';
import { customSelectList } from '../customSelector.js';
import { anime_library } from '../animeLibrary.js';
import { createNewAnimeData, fillStatisticsBlocks } from '../utils.js';

let createOrEditAnimeHTML;
let handler;

export function initAnimeModal(createOrEditAnimeHTMLLink) {
    createOrEditAnimeHTML = createOrEditAnimeHTMLLink;
    document.getElementById('showModalButton')?.addEventListener('click', () => showAnimeModal('Добавить новое аниме'));
    document.getElementById('closeModalBtn')?.addEventListener('click', closeAnimeModal);
    document.getElementById('addSeasonButton')?.addEventListener('click', addSeason);
    document.getElementById('addFilmButton')?.addEventListener('click', addFilm);
}

export function showAnimeModal(title, animeId = null) {
    const animeModal = document.getElementById('animeModal');
    animeModal.querySelector('h2').textContent = title;
    openModal('animeModal');

    if (animeId) {
        handler = () => saveAnimeEdit(animeId);
        document.getElementById('saveButton').addEventListener('click', handler);
    } else {
        document.getElementById('saveButton').addEventListener('click', saveAnime);
    }
}

function closeAnimeModal() {
    closeModal('animeModal');
    
    // Завершаем все workers
    Object.values(workers).forEach(worker => {
        worker.terminate();  // Завершаем worker
        delete workers[worker];  // Удаляем из списка
    });

    clearModalInputs();
}

function saveAnime() {
    const values = getValuesFromForm();
    const { formData, dataContent } = values || {};

    if (formData) {
        fetch(`${SERVER_IP}:${SERVER_PORT}/saveAnime`, {
            method: 'POST',
            body: formData
        })
            .then(response => response.text())
            .then(data => {
                const {message, animeId, previewImages} = JSON.parse(data);
                dataContent.anime_previews = JSON.parse(previewImages);
                console.log('Success:', message);

                dataContent.characters = {
                    [animeId]: dataContent.characters || []
                };

                dataContent.added_index = Number(formData.get('added_index'));
                const animeData = createNewAnimeData(dataContent, animeId);
                anime_library.add(animeData, animeId);

                fillStatisticsBlocks(anime_library, showAnimeInfo);

                createOrEditAnimeHTML(animeData, animeId);
                closeAnimeModal();
            })
            .catch((error) => {
                console.error('Error:', error);
            });
    }
}

function saveAnimeEdit(animeId) {
    const values = getValuesFromForm({ animeId });
    const { formData, dataContent} = values || {};

    if (formData) {
        fetch(`${SERVER_IP}:${SERVER_PORT}/changeAnime/${animeId}`, {
            method: 'PUT',
            body: formData
        })
            .then(response => response.text())
            .then(data => {
                const {message, previewImages} = JSON.parse(data);
                dataContent.anime_previews = JSON.parse(previewImages);
                console.log('Success:', message);

                dataContent.characters = {
                    [animeId]: dataContent.characters || []
                };

                dataContent.added_index = anime_library.getIndexById(animeId);
                const animeData = createNewAnimeData(dataContent, animeId);
                anime_library.set(animeData, animeId);

                fillStatisticsBlocks(anime_library, showAnimeInfo);

                createOrEditAnimeHTML(animeData, animeId, true);
                closeAnimeModal();
            })
            .catch((error) => {
                console.error('Error:', error);
            });
    }
}

function clearModalInputs() {
    document.getElementById('animeTitle').value = '';
    document.getElementById('animeOriginalTitle').value = '';

    document.getElementById('animeGenre').innerHTML = '';
    document.getElementById('animeGenre').parentElement.classList.toggle('hidden', true);
    document.getElementById('animeGenre').setAttribute('genres', '');

    document.getElementById('animeTheme').innerHTML = '';
    document.getElementById('animeTheme').parentElement.classList.toggle('hidden', true);
    document.getElementById('animeTheme').setAttribute('themes', '');

    document.getElementById('imgContainer').innerHTML = ``;
    document.getElementById('animeUrl').value = '';
    document.getElementById('animePreview').value = '';

    const stars = document.querySelectorAll('.star-rating input[type="radio"]');

    stars.forEach(star => {
        if (star.checked) star.click();
    });

    document.getElementById('seasonsContainer').innerHTML = '';
    resetSeasonFilmZIndex();

    const container = document.getElementById('characterListDetails');
    container.innerHTML = '';
    container.classList.toggle('hidden', true);
    container.dataset.characters = '';
    document.getElementById('characterList').innerHTML = '';

    document.getElementById('saveButton').removeEventListener('click', saveAnime);
    document.getElementById('saveButton').removeEventListener('click', handler);
    handler = null;

    document.getElementById('animeModal').querySelectorAll('.is-error').forEach(el => el.classList.remove('is-error'));

    customSelectList.destroyAll();
}

function parseJsonDataset(value, fallback) {
    if (!value) return fallback;
    try {
        return JSON.parse(value);
    } catch {
        return fallback;
    }
}

function markInputError(element) {
    element?.classList.add('is-error');
}

function collectTrackInputs(fields, { sectionSelector, itemSelector, trackType }) {
    const section = fields.querySelector(sectionSelector);
    if (!section) return { tracks: [], isValid: true };

    const tracks = [];
    let isValid = true;

    section.querySelectorAll(itemSelector).forEach(item => {
        const numberInput = item.querySelector('input[placeholder="Номер (например, 1)"]');
        const nameInput = item.querySelector('input[placeholder="Название трека"]');
        const authorInput = item.querySelector('input[placeholder="Автор трека"]');
        const urlInput = item.querySelector('input[placeholder="Ссылка на видео или источник"]');

        const trackNumber = numberInput?.value ?? '';
        const trackName = nameInput?.value ?? '';
        const trackAuthor = authorInput?.value ?? '';
        const trackUrl = urlInput?.value || null;

        tracks.push({
            track_type: trackType,
            track_number: trackNumber,
            track_name: trackName,
            track_author: trackAuthor,
            track_url: trackUrl,
        });

        if (!trackNumber) {
            markInputError(numberInput);
            isValid = false;
        }
        if (!trackName) {
            markInputError(nameInput);
            isValid = false;
        }
    });

    return { tracks, isValid };
}

function getVoiceActingContainers(root) {
    if (!root) return [];

    const hiddenInputs = Array.from(root.querySelectorAll('.custom-select-container input[name="voiceActing"]'));
    const containers = hiddenInputs
        .map(input => input.closest('.custom-select-container'))
        .filter(Boolean);

    // Убираем дубликаты, сохраняя порядок в DOM
    return Array.from(new Set(containers));
}

function parseVoiceActingSelectors(containers, { skipValidation = false } = {}) {
    const keys = [];
    let isValid = true;

    containers.forEach(container => {
        const selected = container.querySelector('.custom-select-selected');
        const hidden = container.querySelector('input[name="voiceActing"]');

        let key = (selected?.dataset?.value ?? hidden?.value ?? '').trim();
        if (key === '') key = null;

        if (!skipValidation && key !== null && !(key in voiceActing)) {
            markInputError(selected || container);
            isValid = false;
        }

        keys.push(skipValidation ? null : key);
    });

    // const result = keys.every(val => val === null) ? [] : keys;
    return { keys: keys, isValid };
}

function collectVoiceActingKeys(root, { skipValidation = false } = {}) {
    const containers = getVoiceActingContainers(root);
    if (containers.length === 0) return { keys: [], isValid: true };
    return parseVoiceActingSelectors(containers, { skipValidation });
}

function toTimestamp(value) {
    if (!value) return null;
    const date = new Date(value);
    const timestamp = date.getTime();
    return Number.isFinite(timestamp) ? timestamp : null;
}

function getSeasonFirstWatchTimestamp(watchedDate) {
    if (!Array.isArray(watchedDate)) return null;

    const timestamps = watchedDate
        .flatMap(group => (Array.isArray(group) ? group : []))
        .map(item => toTimestamp(item?.date))
        .filter(ts => ts !== null);

    return timestamps.length > 0 ? Math.min(...timestamps) : null;
}

function getFilmFirstWatchTimestamp(watchedDate) {
    if (!Array.isArray(watchedDate)) return null;

    const timestamps = watchedDate
        .map(value => toTimestamp(value))
        .filter(ts => ts !== null);

    return timestamps.length > 0 ? Math.min(...timestamps) : null;
}

function assignWatchedIndexes({ seasons, films, lastWatchedIndex }) {
    let currentIndex = Number(lastWatchedIndex) || 0;
    const entries = [];

    seasons.forEach((season, order) => {
        const canHaveWatchedIndex = season.status === 'released' || season.status === 'ongoing';
        if (!canHaveWatchedIndex) {
            season.watched_index = null;
            return;
        }

        const timestamp = getSeasonFirstWatchTimestamp(season.watched_date);
        if (timestamp === null) {
            season.watched_index = null;
            return;
        }

        entries.push({ type: 'season', timestamp, order, payload: season });
    });

    films.forEach((film, order) => {
        const timestamp = getFilmFirstWatchTimestamp(film.watched_date);
        if (timestamp === null) {
            film.watched_index = null;
            return;
        }

        entries.push({ type: 'film', timestamp, order, payload: film });
    });

    entries
        .sort((a, b) => {
            if (a.timestamp !== b.timestamp) return a.timestamp - b.timestamp;
            if (a.type !== b.type) return a.type === 'season' ? -1 : 1;
            return a.order - b.order;
        })
        .forEach((entry) => {
            currentIndex += 1;
            entry.payload.watched_index = currentIndex;
        });
}

function getValuesFromForm(options = {}) {
    const { animeId = null } = options;
    const modal = document.getElementById('animeModal');
    const titleInput = document.getElementById('animeTitle');
    const originalTitleInput = document.getElementById('animeOriginalTitle');
    const animeUrlInput = document.getElementById('animeUrl');
    const seasonFields = document.querySelectorAll('.season-fields');
    const filmFields = document.querySelectorAll('.film-fields');
    const genreEl = document.getElementById('animeGenre');
    const themeEl = document.getElementById('animeTheme');

    const title = titleInput.value;
    const originalTitle = originalTitleInput.value || null;
    const animeURL = animeUrlInput.value || null;

    const genres = parseJsonDataset(genreEl.getAttribute('genres') || '', []);
    const themes = parseJsonDataset(themeEl.getAttribute('themes') || '', []);

    let necessarily = true;
    const seasons = [];
    const films = [];
    const formData = new FormData();
    const animePreviews = [];
    const images = [];
    const dataContent = {
        title: title,
        original_title: originalTitle,
        anime_url: animeURL,
        anime_previews: [],
        seasons: [],
        films: [],
        details: {
            genres: genres,
            themes: themes,
        },
        characters: [],
    };

    const characterListDetails = document.getElementById('characterListDetails');
    if (characterListDetails?.dataset?.characters) {
        const characters = parseJsonDataset(characterListDetails.dataset.characters, null);
        if (Array.isArray(characters)) {
            dataContent.characters = characters.map(character => ({
                character_id: character.id,
                roles: character.roles
            }));
        } else {
            console.error('Ошибка при разборе списка персонажей');
        }
    }

    // Сбросить стили перед проверкой
    modal.querySelectorAll('.is-error').forEach(el => el.classList.remove('is-error'));

    if (!title) {
        titleInput.classList.add('is-error');
        necessarily = false;
    }

    const posters = document.querySelectorAll('#imgContainer .poster-wrapper');
    for (let wrapper of posters) {
        const img = wrapper.querySelector('img');
        const seasonInput = wrapper.querySelector('input[type="text"]');
        const colors = wrapper.querySelectorAll('.color-hex');

        if (!img || !seasonInput || colors.length === 0) {
            wrapper.classList.add('is-error');
            necessarily = false;
            continue;
        }

        animePreviews.push({
            image: '',
            season: seasonInput.value,
            color: Array.from(colors).map(color => color.innerHTML)
        });

        const src = img.src;
        const isBase64 = /^data:image\/[a-z]+;base64,/.test(src);
        if (isBase64) {
            const filename =
                toLatin(title).toLowerCase() +
                '_' +
                toLatin(seasonInput.value).toLowerCase() +
                '.jpg';
            images.push(dataURLtoFile(src, filename));
        } else {
            images.push(src);
        }
    }

    seasonFields.forEach(fields => {
        const season = fields.querySelector('h2').textContent;
        let seasonName = null;
        let seasonVoiceActing = [];
        let episodes;
        let episodeDuration = null;
        let watched_date = [];
        let announcementDate = null;
        let tracks = [];

        const status = fields.querySelector('.segmented-toggle-status input[type="radio"]:checked').value;
        const type = fields.querySelector('.segmented-toggle-type input[type="radio"]:checked')?.value;
        const rating = Number(fields.querySelector('.stars input[type="radio"]:checked')?.value) || 0;

        let seasonBlock;
        if (status === 'released') {
            seasonBlock = fields.querySelector('.released-block');
        } else if (status === 'ongoing') {
            seasonBlock = fields.querySelector('.ongoing-block');
        }
        if (seasonBlock) {
            episodes = Number(seasonBlock.querySelector('input[placeholder="Количество серий"]')?.value);
            const durationInput = seasonBlock.querySelector('input[placeholder="Длительность серии в минутах"]');
            const parsedEpisodeDuration = Number(durationInput?.value);
            episodeDuration = Number.isFinite(parsedEpisodeDuration) && parsedEpisodeDuration > 0
                ? parsedEpisodeDuration
                : null;

            if (durationInput?.value && episodeDuration === null) {
                markInputError(durationInput);
                necessarily = false;
            }

            if (status === 'released' && (isNaN(episodes) || episodes < 1)) {
                markInputError(seasonBlock.querySelector('input[placeholder="Количество серий"]'));
                necessarily = false;
            }
            seasonName = seasonBlock.querySelector('input[placeholder="Название сезона"]').value || null;

            const isWatching = fields.querySelector('.ongoing-block .segmented-toggle-watch input[value="watch"]:checked');
            const skipWatchDates = status === 'ongoing' && !isWatching;
            const isWatchRequired = status === 'released' || (status === 'ongoing' && isWatching);

            const repeatPanel = fields.querySelector('.repeat-panel');
            const primaryVoice = collectVoiceActingKeys(seasonBlock, { skipValidation: skipWatchDates });
            const repeatVoice = collectVoiceActingKeys(repeatPanel, { skipValidation: skipWatchDates });

            seasonVoiceActing = [...primaryVoice.keys, ...repeatVoice.keys];
            if (!primaryVoice.isValid || !repeatVoice.isValid) necessarily = false;

            const dateInput = seasonBlock.querySelector('input[placeholder="Дата выхода первой серии"]');
            if (dateInput) {
                if (!dateInput.value) {
                    necessarily = false;
                    markInputError(dateInput);
                } else {
                    announcementDate = new Date(dateInput.value).toISOString();
                }
            }

            const repeatBlock = fields.querySelector('.repeat-panel');

            const containers = [
                ...seasonBlock?.querySelectorAll('.watch-dates-container') ?? [],
                ...repeatBlock?.querySelectorAll('.watch-dates-container') ?? []
            ];

            const simpleRows = containers.map(row => row.querySelectorAll('.watch-date-row'));

            if (!skipWatchDates) {
                simpleRows.forEach(rows => {
                    if (rows.length === 1 && !rows[0].querySelector('.episode-from')) {
                        const dateInput = rows[0].querySelector('input[type="date"]');
                        const date = dateInput.value;

                        if (!date && isWatchRequired) {
                            necessarily = false;
                            markInputError(dateInput);
                        } else if (date) {
                            watched_date.push([{
                                from: 1,
                                to: episodes,
                                date: new Date(date).toISOString(),
                            }]);
                        }
                    } else {
                        const watch = [];
                        rows.forEach(row => {
                            const dateInput = row.querySelector('input[type="date"]');
                            const fromInput = row.querySelector('input[placeholder="Серия с"]');
                            const toInput = row.querySelector('input[placeholder="по"]');

                            const date = dateInput.value;
                            const from = fromInput.value;
                            const to = toInput.value;

                            if (!from && isWatchRequired) {
                                necessarily = false;
                                markInputError(fromInput);
                            }
                            if (!to && isWatchRequired) {
                                necessarily = false;
                                markInputError(toInput);
                            }
                            if (!date && isWatchRequired) {
                                necessarily = false;
                                markInputError(dateInput);
                            } else if (from && to && date) {
                                watch.push({
                                    from: from,
                                    to: to,
                                    date: new Date(date).toISOString(),
                                });
                            }
                        });
                        if (watch.length > 0) watched_date.push(watch);
                    }
                });
            }

            const openingResult = collectTrackInputs(fields, {
                sectionSelector: '.opening-panel',
                itemSelector: '.opening-inputs',
                trackType: 'Opening',
            });
            tracks.push(...openingResult.tracks);
            if (!openingResult.isValid) necessarily = false;

            const endingResult = collectTrackInputs(fields, {
                sectionSelector: '.ending-panel',
                itemSelector: '.ending-inputs',
                trackType: 'Ending',
            });
            tracks.push(...endingResult.tracks);
            if (!endingResult.isValid) necessarily = false;

            if (!episodes && status === 'released') {
                markInputError(seasonBlock.querySelector('input[placeholder="Количество серий"]'));
                necessarily = false;
            }
        } else if (status === 'announcement'){
            episodes = fields.querySelector('.announcement-block input[type="number"]').value || 0;
            announcementDate = fields.querySelector('.announcement-block input[type="text"]').value;

            if (!announcementDate) {
                markInputError(fields.querySelector('.announcement-block input[type="text"]'));
                necessarily = false;
            }
        }
        const seasonPayload = {
            status: status,
            announcement_date: announcementDate,
            season_number: season,
            season_name: seasonName,
            episode_count: episodes,
            episode_duration: status === 'announcement' ? null : episodeDuration,
            watched_date: watched_date,
            watched_index: null,
            voice_acting: seasonVoiceActing,
            type: type,
            studio: null,
            rating: rating,
            tracks: tracks,
        };

        seasons.push(seasonPayload);
        dataContent.seasons.push(seasonPayload);
    });

    filmFields.forEach(fields => {
        const title = fields.querySelector('.film-fields input[placeholder="Название фильма"]').value || null;
        const watched_date = Array.from(fields.querySelectorAll('input[type="date"]')).map(date => {
            if (!date.value) {
                markInputError(date);
                necessarily = false;
            } else {
                return new Date(date.value).toISOString();
            }
        });

        const rating = Number(fields.querySelector('.stars input[type="radio"]:checked')?.value) || 0;

        const { keys: filmVoiceActing, isValid } = collectVoiceActingKeys(fields);
        if (!isValid) necessarily = false;

        const filmPayload = {
            title: title,
            watched_date: watched_date,
            watched_index: null,
            voice_acting: filmVoiceActing,
            studio: null,
            rating: rating,
        };

        films.push(filmPayload);
        dataContent.films.push(filmPayload);
    });

    assignWatchedIndexes({
        seasons,
        films,
        lastWatchedIndex: anime_library.getLastWatchedIndex({ excludeAnimeId: animeId })
    });

    const addedIndex = animeId === null
        ? anime_library.getNextIndex()
        : anime_library.getIndexById(animeId);

    formData.append('added_index', String(addedIndex));
    formData.append('title', title);
    formData.append('original_title', originalTitle);
    formData.append('previews', JSON.stringify(animePreviews));
    images.forEach(file => {
        formData.append('images', file);
    });
    formData.append('anime_url', animeURL);
    formData.append('seasons', JSON.stringify(seasons));
    formData.append('films', JSON.stringify(films));
    formData.append('details', JSON.stringify(dataContent.details));
    formData.append('characters', JSON.stringify((dataContent.characters)))

    if (necessarily) {
        return { formData: formData, dataContent: dataContent };
    } else {
        return null;
    }
}

function dataURLtoFile(dataUrl, filename) {
    const arr = dataUrl.split(',');
    const mime = arr[0].match(/:(.*?);/)[1];
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);

    while (n--) {
        u8arr[n] = bstr.charCodeAt(n);
    }

    return new File([u8arr], filename, { type: mime });
}

function toLatin(str) {
    const map = {
        'А': 'A', 'Б': 'B', 'В': 'V', 'Г': 'G', 'Д': 'D', 'Е': 'E', 'Ё': 'YO', 'Ж': 'ZH', 'З': 'Z',
        'И': 'I', 'Й': 'Y', 'К': 'K', 'Л': 'L', 'М': 'M', 'Н': 'N', 'О': 'O', 'П': 'P', 'Р': 'R',
        'С': 'S', 'Т': 'T', 'У': 'U', 'Ф': 'F', 'Х': 'KH', 'Ц': 'TS', 'Ч': 'CH', 'Ш': 'SH', 'Щ': 'SHCH',
        'Ы': 'Y', 'Э': 'E', 'Ю': 'YU', 'Я': 'YA', 'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd',
        'е': 'e', 'ё': 'yo', 'ж': 'zh', 'з': 'z', 'и': 'i', 'й': 'y', 'к': 'k', 'л': 'l', 'м': 'm',
        'н': 'n', 'о': 'o', 'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u', 'ф': 'f', 'х': 'kh',
        'ц': 'ts', 'ч': 'ch', 'ш': 'sh', 'щ': 'shch', 'ы': 'y', 'э': 'e', 'ю': 'yu', 'я': 'ya',
        'і': 'i', 'ї': 'yi', 'є': 'ye', 'ґ': 'g', 'Ь': '', 'ь': '', 'Ъ': '', 'ъ': '',
        ' ': '_', '!': '', '@': '', '#': '', '$': '', '%': '', '^': '', '&': '', '*': '',
        '(': '', ')': '', '+': '', '=': '', '{': '', '}': '', '[': '', ']': '', ';': '',
        ':': '', '"': '', "'": '', '\\': '', '|': '', ',': '', '<': '', '>': '', '/': '',
        '?': '', '~': '', '`': '', '—': '', '–': '', '.': ''
    };

    return str.split('')
        .map(char => map[char] || char)
        .join('')
        .replace(/[^\w-]/g, '') // Убрали точку из разрешённых символов
        .replace(/_+/g, '_')     // Убираем дубли подчёркиваний
        .replace(/-+/g, '-');    // Убираем дубли дефисов
}