import { findDominantColor } from './findDominantColor.js';
import { workers } from './constants.js';
import { hexToRgb, rgbToHex } from './utils.js';

export function createPosterWithColors(imgSrc, season, container, predefinedColors = null) {
    const wrapper = document.createElement('div');
    wrapper.classList.add('block', 'poster-wrapper');
    container.appendChild(wrapper);

    const title = document.createElement('h3');
    title.classList.add('block-section__title');
    title.textContent = `Постер #${season.split(' ')[0]}`;
    wrapper.appendChild(title);

    const posterSection = document.createElement('div');
    posterSection.classList.add('poster-section');
    wrapper.appendChild(posterSection);

    const buttonSection = document.createElement('div');
    buttonSection.classList.add('poster-section');
    wrapper.appendChild(buttonSection);

    const img = document.createElement('img');
    img.src = imgSrc;

    const seasonInput = document.createElement('input');
    seasonInput.classList.add('input')
    seasonInput.type = 'text';
    seasonInput.value = `${season}`;

    const removeButton = document.createElement('button');
    removeButton.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24">
			<path d="M18 6L6 18M6 6l12 12" stroke-linecap="round" stroke-linejoin="round"/>
		</svg>
    `;
    removeButton.classList.add('neon-circle-btn', 'destructive', 'sm');
    removeButton.style.right = '15px';
    removeButton.style.top = '15px';

    const recalculateButton = document.createElement('button');
    recalculateButton.innerHTML = `
        <svg class="icon" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor"
            stroke-width="2" viewBox="0 0 24 24" width="20" height="20">
            <path d="M3 12a9 9 0 0115.5-6.36M3 4v5h5M21 12a9 9 0 01-15.5 6.36M21 20v-5h-5"/>
        </svg>
        Переопределить`;
    recalculateButton.classList.add('neon-btn', 'secondary', 'full-width');

    const leftSide = document.createElement('div');
    leftSide.classList.add('poster-left', 'stack-sm');

    const rightSide = document.createElement('div');
    rightSide.classList.add('poster-right', 'stack-sm');

    const colorsContainer = document.createElement('div');
    colorsContainer.classList.add('poster-colors', 'block-section');

    leftSide.appendChild(img);

    rightSide.appendChild(colorsContainer);

    posterSection.appendChild(leftSide);
    posterSection.appendChild(rightSide);
    buttonSection.appendChild(seasonInput);
    buttonSection.appendChild(recalculateButton);
    wrapper.appendChild(removeButton);

    let currentWorkerId = null;

    // Функция для запуска воркера
    const startWorker = () => {
        if (currentWorkerId) {
            stopWorker(currentWorkerId);
        }

        const workerId = generateProcessId();
        workers[workerId] = new Worker('./modules/worker.js');
        currentWorkerId = workerId;  // сохраняем ID текущего воркера

        recalculateButton.disabled = true;
        // Создаем индикатор загрузки
        const loadingWrapper = createLoadingWrapper();
        colorsContainer.innerHTML = '';
        colorsContainer.appendChild(loadingWrapper);

        img.onload = null; // Убираем старый обработчик

        findDominantColor(workerId, img, 5).then(result => {
            loadingWrapper.remove();
            handleResult(result);
        });
    };

    // Функция для отображения цветов
    const displayColors = (colors) => {
        colorsContainer.innerHTML = '';

        const colorWrapper = document.createElement('div');
        colorWrapper.classList.add('d-flex', 'gap-xs');

        const colorHexWrapper = document.createElement('div');
        colorHexWrapper.classList.add('color-list');

        const bar = document.createElement('div');
        bar.classList.add('color-bar');

        const totalSize = colors.reduce((sum, c) => sum + c.size, 0);

        colors.forEach(({ color, size }) => {
            const [r, g, b] = color;
            const hex = rgbToHex(r, g, b);

            const segment = document.createElement('div');
            segment.classList.add('color-bar__segment');
            segment.style.height = `${(size / totalSize) * 100}%`;
            segment.style.backgroundColor = hex;
            segment.style.color = hex;
            bar.appendChild(segment);

            const colorRow = document.createElement('div');
            colorRow.classList.add('color-row');

            const swatch = document.createElement('div');
            swatch.classList.add('color-swatch');
            swatch.style.backgroundColor = hex;
            swatch.style.color = hex;

            const label = document.createElement('span');
            label.classList.add('color-hex');
            label.textContent = `${hex}`;

            const percentLabel = document.createElement('span');
            percentLabel.classList.add('color-percent');
            percentLabel.textContent = `${((size / totalSize) * 100).toFixed(1)}%`;

            colorRow.appendChild(swatch);
            colorRow.appendChild(label);
            colorRow.appendChild(percentLabel);
            colorHexWrapper.appendChild(colorRow);
        });

        colorsContainer.appendChild(bar);
        colorsContainer.appendChild(colorHexWrapper);
    };

    // Создание индикатора загрузки
    const createLoadingWrapper = () => {
        const loadingWrapper = document.createElement('div');
        loadingWrapper.classList.add('loading-wrapper', 'full-width');

        const loadingIndicator = document.createElement('div');
        loadingIndicator.classList.add('loading-indicator');
        loadingWrapper.appendChild(loadingIndicator);

        return loadingWrapper;
    };

    // Обработчик результатов
    const handleResult = (result) => {
        if (result.error) {
            colorsContainer.innerHTML = '';

            const errorWrapper = document.createElement('div');
            errorWrapper.classList.add('error-wrapper', 'full-width');

            const errorMsg = document.createElement('span');
            errorMsg.textContent = result.error;

            const retryButton = document.createElement('button');
            retryButton.classList.add('neon-btn', 'destructive', 'full-width');
            retryButton.innerHTML = `
                <svg class="icon" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor"
                     stroke-width="2" viewBox="0 0 24 24" width="20" height="20">
                    <path d="M3 12a9 9 0 0115.5-6.36M3 4v5h5M21 12a9 9 0 01-15.5 6.36M21 20v-5h-5"/>
                </svg>
                Повторить попытку
            `;
            retryButton.onclick = startWorker;

            errorWrapper.appendChild(errorMsg);
            errorWrapper.appendChild(retryButton);
            colorsContainer.appendChild(errorWrapper);
        } else {
            displayColors(result);
            recalculateButton.disabled = false;
        }
    };

    // Обработчики событий
    removeButton.onclick = function() {
        wrapper.remove();
        updateSeasonNumbers();
        if (currentWorkerId) {
            stopWorker(currentWorkerId);
        }
    };

    recalculateButton.onclick = startWorker;

    // Инициализация
    if (predefinedColors) {
        // Конвертируем hex в формат для displayColors
        const colors = predefinedColors.map(hex => ({
            color: hexToRgb(hex),
            size: 1 // Равный размер для всех
        }));
        displayColors(colors);
    } else {
        const loadingWrapper = createLoadingWrapper();
        colorsContainer.appendChild(loadingWrapper);

        img.onload = () => {
            startWorker();
        };

        // Если изображение уже загружено
        if (img.complete) {
            startWorker();
        }
    }
}

function updateSeasonNumbers() {
    const wrappers = document.querySelectorAll('.poster-wrapper');
    wrappers.forEach((wrapper, index) => {
        const input = wrapper.querySelector('input[type="text"]');
        if (input) {
            input.value = `${index + 1} сезон`;
        }
    });
}

function generateProcessId() {
    return 'worker-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
}

function stopWorker(workerId) {
    if (workers[workerId]) {
        workers[workerId].terminate(); // Завершаем worker
        delete workers[workerId]; // Удаляем worker из словаря
    }
}