import { closeModal, openModal } from "./modalUtils.js";
import { SERVER_IP, SERVER_PORT, roleMap } from "../constants.js";
import { CustomSelect } from "../customSelector.js";

let apiStatusChecked = false;

export function initCharactersModal() {
    document.getElementById('closeCharacterModalBtn')?.addEventListener('click', closeCharacterModal);
    document.getElementById('showCharacterModalButton')?.addEventListener('click', showCharacterModal);

    // Поиск персонажей
    // document.getElementById('radio-by-character')?.addEventListener('change', updateSearchMode);
    // document.getElementById('radio-by-anime-title')?.addEventListener('change', updateSearchMode);
    document.getElementById('characterSearch')?.addEventListener('input', (e) => debouncedSearchCharacter(e.target.value));
    
    // Управление персонажами
    document.getElementById('clearCharactersButton')?.addEventListener('click', deleteAllCharacter);
}

function showCharacterModal() {
    openModal('characterModal');
    checkAPIStatus();
    renderCharacterModal();
}

function closeCharacterModal() {
    closeModal('characterModal');

    const container = document.getElementById('characterList');
    const targetContainer = document.getElementById('characterListDetails');

    targetContainer.dataset.characters = container.dataset.characters;

    const characters = JSON.parse(container.dataset.characters);

    targetContainer.innerHTML = '';

    if (characters.length >= 4) {
        targetContainer.classList.toggle('hidden', false);

        // Показываем только первых 3
        const visibleCharacters = characters.slice(0, 3);
        visibleCharacters.forEach(character => {
            drawCharacter(character, targetContainer, 'characterListDetails');
        });

        // Добавляем надпись о скрытых
        const hiddenCount = characters.length - visibleCharacters.length;
        const info = document.createElement('div');
        info.textContent = `И ещё ${hiddenCount} персонаж(а/ей) не показано`;
        info.style.color = '#aaa';
        info.style.padding = '8px';
        info.style.fontStyle = 'italic';
        targetContainer.appendChild(info);
    } else if (characters.length > 0) {
        targetContainer.classList.toggle('hidden', false);

        // Если персонажей меньше 4 — показываем всех
        characters.forEach(character => {
            drawCharacter(character, targetContainer, 'characterListDetails');
        });
    } else {
        targetContainer.classList.toggle('hidden', true);
    }
    container.dataset.characters = '';
    container.innerHTML = '';
    document.getElementById('characterGroups').innerHTML = '';
}

function renderCharacterModal() {
    const targetContainer = document.getElementById('characterList');
    const detailsContainer = document.getElementById('characterListDetails');
    const groupContainer = document.getElementById('characterGroups');

    targetContainer.dataset.characters = detailsContainer.dataset.characters || JSON.stringify([]);
    const characters = getCharactersFromDataset(targetContainer);

    if (characters.length === 0) {
        groupContainer.innerHTML = '<div class="empty-tab-message"><span>Нет групп персонажей...</span></div>';
        targetContainer.innerHTML = '<div class="empty-tab-message"><span>Нет выбранных персонажей...</span></div>';
        return;
    }

    groupContainer.innerHTML = '';
    targetContainer.innerHTML = '';

    const groupTitles = [...new Set(characters.flatMap(c => (c.roles || []).map(r => r.season)))];

    groupTitles.forEach(seasonTitle => {
        let [type = 'TV', ...rest] = String(seasonTitle).split(':');
        const rawTitle = rest.join(':').trim();

        const groupTile = document.createElement('div');
        groupTile.classList.add('group-tile');
        groupTile.dataset.seasonTitle = seasonTitle;

        const input = document.createElement('input');
        input.classList.add('input');
        input.value = rawTitle;

        const typeSelect = createCustomTypeSelect(type.trim(), (newType) => {
            const newRaw = input.value.trim();
            if (!newRaw) return;

            const oldTitle = groupTile.dataset.seasonTitle;
            const newFull = `${newType}: ${newRaw}`;
            groupTile.dataset.seasonTitle = newFull;

            const updatedCharacters = updateSeasonTitleInDataset(targetContainer, oldTitle, newFull);
            updateCharacterCardsRolesOnly(targetContainer, updatedCharacters);
        });

        input.oninput = () => {
            const newRaw = input.value.trim();
            if (!newRaw) return;

            const newType = typeSelect.querySelector('.custom-select-selected')?.dataset.value || type.trim();
            const oldTitle = groupTile.dataset.seasonTitle;
            const newFull = `${newType}: ${newRaw}`;
            groupTile.dataset.seasonTitle = newFull;

            const updatedCharacters = updateSeasonTitleInDataset(targetContainer, oldTitle, newFull);
            updateCharacterCardsRolesOnly(targetContainer, updatedCharacters);
        };

        const removeBtn = document.createElement('button');
        removeBtn.textContent = 'Удалить';
        removeBtn.classList.add('neon-btn', 'destructive');
        removeBtn.onclick = () => {
            const allCharacters = getCharactersFromDataset(targetContainer);
            const updated = allCharacters
                .map(c => ({
                    ...c,
                    roles: (c.roles || []).filter(r => r.season !== groupTile.dataset.seasonTitle)
                }))
                .filter(c => (c.roles || []).length > 0);

            setCharactersDataset(targetContainer, updated);
            groupTile.remove();

            if (groupContainer.querySelectorAll('.group-tile').length === 0) {
                groupContainer.innerHTML = '<div class="empty-tab-message"><span>Нет групп персонажей...</span></div>';
            }

            updateCharacterCardsRolesOnly(targetContainer, updated, { removeMissing: true });
            ensureEmptyCharactersMessage(targetContainer, updated);
        };

        groupTile.appendChild(typeSelect);
        groupTile.appendChild(input);
        groupTile.appendChild(removeBtn);
        groupContainer.appendChild(groupTile);
    });

    characters.forEach(character => {
        drawCharacter(character, targetContainer, targetContainer.id);
    });
}

function createCustomTypeSelect(initialValue, onChange) {
    const container = document.createElement('div');
    container.className = 'custom-select-container';

    container.innerHTML = `
        <input type="hidden" value="${initialValue}">
        <div class="custom-select-selected" data-value="${initialValue}">
            <span>${initialValue}</span>
            <svg class="custom-select-arrow" width="12" height="8" viewBox="0 0 12 8">
                <path d="M1 1l5 5 5-5" stroke="currentColor" fill="none"/>
            </svg>
        </div>
        <div class="custom-select-dropdown">
            ${['TV', 'Фильм', 'OVA', 'ONA', 'Спецвыпуск']
                .map(t => `<div data-value="${t}" class="${t === initialValue ? 'selected' : ''}">${t}</div>`)
                .join('')}
        </div>
    `;

    const cs = new CustomSelect(container);

    // слушаем твоё кастомное событие
    container.querySelector('input').addEventListener('valueChange', () => {
        onChange(cs.getValue());
    });

    return container;
}

function deleteAllCharacter() {
    const characterList = document.getElementById('characterList');
    const characterGroups = document.getElementById('characterGroups');
    const characters = Array.from(characterList.children);

    characters.forEach((charBox, index) => {
        // Добавляем плавное исчезновение
        charBox.style.transition = 'opacity 0.3s ease';
        charBox.style.opacity = '0';

        // После анимации удаляем элемент
        setTimeout(() => {
            charBox.remove();

            // Когда все удалены, обнуляем счётчик и dataset
            if (index === characters.length - 1) {
                characterList.dataset.characters = JSON.stringify([]);
                characterGroups.innerHTML = '<div class="empty-tab-message"><span>Нет групп персонажей...</span></div>';
                characterList.innerHTML = '<div class="empty-tab-message"><span>Нет выбранных персонажей...</span></div>';
            }
        }, 300); // Должно совпадать с временем transition
    });

    // Если персонажей нет, сразу обнуляем счётчик
    if (characters.length === 0) {
        characterList.dataset.characters = JSON.stringify([]);
        characterList.innerHTML = '<div class="empty-tab-message"><span>Нет выбранных персонажей...</span></div>';
    }
}

let currentSearchMode = 'anime'; // character | anime

function updateSearchMode() {
    // const selected = document.querySelector('input[name="searchMode"]:checked').value;
    // currentSearchMode = selected;
    document.getElementById('characterSearch').placeholder = apiStatusChecked
        ? currentSearchMode === 'anime' ? 'Поиск по названию аниме...' : 'Поиск персонажа...'
        : 'API недоступно';
    document.getElementById('searchResults').innerHTML = '<div class="empty-tab-message"><span>Начните поиск...</span></div>';
}

async function checkAPIStatus() {
    const apiStatus = document.getElementById('apiStatus');

    const characterSearchInput = document.getElementById('characterSearch');
    characterSearchInput.disabled = true;
    try {
        const response = await fetch(`${SERVER_IP}:${SERVER_PORT}/anilist`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                query: `
                query {
                    Media(id: 1) {
                        id
                    }
                }`
            }),
        });
        if (response.ok) {
            apiStatus.classList.remove('checking');
            apiStatus.classList.add('running');
            apiStatus.setAttribute('data-tooltip', 'API AniList: доступно.');
            characterSearchInput.disabled = false;
            apiStatusChecked = true;
        } else {
            console.error('Ошибка при проверке API AniList:', response.statusText);
            apiStatus.classList.remove('checking');
            apiStatus.classList.add('not-running');
            apiStatus.setAttribute('data-tooltip', 'API AniList: недоступно.');
        }
    } catch (error) {
        console.error('Ошибка при проверке API AniList:', error);
        apiStatus.classList.remove('checking');
        apiStatus.classList.add('not-running');
        apiStatus.setAttribute('data-tooltip', 'API AniList: недоступно.');
    }
    updateSearchMode();
}

function addCharacterToSearchResults(result) {
    const searchResults = document.getElementById('searchResults');
    searchResults.innerHTML = '';

    const characters = result.data.Page.characters;

    const addedCharacterIds = Array.from(document.querySelectorAll('#characterList img'))
        .map(img => img.dataset.charId);

    characters.forEach(character => {
        const alreadyAdded = addedCharacterIds.includes(String(character.id));

        const div = document.createElement('div');
        div.classList.add('anime-card-row');
        div.style.cursor = 'pointer';
        if (!alreadyAdded) {
            div.onclick = () => addCharacterToList(character, "characterList", animeTitle);
        }

        const img = document.createElement('img');
        img.src = character.image.large;
        img.alt = character.name.full;
        img.dataset.charId = character.id;

        const info = document.createElement('div');
        info.classList.add('character-info')

        const name = document.createElement('span');
        name.classList.add('text-two-lines');
        name.textContent = character.name.full;

        const role = document.createElement('div');
        role.classList.add('roles');

        const originalRole = character.media.edges[0]?.characterRole || '';

        const roleSpan = document.createElement('span');
        roleSpan.textContent = roleMap[originalRole] || 'Неизвестная роль';

        const animeTitle = character.media.edges[0]?.node.title.romaji || '—';

        const anime = document.createElement('span');
        anime.textContent = animeTitle;

        info.appendChild(name);
        role.appendChild(roleSpan);
        role.appendChild(anime);
        info.appendChild(role);

        div.appendChild(img);
        div.appendChild(info);

        // Добавим голубую галочку, если уже добавлен
        // if (alreadyAdded) {
        //     const checkMark = document.createElement('span');
        //     checkMark.innerHTML = `<svg width="50" height="50" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
        //         <defs>
        //           <linearGradient id="blueGradient" x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
        //             <stop offset="0%" stop-color="#00c6ff"/>
        //             <stop offset="100%" stop-color="#0072ff"/>
        //           </linearGradient>
        //           <mask id="checkMask">
        //             <rect width="100" height="100" fill="white"/>
        //             <path d="M30 50 L45 65 L70 35" stroke="black" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
        //           </mask>
        //         </defs>
        //         <circle cx="50" cy="50" r="45" fill="url(#blueGradient)" mask="url(#checkMask)"/>
        //       </svg>`;
        //     checkMark.style.position = 'absolute';
        //     checkMark.style.left = '80%';
        //     div.appendChild(checkMark);
        // }

        searchResults.appendChild(div);
    });
}

function addAnimeToSearchResults(result) {
    const searchResults = document.getElementById('searchResults');
    searchResults.innerHTML = '';

    const allAnime = result.data.Page.media;

    allAnime.forEach(anime => {
        const div = document.createElement('div');
        div.classList.add('anime-card-row');
        div.style.cursor = 'pointer';

        div.onclick = () => {
            fetchAllCharactersForAnime(anime.id, anime.title.romaji);
        };

        const img = document.createElement('img');
        img.src = anime.coverImage.large;
        img.alt = anime.title.romaji;

        const info = document.createElement('div');
        info.classList.add('character-info')

        const name = document.createElement('span');
        name.classList.add('text-two-lines');
        name.textContent = anime.title.romaji;
        name.setAttribute('data-tooltip', anime.title.romaji);

        const id = document.createElement('div');
        id.classList.add('roles');
        const animeId = document.createElement('span');
        animeId.textContent = 'ID аниме: ' + anime.id;

        id.appendChild(animeId);

        info.appendChild(name);
        info.appendChild(id);

        div.appendChild(img);
        div.appendChild(info);

        searchResults.appendChild(div);
    });
}

function debounce(fn, delay) {
    let timeout;
    return function(...args) {
        clearTimeout(timeout);
        timeout = setTimeout(() => fn.apply(this, args), delay);
    };
}

const debouncedSearchCharacter = debounce(searchCharacter, 500);

async function searchCharacter(query) {
    if (!query.trim()) return;

    let queryBody;

    if (currentSearchMode === 'character') {
        queryBody = {
            query: `
                query ($search: String) {
                    Page(perPage: 5) {
                        characters(search: $search) {
                            id
                            name {
                                full
                            }
                            image {
                                large
                            }
                            media(perPage: 1) {
                                edges {
                                    characterRole
                                    node {
                                        title {
                                            romaji
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            `,
            variables: { search: query }
        };
    } else {
        queryBody = {
            query: `
                query ($search: String) {
                    Page(perPage: 5) {
                        media(search: $search, type: ANIME) {
                            id
                            title {
                                romaji
                            }
                            coverImage {
                                large
                            }
                        }
                    }
                }
            `,
            variables: { search: query }
        };
    }

    fetch(`${SERVER_IP}:${SERVER_PORT}/anilist`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(queryBody)
    })
    .then(response => response.json())
    .then(result => {
        if (currentSearchMode === 'character') addCharacterToSearchResults(result);
        else addAnimeToSearchResults(result);
    })
    .catch(async (errorResponse) => {
        const errorData = await errorResponse.json();
        // const statusMessage = document.getElementById('statusMessage');

        // if (errorResponse.status === 429) {
        //     statusMessage.textContent = 'Слишком много запросов. Подождите немного...';
        // } else {
        //     statusMessage.textContent = 'Ошибка при обращении к API AniList.';
        // }

        console.error("Ошибка:", errorData.error);
        console.error("Ответ от Anilist:", errorData.anilistResponse);

        // setTimeout(() => {
        //     statusMessage.textContent = 'Ожидается ввод...';
        // }, 5000);
    });
}

function addCharacterToList(character, containerId, seasonTitle = '') {
    const container = document.getElementById(containerId);
    const groupContainer = document.getElementById('characterGroups');
    const currentCharacters = JSON.parse(container.dataset.characters || '[]');

    const normalizedSeasonTitle = String(seasonTitle || '').trim() || '—';

    // 1️⃣ Определяем тип на основе ключевых слов
    const lowered = normalizedSeasonTitle.toLowerCase();
    let defaultType = 'TV';
    if (lowered.includes('movie') || lowered.includes('фильм')) defaultType = 'Фильм';
    else if (lowered.includes('ova')) defaultType = 'OVA';
    else if (lowered.includes('ona')) defaultType = 'ONA';
    else if (lowered.includes('special') || lowered.includes('спец')) defaultType = 'Спецвыпуск';

    // 2️⃣ Создаем итоговое название
    const fullSeasonTitle = `${defaultType}: ${normalizedSeasonTitle}`;

    // 3️⃣ Ищем, есть ли уже такая группа
    let existingTile = document.querySelector(`[data-season-title='${fullSeasonTitle}']`);
    if (!existingTile) {
        const groupTile = document.createElement('div');
        groupTile.classList.add('group-tile');
        groupTile.dataset.seasonTitle = fullSeasonTitle;

        const typeSelect = createCustomTypeSelect(defaultType.trim(), (newType) => {
            const newRaw = input.value.trim();
            if (!newRaw) return;

            const newFull = `${newType}: ${newRaw}`;
            const oldTitle = groupTile.dataset.seasonTitle;
            groupTile.dataset.seasonTitle = newFull;

            const updatedCharacters = updateSeasonTitleInDataset(container, oldTitle, newFull);
            updateCharacterCardsRolesOnly(container, updatedCharacters);
        });

        const input = document.createElement('input');
        input.classList.add('input');
        input.value = normalizedSeasonTitle;

        input.oninput = () => {
            const newRaw = input.value.trim();
            if (!newRaw) return;

            const newType = typeSelect.querySelector('.custom-select-selected')?.dataset.value || defaultType.trim();
            const newFullTitle = `${newType}: ${newRaw}`;
            const oldTitle = groupTile.dataset.seasonTitle;
            groupTile.dataset.seasonTitle = newFullTitle;

            const updatedCharacters = updateSeasonTitleInDataset(container, oldTitle, newFullTitle);
            updateCharacterCardsRolesOnly(container, updatedCharacters);
        };
        const emptyGroupMessage = groupContainer.querySelector('.empty-tab-message');
        const removeBtn = document.createElement('button');
        removeBtn.textContent = 'Удалить';
        removeBtn.classList.add('neon-btn', 'destructive');
        removeBtn.onclick = () => {
            const allCharacters = getCharactersFromDataset(container);
            const updated = allCharacters
                .map(c => ({
                    ...c,
                    roles: (c.roles || []).filter(r => r.season !== groupTile.dataset.seasonTitle)
                }))
                .filter(c => (c.roles || []).length > 0);

            setCharactersDataset(container, updated);
            groupTile.remove();

            if (groupContainer.querySelectorAll('.group-tile').length === 0) {
                groupContainer.innerHTML = '<div class="empty-tab-message"><span>Нет групп персонажей...</span></div>';
            }

            updateCharacterCardsRolesOnly(container, updated, { removeMissing: true });
            ensureEmptyCharactersMessage(container, updated);
        };

        groupTile.appendChild(typeSelect);
        groupTile.appendChild(input);
        groupTile.appendChild(removeBtn);

        if (emptyGroupMessage) {
            emptyGroupMessage.remove();
        }

        groupContainer.appendChild(groupTile);
        existingTile = groupTile;
    }

    // 4️⃣ Добавление персонажа
    const existing = currentCharacters.find(c => c.id === character.id);
    const originalRole = character.media.edges[0]?.characterRole || '';
    let finalCharacter;

    if (existing) {
        const alreadyHas = existing.roles?.some(r => r.season === fullSeasonTitle && r.role === originalRole);
        if (!alreadyHas) {
            existing.roles.push({ season: fullSeasonTitle, role: originalRole });
        }
        finalCharacter = existing;
    } else {
        character.roles = [{ season: fullSeasonTitle, role: originalRole }];
        currentCharacters.push(character);
        finalCharacter = character;
    }

    container.dataset.characters = JSON.stringify(currentCharacters);

    const existingImg = container.querySelector(`img[data-char-id="${character.id}"]`);
    if (existingImg) {
        const charBox = existingImg.parentElement;
        updateCharacterRolesDisplay(charBox, finalCharacter.roles);
    } else {
        drawCharacter(finalCharacter, container, containerId);
    }
}

function updateCharacterRolesDisplay(charBox, roles) {
    const info = charBox.querySelector('.character-info');
    const rolesContainer = info.querySelector('.roles');

    // Очищаем старые роли
    rolesContainer.innerHTML = '';

    roles.forEach(r => {
        const role = document.createElement('span');
        role.textContent = `${roleMap[r.role] || 'Неизвестная роль'} (${r.season})`;
        rolesContainer.appendChild(role);
    });

}

export function drawCharacter(character, container, containerId) {
    const charBox = document.createElement('div');
    charBox.classList.add('character-card-row');

    // charBox.onmouseenter = () => {
    //     const btn = charBox.querySelector('.neon-circle-btn.destructive');
    //     if (btn) btn.style.display = 'block';
    // };
    // charBox.onmouseleave = () => {
    //     const btn = charBox.querySelector('.neon-circle-btn.destructive');
    //     if (btn) btn.style.display = 'none';
    // };

    const img = document.createElement('img');
    img.src = character.image.large;
    img.alt = character.name.full;
    img.dataset.charId = character.id;

    const info = document.createElement('div');
    info.classList.add('character-info');

    const name = document.createElement('span');
    name.textContent = character.name.full;

    const rolesContainer = document.createElement('div');
    rolesContainer.classList.add('roles');

    character.roles.forEach(r => {
        const role = document.createElement('span');
        role.textContent = `${roleMap[r.role] || 'Неизвестная роль'} (${r.season})`;
        rolesContainer.appendChild(role);
    });

    info.appendChild(name);
    info.appendChild(rolesContainer);
    charBox.appendChild(img);
    charBox.appendChild(info);

    if (containerId === 'characterList') {
        const emptyMessage = container.querySelector('.empty-tab-message');
        if (emptyMessage) {
            emptyMessage.remove();
        }

    //     const removeButton = document.createElement('button');
    //     removeButton.innerHTML = `
    //         <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
    //             <path d="M18 6L6 18M6 6l12 12" stroke-linecap="round" stroke-linejoin="round"/>
    //         </svg>
    //     `;
    //     removeButton.classList.add('neon-circle-btn', 'destructive', 'sm');
    //     removeButton.style.right = '3px';
    //     removeButton.style.top = '3px';
    //     removeButton.style.display = 'none'; // скрыта по умолчанию
    //     removeButton.onclick = function () {
    //         const container = document.getElementById(containerId);
    //         const currentCharacters = JSON.parse(container.dataset.characters || '[]');
    //         const updatedCharacters = currentCharacters.filter(c => c.id !== character.id);

    //         container.dataset.characters = JSON.stringify(updatedCharacters);
    //         charBox.remove();
    //         if (updatedCharacters.length === 0) {
    //             container.innerHTML = '<div class="empty-tab-message"><span>Нет выбранных персонажей...</span></div>';
    //         }
    //     };

    //     charBox.appendChild(removeButton);
    }

    container.appendChild(charBox);

    // Очищаем поиск
    document.getElementById('characterSearch').value = '';
    document.getElementById('searchResults').innerHTML = '<div class="empty-tab-message"><span>Начните поиск...</span></div>';
}

async function fetchAllCharactersForAnime(animeId, animeTitle) {
    let allCharacters = [];
    let currentPage = 1;
    let hasNextPage = true;
    const container = document.getElementById('characterList');

    // Индикатор загрузки
    const loadingIndicator = document.createElement('div');
    loadingIndicator.classList.add('loading-indicator');

    const loadingWrapper = document.createElement('div');
    loadingWrapper.classList.add('loading-wrapper', 'full-width');

    loadingWrapper.appendChild(loadingIndicator);
    container.appendChild(loadingWrapper);

    const query = `
        query ($id: Int, $page: Int) {
            Media(id: $id, type: ANIME) {
                title {
                    romaji
                }
                characters(page: $page, sort: [ROLE, RELEVANCE], perPage: 25) {
                    pageInfo {
                        currentPage
                        hasNextPage
                    }
                    edges {
                        role
                        node {
                            id
                            name {
                                full
                            }
                            image {
                                large
                            }
                        }
                    }
                }
            }
        }
    `;

    while (hasNextPage) {
        const response = await fetch(`${SERVER_IP}:${SERVER_PORT}/anilist`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                query,
                variables: { id: animeId, page: currentPage }
            }),
        });

        const data = await response.json();
        const charactersData = data.data.Media.characters;

        allCharacters = allCharacters.concat(charactersData.edges);
        hasNextPage = charactersData.pageInfo.hasNextPage;
        currentPage++;
    }

    // ✅ Удаляем индикатор загрузки
    container.removeChild(loadingWrapper);

    const characters = allCharacters.map(character => ({
        id: character.node.id,
        name: character.node.name,
        image: character.node.image,
        media: {
            edges: [{ characterRole: character.role}]
        }
    }));

    characters.forEach(character => {
        addCharacterToList(character, "characterList", animeTitle);
    });
}

function getCharactersFromDataset(containerEl) {
    try {
        return JSON.parse(containerEl?.dataset?.characters || '[]');
    } catch {
        return [];
    }
}

function setCharactersDataset(containerEl, characters) {
    containerEl.dataset.characters = JSON.stringify(characters || []);
}

function updateSeasonTitleInDataset(containerEl, oldTitle, newTitle) {
    const allCharacters = getCharactersFromDataset(containerEl);
    const updatedCharacters = allCharacters.map(c => ({
        ...c,
        roles: (c.roles || []).map(r => (r.season === oldTitle ? { ...r, season: newTitle } : r))
    }));

    setCharactersDataset(containerEl, updatedCharacters);
    return updatedCharacters;
}

function ensureEmptyCharactersMessage(containerEl, characters) {
    if ((characters || []).length > 0) return;
    containerEl.innerHTML = '<div class="empty-tab-message"><span>Нет выбранных персонажей...</span></div>';
}

function updateCharacterCardsRolesOnly(containerEl, characters, opts = {}) {
    const { removeMissing = false } = opts;
    const charactersById = new Map((characters || []).map(c => [String(c.id), c]));

    const cards = Array.from(containerEl.querySelectorAll('.character-card-row'));
    cards.forEach(card => {
        const img = card.querySelector('img[data-char-id]');
        const id = img?.dataset?.charId;
        const data = id ? charactersById.get(String(id)) : null;

        if (!data) {
            if (removeMissing) card.remove();
            return;
        }

        if (!data.roles || data.roles.length === 0) {
            if (removeMissing) card.remove();
            return;
        }

        updateCharacterRolesDisplay(card, data.roles);
    });
}