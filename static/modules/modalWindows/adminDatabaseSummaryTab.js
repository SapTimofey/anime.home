import { SERVER_IP, SERVER_PORT } from '../constants.js';

const state = {
    initialized: false,
    loadedOnce: false,
    isLoading: false,
    migrationPollTimer: null,
    currentMigrationJobId: null
};

export function initAdminDatabaseSummaryTab() {
    if (state.initialized) return;

    const refreshBtn = document.getElementById('dbSummaryRefreshBtn');
    refreshBtn?.addEventListener('click', () => {
        loadDatabaseSummary({ force: true });
    });

    const runMigrationsBtn = document.getElementById('runMigrationsBtn');
    runMigrationsBtn?.addEventListener('click', () => {
        runMigrations();
    });

    state.initialized = true;
}

export function onAdminDatabaseTabOpened() {
    return loadDatabaseSummary();
}

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function formatNumber(value) {
    if (value === null || value === undefined || !Number.isFinite(Number(value))) {
        return '—';
    }

    return Number(value).toLocaleString('ru-RU');
}

function formatBytes(value) {
    const num = Number(value);
    if (!Number.isFinite(num) || num < 0) {
        return '—';
    }

    if (num === 0) {
        return '0 B';
    }

    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    const exponent = Math.min(Math.floor(Math.log(num) / Math.log(1024)), units.length - 1);
    const size = num / (1024 ** exponent);
    const digits = exponent === 0 ? 0 : 2;

    return `${size.toLocaleString('ru-RU', {
        minimumFractionDigits: 0,
        maximumFractionDigits: digits
    })} ${units[exponent]}`;
}

function formatDateTime(value) {
    if (!value) {
        return null;
    }

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
        return null;
    }

    return date.toLocaleString('ru-RU');
}

function renderLoadingState({ keepMigrationLog = false } = {}) {
    const overview = document.getElementById('dbSummaryOverview');
    const tableList = document.getElementById('dbSummaryTableList');
    const migrationList = document.getElementById('dbSummaryMigrationList');
    const migrationLog = document.getElementById('migrationLog');

    if (overview) {
        overview.innerHTML = '<h3 class="tooltip-helper-text">Загрузка сводки...</h3>';
    }

    if (tableList) {
        tableList.innerHTML = '<h3 class="tooltip-helper-text full-width">Загрузка таблиц...</h3>';
    }

    if (migrationList) {
        migrationList.innerHTML = '<h3 class="tooltip-helper-text full-width">Загрузка миграций...</h3>';
    }

    if (!keepMigrationLog && migrationLog && !state.currentMigrationJobId) {
        migrationLog.innerHTML = '<h3 class="tooltip-helper-text">Загрузка статуса миграций...</h3>';
    }

    setRunMigrationsButtonState({
        disabled: true,
        title: 'Проверка статуса миграций...'
    });
}

function renderErrorState(message, { keepMigrationLog = false } = {}) {
    const overview = document.getElementById('dbSummaryOverview');
    const tableList = document.getElementById('dbSummaryTableList');
    const migrationList = document.getElementById('dbSummaryMigrationList');
    const migrationLog = document.getElementById('migrationLog');

    if (overview) {
        overview.innerHTML = `
            <div class="block-accent danger">
                <h3 class="heading-reset">Не удалось получить сводку БД</h3>
                <div>${escapeHtml(message)}</div>
            </div>
        `;
    }

    if (tableList) {
        tableList.innerHTML = '<h3 class="tooltip-helper-text full-width">Нет данных</h3>';
    }

    if (migrationList) {
        migrationList.innerHTML = '<h3 class="tooltip-helper-text full-width">Нет данных</h3>';
    }

    if (!keepMigrationLog && migrationLog && !state.currentMigrationJobId) {
        migrationLog.innerHTML = `<h3 class="tooltip-helper-text">${escapeHtml(message)}</h3>`;
    }

    setRunMigrationsButtonState({
        disabled: true,
        title: 'Не удалось загрузить статус миграций.'
    });
}

function setRunMigrationsButtonState({ disabled, title, running = false }) {
    const runMigrationsBtn = document.getElementById('runMigrationsBtn');
    if (!runMigrationsBtn) return;

    runMigrationsBtn.disabled = Boolean(disabled);
    runMigrationsBtn.title = title || '';
    runMigrationsBtn.textContent = running ? 'Миграции выполняются...' : 'Запустить миграции';
}

function renderMigrationLog(events, status) {
    const migrationLog = document.getElementById('migrationLog');
    if (!migrationLog) return;

    const rows = Array.isArray(events) ? events : [];

    if (!rows.length) {
        migrationLog.innerHTML = '<h3 class="tooltip-helper-text">Перед запуском миграций обязательно сделайте резервную копию базы данных!</h3>';
        return;
    }

    const statusLabel = status === 'done'
        ? '<span class="success">Завершено</span>'
        : status === 'error'
            ? '<span class="danger">Ошибка</span>'
            : '<span class="info">Выполняется</span>';

    const htmlRows = rows.map((evt) => {
        const ts = evt?.ts
            ? new Date(evt.ts).toLocaleTimeString('ru-RU')
            : new Date().toLocaleTimeString('ru-RU');

        const level = String(evt?.level || 'info').toLowerCase();
        const levelClass = level === 'error' ? 'danger' : level === 'warn' ? 'warning' : 'info';
        const message = escapeHtml(String(evt?.message || ''));

        return `
            <div class="block-section stack-xs">
                <div class="meta">
                    <span>${escapeHtml(ts)}</span>
                    <span class="${levelClass}">${escapeHtml(level.toUpperCase())}</span>
                </div>
                <div>${message}</div>
            </div>
        `;
    }).join('');

    migrationLog.innerHTML = `
        <div class="block-section">
            <div class="meta">
                <span>Лог запуска миграций</span>
                ${statusLabel}
            </div>
        </div>
        ${htmlRows}
    `;
}

function stopMigrationStatusPolling() {
    if (state.migrationPollTimer) {
        clearInterval(state.migrationPollTimer);
        state.migrationPollTimer = null;
    }
}

async function fetchMigrationJobStatus(jobId) {
    const response = await fetch(`${SERVER_IP}:${SERVER_PORT}/runMigrationsStatus?id=${encodeURIComponent(jobId)}`);
    const payload = await safeJson(response);

    if (!response.ok) {
        throw new Error(payload?.message || 'Ошибка получения статуса миграций');
    }

    return payload;
}

function startMigrationStatusPolling(jobId) {
    stopMigrationStatusPolling();
    state.currentMigrationJobId = jobId;

    const tick = async () => {
        try {
            const status = await fetchMigrationJobStatus(jobId);
            const events = Array.isArray(status?.events) ? status.events : [];

            renderMigrationLog(events, status?.status || 'running');

            if (status?.status === 'done' || status?.status === 'error') {
                stopMigrationStatusPolling();
                state.currentMigrationJobId = null;
                await loadDatabaseSummary({ force: true, keepMigrationLog: true });
                return;
            }

            setRunMigrationsButtonState({
                disabled: true,
                title: 'Миграции уже выполняются. Дождитесь завершения.',
                running: true
            });
        } catch (error) {
            stopMigrationStatusPolling();
            state.currentMigrationJobId = null;
            renderMigrationLog([
                {
                    ts: new Date().toISOString(),
                    level: 'error',
                    message: error?.message || 'Ошибка получения статуса миграций'
                }
            ], 'error');

            setRunMigrationsButtonState({
                disabled: false,
                title: 'Не удалось получить статус миграций. Можно попробовать снова.'
            });
        }
    };

    tick();
    state.migrationPollTimer = setInterval(tick, 1000);
}

async function runMigrations() {
    setRunMigrationsButtonState({
        disabled: true,
        title: 'Запуск миграций...',
        running: true
    });

    renderMigrationLog([
        {
            ts: new Date().toISOString(),
            level: 'info',
            message: 'Отправка запроса на запуск миграций...'
        }
    ], 'running');

    try {
        const response = await fetch(`${SERVER_IP}:${SERVER_PORT}/runMigrations`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({})
        });

        const payload = await safeJson(response);
        if (!response.ok) {
            if (payload?.code === 'NO_MIGRATIONS_REQUIRED') {
                const lastExecutedAt = formatDateTime(payload?.lastAppliedMigrationExecutedAt);
                const message = lastExecutedAt
                    ? `${payload?.message || 'Миграции не требуются.'} Последняя миграция выполнена: ${lastExecutedAt}.`
                    : (payload?.message || 'Миграции не требуются.');

                renderMigrationLog([
                    {
                        ts: new Date().toISOString(),
                        level: 'info',
                        message
                    }
                ], 'done');

                setRunMigrationsButtonState({
                    disabled: true,
                    title: 'Миграции не требуются: версии схемы уже совпадают.'
                });
                await loadDatabaseSummary({ force: true });
                return;
            }

            if (payload?.code === 'MIGRATIONS_ALREADY_RUNNING') {
                renderMigrationLog([
                    {
                        ts: new Date().toISOString(),
                        level: 'warn',
                        message: payload?.message || 'Миграции уже выполняются.'
                    }
                ], 'running');

                setRunMigrationsButtonState({
                    disabled: true,
                    title: 'Миграции уже выполняются. Дождитесь завершения.',
                    running: true
                });

                const existingJobId = String(payload?.jobId || '').trim();
                if (existingJobId) {
                    startMigrationStatusPolling(existingJobId);
                }
                return;
            }

            throw new Error(payload?.message || `HTTP ${response.status}`);
        }

        const jobId = String(payload?.jobId || '').trim();
        if (!jobId) {
            throw new Error('Сервер не вернул jobId миграций');
        }

        startMigrationStatusPolling(jobId);
    } catch (error) {
        renderMigrationLog([
            {
                ts: new Date().toISOString(),
                level: 'error',
                message: error?.message || 'Не удалось запустить миграции'
            }
        ], 'error');

        setRunMigrationsButtonState({
            disabled: false,
            title: 'Ошибка запуска миграций. Попробуйте снова.'
        });
    }
}

async function safeJson(response) {
    try {
        return await response.json();
    } catch {
        return null;
    }
}

function renderOverview(summary) {
    const overview = document.getElementById('dbSummaryOverview');
    const imagesOverview = document.getElementById('imagesOverview');
    if (!overview || !imagesOverview) return;

    const existingCount = summary?.tables?.totalExisting ?? 0;
    const missingCount = Array.isArray(summary?.tables?.missing) ? summary.tables.missing.length : 0;
    const unexpectedCount = Array.isArray(summary?.tables?.unexpected) ? summary.tables.unexpected.length : 0;

    const databaseVersion = summary?.schema?.databaseVersion;
    const serverVersion = summary?.schema?.serverVersion;
    const versionsMatch = summary?.schema?.versionsMatch === true;
    const dbConnected = summary?.dbConnection?.connected !== false;
    const schemaStatusClass = !dbConnected ? 'danger' : (versionsMatch ? 'success' : 'warning');
    const schemaStatusLabel = !dbConnected
        ? 'нет подключения к БД'
        : (versionsMatch ? 'да' : 'требуется миграция');

    const generatedAt = summary?.generatedAt
        ? new Date(summary.generatedAt).toLocaleString('ru-RU')
        : '—';

    const uploadsImageCount = summary?.uploads?.imageCount;
    const uploadsTotalBytes = summary?.uploads?.totalBytes;
    const backupsCount = summary?.backups?.backupCount;
    const backupsTotalBytes = summary?.backups?.totalBytes;

    overview.innerHTML = `
        <div class="block-section__content">
            <div class="d-grid grid-cols-2 gap-xs">
                <div class="d-grid grid-cols-2 gap-xs items-center">
                    <div>База данных:</div>
                    <div class="meta">
                        <span>${escapeHtml(summary?.database || '—')}</span>
                    </div>

                    <div>Тип БД:</div>
                    <div class="meta">
                        <span>MySQL: ${escapeHtml(summary?.mysqlVersion || '—')}</span>
                    </div>

                    <div>Размер БД:</div>
                    <div class="meta">
                        <span>${formatBytes(summary?.databaseSize)}</span>
                    </div>

                    <div>Обновлено:</div>
                    <div class="meta">
                        <span>${escapeHtml(generatedAt)}</span>
                    </div>

                    <div>Версии схемы совпадают:</div>
                    <div class="meta">
                        <span class="${schemaStatusClass}">${schemaStatusLabel}</span>
                    </div>
                </div>
                <div class="d-grid grid-cols-2 gap-xs items-center" style="grid-auto-rows: max-content;">
                    <div>Требуемая версия схемы:</div>
                    <div class="meta">
                        <span>${escapeHtml(String(serverVersion ?? '—'))}</span>
                    </div>

                    <div>Версия схемы в БД:</div>
                    <div class="meta">
                        <span>${escapeHtml(String(databaseVersion ?? '—'))}</span>
                    </div>

                    <div>Таблиц в БД:</div>
                    <div class="meta">
                        <span>${escapeHtml(String(existingCount ?? '—'))}</span>
                    </div>

                    <div>Отсутствует таблиц:</div>
                    <div class="meta">
                        <span class="${missingCount ? 'warning' : ''}">${escapeHtml(String(missingCount ?? '—'))}</span>
                    </div>

                    <div>Лишних таблиц:</div>
                    <div class="meta">
                        <span class="${unexpectedCount ? 'warning' : ''}">${escapeHtml(String(unexpectedCount ?? '—'))}</span>
                    </div>
                </div>
            </div>
        </div>
    `;

    imagesOverview.innerHTML = `
        <div class="block-section__content">
            <div class="d-grid grid-cols-2 gap-xs">
                <div class="d-grid grid-cols-2 gap-xs items-center" style="grid-auto-rows: max-content;">
                    <div>Изображений в uploads:</div>
                    <div class="meta">
                        <span>${formatNumber(uploadsImageCount)}</span>
                    </div>

                    <div>Размер папки uploads:</div>
                    <div class="meta">
                        <span>${formatBytes(uploadsTotalBytes)}</span>
                    </div>
                </div>
                <div class="d-grid grid-cols-2 gap-xs items-center" style="grid-auto-rows: max-content;">
                    <div>Резервных копий в backups:</div>
                    <div class="meta">
                        <span>${formatNumber(backupsCount)}</span>
                    </div>

                    <div>Размер папки backups:</div>
                    <div class="meta">
                        <span>${formatBytes(backupsTotalBytes)}</span>
                    </div>
                </div>
            </div>
        </div>
    `;

}

function renderTables(summary) {
    const tableList = document.getElementById('dbSummaryTableList');
    if (!tableList) return;

    const rows = Array.isArray(summary?.tables?.existing) ? summary.tables.existing : [];
    const missing = Array.isArray(summary?.tables?.missing) ? summary.tables.missing : [];

    if (!rows.length && !missing.length) {
        tableList.innerHTML = '<h3 class="tooltip-helper-text full-width">Таблицы не найдены</h3>';
        return;
    }

    const existingRowsHtml = rows.map((row) => {
        const expected = row.expected !== false;
        const statusLabel = expected ? 'есть' : 'неожиданная';
        const statusClass = expected ? 'success' : 'warning';

        return `
            <div class="block-section d-grid grid-cols-4 gap-xs items-center">
                <span>${escapeHtml(row.name)}</span>
                <div class="meta">
                    <span class="${statusClass}">${statusLabel}</span>
                </div>
                <div class="meta">
                    <span>${formatNumber(row.rowCount)}</span>
                </div>
                <div class="meta">
                    <span>${formatBytes(row.sizeBytes)}</span>
                </div>
            </div>
        `;
    }).join('');

    const missingRowsHtml = missing.map((tableName) => `
        <div class="block-section d-grid grid-cols-4 gap-xs items-center">
            <span>${escapeHtml(tableName)}</span>
            <div class="meta">
                <span class="danger">нет</span>
            </div>
            <div class="meta">
                <span>—</span>
            </div>
            <div class="meta">
                <span>—</span>
            </div>
        </div>
    `).join('');

    tableList.innerHTML = `${existingRowsHtml}${missingRowsHtml}`;
}

function renderMigrations(summary, { keepMigrationLog = false } = {}) {
    const migrationList = document.getElementById('dbSummaryMigrationList');
    const migrationStatus = document.getElementById('migrationStatus');
    if (!migrationList || !migrationStatus) return;

    const migrationFiles = Array.isArray(summary?.migrations?.files) ? summary.migrations.files : [];
    const latestApplied = summary?.migrations?.latestAppliedMigrationNumber;
    const latestServer = summary?.migrations?.latestServerMigrationNumber;
    const dbConnected = summary?.dbConnection?.connected !== false;

    const latestAppliedValue = dbConnected ? String(latestApplied ?? '—') : '—';
    const latestAppliedClass = dbConnected && latestApplied === latestServer ? 'success' : (dbConnected ? 'warning' : 'danger');

    migrationStatus.innerHTML = `
        <div class="d-flex justify-between items-center">
            <span>Последняя применённая:</span>
            <div class="meta">
                <span class="${latestAppliedClass}">${escapeHtml(latestAppliedValue)}</span>
            </div>
        </div>
        <div class="d-flex justify-between items-center">
            <span>Последняя на сервере:</span>
            <div class="meta">
                <span>${escapeHtml(String(latestServer ?? '—'))}</span>
            </div>
        </div>
    `;

    const versionsMatch = summary?.schema?.versionsMatch === true;
    const migrationRunning = Boolean(state.currentMigrationJobId);

    if (migrationRunning) {
        setRunMigrationsButtonState({
            disabled: true,
            title: 'Миграции уже выполняются. Дождитесь завершения.',
            running: true
        });
    } else if (!dbConnected) {
        setRunMigrationsButtonState({
            disabled: true,
            title: 'Нет подключения к БД. Запуск миграций сейчас недоступен.'
        });

        if (!keepMigrationLog) {
            renderMigrationLog([
                {
                    ts: new Date().toISOString(),
                    level: 'warn',
                    message: summary?.message || 'Нет подключения к БД. Список файлов миграций загружен с сервера.'
                }
            ], 'error');
        }
    } else if (versionsMatch) {
        setRunMigrationsButtonState({
            disabled: true,
            title: 'Миграции не требуются: версии схемы уже совпадают.'
        });

        if (!keepMigrationLog) {
            const lastExecutedAt = formatDateTime(summary?.migrations?.latestAppliedExecutedAt);
            const message = lastExecutedAt
                ? `Миграции не требуются: версии схемы уже совпадают. Последняя миграция выполнена: ${lastExecutedAt}.`
                : 'Миграции не требуются: версии схемы уже совпадают.';

            renderMigrationLog([
                {
                    ts: new Date().toISOString(),
                    level: 'info',
                    message
                }
            ], 'done');
        }
    } else {
        setRunMigrationsButtonState({
            disabled: false,
            title: 'Запустить миграции для обновления схемы БД.'
        });

        if (!keepMigrationLog && !state.currentMigrationJobId) {
            renderMigrationLog([], 'running');
        }
    }

    if (!migrationFiles.length) {
        migrationList.innerHTML = `<h3 class="tooltip-helper-text full-width">Файлы миграций не найдены</h3>`;
        return;
    }

    const filesHtml = migrationFiles.map((file) => {
        const isApplied = file?.applied === true;
        const isUnknown = file?.applied === null || file?.applied === undefined;
        const appliedClass = isUnknown ? 'neutral' : (isApplied ? 'success' : 'warning');
        const appliedLabel = isUnknown ? 'неизвестно (нет БД)' : (isApplied ? 'применена' : 'не применена');

        return `
            <div class="block-section stack-xs">
                <h4 class="block-section__title migration-title" data-tooltip="${escapeHtml(file.name)}">${escapeHtml(file.name)}</h4>
                <div class="meta">
                    <span>Номер: ${escapeHtml(String(file.migrationNumber ?? '—'))}</span>
                    <span class="${appliedClass}">${appliedLabel}</span>
                </div>
            </div>
        `;
    }).join('');

    migrationList.innerHTML = `${filesHtml}`;
}

async function loadDatabaseSummary({ force = false, keepMigrationLog = false } = {}) {
    if (state.isLoading) return;
    if (state.loadedOnce && !force) return;

    state.isLoading = true;
    renderLoadingState({ keepMigrationLog });

    try {
        const response = await fetch(`${SERVER_IP}:${SERVER_PORT}/dbSummary`);
        if (!response.ok) {
            let message = `HTTP ${response.status}`;
            try {
                const data = await response.json();
                message = data?.message || data?.error || message;
            } catch {
                // ignore
            }
            throw new Error(message);
        }

        const summary = await response.json();
        renderOverview(summary);
        renderTables(summary);
        renderMigrations(summary, { keepMigrationLog });
        state.loadedOnce = true;
    } catch (error) {
        console.error('Ошибка загрузки dbSummary:', error);
        renderErrorState(error?.message || 'Неизвестная ошибка', { keepMigrationLog });
    } finally {
        state.isLoading = false;
    }
}
