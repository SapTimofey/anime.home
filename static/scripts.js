import { initGlobalEventHandlers } from './modules/eventHandlers.js';
import { initRedesignModule } from './modules/redesignAnimeList.js';
import { searchAnime } from './modules/search.js';
import { loadAnime } from './modules/loadAnime.js';
import { anime_library } from './modules/animeLibrary.js';
import { createOrEditAnimeHTML } from './modules/animeHTML.js';

import { initRightPanel } from './modules/rightPanel.js';
import { initEditContentModule } from './modules/editContent.js';
import { initAnimeModal } from './modules/modalWindows/animeModal.js';
import { initStatisticsModal } from './modules/modalWindows/statisticsModal.js';
import { initAnimeInfoModal } from './modules/modalWindows/animeInfoModal.js';
import { initAnimeInfoCharacterModal } from './modules/modalWindows/animeInfoCharactersModal.js';
import { initConfirmModal } from './modules/modalWindows/confirmModal.js';
import { initGenreThemeModal } from './modules/modalWindows/genreThemeModal.js';
import { initCharactersModal } from './modules/modalWindows/animeCharactersModal.js';
import { initAdminModal } from './modules/modalWindows/adminModal.js';
import { initRestoreBackupModal } from './modules/modalWindows/restoreBackupModal.js';
import { initLoginModal } from './modules/modalWindows/loginModal.js';
import { initFooterModals } from './modules/modalWindows/footerModals.js';
import { initThemeChart } from './modules/charts/themeChart.js';
import { initRatingChart } from './modules/charts/ratingChart.js';
import { initVoiceActingChart } from './modules/charts/voiceActingChart.js';

import { SERVER_IP, SERVER_PORT, errorHTML, setLocalizationData, setFeatureAvailability } from './modules/constants.js';

let isAppInitialized = false;
const SEARCH_INPUT_DEBOUNCE_MS = 120;

function debounce(callback, wait) {
    let timeoutId = null;

    return (...args) => {
        if (timeoutId) clearTimeout(timeoutId);
        timeoutId = setTimeout(() => callback(...args), wait);
    };
}

function init() {
    // Инициализация модальных окон
    initAnimeModal(createOrEditAnimeHTML);
    initStatisticsModal();
    initAnimeInfoModal(anime_library);
    initAnimeInfoCharacterModal(anime_library);
    initConfirmModal(anime_library);
    initGenreThemeModal(anime_library);
    initCharactersModal();
    initAdminModal();
    initRestoreBackupModal();
    initLoginModal();
    initFooterModals();

    // Инициализация модулей
    initEditContentModule(anime_library);
    initRedesignModule(anime_library);

    // Инициализация правой панели
    initRightPanel(anime_library);

    // Инициализация графиков
    initThemeChart();
    initRatingChart(anime_library);
    initVoiceActingChart(anime_library);

    // Инициализация обработчиков событий
    const debouncedSearch = debounce(() => searchAnime(anime_library), SEARCH_INPUT_DEBOUNCE_MS);
    document.getElementById('searchInput')?.addEventListener('input', debouncedSearch);
}

function initOnce() {
    if (isAppInitialized) {
        return;
    }

    init();
    isAppInitialized = true;
}

document.addEventListener("DOMContentLoaded", async () => {
    initGlobalEventHandlers(anime_library);
    initErrorMessageHandlers();

    await loadAnimeWhenReady();
});

async function loadLocalizationData() {
    const url = `${SERVER_IP}:${SERVER_PORT}/localizations?local=ru`;
    const response = await fetch(url);

    if (!response.ok) {
        const error = new Error(`Ошибка загрузки справочников: ${response.status} ${response.statusText || ''}`.trim());
        error.details = formatFetchErrorDetails({ url, response, error });
        throw error;
    }

    const data = await response.json();
    setLocalizationData(data);
    setFeatureAvailability(data.capabilities || {});
}

function formatFetchErrorDetails({ url, response, error }) {
    const parts = [];
    if (url) parts.push(url);

    if (response) {
        parts.push(`HTTP ${response.status} ${response.statusText || ''}`.trim());
    }

    if (error) {
        const name = error?.name ? String(error.name) : 'Error';
        const message = error?.message ? String(error.message) : String(error);
        parts.push(`${name}: ${message}`);

        if (error?.cause) {
            parts.push(`cause: ${String(error.cause)}`);
        }
    }

    return parts.join('\n');
}

function initErrorMessageHandlers() {
    document.addEventListener('click', async (event) => {
        const retryButton = event.target.closest('[data-action="retry-connection"]');
        if (retryButton) {
            retryButton.disabled = true;
            const originalText = retryButton.textContent;
            retryButton.textContent = 'Проверяю...';

            try {
                await loadAnimeWhenReady();
            } finally {
                retryButton.disabled = false;
                retryButton.textContent = originalText;
            }
            return;
        }

        const toggleDetailsButton = event.target.closest('[data-action="toggle-error-details"]');
        if (toggleDetailsButton) {
            const errorMessageRoot = toggleDetailsButton.closest('.error-message');
            if (!errorMessageRoot) return;

            const details = errorMessageRoot.querySelector('[data-role="error-details"]');
            if (!details) return;

            details.classList.toggle('hidden');
            toggleDetailsButton.classList.toggle('is-open');
            toggleDetailsButton.setAttribute('aria-expanded', String(!details.classList.contains('hidden')));
        }
    });
}

async function loadAnimeWhenReady() {
    const serverStatus = await checkServerStatusSimple();
    const dbStatus = await checkDBStatusSimple(serverStatus);

    if (!serverStatus) {
        return;
    }

    try {
        await loadLocalizationData();
    } catch (error) {
        console.error('Failed to load localization data:', error);

        // Fallback: keep defaults (keys as labels) and continue startup.
        setLocalizationData({ genres: {}, themes: {}, voiceActing: {} });
        setFeatureAvailability({
            localizations: false,
            voiceActing: false,
            genresLocalization: false,
            themesLocalization: false,
            voiceActingLocalization: false,
        });
    }

    // Запускаем инициализацию даже при проблемах с БД, чтобы работала деградация функциональности.
    initOnce();

    if (dbStatus) {
        await loadAnime(anime_library);
    }
}

async function checkEndpointStatus({
    shouldRun = true,
    url,
    statusElement,
    unavailableText,
    requestErrorText,
    blockedError = null,
    requestError,
    blockedTitle = null,
    unavailableTitle,
    requestErrorTitle,
    logLabel
}) {
    const container = document.getElementById('animeList');

    try {
        if (!shouldRun) {
            throw new Error(blockedError || requestError);
        }

        const response = await fetch(url);
        if (!response.ok) {
            const error = new Error(requestError);
            error.details = formatFetchErrorDetails({ url, response, error });
            throw error;
        }

        await response.json();
        statusElement.closest('.status-line').className = 'status-line running';
        return true;
    } catch (error) {
        console.error(`${logLabel}:`, error);

        const details = error.details || formatFetchErrorDetails({ url, error });
        const isBlockedError = blockedError && error.message.includes(blockedError);
        const isUnavailableError = error.message.includes(requestError) || error.message.includes('Failed to fetch');

        if (isBlockedError) {
            statusElement.textContent = unavailableText;
            statusElement.closest('.status-line').className = 'status-line not-running';
            container.innerHTML = errorHTML(blockedTitle || unavailableTitle, details);
            return false;
        }

        if (isUnavailableError) {
            statusElement.textContent = unavailableText;
            statusElement.closest('.status-line').className = 'status-line not-running';
            container.innerHTML = errorHTML(unavailableTitle, details);
            return false;
        }

        statusElement.textContent = requestErrorText;
        statusElement.closest('.status-line').className = 'status-line error-in-request';
        container.innerHTML = errorHTML(requestErrorTitle, details);
        return false;
    }
}

function checkDBStatusSimple(serverStatus) {
    const container = document.getElementById('animeList');
    const dbStatusElement = document.getElementById('databaseStatusText');
    const dbStatusUrl = `${SERVER_IP}:${SERVER_PORT}/dbStatus`;

    return (async () => {
        try {
            if (!serverStatus) {
                const blockedError = new Error('Сервер недоступен');
                blockedError.code = 'SERVER_UNAVAILABLE';
                throw blockedError;
            }

            const response = await fetch(dbStatusUrl);

            if (!response.ok) {
                let payload = null;
                try {
                    payload = await response.json();
                } catch {
                    // ignore payload parsing errors
                }

                const error = new Error(payload?.message || 'Нет подключения к базе данных');
                error.code = payload?.code || null;
                error.payload = payload;
                error.details = formatFetchErrorDetails({ url: dbStatusUrl, response, error });
                throw error;
            }

            await response.json();

            dbStatusElement.textContent = 'Подключена';
            dbStatusElement.closest('.status-line').className = 'status-line running';
            return true;
        } catch (error) {
            console.error('Произошла ошибка при запросе к базе данных:', error);

            if (error.code === 'SCHEMA_VERSION_MISMATCH') {
                dbStatusElement.textContent = 'Несовместима';
                dbStatusElement.closest('.status-line').className = 'status-line error-in-request';

                const payload = error.payload || {};
                const details = [
                    error.details || formatFetchErrorDetails({ url: dbStatusUrl, error }),
                    payload.schemaVersion ? `required schema: ${payload.schemaVersion}` : '',
                    Array.isArray(payload.missingTables) && payload.missingTables.length
                        ? `missing tables: ${payload.missingTables.join(', ')}`
                        : '',
                    Array.isArray(payload.forbiddenColumnsPresent) && payload.forbiddenColumnsPresent.length
                        ? `unused columns: ${payload.forbiddenColumnsPresent.join(', ')}`
                        : ''
                ].filter(Boolean).join('\n');

                container.innerHTML = errorHTML('Схема БД устарела или неактуальна для этой версии сайта', details);
                return false;
            }

            if (error.code === 'SERVER_UNAVAILABLE' || String(error.message || '').includes('Сервер недоступен')) {
                dbStatusElement.textContent = 'Отключена';
                dbStatusElement.closest('.status-line').className = 'status-line not-running';
                container.innerHTML = errorHTML('Сервер недоступен', error.details || formatFetchErrorDetails({ url: dbStatusUrl, error }));
                return false;
            }

            if (String(error.message || '').includes('Нет подключения к базе данных') || String(error.message || '').includes('Failed to fetch')) {
                dbStatusElement.textContent = 'Отключена';
                dbStatusElement.closest('.status-line').className = 'status-line not-running';
                container.innerHTML = errorHTML('Проблема с подключением к базе данных', error.details || formatFetchErrorDetails({ url: dbStatusUrl, error }));
                return false;
            }

            dbStatusElement.textContent = 'Ошибка';
            dbStatusElement.closest('.status-line').className = 'status-line error-in-request';
            container.innerHTML = errorHTML('Ошибка при проверке базы данных', error.details || formatFetchErrorDetails({ url: dbStatusUrl, error }));
            return false;
        }
    })();
}

function checkServerStatusSimple() {
    return checkEndpointStatus({
        url: `${SERVER_IP}:${SERVER_PORT}/serverStatus`,
        statusElement: document.getElementById('serverStatusText'),
        unavailableText: 'Не запущен',
        requestErrorText: 'Ошибка',
        requestError: 'Сервер не отвечает',
        unavailableTitle: 'Сервер недоступен',
        requestErrorTitle: 'Ошибка при проверке сервера',
        logLabel: 'Произошла ошибка при запросе к серверу'
    });
}
