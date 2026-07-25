import { anime_library } from '../animeLibrary.js';
import { genres, themes, voiceActing, featureAvailability, warningHTML, SERVER_IP, SERVER_PORT } from '../constants.js';
import { initSegSlider } from '../utils.js';

const LOCALIZATION_API_BASE = `${SERVER_IP}:${SERVER_PORT}/localizations`;

const META_TYPES = {
    genres: {
        tabId: 'genresMetaTab',
        contentId: 'genresMetaContent',
        listId: 'genresMetaList',
        searchId: 'genresSearch',
        infoHeaderId: 'genreInfoHeader',
        keyInputId: 'genreKey',
        valueInputId: 'genreValue',
        changeButtonId: 'metaChangeGenreBtn',
        deleteButtonId: 'metaDeleteGenreBtn',
        addButtonId: 'metaAddGenreBtn',
        newKeyInputId: 'newGenreKey',
        newValueInputId: 'newGenreValue',
        source: genres,
        emptyText: 'Жанры не найдены'
    },
    themes: {
        tabId: 'themesMetaTab',
        contentId: 'themesMetaContent',
        listId: 'themesMetaList',
        searchId: 'themesSearch',
        infoHeaderId: 'themeInfoHeader',
        keyInputId: 'themeKey',
        valueInputId: 'themeValue',
        changeButtonId: 'metaChangeThemeBtn',
        deleteButtonId: 'metaDeleteThemeBtn',
        addButtonId: 'metaAddThemeBtn',
        newKeyInputId: 'newThemeKey',
        newValueInputId: 'newThemeValue',
        source: themes,
        emptyText: 'Темы не найдены'
    },
    voiceActing: {
        tabId: 'voiceActingsMetaTab',
        contentId: 'voiceActingsMetaContent',
        listId: 'voiceActingsMetaList',
        searchId: 'voiceActingsSearch',
        infoHeaderId: 'voiceActingInfoHeader',
        keyInputId: 'voiceActingKey',
        valueInputId: 'voiceActingValue',
        changeButtonId: 'metaChangeVoiceActingBtn',
        deleteButtonId: 'metaDeleteVoiceActingBtn',
        addButtonId: 'metaAddVoiceActingBtn',
        newKeyInputId: 'newVoiceActingKey',
        newValueInputId: 'newVoiceActingValue',
        source: voiceActing,
        emptyText: 'Студии озвучки не найдены'
    }
};

const state = {
    activeType: 'genres',
    selectedKeyByType: {
        genres: null,
        themes: null,
        voiceActing: null
    }
};

const META_WARNINGS = {
    genres: 'Таблица жанров отсутствует в базе. Управление жанрами временно недоступно.',
    themes: 'Таблица тем отсутствует в базе. Управление темами временно недоступно.',
    voiceActing: 'Таблица студий озвучки отсутствует в базе. Управление студиями озвучки временно недоступно.'
};

export function initAdminMetaTab() {
    const modalRoot = document.getElementById('adminModal');
    if (!modalRoot) return;

    initMetaTabSwitching(modalRoot);
    initSearchHandlers(modalRoot);
    switchMetaType('genres');
    initSegSlider(modalRoot.querySelector('#metaTabs'));
}

export function refreshAdminMetaTab() {
    renderCurrentType();
}

function initMetaTabSwitching(modalRoot) {
    Object.entries(META_TYPES).forEach(([type, cfg]) => {
        const tab = modalRoot.querySelector(`#${cfg.tabId}`);
        tab?.addEventListener('click', (evt) => {
            switchMetaType(type, evt.currentTarget);
        });
    });
}

function initSearchHandlers(modalRoot) {
    Object.entries(META_TYPES).forEach(([type, cfg]) => {
        const input = modalRoot.querySelector(`#${cfg.searchId}`);
        input?.addEventListener('input', () => {
            renderList(type);
        });
    });
}

function switchMetaType(type, selectedTab = null) {
    const metaRoot = document.getElementById('metaTabContent');
    if (!metaRoot || !META_TYPES[type]) return;

    const typeEntries = Object.entries(META_TYPES);

    typeEntries.forEach(([currentType, cfg]) => {
        const content = metaRoot.querySelector(`#${cfg.contentId}`);
        const tab = metaRoot.querySelector(`#${cfg.tabId}`);
        const isActive = currentType === type;

        if (content) content.classList.toggle('hidden', !isActive);
        if (tab) tab.classList.toggle('active', isActive);
    });

    if (selectedTab) selectedTab.classList.add('active');

    state.selectedKeyByType[type] = null;
    state.activeType = type;
    renderCurrentType();
}

function renderCurrentType() {
    renderList(state.activeType);
    renderInfo(state.activeType);
}

function renderList(type) {
    const cfg = META_TYPES[type];
    if (!cfg) return;

    const listEl = document.getElementById(cfg.listId);
    const searchEl = document.getElementById(cfg.searchId);
    if (!listEl) return;

    const hasKeyTable = hasKeyTableForType(type);
    const hasLocalizationTable = hasLocalizationTableForType(type);

    if (!hasKeyTable) {
        listEl.innerHTML = warningHTML(META_WARNINGS[type] || 'Таблица отсутствует в базе. Управление временно недоступно.');
        return;
    }

    const query = String(searchEl?.value || '').trim().toLowerCase();
    const entries = Object.entries(cfg.source)
        .filter(([key, value]) => {
            if (!query) return true;
            return key.toLowerCase().includes(query) || String(value).toLowerCase().includes(query);
        })
        .sort((a, b) => String(a[1]).localeCompare(String(b[1]), 'ru-RU'));

    if (!entries.length) {
        listEl.innerHTML = `<h3 class="tooltip-helper-text full-width">${cfg.emptyText}</h3>`;
        return;
    }

    listEl.innerHTML = entries.map(([key, value]) => {
        const percent = getUsagePercent(type, key).toFixed(1);
        const isSelected = state.selectedKeyByType[type] === key;
        const valueText = hasLocalizationTable ? escapeHtml(String(value)) : '—';
        const languageText = hasLocalizationTable ? 'ru' : '—';

        return `
            <div class="block-section meta-item${isSelected ? ' block-accent' : ''}"
                data-meta-type="${escapeHtml(type)}"
                data-meta-key="${escapeHtml(key)}"
            >
                <span>${escapeHtml(key)}</span>
                <span>${valueText}</span>
                <span>${languageText}</span>
                <span>${percent}%</span>
                <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" class="meta-select-btn" data-item-key="${escapeHtml(key)}">
                    <path d="M13.5 10.5L21 3" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                    <path d="M16 3L21 3L21 8" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                    <path d="M21 14V19C21 20.1046 20.1046 21 19 21H12H5C3.89543 21 3 20.1046 3 19V5C3 3.89543 3.89543 3 5 3H10" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
            </div>
        `;
    }).join('');

    listEl.querySelectorAll('.meta-select-btn').forEach((svg) => {
        svg.addEventListener('click', (e) => {
            e.stopPropagation();
            const key = svg.getAttribute('data-item-key');
            if (!key) return;

            state.selectedKeyByType[type] = key;
            renderList(type);
            renderInfo(type);
        });
    });
}

function renderInfo(type) {
    const cfg = META_TYPES[type];
    if (!cfg) return;

    const headerEl = document.getElementById(cfg.infoHeaderId);
    if (!headerEl) return;

    const hasLocalizationTable = hasLocalizationTableForType(type);

    const selectedKey = state.selectedKeyByType[type];
    const selectedValue = selectedKey ? cfg.source[selectedKey] : null;

    if (!selectedKey || selectedValue === undefined) {
        state.selectedKeyByType[type] = null;
        headerEl.innerHTML = '<h2 class="tooltip-title">Ничего не выбрано</h2>';
        attachInfoActions(type, false);
        return;
    }

    const percent = getUsagePercent(type, selectedKey).toFixed(1);
    const displayValue = hasLocalizationTable ? String(selectedValue) : '—';
    headerEl.innerHTML = `<h2 class="tooltip-title">${escapeHtml(displayValue)} · ${percent}%</h2>`;
    attachInfoActions(type, true);
}

function attachInfoActions(type, selected) {
    const cfg = META_TYPES[type];
    if (!cfg) return;

    const hasLocalizationTable = hasLocalizationTableForType(type);
    const canEdit = hasKeyTableForType(type) && hasLocalizationTable;

    const keyInput = document.getElementById(cfg.keyInputId);
    const valueInput = document.getElementById(cfg.valueInputId);
    const changeBtn = document.getElementById(cfg.changeButtonId);
    const deleteBtn = document.getElementById(cfg.deleteButtonId);
    const addBtn = document.getElementById(cfg.addButtonId);

    if (selected && canEdit) {
        const selectedKey = state.selectedKeyByType[type];
        const selectedValue = cfg.source[selectedKey];

        if (keyInput) {
            keyInput.value = selectedKey || '';
            keyInput.disabled = false;
        }
        if (valueInput) {
            valueInput.value = selectedValue || '';
            valueInput.disabled = false;
        }

        if (changeBtn) {
            changeBtn.disabled = false;
            changeBtn.onclick = () => updateSelectedEntry(type);
        }
        if (deleteBtn) {
            deleteBtn.disabled = false;
            deleteBtn.onclick = () => deleteSelectedEntry(type);
        }
        if (addBtn) addBtn.disabled = true;
    } else {
        if (keyInput) {
            keyInput.value = '';
            keyInput.disabled = true;
        }
        if (valueInput) {
            valueInput.value = hasLocalizationTable ? '' : '—';
            valueInput.disabled = true;
        }

        if (changeBtn) {
            changeBtn.disabled = true;
            changeBtn.onclick = null;
        }
        if (deleteBtn) {
            deleteBtn.disabled = true;
            deleteBtn.onclick = null;
        }

        if (addBtn) {
            addBtn.disabled = !canEdit;
            addBtn.onclick = canEdit ? () => addNewEntry(type) : null;
        }
    }
}

async function requestMetaMutation({ method, type, key = null, payload = null }) {
    const path = key ? `/${encodeURIComponent(key)}` : '';
    const response = await fetch(`${LOCALIZATION_API_BASE}/${type}${path}`, {
        method,
        headers: {
            'Content-Type': 'application/json'
        },
        body: payload ? JSON.stringify(payload) : undefined
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        const message = data?.message || `HTTP ${response.status}`;
        throw new Error(message);
    }

    return data;
}

async function addNewEntry(type) {
    const cfg = META_TYPES[type];
    if (!cfg) return;

    const key = String(document.getElementById(cfg.newKeyInputId)?.value || '').trim();
    const value = String(document.getElementById(cfg.newValueInputId)?.value || '').trim();
    console.log('Adding new entry', { type, key, value });
    if (!key || !value) {
        alert('Заполните ключ и значение');
        return;
    }

    if (Object.prototype.hasOwnProperty.call(cfg.source, key)) {
        alert('Такой ключ уже существует');
        return;
    }

    try {
        const data = await requestMetaMutation({
            method: 'POST',
            type,
            payload: {
                key,
                value,
                local: 'ru'
            }
        });

        const createdKey = String(data?.entry?.key || key);
        const createdValue = String(data?.entry?.value || value);
        cfg.source[createdKey] = createdValue;
    
        // Clear new inputs
        const newKeyInput = document.getElementById(cfg.newKeyInputId);
        const newValueInput = document.getElementById(cfg.newValueInputId);
        if (newKeyInput) newKeyInput.value = '';
        if (newValueInput) newValueInput.value = '';

        state.selectedKeyByType[type] = createdKey;
        renderCurrentType();
    } catch (error) {
        alert(`Не удалось добавить элемент: ${error.message}`);
    }
}

async function updateSelectedEntry(type) {
    const cfg = META_TYPES[type];
    if (!cfg) return;

    const selectedKey = state.selectedKeyByType[type];
    if (!selectedKey || cfg.source[selectedKey] === undefined) {
        renderInfo(type);
        return;
    }

    const nextKey = String(document.getElementById(cfg.keyInputId)?.value || '').trim();
    const nextValue = String(document.getElementById(cfg.valueInputId)?.value || '').trim();

    if (!nextKey || !nextValue) {
        alert('Заполните ключ и значение');
        return;
    }

    if (nextKey !== selectedKey && Object.prototype.hasOwnProperty.call(cfg.source, nextKey)) {
        alert('Ключ уже используется');
        return;
    }

    try {
        const data = await requestMetaMutation({
            method: 'PUT',
            type,
            key: selectedKey,
            payload: {
                nextKey,
                nextValue,
                local: 'ru'
            }
        });

        const updatedKey = String(data?.entry?.key || nextKey);
        const updatedValue = String(data?.entry?.value || nextValue);

        delete cfg.source[selectedKey];
        cfg.source[updatedKey] = updatedValue;
        state.selectedKeyByType[type] = updatedKey;
        renderCurrentType();
    } catch (error) {
        alert(`Не удалось обновить элемент: ${error.message}`);
    }
}

async function deleteSelectedEntry(type) {
    const cfg = META_TYPES[type];
    if (!cfg) return;

    const selectedKey = state.selectedKeyByType[type];
    if (!selectedKey || cfg.source[selectedKey] === undefined) {
        renderInfo(type);
        return;
    }

    const ok = confirm(`Удалить элемент "${selectedKey}"?`);
    if (!ok) return;

    try {
        await requestMetaMutation({
            method: 'DELETE',
            type,
            key: selectedKey
        });

        delete cfg.source[selectedKey];
        state.selectedKeyByType[type] = null;
        renderCurrentType();
    } catch (error) {
        alert(`Не удалось удалить элемент: ${error.message}`);
    }
}

function getUsagePercent(type, key) {
    if (!key) return 0;

    if (type === 'genres') {
        const keys = Object.keys(genres);
        const index = keys.indexOf(key);
        if (index === -1) return 0;

        const stats = anime_library.getGenreStatistics(keys);
        const total = anime_library.list.length;
        if (!total) return 0;

        const count = Number(stats?.values?.[index] || 0);
        return (count / total) * 100;
    }

    if (type === 'themes') {
        const keys = Object.keys(themes);
        const index = keys.indexOf(key);
        if (index === -1) return 0;

        const stats = anime_library.getThemeStatistics(keys);
        const total = anime_library.list.length;
        if (!total) return 0;

        const count = Number(stats?.values?.[index] || 0);
        return (count / total) * 100;
    }

    const keys = Object.keys(voiceActing);
    const index = keys.indexOf(key);
    if (index === -1) return 0;

    const values = anime_library.getVoiceActingStatistics(keys);
    const total = values.reduce((sum, value) => sum + Number(value || 0), 0);
    if (!total) return 0;

    return (Number(values[index] || 0) / total) * 100;
}

function hasKeyTableForType(type) {
    if (type === 'genres') return featureAvailability.genres;
    if (type === 'themes') return featureAvailability.themes;
    return featureAvailability.voiceActing;
}

function hasLocalizationTableForType(type) {
    if (type === 'genres') return featureAvailability.genresLocalization;
    if (type === 'themes') return featureAvailability.themesLocalization;
    return featureAvailability.voiceActingLocalization;
}

function escapeHtml(value) {
    return String(value)
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;');
}

export function resetMetaSelection() {
    Object.keys(state.selectedKeyByType).forEach((type) => {
        state.selectedKeyByType[type] = null;
    });
}
