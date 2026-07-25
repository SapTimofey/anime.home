import { openModal, closeModal } from './modalUtils.js';
import { SERVER_IP, SERVER_PORT } from '../constants.js';

let selectedBackup = null;
let currentSchemaVersionCached = null;
let pollTimer = null;
let currentJobId = null;
let progressEvents = [];

export function initRestoreBackupModal() {
    document.getElementById('closeRestoreBackupModalBtn')?.addEventListener('click', closeRestoreBackupModal);
    document.getElementById('restoreCancelBtn')?.addEventListener('click', closeRestoreBackupModal);
}

export function showRestoreBackupModal(backup, currentSchemaVersion) {
    selectedBackup = backup || null;
    currentSchemaVersionCached = currentSchemaVersion || null;

    currentJobId = null;
    progressEvents = [];

    const includeUploads = document.getElementById('restoreIncludeUploads');
    if (includeUploads) {
        includeUploads.checked = Boolean(selectedBackup?.type === 'zip');
        includeUploads.disabled = !(selectedBackup?.type === 'zip');
        includeUploads.parentElement.classList.toggle('disabled', !(selectedBackup?.type === 'zip'));
    }

    const runMigrations = document.getElementById('restoreRunMigrations');
    if (runMigrations) {
        runMigrations.checked = false;
        runMigrations.disabled = false;
        runMigrations.parentElement.classList.remove('disabled');
    }

    const safety = document.getElementById('restoreCreateSafetyBackup');
    if (safety) {
        safety.checked = true;
        safety.disabled = false;
    }

    const startBtn = document.getElementById('restoreStartBtn');
    if (startBtn) {
        startBtn.onclick = startRestore;
    }

    renderRestoreInfo();
    renderSchemaWarning();
    resetProgress();

    openModal('restoreBackupModal');
}

function closeRestoreBackupModal() {
    stopPolling();
    const startBtn = document.getElementById('restoreStartBtn');
    if (startBtn) {
        startBtn.innerHTML = 'Начать восстановление';
    }
    closeModal('restoreBackupModal');
}

function resetProgress() {
    const progressEl = document.getElementById('restoreProgress');
    if (!progressEl) return;

    progressEl.innerHTML = `
        <h2 class="tooltip-helper-text">
            Выберите параметры и нажмите «Начать восстановление».
        </h2>
    `;
}

function renderRestoreInfo() {
    const infoEl = document.getElementById('restoreBackupInfo');
    if (!infoEl) return;

    const name = selectedBackup?.name || 'неизвестно';
    const type = selectedBackup?.type || 'неизвестно';
    const backupSchema = selectedBackup?.metadata?.schemaVersion || 'неизвестно';
    const currentSchema = currentSchemaVersionCached || 'неизвестно';

    infoEl.innerHTML = `
        <div class="d-grid grid-cols-2 gap-xs items-center">
            <div>Бэкап:</div>
            <div class="meta"><span>${escapeHtml(name)}</span></div>

            <div>Тип:</div>
            <div class="meta"><span>${escapeHtml(String(type).toUpperCase())}</span></div>

            <div>Текущая версия схемы:</div>
            <div class="meta"><span>${escapeHtml(currentSchema)}</span></div>

            <div>Версия схемы в резервной копии:</div>
            <div class="meta"><span>${escapeHtml(backupSchema)}</span></div>
        </div>
    `;
}

function extractSchemaNumber(value) {
    const normalized = String(value ?? '').trim();
    if (!normalized) return null;
    if (!/^\d+$/.test(normalized)) return null;
    return Number.parseInt(normalized, 10);
}

function getSchemaState() {
    const rawBackupSchema = selectedBackup?.metadata?.schemaVersion;
    const backupSchemaText = String(rawBackupSchema ?? '').trim();
    const backupSchemaNumber = extractSchemaNumber(rawBackupSchema);
    const currentSchemaNumber = extractSchemaNumber(currentSchemaVersionCached);

    if (!backupSchemaText) {
        return {
            status: 'unknown',
            canRestore: false,
            backupSchemaNumber,
            currentSchemaNumber
        };
    }

    if (backupSchemaNumber === null) {
        return {
            status: 'invalid-format',
            canRestore: false,
            backupSchemaNumber,
            currentSchemaNumber,
            rawBackupSchema: backupSchemaText
        };
    }

    if (currentSchemaNumber !== null && backupSchemaNumber !== currentSchemaNumber) {
        return {
            status: 'numeric-mismatch',
            canRestore: true,
            backupSchemaNumber,
            currentSchemaNumber
        };
    }

    return {
        status: 'ok',
        canRestore: true,
        backupSchemaNumber,
        currentSchemaNumber
    };
}

function renderSchemaWarning() {
    const warnEl = document.getElementById('restoreSchemaWarning');
    const startBtn = document.getElementById('restoreStartBtn');
    const runMigrations = document.getElementById('restoreRunMigrations');
    const schemaState = getSchemaState();

    if (runMigrations) {
        if (!schemaState.canRestore) {
            runMigrations.checked = false;
            runMigrations.disabled = true;
            runMigrations.parentElement.classList.add('disabled');
            runMigrations.parentElement.setAttribute('data-tooltip', 'Недоступно, так как восстановление невозможно из-за отсутствия или некорректной версии схемы.');
            runMigrations.parentElement.setAttribute('data-tooltip-position', 'top');
        } else {
            runMigrations.disabled = false;
            runMigrations.parentElement.classList.remove('disabled');
            if (schemaState.status === 'numeric-mismatch') {
                runMigrations.checked = true;
            }
        }
    }

    if (warnEl) {
        if (schemaState.status === 'invalid-format') {
            warnEl.classList.toggle('hidden', false);
            warnEl.innerHTML = `
                <div class="block-accent warning block-section__content">
                    <div class="meta">
                        <span class="danger">Восстановление недоступно</span>
                        <span style="color: var(--text-muted);">Версия схемы бэкапа имеет нечисловой формат.</span>
                    </div>
                    <div class="d-flex flex-col">
                        <span style="color: var(--text-dim);">Укажите бэкап с числовой версией схемы (например: 14).</span>
                        <span style="color: var(--text-dimmer);">Текущее значение: ${escapeHtml(schemaState.rawBackupSchema || 'неизвестно')}.</span>
                    </div>
                </div>
            `;
        } else if (schemaState.status === 'unknown') {
            warnEl.classList.toggle('hidden', false);
            warnEl.innerHTML = `
                <div class="block-accent warning block-section__content">
                    <div class="meta">
                        <span class="danger">Восстановление недоступно</span>
                        <span style="color: var(--text-muted);">Версия схемы в metadata бэкапа неизвестна.</span>
                    </div>
                    <div class="d-flex flex-col">
                        <span style="color: var(--text-dim);">Нужен бэкап с числовой версией схемы.</span>
                    </div>
                </div>
            `;
        } else if (schemaState.status === 'numeric-mismatch') {
            warnEl.classList.toggle('hidden', false);
            warnEl.innerHTML = `
                <div class="block-accent warning block-section__content">
                    <div class="meta">
                        <span class="warning">Версии схем отличаются</span>
                        <span style="color: var(--text-muted);">Восстановление доступно.</span>
                    </div>
                    <div class="d-flex flex-col">
                        <span style="color: var(--text-dim);">Чекбокс запуска миграций включен по умолчанию.</span>
                        <span style="color: var(--text-dimmer);">Если снять чекбокс, миграции после импорта БД не запустятся.</span>
                        <span style="color: var(--text-dimmer);">backup: ${escapeHtml(String(schemaState.backupSchemaNumber))}, current: ${escapeHtml(String(schemaState.currentSchemaNumber))}</span>
                    </div>
                </div>
            `;
        } else {
            warnEl.classList.toggle('hidden', true);
            warnEl.innerHTML = '';
        }
    }

    if (startBtn && !schemaState.canRestore) {
        startBtn.disabled = true;
        startBtn.setAttribute('data-tooltip', 'Восстановление недоступно из-за отсутствия или некорректной версии схемы.');
    }
}

async function startRestore() {
    const startBtn = document.getElementById('restoreStartBtn');
    const cancelBtn = document.getElementById('restoreCancelBtn');
    const progressEl = document.getElementById('restoreProgress');

    const createSafetyBackup = Boolean(document.getElementById('restoreCreateSafetyBackup')?.checked);
    const includeUploads = Boolean(document.getElementById('restoreIncludeUploads')?.checked);
    const runMigrations = Boolean(document.getElementById('restoreRunMigrations')?.checked);

    if (!selectedBackup?.name) {
        alert('Бэкап не выбран');
        return;
    }

    const ok = confirm(`Восстановление перезапишет текущую базу данных. Продолжить?\n\nБэкап: ${selectedBackup.name}`);
    if (!ok) return;

    stopPolling();

    if (startBtn) startBtn.disabled = true;
    if (cancelBtn) cancelBtn.disabled = true;

    if (progressEl) {
        progressEl.innerHTML = `
            <div style="color: var(--text-muted);">Отправляю запрос на сервер…</div>
        `;
    }

    try {
        const response = await fetch(`${SERVER_IP}:${SERVER_PORT}/restoreBackup`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name: selectedBackup.name,
                includeUploads,
                createSafetyBackup,
                runMigrations
            })
        });

        const data = await safeJson(response);
        if (!response.ok) {
            throw new Error(data?.message || 'Ошибка запуска восстановления');
        }

        const jobId = data?.jobId;
        if (!jobId) {
            throw new Error('Сервер не вернул jobId');
        }

        currentJobId = jobId;
        progressEvents = [];

        if (progressEl) {
            progressEl.innerHTML = `
                <div class="meta">
                    <span class="info">Восстановление запущено</span>
                    <span style="color: var(--text-muted); font-family: monospace;">jobId: ${escapeHtml(jobId)}</span>
                </div>
                <div id="restoreProgressDetails" class="restore-progress-details block-section__content"></div>
            `;
        }

        renderProgress({
            status: 'running',
            step: 'init',
            message: 'Ожидаю первые данные от сервера…'
        });

        startPolling(jobId);
    } catch (error) {
        if (progressEl) {
            progressEl.innerHTML = `<div class="block-accent danger">${escapeHtml(error?.message || 'Ошибка восстановления')}</div>`;
        }
        if (startBtn) startBtn.disabled = false;
        if (cancelBtn) cancelBtn.disabled = false;
    }
}

function startPolling(jobId) {
    stopPolling();

    currentJobId = jobId;

    pollTimer = setInterval(async () => {
        try {
            const response = await fetch(`${SERVER_IP}:${SERVER_PORT}/restoreBackupStatus?id=${encodeURIComponent(jobId)}`);
            const data = await safeJson(response);
            if (!response.ok) {
                throw new Error(data?.message || 'Ошибка получения статуса');
            }

            renderProgress(data);

            if (data?.status === 'done' || data?.status === 'error') {
                stopPolling();

                const startBtn = document.getElementById('restoreStartBtn');
                const cancelBtn = document.getElementById('restoreCancelBtn');
                if (cancelBtn) cancelBtn.disabled = false;

                if (data?.status === 'done') {
                    if (startBtn) {
                        startBtn.disabled = true;
                        startBtn.innerHTML = 'Готово';
                    }
                } else {
                    if (startBtn) {
                        startBtn.disabled = false;
                        startBtn.innerHTML = 'Повторить';
                    }
                }
            }
        } catch (error) {
            // не спамим алертами, просто покажем текст
            const detailsEl = document.getElementById('restoreProgressDetails');
            if (detailsEl) {
                detailsEl.innerHTML = `<div class="block-accent danger">${escapeHtml(error?.message || 'Ошибка получения статуса')}</div>`;
            }
        }
    }, 1000);
}

function stopPolling() {
    if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
    }
}

function renderProgress(status) {
    const detailsEl = document.getElementById('restoreProgressDetails');
    if (!detailsEl) return;

    const normalized = normalizeStatus(status);
    pushProgressEvent(normalized);

    const timeline = buildTimeline(progressEvents);
    const header = renderProgressHeader(normalized, timeline);
    const log = renderLog(progressEvents);

    detailsEl.innerHTML = `${header}${log}`;
}

function normalizeStatus(status) {
    const nowIso = new Date().toISOString();
    return {
        jobId: currentJobId,
        ts: nowIso,
        status: String(status?.status || 'running'),
        step: status?.step ? String(status.step) : '',
        message: status?.message ? String(status.message) : '',
        error: status?.error ? String(status.error) : '',
        percent: Number.isFinite(Number(status?.percent)) ? Number(status.percent) : null,
        serverEvents: Array.isArray(status?.events) ? status.events : null,
        startedAt: status?.startedAt ? String(status.startedAt) : '',
        finishedAt: status?.finishedAt ? String(status.finishedAt) : ''
    };
}

function pushProgressEvent(evt) {
    // If server provides history, prefer it.
    if (Array.isArray(evt.serverEvents) && evt.serverEvents.length) {
        progressEvents = evt.serverEvents.map((e) => ({
            jobId: currentJobId,
            ts: e?.ts ? String(e.ts) : new Date().toISOString(),
            status: String(e?.status || 'running'),
            step: e?.step ? String(e.step) : '',
            message: e?.message ? String(e.message) : '',
            error: e?.error ? String(e.error) : '',
            startedAt: evt.startedAt,
            finishedAt: evt.finishedAt
        }));
        if (progressEvents.length > 200) progressEvents = progressEvents.slice(-200);
        return;
    }

    const last = progressEvents[progressEvents.length - 1];
    if (
        last &&
        last.status === evt.status &&
        last.step === evt.step &&
        last.message === evt.message &&
        last.error === evt.error
    ) {
        return;
    }
    progressEvents.push(evt);
    if (progressEvents.length > 200) {
        progressEvents = progressEvents.slice(-200);
    }
}

function buildTimeline(events) {
    const order = ['validate', 'safety-backup', 'extract', 'restore-db', 'run-migrations', 'restore-uploads', 'done'];
    const seen = new Set(events.map(e => e.step).filter(Boolean));
    const current = events.length ? events[events.length - 1].step : 'init';

    const items = order.map((key) => {
        const done = seen.has(key) && current !== key;
        const active = current === key;
        return { key, done, active };
    });

    // init/error may be outside the order
    return { order, items, current };
}

function getStepLabel(stepKey) {
    switch (stepKey) {
        case 'init': return 'Инициализация';
        case 'validate': return 'Проверка бэкапа';
        case 'safety-backup': return 'Защитный бэкап';
        case 'extract': return 'Извлечение файлов';
        case 'restore-db': return 'Импорт базы данных';
        case 'run-migrations': return 'Запуск миграций';
        case 'restore-uploads': return 'Восстановление uploads/';
        case 'done': return 'Завершено';
        case 'error': return 'Ошибка';
        default: return stepKey ? stepKey : '—';
    }
}

function renderProgressHeader(evt, timeline) {
    const startedAt = evt.startedAt || '';
    const finishedAt = evt.finishedAt || '';
    const elapsed = startedAt ? formatElapsed(startedAt, finishedAt) : '';
    const percent = evt.percent !== null ? Math.max(0, Math.min(100, evt.percent)) : null;

    const options = renderOptionsSummary();

    const stepLabel = getStepLabel(evt.step || timeline.current);
    const errorHtml = evt.error ? `<div class="block-accent danger">${escapeHtml(evt.error)}</div>` : '';

    const progressBar = percent !== null ? `
        <div class="progress-bar-background">
            <div class="progress-bar" style="width: ${escapeHtml(String(percent))}%;"></div>
            <div class="progress-text">Прогресс: ${escapeHtml(String(percent))}%</div>
        </div>
    ` : '';

    return `
        <div class="block-section__content">
            <div class="meta">
                <span>${escapeHtml(stepLabel)}</span>
                ${elapsed
                    ? `<span style="color: var(--text-dimmer);">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                                <path d="M12 6V12L16 16" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                            </svg>
                            ${escapeHtml(elapsed)}
                        </span>`
                    : ''}
            </div>
            ${options}
            ${progressBar}
            ${errorHtml}
            <div style="color: var(--text-dimmer); font-size: 0.9rem;">
                ${escapeHtml(String(percent)) < 100
                    ? 'Статус обновляется автоматически. Импорт SQL может занимать время.'
                    : 'Процесс завершён. Обновления больше не ожидаются'}
            </div>
        </div>
    `;
}

function renderOptionsSummary() {
    const createSafetyBackup = Boolean(document.getElementById('restoreCreateSafetyBackup')?.checked);
    const includeUploads = Boolean(document.getElementById('restoreIncludeUploads')?.checked);
    const runMigrations = Boolean(document.getElementById('restoreRunMigrations')?.checked);

    const parts = [];
    parts.push(createSafetyBackup ? '<span>safety backup: on</span>' : '<span class="warning">safety backup: off</span>');
    parts.push(includeUploads ? '<span>uploads: on</span>' : '<span class="warning">uploads: off</span>');
    parts.push(runMigrations ? '<span>migrations: auto</span>' : '<span class="warning">migrations: off</span>');

    return `
        <div class="block-section__content is-row">
            <div class="block-section__title">Параметры восстановления:</div>
            <div class="meta">
                ${parts.join('')}
            </div>
        </div>
    `;
}

function renderLog(events) {
    if (!events || events.length === 0) {
        return '';
    }

    const last = events.slice(-12);
    const rows = last.map((e) => {
        const time = formatTime(e.ts);
        const step = e.step ? getStepLabel(e.step) : '';
        const msg = e.message ? escapeHtml(e.message) : '';
        const err = e.error ? `<span class="log-message block-accent danger">${escapeHtml(e.error)}</span>` : '';

        return `
            <div class="log-block">
                <div class="meta">
                    ${step ? `<span>${escapeHtml(step)}</span>` : ''}
                </div>
                <div class="d-flex gap-xs">
                    <span class="log-message" style="color: var(--text-dim);">${escapeHtml(time)}:</span>
                    ${msg ? `<span class="log-message">${msg}</span>` : ''}
                    ${err}
                </div>
            </div>
        `;
    }).join('');

    return `
        <div class="stack-xs">
            <h4 class="block-section__title">Лог (последние события)</h4>
            <div class="block-section__content scrollable-container" style="--scroll-max-h: 300px;">
                ${rows}
            </div>
        </div>
    `;
}

function formatTime(iso) {
    try {
        const d = new Date(iso);
        if (Number.isNaN(d.getTime())) return '—';
        return d.toLocaleTimeString('ru-RU');
    } catch {
        return '—';
    }
}

function formatElapsed(startedIso, finishedIso) {
    const start = new Date(startedIso);
    const end = finishedIso ? new Date(finishedIso) : new Date();
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return '';
    const ms = Math.max(0, end.getTime() - start.getTime());
    const totalSec = Math.floor(ms / 1000);
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    if (min <= 0) return `${sec} сек`;
    return `${min} мин ${sec} сек`;
}

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

async function safeJson(response) {
    try {
        return await response.json();
    } catch {
        return null;
    }
}
