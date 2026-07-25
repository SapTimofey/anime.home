export const roleMap = {
    'MAIN': 'Главная роль',
    'SUPPORTING': 'Второстепенная роль',
    'BACKGROUND': 'Фоновая роль'
};

export const genres = {};

export const themes = {};

export const voiceActing = {};

export const featureAvailability = {
    previews: true,
    genres: true,
    themes: true,
    voiceActing: true,
    genresAndThemes: true,
    localizations: true,
    genresLocalization: true,
    themesLocalization: true,
    voiceActingLocalization: true,
};

function replaceObjectContents(target, source) {
    Object.keys(target).forEach((key) => {
        delete target[key];
    });

    if (!source || typeof source !== 'object') {
        return;
    }

    Object.assign(target, source);
}

export function setLocalizationData({ genres: nextGenres = {}, themes: nextThemes = {}, voiceActing: nextVoiceActing = {} } = {}) {
    replaceObjectContents(genres, nextGenres);
    replaceObjectContents(themes, nextThemes);
    replaceObjectContents(voiceActing, nextVoiceActing);
}

export function setFeatureAvailability(next = {}) {
    const mergedGenresAndThemes = next.genresAndThemes !== false;
    const hasGenres = next.genres !== undefined ? next.genres !== false : mergedGenresAndThemes;
    const hasThemes = next.themes !== undefined ? next.themes !== false : mergedGenresAndThemes;

    Object.assign(featureAvailability, {
        previews: next.previews !== false,
        genres: hasGenres,
        themes: hasThemes,
        voiceActing: next.voiceActing !== false,
        genresAndThemes: hasGenres && hasThemes,
        localizations: next.localizations !== false,
        genresLocalization: next.genresLocalization !== false,
        themesLocalization: next.themesLocalization !== false,
        voiceActingLocalization: next.voiceActingLocalization !== false,
    });
}

export const filters = {
    'genres': [],
    'themes': [],
    'status': [],
};

function escapeHtml(value) {
    if (value === undefined || value === null) return '';
    return String(value)
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;');
}

export function getVoiceActingHTML() {
    return Object.entries(voiceActing)
        .map(([key, value]) => `<div data-value="${escapeHtml(key)}">${escapeHtml(value)}</div>`)
        .join('');
}

export const errorHTML = (errorMessage, errorDetails = '') => `
    <div class="block error-message" id="errorMessage">
        <div class="block-accent danger d-flex gap-xs items-center">
            <svg width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                <line x1="12" y1="9" x2="12" y2="13"></line>
                <line x1="12" y1="17" x2="12.01" y2="17"></line>
            </svg>
            <h2 class="heading-reset">Не удалось загрузить данные</h2>
        </div>
        <div class="block-section stack-xs pos-relative">
            <div class="d-flex items-center gap-xs">
                <span class="error-details">${escapeHtml(errorMessage)}</span>
                <button class="neon-btn sm" data-action="retry-connection">Повторить</button>
            </div>
            <button class="toggle-btn" data-action="toggle-error-details" aria-expanded="false">
                Подробнее
            </button>
            <div class="error-details-container hidden" data-role="error-details">
                <pre class="error-details heading-reset">${escapeHtml(errorDetails)}</pre>
            </div>
        </div>
    </div>
`;

export const warningHTML = (warningDetails) => `
    <div class="block-section warning-message" id="warningMessage">
        <div class="block-accent warning d-flex gap-xs items-center">
            <svg width="24" height="24" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
                <line x1="12" y1="9" x2="12" y2="13"></line>
                <line x1="12" y1="17" x2="12.01" y2="17"></line>
            </svg>
            <h2 class="heading-reset">Предупреждение</h2>
        </div>
        <span class="warning-details">${escapeHtml(warningDetails)}</span>
    </div>
`;

export const workers = {};

export const SERVER_IP = 'http://192.168.1.200'; // IP адрес сервера
export const SERVER_PORT = '3000'; // Порт сервера