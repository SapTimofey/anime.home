import { Season } from '../animeData.js';
import { getVoiceActingHTML } from '../constants.js';
import { initSegSlider } from '../utils.js';
import { CustomSelect, customSelectList } from '../customSelector.js';

const SEASON_FILM_Z_INDEX_START = 1000;
let nextSeasonFilmZIndex = SEASON_FILM_Z_INDEX_START;

function getNextSeasonFilmZIndex() {
    return nextSeasonFilmZIndex--;
}

export function resetSeasonFilmZIndex() {
    nextSeasonFilmZIndex = SEASON_FILM_Z_INDEX_START;
}

function escapeHtmlAttribute(value) {
    if (value === null || value === undefined) return '';
    return String(value)
        .replaceAll('&', '&amp;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;');
}

function toDateInputValue(dateLike) {
    if (!dateLike) return '';
    if (typeof dateLike === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateLike)) return dateLike;
    const date = new Date(dateLike);
    if (Number.isNaN(date.getTime())) return '';
    // Use local date parts to avoid timezone shifting.
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

export function addOpening(button, values = {}) {
    const seasonFields = button.parentElement.parentElement.parentElement;
    let openingContainer = seasonFields.querySelector('.opening-panel');

    const safeValues = (values && typeof values === 'object') ? values : {};
    const trackNumber = safeValues.trackNumber ?? safeValues.track_number ?? safeValues.number ?? null;
    const trackName = safeValues.trackName ?? safeValues.track_name ?? safeValues.name ?? '';
    const trackAuthor = safeValues.trackAuthor ?? safeValues.track_author ?? safeValues.author ?? '';
    const trackUrl = safeValues.trackUrl ?? safeValues.track_url ?? safeValues.url ?? '';

    // Количество уже добавленных opening'ов
    const count = openingContainer
        ? openingContainer.querySelectorAll('.opening-item').length + 1
        : 1;

    const emptyTabMessage = openingContainer.querySelector('.empty-tab-message');
    if (emptyTabMessage) openingContainer.innerHTML = '';

    // Генерируем HTML для нового Opening
    const newOpeningHTML = `
        <div class="opening-item block-section stack-xs full-width pos-relative">
            <h3 class="block-section__title">Opening #${count}</h3>
            <button class="neon-circle-btn destructive sm" style="right: 10px; top: 10px;" data-tooltip="Удалить Opening">
                <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24">
                    <path d="M18 6L6 18M6 6l12 12" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
            </button>
            <div class="input-section opening-inputs">
                <label>Номер трека в сезоне</label>
                <input class="input" type="number" placeholder="Номер (например, 1)" value="${escapeHtmlAttribute(trackNumber ?? count)}" />
                <label>Название трека</label>
                <input class="input" type="text" placeholder="Название трека" value="${escapeHtmlAttribute(trackName)}" />
                <label>Автор трека</label>
                <input class="input" type="text" placeholder="Автор трека" value="${escapeHtmlAttribute(trackAuthor)}" />
                <label>Ссылка на трек</label>
                <input class="input" type="text" placeholder="Ссылка на видео или источник" value="${escapeHtmlAttribute(trackUrl)}" />
            </div>
        </div>
    `;

    openingContainer.insertAdjacentHTML('beforeend', newOpeningHTML);
    openingContainer.querySelectorAll('.opening-item')[count - 1].querySelector('.neon-circle-btn.destructive.sm')
        .addEventListener('click', (e) => removeOpeningEnding(e.currentTarget));
}

export function addEnding(button, values = {}) {
    const seasonFields = button.parentElement.parentElement.parentElement;
    let endingContainer = seasonFields.querySelector('.ending-panel');

    const safeValues = (values && typeof values === 'object') ? values : {};
    const trackNumber = safeValues.trackNumber ?? safeValues.track_number ?? safeValues.number ?? null;
    const trackName = safeValues.trackName ?? safeValues.track_name ?? safeValues.name ?? '';
    const trackAuthor = safeValues.trackAuthor ?? safeValues.track_author ?? safeValues.author ?? '';
    const trackUrl = safeValues.trackUrl ?? safeValues.track_url ?? safeValues.url ?? '';

    const count = endingContainer
        ? endingContainer.querySelectorAll('.ending-item').length + 1
        : 1;

    const emptyTabMessage = endingContainer.querySelector('.empty-tab-message');
    if (emptyTabMessage) endingContainer.innerHTML = '';

    const newEndingHTML = `
        <div class="ending-item block-section stack-xs full-width pos-relative">
            <h3 class="block-section__title">Ending #${count}</h3>
            <button class="neon-circle-btn destructive sm" style="right: 10px; top: 10px;" data-tooltip="Удалить Ending">
                <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24">
					<path d="M18 6L6 18M6 6l12 12" stroke-linecap="round" stroke-linejoin="round"/>
				</svg>
            </button>
            <div class="input-section ending-inputs">
                <label>Номер трека в сезоне</label>
                <input class="input" type="number" placeholder="Номер (например, 1)" value="${escapeHtmlAttribute(trackNumber ?? count)}" />
                <label>Название трека</label>
                <input class="input" type="text" placeholder="Название трека" value="${escapeHtmlAttribute(trackName)}" />
                <label>Автор трека</label>
                <input class="input" type="text" placeholder="Автор трека" value="${escapeHtmlAttribute(trackAuthor)}" />
                <label>Ссылка на трек</label>
                <input class="input" type="text" placeholder="Ссылка на видео или источник" value="${escapeHtmlAttribute(trackUrl)}" />
            </div>
        </div>
    `;

    endingContainer.insertAdjacentHTML('beforeend', newEndingHTML);
    endingContainer.querySelectorAll('.ending-item')[count - 1].querySelector('.neon-circle-btn.destructive.sm')
        .addEventListener('click', (e) => removeOpeningEnding(e.currentTarget));
    
}

function removeOpeningEnding(button) {
    const openingEnding = button.closest('.opening-panel, .ending-panel');
    if (openingEnding.childElementCount > 1) {
        button.closest('.opening-item, .ending-item').remove();
    } else {
        openingEnding.innerHTML = `
            <div class="empty-tab-message block-section full-width text-center">
                <span>Здесь пока ничего нет</span>
            </div>
        `;
        button.closest('.opening-item, .ending-item').remove();
    }
}

function switchBlock(currentActive, targetBlock) {
    if (currentActive && currentActive !== targetBlock) {
        // 1. Сначала плавно скрываем текущий
        currentActive.classList.remove('show');
        setTimeout(() => {
            currentActive.classList.remove('active');

            // 2. Только после этого — показываем новый блок
            targetBlock.classList.add('active');
            setTimeout(() => {
                targetBlock.classList.add('show')
            }, 10);
        }, 300); // Время должно совпадать с CSS transition
    } else if (!currentActive) {
        // Если нет активного — просто показать
        targetBlock.classList.add('active');
        setTimeout(() => targetBlock.classList.add('show'), 10);
    }
}

function blocks(targetClass, button) {
    const container = button.closest('.season-fields');
    const tabContainer = container.querySelector('.tab-container');
    const blocks = {
        released: container.querySelector('.released-block'),
        ongoing: container.querySelector('.ongoing-block'),
        announcement: container.querySelector('.announcement-block')
    };

    // Определим блок, который нужно показать
    const targetBlock = blocks[targetClass];

    if (targetClass === 'released' || targetClass === 'ongoing') {
        tabContainer.classList.toggle('hidden', false);
    } else {
        tabContainer.classList.toggle('hidden', true);
    }

    // Найдём активный блок
    const currentActive = Object.values(blocks).find(b => b.classList.contains('active'));

    switchBlock(currentActive, targetBlock);
}

function tabs(targetClass, button) {
    const container = button.closest('.season-fields');
    const blocks = {
        opening: container.querySelector('.opening-panel'),
        ending: container.querySelector('.ending-panel'),
        repeat: container.querySelector('.repeat-panel')
    };

    // Определим блок, который нужно показать
    const targetBlock = blocks[targetClass];

    // Найдём активный блок
    const currentActive = Object.values(blocks).find(b => b.classList.contains('active'));

    switchBlock(currentActive, targetBlock);
}

function switchWatch(targetClass, button) {
    const container = button.closest('.season-fields');
    const watch_fields = container.querySelectorAll('.watch-fields');

    watch_fields.forEach(fields => {
        fields.classList.toggle('hidden', targetClass !== 'watch');
    })
}

export function addSeason({season = 1, part = null, newSeason = new Season({status: 'released', season_number: '1 сезон'})} = {})  {
    const seasonsContainer = document.getElementById('seasonsContainer');
    const seasons = seasonsContainer.querySelectorAll('.season-fields');

    // Считаем только основные сезоны (без частей)
    const mainSeasons = Array.from(seasons).filter(s => !s.querySelector('[name="part"]'));
    const seasonCount = mainSeasons.length + 1;

    season = seasonCount > season ? seasonCount - 1 : season;

    // Формируем заголовок
    const title = part
        ? `${season} сезон ${part} часть`
        : `${seasonCount} сезон`;

    const seasonHTML = newSeason.render(title, season, part);

    seasonsContainer.insertAdjacentHTML('beforeend', seasonHTML);

    const releaseVoiceActingSelectorContainer = document.getElementById(`${title}ReleaseVoiceActingSelector`);
    const releaseVoiceActingSelector = new CustomSelect(releaseVoiceActingSelectorContainer);
    customSelectList.addSelect(`${title}ReleaseVoiceActingSelector`, releaseVoiceActingSelector);

    const ongoingVoiceActingSelectorContainer = document.getElementById(`${title}OngoingVoiceActingSelector`);
    const ongoingVoiceActingSelector = new CustomSelect(ongoingVoiceActingSelectorContainer);
    customSelectList.addSelect(`${title}OngoingVoiceActingSelector`, ongoingVoiceActingSelector);

    if (newSeason.status === 'released') {
        releaseVoiceActingSelector.setValue(newSeason.voice_acting.length > 0 ? newSeason.voice_acting[0] : '');
        ongoingVoiceActingSelector.setValue("");
    } else {
        ongoingVoiceActingSelector.setValue(newSeason.voice_acting.length > 0 ? newSeason.voice_acting[0] : '');
        releaseVoiceActingSelector.setValue("");
    }

    let lastSeason = seasonsContainer.querySelectorAll('.season-fields');
    lastSeason = lastSeason[lastSeason.length - 1];

    lastSeason.style.zIndex = String(getNextSeasonFilmZIndex());

    blocks(newSeason.status, lastSeason);
    tabs('opening', lastSeason)

    lastSeason.querySelector('.dropdown-btn.neon-circle-btn.primary').addEventListener('click', (e) => {
        toggleDropdown(e.target);
    });
    Array.from(lastSeason.querySelector('.dropdown-list').children).forEach((item, index) => {
        switch (index) {
            case 0:
                item.onclick = (e) => {
                    addOpening(e.target);
                };
                break;
            case 1:
                item.onclick = (e) => {
                    addEnding(e.target);
                };
                break;
            case 2:
                item.onclick = () => {
                    addSeason({season: season, part: part ? part + 1 : 2});
                };
                break;
            case 3:
                item.onclick = (e) => {
                    addRepeatView(e.target);
                };
                break;
        }
    });
    lastSeason.querySelector('.remove-btn.neon-circle-btn.destructive')
        .addEventListener('click', (e) => removeSeason(e.currentTarget));
    
    document.getElementById(`radio-released-${title}`).addEventListener('click', (e) => {
        blocks('released', e.currentTarget);
    });
    document.getElementById(`radio-ongoing-${title}`).addEventListener('click', (e) => {
        blocks('ongoing', e.currentTarget);
    });
    document.getElementById(`radio-announcement-${title}`).addEventListener('click', (e) => {
        blocks('announcement', e.currentTarget);
    });

    document.getElementById(`radio-opening-${title}`).addEventListener('click', (e) => {
        tabs('opening', e.currentTarget);
    })
    document.getElementById(`radio-ending-${title}`).addEventListener('click', (e) => {
        tabs('ending', e.currentTarget);
    })
    document.getElementById(`radio-repeat-${title}`).addEventListener('click', (e) => {
        tabs('repeat', e.currentTarget);
    })

    document.getElementById(`radio-watch-${title}`).addEventListener('click', (e) => {
        switchWatch('watch', e.currentTarget);
    });
    document.getElementById(`radio-not-watch-${title}`).addEventListener('click', (e) => {
        switchWatch('notWatch', e.currentTarget);
    });

    lastSeason.querySelector('.ongoing-block input[placeholder="Количество серий"]')
        .addEventListener('input', (e) => {
            e.currentTarget.closest('.season-fields')
                .querySelectorAll('.ongoing-block .watch-dates-container, .repeat-view .watch-dates-container')
                .forEach(container => {updateWatchProgress(container, 'ongoing-block')});
        });
    lastSeason.querySelector('.released-block input[placeholder="Количество серий"]')
        .addEventListener('input', (e) => {
            e.currentTarget.closest('.season-fields')
                .querySelectorAll('.released-block .watch-dates-container, .repeat-view .watch-dates-container')
                .forEach(container => {updateWatchProgress(container, 'released-block')});
        });
    lastSeason.querySelector('.ongoing-block .neon-circle-btn')
        .addEventListener('click', (e) => {
            addWatchDate(e.currentTarget, {}, 'ongoing-block');
        });
    lastSeason.querySelector('.released-block .neon-circle-btn')
        .addEventListener('click', (e) => {
            addWatchDate(e.currentTarget, {}, 'released-block');
        });

    initSegSlider(lastSeason.querySelector('.segmented-toggle-status'));
    initSegSlider(lastSeason.querySelector('.segmented-toggle-type'));
    initSegSlider(lastSeason.querySelector('.segmented-toggle-watch'));
    initSegSlider(lastSeason.querySelector('.segmented-toggle-tab'));

    if (newSeason.rating.toString() !== '') {
        const stars = lastSeason.querySelectorAll('.stars input[type="radio"]');

        stars.forEach(star => {
            if (star.value === newSeason.rating.toString()) {
                star.checked = true;
            }
        });
    }

    initStarRating(lastSeason.querySelector('.star-rating'))

    const watched_date = newSeason.watched_date.length > 0 && newSeason.watched_date[0].length === 1 && Number(newSeason.watched_date[0][0].from) === 1 && Number(newSeason.watched_date[0][0].to) === Number(newSeason.episode_count) ? newSeason.watched_date[0][0].date : '';

    if (!watched_date && newSeason.watched_date.length > 0) {
        const selector = newSeason.status === 'released' ? 'released-block' : 'ongoing-block';
        const element = lastSeason.querySelector(`.${selector} .neon-circle-btn`)
        newSeason.watched_date[0].forEach(row => {
            addWatchDate(element, row, selector);
        })
    }
}

export function addFilm({title = '', date = '', filmVoiceActing = '', rating = ''} = {}) {
    const seasonsContainer = document.getElementById('seasonsContainer');
    const titleBlock = seasonsContainer.querySelectorAll('.film-fields').length + ' Полнометражный фильм';

    const newFilmHTML = `
        <div class="film-fields block">
            <h2 class="heading-reset text-center" >Полнометражный фильм</h2>
            <div class="block-section input-section">
                <label>Название фильма</label>
                <input class="input-field input" type="text" placeholder="Название фильма" value="${title ? title : ''}">

                <label>Дата просмотра</label>
                <input class="input-field input" type="date" placeholder="Дата" value="${date ? new Date(date).toLocaleDateString().split('.').reverse().join('-') : ''}">

                <label>Озвучка</label>
                <div class="custom-select-container" id="${titleBlock}VoiceActingSelector">
                    <div class="custom-select-selected" data-value="">
                        <span>Озвучка</span>
                        <svg class="custom-select-arrow" width="12" height="8" viewBox="0 0 12 8">
                            <path d="M1 1l5 5 5-5" stroke="currentColor" fill="none"/>
                        </svg>
                    </div>
                    <div class="custom-select-dropdown scrollable-container has-scroll">
                        <div data-value="">Не выбрано</div>
                            ${getVoiceActingHTML()}
                    </div>
                    <input type="hidden" name="voiceActing" value="">
                </div>
            </div>
            <div class="info-block block-section input-section">
                <div class="star-rating">
                    <div class="stars">
                        <input type="radio" id="star10-${titleBlock}" name="rating-${titleBlock}" value="10">
                        <label for="star10-${titleBlock}" data-value="10"></label>

                        <input type="radio" id="star9-${titleBlock}" name="rating-${titleBlock}" value="9">
                        <label for="star9-${titleBlock}" data-value="9"></label>

                        <input type="radio" id="star8-${titleBlock}" name="rating-${titleBlock}" value="8">
                        <label for="star8-${titleBlock}" data-value="8"></label>

                        <input type="radio" id="star7-${titleBlock}" name="rating-${titleBlock}" value="7">
                        <label for="star7-${titleBlock}" data-value="7"></label>

                        <input type="radio" id="star6-${titleBlock}" name="rating-${titleBlock}" value="6">
                        <label for="star6-${titleBlock}" data-value="6"></label>

                        <input type="radio" id="star5-${titleBlock}" name="rating-${titleBlock}" value="5">
                        <label for="star5-${titleBlock}" data-value="5"></label>

                        <input type="radio" id="star4-${titleBlock}" name="rating-${titleBlock}" value="4">
                        <label for="star4-${titleBlock}" data-value="4"></label>

                        <input type="radio" id="star3-${titleBlock}" name="rating-${titleBlock}" value="3">
                        <label for="star3-${titleBlock}" data-value="3"></label>

                        <input type="radio" id="star2-${titleBlock}" name="rating-${titleBlock}" value="2">
                        <label for="star2-${titleBlock}" data-value="2"></label>

                        <input type="radio" id="star1-${titleBlock}" name="rating-${titleBlock}" value="1">
                        <label for="star1-${titleBlock}" data-value="1"></label>
                    </div>
                    <div class="star-numbers">
                        <span data-value="1">1</span>
                        <span data-value="2">2</span>
                        <span data-value="3">3</span>
                        <span data-value="4">4</span>
                        <span data-value="5">5</span>
                        <span data-value="6">6</span>
                        <span data-value="7">7</span>
                        <span data-value="8">8</span>
                        <span data-value="9">9</span>
                        <span data-value="10">10</span>
                    </div>
                </div>
            </div>
            <div class="tab-container stack-sm">

                <div class="segmented-toggle-tab segmented-slider">
                    <input id="radio-repeat-${titleBlock}" type="radio" name="tab-${titleBlock}" checked>
                    <label for="radio-repeat-${titleBlock}">Повторы</label>

                    <div class="slider"></div>
                </div>

                <div class="repeat-panel season-tab hidden active show">
                    <div class="empty-tab-message block-section full-width text-center">
                        <span>Здесь пока ничего нет</span>
                    </div>
                </div>
            </div>
            <button class="dropdown-btn neon-circle-btn primary" style="left: 10px; top: 10px;" data-tooltip="Добавить">
                <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
            </button>
            <div class="dropdown-list block">
                <button class="add-film-repeat-view-button neon-btn secondary">Добавить повторный просмотр</button>
            </div>
            <button class="remove-btn neon-circle-btn destructive" style="right: 10px; top: 10px;" data-tooltip="Удалить фильм">
                <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24">
                    <path d="M18 6L6 18M6 6l12 12" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
            </button>
        </div>
    `;

    seasonsContainer.insertAdjacentHTML('beforeend', newFilmHTML);

    const filmVoiceActingSelectorContainer = document.getElementById(`${titleBlock}VoiceActingSelector`);
    const filmVoiceActingSelector = new CustomSelect(filmVoiceActingSelectorContainer);
    customSelectList.addSelect(`${titleBlock}VoiceActingSelector`, filmVoiceActingSelector);
    filmVoiceActingSelector.setValue(filmVoiceActing ? filmVoiceActing : '');

    let lastFilm = seasonsContainer.querySelectorAll('.film-fields');
    lastFilm = lastFilm[lastFilm.length - 1];

    lastFilm.style.zIndex = String(getNextSeasonFilmZIndex());

    lastFilm.querySelector('.dropdown-btn.neon-circle-btn.primary').addEventListener('click', (e) => {
        toggleDropdown(e.currentTarget);
    });
    
    Array.from(lastFilm.querySelector('.dropdown-list').children).forEach((item, index) => {
        item.addEventListener('click', (e) => {
            switch (index) {
                case 0:
                    addFilmRepeatView(e.target);
                    break;
            }
        });
    });

    lastFilm.querySelector('.remove-btn.neon-circle-btn.destructive')
        .addEventListener('click', (e) => removeSeason(e.currentTarget));

    initSegSlider(lastFilm.querySelector('.segmented-toggle-tab'));

    if (rating.toString() !== '') {
        const stars = lastFilm.querySelectorAll('.stars input[type="radio"]');

        stars.forEach(star => {
            if (star.value === rating.toString()) {
                star.checked = true;
            }
        });
    }

    initStarRating(lastFilm.querySelector('.star-rating'))
}

function initStarRating(ratingContainer) {
    const labels = ratingContainer.querySelectorAll('.stars label');
    const radios = ratingContainer.querySelectorAll('input[type="radio"]');
    const numbers = ratingContainer.querySelectorAll('.star-numbers span');

    let currentValue = null;

    // Установка значения из выбранного radio (если есть)
    radios.forEach((input) => {
        if (input.checked) {
            currentValue = parseInt(input.value);
        }
    });

    function updateStars(value) {
        labels.forEach(label => {
            label.classList.toggle('selected', parseInt(label.dataset.value) <= value);
        });
        numbers.forEach(span => {
            span.classList.toggle('active', parseInt(span.dataset.value) === value);
        });
    }

    updateStars(currentValue || 0);

    labels.forEach((label, index) => {
        const value = parseInt(label.dataset.value);
        const input = radios[index];

        label.addEventListener('mouseenter', () => {
            labels.forEach(l => {
                l.classList.toggle('hover', parseInt(l.dataset.value) <= value);
            });
            numbers.forEach(span => {
                span.classList.toggle('active', parseInt(span.dataset.value) === value);
            });
        });

        label.addEventListener('mouseleave', () => {
            labels.forEach(l => l.classList.remove('hover'));
            updateStars(currentValue);
        });

        label.addEventListener('click', e => {
            e.preventDefault(); // отключаем стандартное поведение
            if (currentValue === value) {
                input.checked = false;
                currentValue = null;
            } else {
                input.checked = true;
                currentValue = value;
            }
            updateStars(currentValue || 0);
        });
    });
}

export function addWatchDate(button, date = {}, containerClass) {
    const container = button.parentElement;

    // Удалить одиночный блок даты, если нет выбора серий
    const simpleRows = container.querySelectorAll('.watch-date-row');
    if (simpleRows.length === 1 && !simpleRows[0].querySelector('.episode-from')) {
        simpleRows[0].remove();
    }

    // Получить максимальное число серий (released/ongoing)
    const seasonBlock = container.closest('.season-fields');
    let episodeInput = seasonBlock.querySelector('.released-block input[type="number"]');
    if (!episodeInput?.value) {
        episodeInput = seasonBlock.querySelector('.ongoing-block input[type="number"]');
    }
    const maxEpisodes = episodeInput && episodeInput.value ? parseInt(episodeInput.value, 10) : null;

    const hasProvidedDate = Object.keys(date).length > 0;

    // Удобство: автоподстановка следующего диапазона серий
    let defaultFrom = '';
    let defaultTo = '';
    if (!hasProvidedDate) {
        const existingFromInputs = container.querySelectorAll('.episode-from');
        if (existingFromInputs.length > 0) {
            const lastFromInput = existingFromInputs[existingFromInputs.length - 1];
            const lastRow = lastFromInput.closest('.watch-date-row');
            const lastToInput = lastRow?.querySelector('.episode-to');

            const lastFrom = parseInt(lastFromInput.value, 10);
            const lastTo = parseInt(lastToInput?.value, 10);
            const lastEnd = !isNaN(lastTo) ? lastTo : (!isNaN(lastFrom) ? lastFrom : NaN);

            if (!isNaN(lastEnd)) {
                const next = lastEnd + 1;
                if (maxEpisodes == null || next <= maxEpisodes) {
                    defaultFrom = String(next);
                    defaultTo = String(next);
                }
            }
        } else if (maxEpisodes != null) {
            defaultFrom = '1';
            defaultTo = '1';
        }
    }

    const newRow = document.createElement('div');
    newRow.classList.add('watch-date-row');
    

    const inputColumn = (labelText, placeholder, className, type = 'text', min = null, max = null, value = '') => {
        const wrapper = document.createElement('div');
        wrapper.className = 'input-column';

        const label = document.createElement('label');
        label.textContent = labelText;

        const input = document.createElement('input');
        input.type = type;
        input.placeholder = placeholder;
        input.className = `input-field ${className} input`;
        if (min !== null) input.min = min;
        if (max !== null) input.max = max;
        if (value) input.value = value;
        input.oninput = () => {
            updateWatchProgress(input.closest('.watch-dates-container'), containerClass);
        };

        wrapper.append(label, input);
        return wrapper;
    };

    const removeBtn = document.createElement('button');
    removeBtn.className = 'neon-circle-btn destructive sm';
    removeBtn.setAttribute('data-tooltip', 'Убрать дату просмотра');
    removeBtn.setAttribute('data-tooltip-position', 'left');
    removeBtn.onclick = () => removeWatchDate(removeBtn, containerClass);
    removeBtn.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24">
            <path d="M18 6L6 18M6 6l12 12" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
    `;

    newRow.append(
        inputColumn('Серия с', 'Серия с', 'episode-from', 'number', 1, maxEpisodes, hasProvidedDate ? date.from : defaultFrom),
        inputColumn('по', 'по', 'episode-to', 'number', 1, maxEpisodes, hasProvidedDate ? date.to : defaultTo),
        inputColumn('Дата', '', 'watch-date', 'date', null, null, hasProvidedDate ? toDateInputValue(date.date) : ''),
        removeBtn
    );

    container.appendChild(newRow);
    updateWatchProgress(container, containerClass);
}

function removeWatchDate(button, containerClass) {
    const row = button.closest('.watch-date-row');
    const container = row.closest('.watch-dates-container');

    row.remove();

    const remainingDetailedRows = container.querySelectorAll('.episode-from').length;

    // Если не осталось блоков с разбивкой по сериям — вернуть простой блок
    if (remainingDetailedRows === 0) {
        const defaultRow = document.createElement('div');
        defaultRow.classList.add('watch-date-row');

        defaultRow.innerHTML = `
            <input type="date" class="input-field watch-date input">
        `;
        container.appendChild(defaultRow);
    }
    updateWatchProgress(container, containerClass);
}

function updateWatchProgress(container, containerClass) {
    const seasonFields = container.closest('.season-fields');

    // Ищем блок, где указано общее количество серий (если есть)
    let totalEpisodesInput = seasonFields.querySelector(`.${containerClass}`).querySelector('input[placeholder="Количество серий"]');
    if (totalEpisodesInput?.value === '') {
        // Если в текущем блоке нет количества серий, ищем в другом блоке
        if (containerClass === 'ongoing-block') {
            totalEpisodesInput = seasonFields.querySelector('.released-block').querySelector('input[placeholder="Количество серий"]');
        } else if (containerClass === 'released-block') {
            totalEpisodesInput = seasonFields.querySelector('.ongoing-block').querySelector('input[placeholder="Количество серий"]');
        }
    }
    
    const total = parseInt(totalEpisodesInput?.value, 10);
    // Ищем все поля начала серий в текущем блоке
    const episodeFromInputs = container.querySelectorAll('.episode-from');

    let watched = 0;

    // Считаем просмотренные серии
    if (episodeFromInputs.length > 0) {
        episodeFromInputs.forEach(input => {
            const from = parseInt(input.value, 10);
            const to = parseInt(input.parentElement.nextElementSibling.querySelector('.episode-to')?.value, 10) || from;
            if (!isNaN(from)) {
                watched += (to - from + 1);
            }
        });
    } else {
        watched = total || 0;
    }

    const progressText = container.querySelector('.watch-progress');

    // Обновляем текст прогресса
    if (!progressText) return;

    if (!isNaN(total)) {
        progressText.textContent = `${watched} / ${total} серий`;
    } else {
        progressText.textContent = `${watched} / ? серий`;
    }
}

export function addRepeatView(button, values = {}) {
    const seasonFields = button.closest('.season-fields');
    const repeatViewContainer = seasonFields.querySelector('.repeat-panel');

    const {
        date = '',
        voiceActing: repeatVoiceActing = '',
        watchDates = null,
        containerClass: containerClassOverride = null,
    } = (values && typeof values === 'object') ? values : {};

    const seasonTitle = seasonFields.querySelector('h2')?.textContent?.trim() || 'Season';

    let episodeInput = seasonFields.querySelector('.released-block input[type="number"]').value;
    let containerClass = 'released-block';
    if (!episodeInput) {
        episodeInput = seasonFields.querySelector('.ongoing-block input[type="number"]').value;
        containerClass = 'ongoing-block';
    }
    containerClass = containerClassOverride || containerClass;

    const repeatViewHTMLCount = repeatViewContainer.querySelector('.empty-tab-message') ? 0 : repeatViewContainer.childElementCount;
    const repeatIndex = repeatViewHTMLCount + 1;
    const repeatSelectId = `${seasonTitle}Repeat${repeatIndex}VoiceActingSelector`;

    const emptyTabMessage = repeatViewContainer.querySelector('.empty-tab-message');
    if (emptyTabMessage) repeatViewContainer.innerHTML = '';

    const repeatViewHTML = `
        <div class="repeat-view block-section stack-xs full-width pos-relative">
            <h3 class="block-section__title">${repeatIndex} Повторный просмотр</h3>
            <div class="block-accent input-section">
                <label>Озвучка</label>
                <div class="custom-select-container" id="${repeatSelectId}">
                    <div class="custom-select-selected" data-value="">
                        <span>Озвучка</span>
                        <svg class="custom-select-arrow" width="12" height="8" viewBox="0 0 12 8">
                        <path d="M1 1l5 5 5-5" stroke="currentColor" fill="none"/>
                        </svg>
                    </div>
                    <div class="custom-select-dropdown scrollable-container has-scroll">
                        <div data-value="">Не выбрано</div>
                        ${getVoiceActingHTML()}
                    </div>
                    <input type="hidden" name="voiceActing" value="">
                </div>
            </div>
            <div class="watch-dates-container block-accent input-section">
                <h3 class="block-section__title">
                    Даты просмотра
                    <span class="watch-progress meta-badge">${episodeInput || 0} / ${episodeInput || '?'} серий</span>
                </h3>

                <button class="neon-circle-btn primary sm" data-tooltip="Добавить дату просмотра" data-tooltip-position="left" style="right: 0; top: -5px;">
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24">
                        <line x1="12" y1="5" x2="12" y2="19" />
                        <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                </button>

                <div class="watch-date-row">
                    <input type="date" class="input-field watch-date input">
                </div>
            </div>
            <button class="neon-circle-btn destructive sm" style="right: 10px; top: 10px;" data-tooltip="Удалить повторный просмотр">
                <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24">
                    <path d="M18 6L6 18M6 6l12 12" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
            </button>
        </div>
    `;

    repeatViewContainer.insertAdjacentHTML('beforeend', repeatViewHTML);

    let lastRepeatView = repeatViewContainer.querySelectorAll('.repeat-view');
    lastRepeatView = lastRepeatView[lastRepeatView.length - 1];

    const repeatVoiceActingSelectorContainer = document.getElementById(repeatSelectId);
    const repeatVoiceActingSelector = new CustomSelect(repeatVoiceActingSelectorContainer);
    customSelectList.addSelect(repeatSelectId, repeatVoiceActingSelector);

    // По умолчанию значения пустые; при необходимости можно передать извне.
    repeatVoiceActingSelector.setValue(repeatVoiceActing || '');

    const simpleDateInput = lastRepeatView.querySelector('.watch-date-row input[type="date"]');
    if (simpleDateInput) simpleDateInput.value = date || '';

    lastRepeatView.querySelector('.neon-circle-btn.destructive.sm')
        .addEventListener('click', (e) => removeRepeatView(e.currentTarget));
    lastRepeatView.querySelector('.neon-circle-btn.primary.sm')
        .addEventListener('click', (e) => addWatchDate(e.currentTarget, {}, containerClass));

    if (Array.isArray(watchDates) && watchDates.length > 0) {
        const addButton = lastRepeatView.querySelector('.neon-circle-btn.primary.sm');
        watchDates.forEach(watchDate => {
            addWatchDate(addButton, watchDate, containerClass);
        });
    }

}

export function addFilmRepeatView(button, values = {}) {
    const seasonFields = button.closest('.film-fields');
    const repeatViewContainer = seasonFields.querySelector('.repeat-panel');

    const {
        date = '',
        voiceActing: repeatVoiceActing = '',
    } = (values && typeof values === 'object') ? values : {};

    const repeatViewHTMLCount = repeatViewContainer.querySelector('.empty-tab-message') ? 0 : repeatViewContainer.childElementCount;
    const repeatIndex = repeatViewHTMLCount + 1;

    const mainVoiceActingContainer = seasonFields.querySelector('.block-section .custom-select-container');
    const mainVoiceActingId = mainVoiceActingContainer?.getAttribute('id') || '';
    const filmPrefix = mainVoiceActingId.replace(/VoiceActingSelector$/, '');
    const repeatSelectId = filmPrefix
        ? `${filmPrefix}FilmRepeat${repeatIndex}VoiceActingSelector`
        : `${repeatIndex}FilmRepeatVoiceActingSelector`;

    const emptyTabMessage = repeatViewContainer.querySelector('.empty-tab-message');
    if (emptyTabMessage) repeatViewContainer.innerHTML = '';

    const repeatViewHTML = `
        <div class="repeat-view block-section stack-xs full-width pos-relative">
            <h3 class="block-section__title">${repeatIndex} Повторный просмотр</h3>
            <div class="block-accent input-section">
                <label>Озвучка</label>
                <div class="custom-select-container" id="${repeatSelectId}">
                    <div class="custom-select-selected" data-value="">
                        <span>Озвучка</span>
                        <svg class="custom-select-arrow" width="12" height="8" viewBox="0 0 12 8">
                        <path d="M1 1l5 5 5-5" stroke="currentColor" fill="none"/>
                        </svg>
                    </div>
                    <div class="custom-select-dropdown scrollable-container has-scroll">
                        <div data-value="">Не выбрано</div>
                            ${getVoiceActingHTML()}
                    </div>
                    <input type="hidden" name="voiceActing" value="">
                </div>
            </div>
            <div class="watch-dates-container block-accent input-section">
                <h3 class="block-section__title">
                    Дата просмотра
                </h3>

                <div class="watch-date-row">
                    <input type="date" class="input-field watch-date input">
                </div>
            </div>
            <button class="neon-circle-btn destructive sm" style="right: 10px; top: 10px;" data-tooltip="Удалить повторный просмотр">
                <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24">
                    <path d="M18 6L6 18M6 6l12 12" stroke-linecap="round" stroke-linejoin="round"/>
                </svg>
            </button>
        </div>
    `;

    repeatViewContainer.insertAdjacentHTML('beforeend', repeatViewHTML);
    const repeatVoiceActingSelectorContainer = document.getElementById(repeatSelectId);
    const repeatVoiceActingSelector = new CustomSelect(repeatVoiceActingSelectorContainer);
    customSelectList.addSelect(repeatSelectId, repeatVoiceActingSelector);

    // По умолчанию значения пустые; при необходимости можно передать извне.
    repeatVoiceActingSelector.setValue(repeatVoiceActing || '');

    const lastRepeatView = repeatViewContainer.querySelectorAll('.repeat-view');
    const dateInput = lastRepeatView[lastRepeatView.length - 1]?.querySelector('input[type="date"]');
    if (dateInput) dateInput.value = date || '';

    lastRepeatView[lastRepeatView.length - 1].querySelector('.neon-circle-btn.destructive.sm')
        .addEventListener('click', (e) => removeRepeatView(e.currentTarget));
}

function removeRepeatView(button) {
    const element = button.closest('.repeat-view');

    // Чистим CustomSelect из реестра (важно при редактировании нескольких сезонов/фильмов)
    const selectContainers = element.querySelectorAll('.custom-select-container[id]');
    selectContainers.forEach(container => {
        const id = container.getAttribute('id');
        if (id) customSelectList.removeSelect(id);
    });

    if (element.parentElement.childElementCount > 1) {
        element.remove();
    } else {
        element.parentElement.innerHTML = `
            <div class="empty-tab-message block-section full-width text-center">
                <span>Здесь пока ничего нет</span>
            </div>
        `;
        element.remove();
    }
}

function removeSeason(element) {
    const customSelectsContainers = element.parentElement.querySelectorAll('.custom-select-container');
    customSelectsContainers.forEach(container => {
        const id = container.getAttribute('id');
        if (id) customSelectList.removeSelect(id);
    });
    element.parentElement.remove();
}

function toggleDropdown(button) {
    const container = button.closest('.season-fields, .film-fields');
    const dropdownList = container.querySelector('.dropdown-list');
    dropdownList.classList.toggle('show');
}