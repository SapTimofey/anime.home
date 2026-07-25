import { initSelectorsForWatchedAnime } from './charts/watchedChart.js';
import { createPosterWithColors } from './createPoster.js';

// Инициализация при загрузке DOM
export function initGlobalEventHandlers(anime_library) {
    initSelectorsForWatchedAnime(anime_library);

    // Обработчики для конкретных элементов
    initElementSpecificHandlers();
    
    // Глобальные обработчики событий
    initGlobalListeners();
}

function initElementSpecificHandlers() {
    // Обработчик загрузки изображений
    const animePreview = document.getElementById('animePreview');
    if (animePreview) {
        animePreview.addEventListener('change', handleImageUpload);
    }
}

function handleImageUpload(event) {
    const files = Array.from(event.target.files);
    const imgContainer = document.getElementById('imgContainer');
    const imgCount = imgContainer.childElementCount;

    files.forEach((file, index) => {
        if (file) {
            const reader = new FileReader();
            const season = `${imgCount + index + 1} сезон`;

            reader.onload = function(e) {
                createPosterWithColors(e.target.result, season, imgContainer);
            };

            reader.readAsDataURL(file);
        }
    });
    event.target.value = '';
}

function initGlobalListeners() {
    // Обработчик изменения количества серий
    document.addEventListener('input', handleEpisodeCountChange);
    
    // Обработчик закрытия выпадающих списков
    window.addEventListener('click', handleDropdownClose);

    // Обработчик закрытия меню при клике вне его области
    window.addEventListener('click', handleMenu);

    // Обработчики для глобального тултипа
    document.addEventListener('mouseover', handleGlobalTooltipOpen);
    document.addEventListener('mouseout', handleGlobalTooltipClose);
    document.addEventListener('scroll', closeTooltip, true);
    window.addEventListener('resize', closeTooltip);

    // Инициализация счетчика персонажей
    initCharacterCounter();

    // Инициализация наблюдателя за изменением содержимого контейнеров с прокруткой
    initToggleScrollPadding();
}

const observers = new Map(); // container -> observer
let domObserver = null;      // единый наблюдатель за изменениями в DOM (добавление/удаление)

// Создаёт наблюдатель для одного контейнера (или пересоздаёт, если уже есть)
function initContainer(container) {
    // Отключаем старый наблюдатель, если он был
    const oldObserver = observers.get(container);
    if (oldObserver) {
        oldObserver.disconnect();
        observers.delete(container);
    }

    const observer = new MutationObserver(() => {
        const hasScroll = container.scrollHeight > container.clientHeight;
        container.classList.toggle('has-scroll', hasScroll);
    });

    observer.observe(container, {
        childList: true,
        attributes: true,
        attributeFilter: ['class'],
        subtree: true
    });

    observers.set(container, observer);
}

// Основная функция инициализации
function initToggleScrollPadding() {
    // Инициализируем все уже существующие контейнеры
    document.querySelectorAll('.scrollable-container').forEach(initContainer);

    // Если глобальный наблюдатель ещё не запущен — запускаем
    if (!domObserver) {
        domObserver = new MutationObserver((mutations) => {
            for (const mutation of mutations) {
                // ----- Обработка удалённых узлов -----
                for (const removedNode of mutation.removedNodes) {
                    // Проверяем, не является ли удалённый узел сам контейнером или его потомком
                    const container = removedNode.closest?.('.scrollable-container') ??
                        (removedNode.matches?.('.scrollable-container') ? removedNode : null);
                    if (!container) {
                        // Если удалённый узел не является контейнером, проверяем его потомков
                        const nested = removedNode.querySelectorAll?.('.scrollable-container');
                        if (nested) {
                            nested.forEach(nestedContainer => {
                                if (observers.has(nestedContainer)) {
                                    const obs = observers.get(nestedContainer);
                                    obs.disconnect();
                                    observers.delete(nestedContainer);
                                }
                            });
                        }
                    }
                    if (container && observers.has(container)) {
                        const obs = observers.get(container);
                        obs.disconnect();
                        observers.delete(container);
                    }
                }

                // ----- Обработка добавленных узлов -----
                for (const addedNode of mutation.addedNodes) {
                    if (addedNode.nodeType === Node.ELEMENT_NODE) {
                        // Проверяем сам добавленный узел
                        if (addedNode.matches?.('.scrollable-container')) {
                            initContainer(addedNode);
                        }
                        // Проверяем всех потомков добавленного узла
                        const nested = addedNode.querySelectorAll?.('.scrollable-container');
                        if (nested) {
                            nested.forEach(initContainer);
                        }
                    }
                }
            }
        });

        // Наблюдаем за всем документом (можно сузить до конкретного родителя, если нужно)
        domObserver.observe(document.body, {
            childList: true,  // отслеживаем добавление/удаление узлов
            subtree: true     // следим за всеми уровнями вложенности
        });
    }
}

function handleEpisodeCountChange(e) {
    if (e.target.matches('.released-block input[placeholder="Количество серий"]')) {
        const newMax = parseInt(e.target.value, 10);
        const seasonBlock = e.target.closest('.season-fields');

        if (seasonBlock && !isNaN(newMax)) {
            seasonBlock.querySelectorAll('.episode-from, .episode-to').forEach(input => {
                input.max = newMax;
            });
        }
    }
}

function handleDropdownClose(e) {
    const dropdownBtn = e.target.closest('.dropdown-btn');
    
    if (!dropdownBtn || e.target.closest('.dropdown-list button')) {
        document.querySelectorAll('.dropdown-list').forEach(list => {
            list.classList.remove('show');
        });
    }
}

function handleMenu(e) {
    const target = e.target;
    const toggleBtn = target.closest('.actions-menu');

    if (toggleBtn) {
        // Нашли кнопку — переключаем меню в её карточке
        const container = toggleBtn.closest('.series-actions');
        const menu = container.querySelector('.series-menu');

        // Закрываем все другие открытые меню (опционально)
        document.querySelectorAll('.series-menu.open').forEach(m => {
            if (m !== menu) m.classList.remove('open');
        });

        menu.classList.toggle('open');
        e.preventDefault(); // Если нужно предотвратить что-то ещё, но не stopPropagation!
        // return; // Не нужен, если ниже нет кода, который закроет меню (мы не используем stopPropagation)
    }
    // Если клик не по кнопке — ниже обработаем закрытие (можно в том же обработчике)
    else {
        document.querySelectorAll('.series-menu.open').forEach(m => m.classList.remove('open'));
    }
}

let currentTarget = null;
const tooltip = document.getElementById('globalTooltip');
const tooltipContent = tooltip.querySelector('#globalTooltipContent');
const tooltipAdditional = tooltip.querySelector('#globalTooltipAdditional');
const defaultTooltipPosition = 'bottom';

function handleGlobalTooltipOpen(e) {
    if (currentTarget && !document.contains(currentTarget)) {
        tooltip.classList.remove('show');
        currentTarget = null;
    }

    const target = e.target.closest('[data-tooltip]'); // ищем ближайшего родителя с атрибутом
    if (!target) return;
    
    if (currentTarget && currentTarget !== target) {
        tooltip.classList.remove('show');
    }

    const position = target.getAttribute('data-tooltip-position') || defaultTooltipPosition;
    const targetRect = target.getBoundingClientRect();
    
    currentTarget = target;

    const text = target.getAttribute('data-tooltip');
    tooltipContent.textContent = text;

    const additional = target.getAttribute('data-tooltip-additional');
    if (additional) {
        tooltipAdditional.innerHTML = '';
        tooltipAdditional.classList.remove('hidden');
        const parts = additional.split(' ');
        parts.forEach(part => {
            const span = document.createElement('span');
            span.classList.add('block-accent-status', part);
            const labels = {
                'status-released': 'Сезон завершён',
                'status-ongoing': 'Сезон сейчас выходит',
                'status-announcement': 'Сезон анонсирован',
                'status-watched': 'Просмотрено',
                'status-not-watched': 'Не просмотрено',
                'status-watching': 'Смотрю сейчас'
            };
            span.textContent = labels[part] || part;
            tooltipAdditional.appendChild(span);
        });
    } else {
        tooltipAdditional.classList.add('hidden');
        tooltipAdditional.innerHTML = '';
    }
    switch (position) {
        case 'top':
            tooltip.style.left = (targetRect.left + targetRect.width / 2 - tooltip.offsetWidth / 2) + 'px';
            tooltip.style.top = (targetRect.top - tooltip.offsetHeight - 10) + 'px';
            break;
        case 'bottom':
            tooltip.style.left = (targetRect.left + targetRect.width / 2 - tooltip.offsetWidth / 2) + 'px';
            tooltip.style.top = (targetRect.bottom + 10) + 'px';
            break;
        case 'left':
            tooltip.style.left = (targetRect.left - tooltip.offsetWidth - 10) + 'px';
            tooltip.style.top = (targetRect.top + targetRect.height / 2 - tooltip.offsetHeight / 2) + 'px';
            break;
        case 'right':
            tooltip.style.left = (targetRect.right + 10) + 'px';
            tooltip.style.top = (targetRect.top + targetRect.height / 2 - tooltip.offsetHeight / 2) + 'px';
            break;
        default:
            tooltip.style.left = (targetRect.left + targetRect.width / 2 - tooltip.offsetWidth / 2) + 'px';
            tooltip.style.top = (targetRect.bottom + 10) + 'px';
    }
    tooltip.classList.add('show');
}

function handleGlobalTooltipClose(e) {
    const target = e.target.closest('[data-tooltip]');
    if (!target) return;
    
    const related = e.relatedTarget;
    if (related && target.contains(related)) {
        // Переход внутрь элемента — не скрываем, таймер не сбрасываем (пусть висит)
        return;
    }
    
    if (currentTarget === target) {
        // Скрываем, только если уходим именно с элемента, а не переходим на его потомка
        closeTooltip();
    }
}

function closeTooltip() {
    tooltip.classList.remove('show');
    currentTarget = null;
}

function initCharacterCounter() {
    const container = document.getElementById('characterList');
    const counter = document.getElementById('selectedCharacterCount');
    
    if (!container || !counter) return;

    function updateCharacterCount() {
        const characterElements = container.querySelectorAll('[data-char-id]');
        counter.textContent = `Выбрано персонажей: ${characterElements.length}`;
    }

    const observer = new MutationObserver(updateCharacterCount);
    observer.observe(container, { childList: true, subtree: false });
    updateCharacterCount();
}