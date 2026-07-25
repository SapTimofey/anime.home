import { SERVER_IP, SERVER_PORT } from "../constants.js";
import { showRestoreBackupModal } from './restoreBackupModal.js';

let currentSchemaVersionCached = null;

export function initAdminBackupTab() {
    const createBtn = document.getElementById('createBackupBtn');
    if (createBtn) {
        createBtn.onclick = function () {
            if (createBtn.disabled) return;

            const btn = this;
            const originalText = btn.innerHTML;

            btn.innerHTML = 'Создание...';
            btn.disabled = true;

            backupDatabase(btn).finally(() => {
                setTimeout(() => {
                    btn.innerHTML = originalText;
                    btn.disabled = false;
                    loadBackupList(); // Обновляем список после создания
                }, 2000);
            });
        };
    }

    const addBackupBtn = document.getElementById('addBackupBtn');
    const backupFileInput = document.getElementById('backupFileInput');

    addBackupBtn?.addEventListener('click', () => {
        backupFileInput?.click();
    });

    backupFileInput?.addEventListener('change', async (e) => {
        const input = e.target;
        const file = input?.files?.[0];
        if (!file) return;

        const btn = addBackupBtn;
        const originalText = btn?.innerHTML;

        try {
            if (btn) {
                btn.innerHTML = 'Загрузка...';
                btn.disabled = true;
            }

            await uploadBackupFile(file);
            await loadBackupList();

            if (btn) btn.innerHTML = 'Загружено';
        } catch (error) {
            console.error('Ошибка загрузки бэкапа:', error);
            if (btn) btn.innerHTML = 'Ошибка';
            alert(error?.message || 'Ошибка загрузки бэкапа');
        } finally {
            input.value = '';

            if (btn) {
                setTimeout(() => {
                    btn.innerHTML = originalText || 'Добавить бэкап';
                    btn.disabled = false;
                }, 1500);
            }
        }
    });
}

export function onBackupAdminOpened() {
    loadBackupList();
}

export function onBackupAdminClosed() {
    const previewContent = document.getElementById('previewContent');
    if (previewContent) {
        previewContent.innerHTML = `
            <h2 class="tooltip-helper-text">
                Выберите бэкап из списка слева, чтобы увидеть его содержимое.
            </h2>
        `;
    }

    const downloadBackupBtn = document.getElementById('downloadBackupBtn');
    const restoreBackupBtn = document.getElementById('restoreBackupBtn');
    const deleteBackupBtn = document.getElementById('deleteBackupBtn');

    if (downloadBackupBtn) downloadBackupBtn.disabled = true;
    if (restoreBackupBtn) restoreBackupBtn.disabled = true;
    if (deleteBackupBtn) deleteBackupBtn.disabled = true;
}

async function uploadBackupFile(file) {
    const formData = new FormData();
    formData.append('backupFile', file, file.name);

    const response = await fetch(`${SERVER_IP}:${SERVER_PORT}/uploadBackup`, {
        method: 'POST',
        body: formData
    });

    if (!response.ok) {
        let message = 'Ошибка загрузки бэкапа';
        try {
            const data = await response.json();
            message = data?.message || message;
        } catch {
            // ignore
        }
        throw new Error(message);
    }

    return response.json();
}

async function getDbStatus() {
    try {
        const response = await fetch(`${SERVER_IP}:${SERVER_PORT}/dbStatus`);
        if (!response.ok) return null;
        return await response.json();
    } catch {
        return null;
    }
}

function getDaysAgoLabel(dateValue) {
    const date = new Date(dateValue);
    if (Number.isNaN(date.getTime())) return {text: 'неизвестно', longTimeAgo: ''};

    const diffMs = Date.now() - date.getTime();
    const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (days <= 0) return {text: 'сегодня', longTimeAgo: 'success'};
    else if (days < 7) return {text: `${days} дн. назад`, longTimeAgo: 'warning'};
    else return {text: `${days} дн. назад`, longTimeAgo: 'danger'};
}

function parseSchemaVersion(schemaVersion) {
    if (schemaVersion === null || schemaVersion === undefined) return null;

    if (typeof schemaVersion === 'number' && Number.isFinite(schemaVersion)) {
        return { kind: 'migration', value: Math.trunc(schemaVersion) };
    }

    const raw = String(schemaVersion).trim();

    // New format: migration number (e.g. "12")
    if (/^\d+$/.test(raw)) {
        const num = Number.parseInt(raw, 10);
        return Number.isFinite(num) ? { kind: 'migration', value: num } : null;
    }

    // Legacy format: dd.mm.yyyy
    const match = raw.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
    if (!match) return null;

    const day = Number(match[1]);
    const month = Number(match[2]);
    const year = Number(match[3]);
    if (!Number.isInteger(day) || !Number.isInteger(month) || !Number.isInteger(year)) return null;

    const date = new Date(Date.UTC(year, month - 1, day));
    const isValid = date.getUTCFullYear() === year
        && date.getUTCMonth() === (month - 1)
        && date.getUTCDate() === day;

    if (!isValid || Number.isNaN(date.getTime())) return null;
    return { kind: 'date', value: date.getTime() };
}

function compareSchemaVersions(backupSchemaVersion, currentSchemaVersion) {
    const backupVersion = parseSchemaVersion(backupSchemaVersion);
    const currentVersion = parseSchemaVersion(currentSchemaVersion);
    if (!backupVersion || !currentVersion) return null;
    if (backupVersion.kind !== currentVersion.kind) return null;

    const a = backupVersion.value;
    const b = currentVersion.value;
    if (a === b) return 0;
    return a < b ? -1 : 1;
}

function getCompatibilityLabel(backupSchemaVersion, currentSchemaVersion) {
    const cmp = compareSchemaVersions(backupSchemaVersion, currentSchemaVersion);
    if (cmp === null) return {text: 'неизвестно', compatible: null, className: ''};
    if (cmp === 0) return {text: 'совместим', compatible: true, className: 'success'};
    if (cmp < 0) return {text: 'старее текущей', compatible: false, className: 'warning'};
    return {text: 'новее текущей', compatible: false, className: 'danger'};
}

async function verifyBackupOnServer(backupName) {
    const response = await fetch(`${SERVER_IP}:${SERVER_PORT}/verifyBackup?name=${encodeURIComponent(backupName)}`);

    if (!response.ok) {
        let message = 'Ошибка проверки бэкапа';
        try {
            const data = await response.json();
            message = data?.message || message;
        } catch {
            // ignore
        }
        throw new Error(message);
    }

    return response.json();
}

function escapeHtml(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function renderVerifyBackupResult(result) {
    const ok = Boolean(result?.ok);
    const missing = Array.isArray(result?.missingTables) ? result.missingTables : [];
    const found = Array.isArray(result?.foundTables) ? result.foundTables : [];
    const type = String(result?.type || '').toLowerCase();

    const statusText = ok ? 'Обнаружены основные таблицы' : 'Есть проблемы';
    const statusClass = ok ? 'info' : 'warning';

    const missingHtml = missing.length
        ? missing.map(t => `<span class="danger">${escapeHtml(t)}</span>`).join('')
        : '';

    let foundHtml = '';
    if (found.length) {
        for(let i = 0; i < 3 && i < found.length; i++) {
            foundHtml += `<span>${escapeHtml(found[i])}</span>`;
        }
        foundHtml += found.length > 3 ? `<span>и ещё ${found.length - 3}...</span>` : '';
    } else {
        foundHtml = '<span style="color: var(--text-muted);">Нет найденных таблиц</span>';
    }

    let imagesHtml = '';
    if (type === 'zip') {
        const img = result?.images || {};
        const hasUploads = Boolean(img.hasUploadsFolder);
        const count = Number(img.imageCount || 0);
        const hasImages = Boolean(img.hasImages);

        imagesHtml = `
            <div class="block-accent">
                <div class="block-section__content">
                    <h4 class="block-section__title">Дополнительный анализ содержимого</h4>
                    <div class="meta">
                        ${hasUploads ? `<span class="info">Обнаружена папка uploads/</span>` : '<span class="warning">Папка uploads/ не найдена</span>'}
                        ${hasImages ? `<span>Файлов изображений: ${Number.isFinite(count) ? count : 0}</span>` : ''}
                    </div>
                </div>
            </div>
        `;
    }

    const extraMessage = result?.message ? `
        <div style="color: var(--text-muted);">${escapeHtml(result.message)}</div>
    ` : '';

    return `
        <div class="block-accent">
            <div class="block-section__content">
                <div class="block-section__title">
                    <h4 class="heading-reset">Анализ содержимого бэкапа</h4>
                    <span style="color: var(--text-dimmer); font-size: 0.8rem">
                        Результаты получены путём автоматического анализа структуры файлов бэкапа.
                        <span style="color: var(--text-dimmer); font-size: 0.9rem">Тип: ${escapeHtml(type || 'неизвестно')}</span>
                    </span>
                </div>
                <div class="meta">
                    <span class="${statusClass}">${statusText}</span>
                </div>

                ${missingHtml ? `<div class="block-section__content is-row">
                    <h3 class="block-section__title">Не хватает таблиц:</h3>
                    <div class="meta scrollable-container" style="--scroll-max-h: 100px;">
                        ${missingHtml}
                    </div>
                </div>` : ''}

                <div class="block-section__content is-row">
                    <h3 class="block-section__title">Обнаруженные таблицы:</h3>
                    <div class="meta">
                        ${foundHtml}
                    </div>
                </div>

                ${extraMessage}
            </div>
        </div>
        ${imagesHtml}
    `;
}

function toFiniteNumberOrNull(value) {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
}

function getImageCountComparisonLabel(metadataCount, actualCount) {
    const meta = toFiniteNumberOrNull(metadataCount);
    const actual = toFiniteNumberOrNull(actualCount);

    if (meta === null || actual === null) {
        return { text: 'неизвестно', className: '' };
    }

    if (meta === actual) {
        return { text: 'совпадает', className: 'success' };
    }

    const diff = actual - meta;
    const sign = diff > 0 ? '+' : '';
    return { text: `расхождение (${sign}${diff})`, className: 'warning' };
}

// Загрузка списка бэкапов
async function loadBackupList() {
    const backupList = document.getElementById('backupList');
    
    try {
        const dbStatus = await getDbStatus();
        const currentSchemaVersion = dbStatus?.schemaVersion || null;
        currentSchemaVersionCached = currentSchemaVersion;

        const response = await fetch(`${SERVER_IP}:${SERVER_PORT}/getBackups`);
        const backups = await response.json();
        
        backupList.innerHTML = '';
        
        if (backups.length === 0) {
            backupList.innerHTML = '<h2 class="tooltip-helper-text">Бэкапы не найдены</h2>';
            return;
        }
        
        backups.forEach(backup => {
            const backupItem = document.createElement('div');
            backupItem.classList.add('block-section', 'backup-item', 'stack-xs');
            
            const sizeMB = (backup.size / (1024 * 1024)).toFixed(2);
            const date = new Date(backup.modified).toLocaleString('ru-RU');
            
            backupItem.innerHTML = `
                <h4 class="block-section__title">${backup.name}</h4>
                <div class="backup-info">
                    <div>${date}</div>
                    <div class="meta">
                        <p>${sizeMB} MB</p>
                        <p>${backup.type === 'zip' ? 'ZIP' : 'SQL'}</p>
                    </div>
                    <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                        <path d="M13.5 10.5L21 3" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                        <path d="M16 3L21 3L21 8" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                        <path d="M21 14V19C21 20.1046 20.1046 21 19 21H12H5C3.89543 21 3 20.1046 3 19V5C3 3.89543 3.89543 3 5 3H10" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                </div>
            `;
            
            backupList.appendChild(backupItem);
            backupItem.querySelector('svg').onclick = () => selectBackup(backup, backupItem);
        });
    } catch (error) {
        console.error('Ошибка загрузки списка бэкапов:', error);
        backupList.innerHTML = '<h2 class="tooltip-helper-text" style="color: #ff6b6b;">Ошибка загрузки списка бэкапов</h2>';
    }
}

// Выбор бэкапа для предпросмотра
function selectBackup(backup, element) {
    // Снимаем выделение со всех элементов
    element.closest('#backupList').querySelectorAll('.backup-item').forEach(item => {
        item.classList.remove('block-accent');
    });
    
    // Выделяем выбранный элемент
    element.classList.add('block-accent');
    
    // Показываем предпросмотр
    const previewContent = document.getElementById('previewContent');
    previewContent.innerHTML = '';
    
    const daysAgo = getDaysAgoLabel(backup.metadata?.timestamp || backup.modified);
    
    let metadataHTML = '';

    const metadata = backup.metadata;

    const backupSchemaVersion = backup.metadata?.schemaVersion || null;
    const backupMode = backup.metadata?.backupMode || null;
    const compatibility = getCompatibilityLabel(backupSchemaVersion, currentSchemaVersionCached);
    const modeLabel = backupMode === 'automatic'
        ? 'автоматический'
        : (backupMode === 'manual' ? 'ручной' : 'неизвестно');
    
    if (backup.metadata) {
        // Информация о таблицах
        if (metadata.tableStats && typeof metadata.tableStats === 'object') {
            metadataHTML += `
                <div class="block-accent">
                    <div class="block-section__content">
                        <h4 class="block-section__title">Статистика базы данных:</h4>
                        <div class="meta scrollable-container" style="--scroll-max-h: 150px;">
            `;
            
            if (metadata.tableStats.error) {
                metadataHTML += `<span class="danger" >${metadata.tableStats.error}</span>`;
            } else {
                let hasData = false;
                let sortedTableStats = Object.entries(metadata.tableStats).sort((a, b) => b[1] - a[1]);
                for (const [tableName, recordCount] of sortedTableStats) {
                    if (tableName !== 'error') {
                        hasData = true;
                        metadataHTML += `
                            <p>${tableName}: ${recordCount}</p>
                        `;
                    }
                }
                
                if (!hasData) {
                    metadataHTML += `<span>Нет данных о таблицах</span>`;
                }
            }
            
            metadataHTML += `</div></div></div>`;
        }
        
        // Информация об изображениях
        if (backup.type === 'zip') {
            const metaCount = toFiniteNumberOrNull(metadata.imageCount);
            metadataHTML += `
                <div class="block-accent">
                    <div class="block-section__content">
                        <h4 class="block-section__title">Файлы изображений:</h4>
                        <div class="meta">
                            <p>Metadata: ${metaCount === null ? 'неизвестно' : metaCount}</p>
                            <p>Факт (из архива): <span id="actualImageCount">—</span></p>
                            <p id="imageCountComparisonBadge">—</p>
                        </div>
                        <div class="d-flex gap-xs flex-wrap items-center">
                            <button class="neon-btn sm" id="verifyImagesBtn">Проверить фактическое число</button>
                            <span style="color: var(--text-muted); font-size: 0.9rem;">Сервер прочитает ZIP и посчитает изображения в uploads/</span>
                        </div>
                        <div id="verifyImagesError" class="block-section__content hidden"></div>
                    </div>
                </div>
            `;
        }
    } else {
        metadataHTML = `
            <div class="block-section__content items-center text-center">
                <h4 class="tooltip-helper-text heading-reset">Метаданные не найдены для этого бэкапа</h4>
                <button class="neon-btn sm" id="checkTablesBtn">Проверить бэкап</button>
            </div>
            <div id="verifyResult" class="block-section__content"></div>
        `;
    }
    
    previewContent.innerHTML = `
        <div class="block-accent">
            <div class="block-section__content">
                <h3 class="block-section__title">Основная информация</h3>
                <div class="d-grid grid-cols-2 gap-xs">
                    <div class="d-grid grid-cols-2 gap-xs items-center">
                        <div>Сделан:</div>
                        <div class="meta">
                            <span class="${daysAgo.longTimeAgo}">${daysAgo.text}</span>
                        </div>

                        <div>Совместимость:</div>
                        <div class="meta">
                            <span class="${compatibility.className}">${compatibility.text}</span>
                        </div>

                        <div>Режим бэкапа:</div>
                        <div class="meta">
                            <span>${modeLabel}</span>
                        </div>
                    </div>
                    <div class="d-grid grid-cols-2 gap-xs items-center" style="grid-auto-rows: max-content;">
                        <div>Текущая версия схемы:</div>
                        <div class="meta">
                            <span>${currentSchemaVersionCached || 'неизвестно'}</span>
                        </div>

                        <div>Версия схемы в резервной копии:</div>
                        <div class="meta">
                            <span>${backupSchemaVersion || 'неизвестно'}</span>
                        </div>
                    </div>
                    
                </div>
            </div>
        </div>
        ${metadataHTML}
    `;

    // Кнопка проверки (есть только когда metadata отсутствует)
    const checkBtn = document.getElementById('checkTablesBtn');
    const verifyResultEl = document.getElementById('verifyResult');
    if (checkBtn && verifyResultEl) {
        checkBtn.onclick = async () => {
            const original = checkBtn.innerHTML;
            try {
                checkBtn.disabled = true;
                checkBtn.innerHTML = 'Проверка...';
                verifyResultEl.innerHTML = '';

                const result = await verifyBackupOnServer(backup.name);
                verifyResultEl.innerHTML = renderVerifyBackupResult(result);

                checkBtn.innerHTML = 'Готово';
                setTimeout(() => {
                    checkBtn.classList.add('hidden');
                }, 1500);
            } catch (error) {
                console.error('Ошибка проверки бэкапа:', error);
                verifyResultEl.innerHTML = `<div class="block-accent danger">${escapeHtml(error?.message || 'Ошибка проверки бэкапа')}</div>`;
                checkBtn.innerHTML = 'Ошибка';
                setTimeout(() => {
                    checkBtn.disabled = false;
                    checkBtn.innerHTML = original;
                }, 1500);
            }
        };
    }

    // Сравнение количества изображений (для ZIP с metadata)
    const verifyImagesBtn = document.getElementById('verifyImagesBtn');
    const actualImageCountEl = document.getElementById('actualImageCount');
    const imageCountComparisonBadgeEl = document.getElementById('imageCountComparisonBadge');
    const verifyImagesErrorEl = document.getElementById('verifyImagesError');

    if (verifyImagesBtn && actualImageCountEl && imageCountComparisonBadgeEl) {
        verifyImagesBtn.onclick = async () => {
            const original = verifyImagesBtn.innerHTML;
            try {
                verifyImagesBtn.disabled = true;
                verifyImagesBtn.innerHTML = 'Проверка...';
                if (verifyImagesErrorEl) {
                    verifyImagesErrorEl.classList.toggle('hidden', true);
                    verifyImagesErrorEl.innerHTML = '';
                }

                const result = await verifyBackupOnServer(backup.name);
                const actualCount = toFiniteNumberOrNull(result?.images?.imageCount);

                actualImageCountEl.textContent = actualCount === null ? 'неизвестно' : String(actualCount);

                const label = getImageCountComparisonLabel(backup.metadata?.imageCount, actualCount);
                imageCountComparisonBadgeEl.className = label.className;
                imageCountComparisonBadgeEl.textContent = label.text;

                verifyImagesBtn.innerHTML = 'Готово';
                setTimeout(() => {
                    verifyImagesBtn.innerHTML = original;
                    verifyImagesBtn.disabled = false;
                }, 1500);
            } catch (error) {
                console.error('Ошибка проверки фактического числа изображений:', error);
                if (verifyImagesErrorEl) {
                    verifyImagesErrorEl.classList.toggle('hidden', false);
                    verifyImagesErrorEl.innerHTML = `<div class="block-accent danger">${escapeHtml(error?.message || 'Ошибка проверки')}</div>`;
                }
                verifyImagesBtn.innerHTML = 'Ошибка';
                setTimeout(() => {
                    verifyImagesBtn.innerHTML = original;
                    verifyImagesBtn.disabled = false;
                }, 1500);
            }
        };
    }
    
    // Настраиваем кнопки действий
    const downloadBackupBtn = document.getElementById('downloadBackupBtn');
    const restoreBackupBtn = document.getElementById('restoreBackupBtn');
    const deleteBackupBtn = document.getElementById('deleteBackupBtn');

    if (downloadBackupBtn.disabled === true) downloadBackupBtn.disabled = false;
    if (restoreBackupBtn.disabled === true) restoreBackupBtn.disabled = false;
    if (deleteBackupBtn.disabled === true) deleteBackupBtn.disabled = false;

    downloadBackupBtn.onclick = () => downloadBackup(backup.name);
    restoreBackupBtn.onclick = () => showRestoreBackupModal(backup, currentSchemaVersionCached);
    deleteBackupBtn.onclick = () => deleteBackup(backup.name);
}

function backupDatabase(btn = null) {
    return new Promise((resolve, reject) => {
            fetch(`${SERVER_IP}:${SERVER_PORT}/backupDatabase?mode=manual`)
            .then(response => {
                if (!response.ok) {
                    return response.json().then(errorData => {
                        throw new Error(errorData.message || 'Ошибка при создании бэкапа');
                    });
                }

                const disposition = response.headers.get('Content-Disposition');
                const filename = disposition 
                    ? disposition.split('filename=')[1].replace(/"/g, '') 
                    : `backup-${new Date().toISOString().replace(/[:.]/g, '-')}.zip`;

                return response.blob().then(blob => {
                    const url = window.URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = filename;
                    a.classList.add('hidden');
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                    window.URL.revokeObjectURL(url);
                    
                    if (btn) {
                        btn.innerText = 'Бэкап готов';
                    }
                    resolve();
                });
            })
            .catch(err => {
                console.error('Ошибка создания бэкапа:', err);
                if (btn) {
                    btn.innerText = 'Ошибка';
                }
                reject(err);
            });
    });
}

function downloadBackup(backupName) {
    const url = `${SERVER_IP}:${SERVER_PORT}/backups/${encodeURIComponent(backupName)}`;
    const a = document.createElement('a');
    a.href = url;
    a.download = backupName;
    a.rel = 'noopener';
    a.classList.add('hidden');
    document.body.appendChild(a);
    a.click();
    a.remove();
}

async function deleteBackup(backupName) {
    const ok = confirm(`Удалить бэкап "${backupName}"?`);
    if (!ok) return;

    const response = await fetch(`${SERVER_IP}:${SERVER_PORT}/deleteBackup?name=${encodeURIComponent(backupName)}`, {
        method: 'DELETE'
    });

    if (!response.ok) {
        let message = 'Ошибка удаления бэкапа';
        try {
            const data = await response.json();
            message = data?.message || message;
        } catch {
            // ignore
        }
        alert(message);
        return;
    }

    await loadBackupList();
    document.getElementById('previewContent').innerHTML = '';
}
