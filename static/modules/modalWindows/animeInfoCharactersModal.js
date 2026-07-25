import { openModal, closeModal } from './modalUtils.js';
import { SERVER_IP, SERVER_PORT, roleMap } from '../constants.js';
import { applyPreviewBackground, applyBrokenPreview, clearBrokenPreview, getPreviewColors } from '../utils.js';

let anime_library;

let currentAbortController = null;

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

async function setAnimePreviewImage(imageContainer, img, preview) {
    if (!img) return;

    const colors = getPreviewColors(preview);
    applyPreviewBackground(imageContainer, colors);

    const url = preview?.image && preview.image !== 'null' ? preview.image : null;
    if (!url) {
        img.removeAttribute('src');
        applyBrokenPreview(imageContainer, img, colors);
        return;
    }

    clearBrokenPreview(imageContainer, img);
    const requestId = String(Date.now() + Math.random());
    img.dataset.previewRequestId = requestId;

    const cachedSrc = await getCachedPreviewSrc(url);
    if (img.dataset.previewRequestId !== requestId) return;

    if (!cachedSrc) {
        img.removeAttribute('src');
        applyBrokenPreview(imageContainer, img, colors);
        return;
    }

    img.src = cachedSrc;
}

export function initAnimeInfoCharacterModal(anime_library_link) {
    anime_library = anime_library_link;
    document.getElementById('closeAnimeInfoCharacterBtn')?.addEventListener('click', closeAnimeInfoCharacter);
}

export function showAnimeInfoCharacter(characters, currentAnimeId) {
    openModal('animeInfoCharacter');
    renderAnimeInfoCharacterModal(characters, currentAnimeId);
}

function renderAnimeInfoCharacterModal(characters, currentAnimeId) {
    if (currentAbortController) {
        currentAbortController.abort();
    }
    currentAbortController = new AbortController();
    const signal = currentAbortController.signal;

    const progressBarContainer = document.getElementById('progressBarContainer');
    progressBarContainer.classList.toggle('hidden', false);

    const animeTitle = anime_library.getById(Number(currentAnimeId)).title;
    const title = 'Получение персонажей из аниме: ' + animeTitle;
    fetchCharactersInBatchesUnified(characters[currentAnimeId], 15, 1000, title, signal)
        .then(charactersInfo => {
            charactersInfo.forEach(info => {
                Object.values(characters)
                    .flat()
                    .filter(character => character.character_id === info.id)
                    .forEach(character => character.info = info);
            });
            addCharactersToContainer(characters, 'characterContainerFull', currentAnimeId);
        })
        .catch(error => {
            console.error('Ошибка при получении персонажей:', error);
        });
}

function closeAnimeInfoCharacter() {
    if (currentAbortController) {
        currentAbortController.abort();
        currentAbortController = null;
    }

    clearPreviewCache();
    closeModal('animeInfoCharacter');

    document.getElementById('characterContainerFull').innerHTML = '';
    document.getElementById('characterContainerFilters').innerHTML = '';

    const progressBarContainer = document.getElementById('progressBarContainer');
    if (progressBarContainer) {
        progressBarContainer.classList.toggle('hidden', true);
        progressBarContainer.innerHTML = '';
    }
}

export async function fetchCharactersInBatchesUnified(characters, batchSize = 10, delayMs = 3000, titleText = '', signal = null, containerId = 'progressBarContainer') {
    const allResults = [];
    const totalCharacters = characters.length;

    const progressBarContainer = document.getElementById(containerId);
    progressBarContainer.classList.toggle('hidden', false);

    const progressWrapper = document.createElement('div');
    progressWrapper.className = titleText ? 'block progress-wrapper' : 'progress-wrapper';

    const progressTitle = document.createElement('div');
    progressTitle.innerText = titleText;
    progressTitle.className = titleText ? 'progress-title' : 'hidden';

    // Создаем элементы прогресс-бара
    const progressBarBackground = document.createElement('div');
    const progressBar = document.createElement('div');
    const progressText = document.createElement('span');

    // Настраиваем стили
    progressBarBackground.className = 'progress-bar-background';
    progressBar.className = 'progress-bar';
    progressText.className = 'progress-text';

    // Собираем структуру
    progressBarBackground.appendChild(progressBar);
    progressBarBackground.appendChild(progressText);
    progressWrapper.appendChild(progressTitle);
    progressWrapper.appendChild(progressBarBackground);
    progressBarContainer.appendChild(progressWrapper);

    function updateProgress(completed) {
        const percentage = (completed / totalCharacters) * 100;
        progressBar.style.width = `${percentage}%`;
        progressText.textContent = `${completed} из ${totalCharacters}`;
    }

    // Функция для проверки прерывания
    const checkAbort = () => {
        if (signal && signal.aborted) {
            throw new DOMException('Aborted', 'AbortError');
        }
    };

    for (let i = 0; i < characters.length; i += batchSize) {
        checkAbort();

        const batch = characters.slice(i, i + batchSize);
        try {
            const batchResult = await fetchCharactersBatchUnified(batch, signal);
            allResults.push(...batchResult);
        } catch(error) {
            console.error('Ошибка партии:', error);
        }

        updateProgress(Math.min(i + batchSize, totalCharacters));

        if (i + batchSize < characters.length) {
            await waitWithAbort(delayMs, signal);
        }
    }

    // Удаляем прогресс-бар после завершения
    progressBarContainer.removeChild(progressWrapper);
    progressBarContainer.classList.toggle('hidden', progressBarContainer.childElementCount === 0);
    return allResults;
}

function waitWithAbort(ms, signal) {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(resolve, ms);
        if (signal) {
            signal.addEventListener('abort', () => {
                clearTimeout(timer);
                reject(new DOMException('Aborted', 'AbortError'));
            });
        }
    });
}

async function fetchCharactersBatchUnified(characters, signal = null) {
    const maxRetries = 3;
    let lastError = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        // Если сигнал отменён до начала запроса – прерываем сразу
        if (signal && signal.aborted) {
            throw new DOMException('Aborted', 'AbortError');
        }

        try {
            const queryParts = characters.map((character, index) => `
                char${index}: Character(id: ${character.character_id}) {
                    id
                    name {
                        full
                        native
                    }
                    image {
                        large
                    }
                    gender
                }
            `);

            const fullQuery = `
                query {
                    ${queryParts.join('\n')}
                }
            `;

            const response = await fetch(`${SERVER_IP}:${SERVER_PORT}/anilist`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                },
                body: JSON.stringify({ query: fullQuery }),
                signal: signal
            });

            if (!response.ok) {
                throw new Error(`Ошибка запроса: ${response.status}`);
            }

            const json = await response.json();
            return Object.values(json.data);
        } catch (error) {
            lastError = error;

            // Если это ошибка отмены – пробрасываем сразу, повторять не нужно
            if (error.name === 'AbortError' || error.code === 20) { // DOMException AbortError
                throw error;
            }

            // Если это последняя попытка – выбрасываем ошибку с деталями
            if (attempt === maxRetries) {
                throw new Error(`Не удалось выполнить запрос после ${maxRetries} попыток: ${lastError.message}`);
            }

            // Иначе ждём задержку и пробуем снова
            console.warn(`Попытка ${attempt} для батча персонажей не удалась, повтор...`, error);
            await waitWithAbort(1000 * attempt, signal); // задержка 1с, 2с, 3с
        }
    }
}

export function addCharactersToContainer(charactersByAnime, containerId, currentAnimeId = null) {
    const container = document.getElementById(containerId);
    container.innerHTML = '';

    // Собираем всех персонажей с объединением по character_id
    const mergedCharacters = {};

    if (containerId !== 'characterContainer') {
        for (const animeId in charactersByAnime) {
            charactersByAnime[animeId].forEach(character => {
                const id = character.character_id;

                // Клонируем и добавляем [animeId] к каждой роли
                const updatedRoles = (character.roles || []).map(role => ({
                    ...role,
                    season: `[${animeId}] ${role.season}`,
                    season_raw: role.season,
                    anime_id: animeId  // На всякий случай, если нужно числовое сравнение
                }));

                if (!mergedCharacters[id]) {
                    mergedCharacters[id] = {
                        ...character,
                        roles: updatedRoles
                    };
                } else {
                    const existingRoles = mergedCharacters[id].roles;
                    updatedRoles.forEach(role => {
                        const isDuplicate = existingRoles.some(r =>
                            r.role === role.role && r.season === role.season
                        );
                        if (!isDuplicate) {
                            existingRoles.push(role);
                        }
                    });
                }
            });
        }
    } else {
        charactersByAnime.forEach(character => {
            const id = character.character_id;

            const updatedRoles = (character.roles || []).map(role => ({
                ...role,
                season: role.season,
                season_raw: role.season,
            }));

            if (!mergedCharacters[id]) {
                mergedCharacters[id] = {
                    ...character,
                    roles: updatedRoles
                };
            }
        })
    }

    const filtersContainer = document.getElementById('characterContainerFilters');
    if (containerId !== 'characterContainer' && filtersContainer) {
        filtersContainer.innerHTML = '';

        const filterWrapper = document.createElement('div');
        filterWrapper.classList.add('filter-wrapper');

        const countLabel = document.createElement('div');
        countLabel.classList.add('filter-count');
        countLabel.textContent = 'Показано: 0';

        // Собираем фильтры по каждому anime_id
        for (const animeId in charactersByAnime) {
            const characters = charactersByAnime[animeId];
            const anime = anime_library.getById(Number(animeId));
            const animeTitle = anime.title;
            const animePreview = anime.anime_previews?.[0] || null;

            const animeFilterSection = document.createElement('div');
            animeFilterSection.classList.add('block-section', 'd-flex', 'gap-sm');
            if (Number(animeId) === Number(currentAnimeId)) {
                animeFilterSection.classList.add('is-current-anime');
            }

            const imageContainer = document.createElement('div');
            imageContainer.classList.add('anime-thumbnail-container');

            const image = document.createElement('img');
            image.classList.add('anime-thumbnail');
            image.decoding = 'async';
            image.loading = 'lazy';

            image.addEventListener('error', () => {
                const colors = getPreviewColors(animePreview);
                applyBrokenPreview(imageContainer, image, colors);
            });
            image.addEventListener('load', () => {
                clearBrokenPreview(imageContainer, image);
            });

            imageContainer.appendChild(image);

            // Mirror animeInfoModal behavior: background palette + broken handling
            void setAnimePreviewImage(imageContainer, image, animePreview);
            prefetchPreview(anime.anime_previews?.[1]?.image);

            const div = document.createElement('div');
            div.classList.add('block-section__content', 'full-width');

            const title = document.createElement('div');
            title.classList.add('block-section__title', 'd-flex', 'items-center', 'gap-xs');
            if (Number(animeId) === Number(currentAnimeId)) {
                const meta = document.createElement('div');
                meta.classList.add('meta');
                meta.innerHTML = '<span class="is-current">Текущее аниме</span>';
                title.appendChild(meta);
            }
            title.innerHTML += `<span class="text-two-lines">${animeTitle}</span>`;
            title.title = animeTitle;
            div.appendChild(title);

            const uniqueSeasons = new Set();
            characters.forEach(c => {
                c.roles?.forEach(r => {
                    if (r.season) uniqueSeasons.add(`[${animeId}] ${r.season}`);
                });
            });

            const buttonsContainer = document.createElement('div');
            buttonsContainer.classList.add('grid-section');
            div.appendChild(buttonsContainer);

            uniqueSeasons.forEach(season => {
                const filterButton = document.createElement('label');
                filterButton.classList.add('neon-checkbox');

                const checkbox = document.createElement('input');
                checkbox.type = 'checkbox';
                checkbox.dataset.season = season;

                const span = document.createElement('span');
                span.textContent = season.split(' ').slice(1).join(' ');

                filterButton.appendChild(checkbox);
                filterButton.appendChild(span);
                buttonsContainer.appendChild(filterButton);

                checkbox.addEventListener('change', () => applyCharacterFilters());
            });
            animeFilterSection.appendChild(imageContainer);
            animeFilterSection.appendChild(div);
            filterWrapper.appendChild(animeFilterSection);
        }

        filtersContainer.appendChild(filterWrapper);
        filtersContainer.appendChild(countLabel);

        function applyCharacterFilters() {
            const activeSeasons = [...filtersContainer.querySelectorAll('input[type="checkbox"]:checked')].map(cb => cb.dataset.season);
            let visibleCount = 0;

            const allCards = document.querySelectorAll(`#${containerId} .character-card`);
            allCards.forEach(card => {
                const characterId = card.querySelector('img')?.getAttribute('data-char-id');
                const character = Object.values(mergedCharacters).find(c => c.character_id.toString() === characterId.toString());
                if (!character) return;

                const hasMatch = character.roles?.some(r => activeSeasons.includes(r.season));

                const showCard = activeSeasons.length === 0 || hasMatch;
                card.classList.toggle('hidden', !showCard);

                if (showCard) {
                    visibleCount++;

                    const roleEntries = card.querySelectorAll('.role-entry');
                    roleEntries.forEach(entry => {
                        const season = entry.dataset.season || '';
                        entry.classList.toggle('hidden', !(activeSeasons.length === 0 || activeSeasons.includes(season)));
                    });

                    const roleAnimeBlocks = card.querySelectorAll('.role-anime');
                    roleAnimeBlocks.forEach(block => {
                        if (activeSeasons.length === 0) {
                            block.classList.toggle('hidden', false);
                            return;
                        }
                        const hasVisibleEntry = [...block.querySelectorAll('.role-entry')].some(e => !e.classList.contains('hidden'));
                        block.classList.toggle('hidden', !hasVisibleEntry);
                    });
                }
            });

            countLabel.textContent = `Показано: ${visibleCount}`;
        }
    }

    let visibleCount = 0;

    Object.values(mergedCharacters).forEach(character => {
        const characterCard = document.createElement('div');
        characterCard.classList.add('character-card');

        let genderClass = '';
        if (character.info.gender === 'Male') {
            genderClass = 'male';
        } else if (character.info.gender === 'Female') {
            genderClass = 'female';
        } else {
            genderClass = 'neutral';
        }

        const characterImage = document.createElement('img');
        characterImage.src = character.info.image.large;
        characterImage.classList.add('character-image');
        characterImage.setAttribute('data-char-id', character.character_id);
        characterCard.appendChild(characterImage);

        const characterName = document.createElement('div');
        characterName.classList.add('character-name', 'text-two-lines', 'block-accent', 'bottom', genderClass);
        characterName.textContent = character.info.name.full;
        characterName.title = characterName.textContent;
        characterCard.appendChild(characterName);

        let showCard = true;

        if (containerId !== 'characterContainer') {
            const characterRoles = document.createElement('div');
            characterRoles.classList.add('character-roles');

            const rolesByAnime = new Map();
            character.roles.forEach(role => {
                const animeId = role.anime_id;
                if (!animeId) return;
                if (!rolesByAnime.has(animeId)) rolesByAnime.set(animeId, []);
                rolesByAnime.get(animeId).push(role);
            });

            [...rolesByAnime.entries()]
                .sort(([a], [b]) => Number(a) - Number(b))
                .forEach(([animeId, roles]) => {
                    const roleAnime = document.createElement('div');
                    roleAnime.classList.add('role-anime');
                    roleAnime.dataset.animeId = animeId;

                    const roleAnimeTitle = document.createElement('div');
                    roleAnimeTitle.classList.add('role-anime-title', 'text-two-lines');
                    const animeTitle = anime_library?.getById(Number(animeId))?.title;
                    roleAnimeTitle.textContent = animeTitle || `ID: ${animeId}`;
                    roleAnimeTitle.title = roleAnimeTitle.textContent;
                    roleAnime.appendChild(roleAnimeTitle);

                    roles.forEach(role => {
                        const roleEntry = document.createElement('div');
                        roleEntry.classList.add('role-entry', 'text-two-lines');
                        roleEntry.dataset.season = role.season;

                        const roleType = document.createElement('span');
                        roleType.classList.add('role-type');
                        if (role.role === 'MAIN') roleType.classList.add('main-role');
                        else if (role.role === 'SUPPORTING') roleType.classList.add('supporting-role');
                        else if (role.role === 'BACKGROUND') roleType.classList.add('background-role');
                        else if (role.role) roleType.classList.add(role.role.toLowerCase());
                        roleType.textContent = roleMap?.[role.role] ?? role.role ?? '';

                        const roleMeta = document.createElement('span');
                        roleMeta.classList.add('role-meta', 'text-two-lines');
                        const raw = role.season_raw ?? role.season;
                        roleMeta.textContent = (raw || '').replace(/^\[\d+\]\s*/, '');
                        roleMeta.title = roleMeta.textContent;

                        roleEntry.appendChild(roleType);
                        roleEntry.appendChild(roleMeta);
                        roleAnime.appendChild(roleEntry);
                    });

                    characterRoles.appendChild(roleAnime);
                });
            characterCard.appendChild(characterRoles);
        }

        container.appendChild(characterCard);

        if (showCard) visibleCount++;
    });

    if (containerId !== 'characterContainer') {
        const countLabel = document.querySelector('#characterContainerFilters .filter-count');
        if (countLabel) {
            countLabel.textContent = `Показано: ${visibleCount}`;
        }
    }

}