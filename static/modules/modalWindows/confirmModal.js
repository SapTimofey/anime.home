import { SERVER_IP, SERVER_PORT } from '../constants.js';
import { closeModal, openModal } from './modalUtils.js';
import { fillStatisticsBlocks } from '../utils.js';
import { showAnimeInfo } from './animeInfoModal.js';

let anime_library;

export function initConfirmModal(anime_library_link) {
    anime_library = anime_library_link;
    document.getElementById('cancelDeleteBtn')?.addEventListener('click', closeConfirmModal);
}

export function showConfirmModal(animeId) {
    openModal('confirmModal');
    renderConfirmModal(animeId);
}

function closeConfirmModal() {
    closeModal('confirmModal');
}

function renderConfirmModal(animeId) {
    const confirmModal = document.getElementById('confirmModal');
    const deletedData = document.getElementById('deletedData');
    const confirmPoster = document.getElementById('confirmPoster');
    const confirmDelete = document.getElementById('confirmDelete');
    const note = document.getElementById('characterNote');

    confirmDelete.onclick = () => { deleteAnime(animeId) };

    const dataContent = anime_library.getById(Number(animeId));
    confirmModal.querySelector('h3').textContent = dataContent.title;

    deletedData.innerHTML = '';
    confirmPoster.innerHTML = '';
    note.innerHTML = '';
    note.className = '';

    deletedData.innerHTML += dataContent.anime_previews.length > 0
        ? `<p>Постеры: <span style="color: var(--text-dim)">${dataContent.anime_previews.length}</span></p>`
        : '';

    deletedData.innerHTML += dataContent.seasons.length > 0
        ? `<p>Сезоны: <span style="color: var(--text-dim)">${dataContent.seasons.length}</span></p>`
        : '';

    deletedData.innerHTML += dataContent.films.length > 0
        ? `<p>Фильмы: <span style="color: var(--text-dim)">${dataContent.films.length}</span></p>`
        : '';

    deletedData.innerHTML += dataContent.getTracksCount() > 0
        ? `<p>Треки: <span style="color: var(--text-dim)">${dataContent.getTracksCount()}</span></p>`
        : '';

    const { unique, nonUnique } = dataContent.getCharacterCountsForAnime(animeId);
    if (unique > 0 && nonUnique > 0) {
        note.className = 'confirm-note block-accent warning';
        note.innerHTML = `
        <p>Будут удалены: <strong>${unique}</strong> персонажей</p>
        <p>Сохранены и используются в других аниме: <strong>${nonUnique}</strong></p>
    `;
    } else if (unique > 0) {
        note.className = 'confirm-note block-accent danger';
        note.textContent = `Все персонажи относятся только к этому аниме и будут удалены (${unique})`;
    } else if (nonUnique > 0) {
        note.className = 'confirm-note block-accent neutral';
        note.textContent = `Все персонажи будут сохранены и используются в других аниме (${nonUnique})`;
    }

    const poster = dataContent.anime_previews[0]?.image;

    if (poster) {
        const img = document.createElement('img');
        img.src = poster;
        img.classList.add('anime-thumbnail');
        confirmPoster.appendChild(img);
    }
}

function deleteAnime(animeId) {
    closeConfirmModal();

    const series = document.querySelector(`[animeid="${animeId}"]`)

    fetch(`${SERVER_IP}:${SERVER_PORT}/deleteAnime/${animeId}`, {
        method: 'DELETE',
    })
        .then(response => response.text())
        .then(data => {
            const {message} = JSON.parse(data);
            console.log('Success:', message);
            series.remove();
            anime_library.delete(Number(animeId));
            fillStatisticsBlocks(anime_library, showAnimeInfo);
        })
        .catch((error) => {
            console.error('Error:', error);
        });
}