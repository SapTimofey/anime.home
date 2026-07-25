import { createPosterWithColors } from './createPoster.js';
import { fetchCharactersInBatchesUnified } from './modalWindows/animeInfoCharactersModal.js';
import {
    addSeason,
    addFilm,
    addOpening,
    addEnding,
    addRepeatView,
    addFilmRepeatView,
} from './modalWindows/animeModalUtils.js';
import { drawCharacter } from './modalWindows/animeCharactersModal.js';
import { genres, themes } from './constants.js';

let anime_library;

export function initEditContentModule(anime_library_link) {
    anime_library = anime_library_link;
}

function setInputValueById(id, value) {
    const el = document.getElementById(id);
    if (!el) return;
    el.value = value ?? '';
}

function setLabeledJsonText({ elementId, values, attrName, className }) {
    const el = document.getElementById(elementId);
    if (!el) return;

    if (Array.isArray(values) && values.length) {
        el.parentElement.classList.toggle('hidden', false);
        values.forEach(value => {
            const span = document.createElement('p');
            span.textContent = genres[value] || themes[value] || value;
            span.classList.add('tag', className);
            el.appendChild(span);
        });
        el.setAttribute(attrName, JSON.stringify(values));
        return;
    }

    el.textContent = '';
    el.parentElement.classList.toggle('hidden', true);
    el.setAttribute(attrName, '');
}

function toDateInputValue(dateLike) {
    if (!dateLike) return '';
    const date = new Date(dateLike);
    if (Number.isNaN(date.getTime())) return '';
    // Use local date parts to avoid timezone shifting.
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

export function editContent(animeId) {
    const dataContent = anime_library.getById(Number(animeId));
    if (!dataContent) {
        console.warn('editContent: anime not found in library', animeId);
        return;
    }

    const {
        title,
        original_title,
        anime_url,
        anime_previews,
        seasons,
        films,
        details,
        characters: charactersByAnimeId
    } = dataContent;

    const characters = charactersByAnimeId?.[Number(animeId)] || [];

    fetchCharactersInBatchesUnified(characters, 15, 1000, '', null, 'progressBarContainerModal')
        .then(charactersInfo => {
            characters.forEach((character, index) => {
                character['info'] = charactersInfo[index];
            })
            const targetContainer = document.getElementById('characterListDetails');

            const newCharacters = characters.map(character => ({
                id: character.character_id,
                name: character.info.name,
                image: character.info.image,
                media: {
                    edges: [{ characterRole: character.roles[0]}]
                },
                roles: character.roles
            }));

            targetContainer.dataset.characters = JSON.stringify(newCharacters);

            targetContainer.innerHTML = '';

            if (newCharacters.length >= 4) {
                targetContainer.classList.toggle('hidden', false);

                // Показываем только первых 3
                const visibleCharacters = newCharacters.slice(0, 3);
                visibleCharacters.forEach(character => {
                    drawCharacter(character, targetContainer, 'characterListDetails');
                });

                // Добавляем надпись о скрытых
                const hiddenCount = newCharacters.length - visibleCharacters.length;
                const info = document.createElement('div');
                info.textContent = `И ещё ${hiddenCount} персонаж(а/ей) не показано`;
                info.style.color = '#aaa';
                info.style.padding = '8px';
                info.style.fontStyle = 'italic';
                targetContainer.appendChild(info);
            } else if (newCharacters.length > 0) {
                targetContainer.classList.toggle('hidden', false);

                // Если персонажей меньше 4 — показываем всех
                newCharacters.forEach(character => {
                    drawCharacter(character, targetContainer, 'characterListDetails');
                });
            } else {
                targetContainer.classList.toggle('hidden', true);
            }
        })
        .catch(error => {
            console.error('Ошибка при получении персонажей:', error);
        });

    // Получаем контейнер для полей ввода сезонов
    const seasonsContainer = document.getElementById('seasonsContainer');

    // Очищаем контейнер перед добавлением новых данных
    seasonsContainer.innerHTML = '';

    setInputValueById('animeTitle', title);
    setInputValueById('animeOriginalTitle', original_title);
    setInputValueById('animeUrl', anime_url);

    const imgContainer = document.getElementById('imgContainer');
    imgContainer.innerHTML = '';
    anime_previews.forEach(preview => {
        createPosterWithColors(preview.image, preview.season, imgContainer, preview.color);
    });

    setLabeledJsonText({
        elementId: 'animeGenre',
        className: 'genre-tag',
        values: details?.genres || [],
        attrName: 'genres'
    });
    setLabeledJsonText({
        elementId: 'animeTheme',
        className: 'theme-tag',
        values: details?.themes || [],
        attrName: 'themes'
    });

    seasons.forEach(season => {
        const seasonNumber = season.season_number;
        const seasonEpisodes = season.episode_count;
        const seasonDate = season.watched_date;
        const tracks = season.tracks;
        const status = season.status;
        const seasonVoiceActing = season.voice_acting.length > 0 ? season.voice_acting : null;

        addSeason({
            season: Number(seasonNumber.split(' ')[0]),
            part: seasonNumber.includes('часть') ? seasonNumber.split(' ')[2] : null,
            newSeason: season
        });
        const buttons = document.querySelectorAll('button.add-opening-button');
        tracks.forEach(track => {
            if (track.track_type === 'Opening') {
                addOpening(buttons[buttons.length - 1], {
                    trackNumber: track.track_number,
                    trackName: track.track_name,
                    trackAuthor: track.track_author,
                    trackUrl: track.track_url,
                });
            } else {
                addEnding(buttons[buttons.length - 1], {
                    trackNumber: track.track_number,
                    trackName: track.track_name,
                    trackAuthor: track.track_author,
                    trackUrl: track.track_url,
                });
            }
        });
        if (seasonDate?.length > 1) {
            seasonDate.slice(1, seasonDate.length).forEach((date, index) => {
                const buttons = document.querySelectorAll('button.add-repeat-view-button');
                const containerClass = status === 'released' ? 'released-block' : 'ongoing-block';
                const repeatVoiceActing = seasonVoiceActing ? (seasonVoiceActing[index + 1] || '') : '';

                const repeatValues = {
                    containerClass,
                    voiceActing: repeatVoiceActing,
                };

                if (date.length === 1 && Number(date[0].from) === 1 && Number(date[0].to) === seasonEpisodes) {
                    repeatValues.date = toDateInputValue(date[0].date);
                } else {
                    repeatValues.watchDates = date;
                }

                addRepeatView(buttons[buttons.length - 1], repeatValues);
            });
        }
    });

    films.forEach(film => {
        const title = film.title;
        const watched_date = film.watched_date;
        const voice_acting = film.voice_acting;
        // const studio = film.studio;
        const rating = film.rating;
        addFilm({
            title: title,
            date: watched_date[0],
            filmVoiceActing: voice_acting.length > 0 ? voice_acting[0] || '' : '',
            rating: rating,
        });
        if (watched_date?.length > 1) {
            watched_date.slice(1, watched_date.length).forEach((date, index) => {
                const buttons = document.querySelectorAll('button.add-film-repeat-view-button');
                addFilmRepeatView(buttons[buttons.length - 1], {
                    date: toDateInputValue(date),
                    voiceActing: voice_acting.length > 1 ? (voice_acting[index + 1] || '') : '',
                });
            });
        }
    });
}