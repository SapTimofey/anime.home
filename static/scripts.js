/*
 * Зависит от глобальных переменных из constants.js:
 * - roleMap
 * - genres
 * - themes
 * - filters
 */

document.addEventListener("DOMContentLoaded", () => {
    loadAnime();
    fillGenresAndThemes();

    // addChangeListeners();
    document.querySelector('.tab-links').click();

    // Получаем текущий месяц и год
    const currentMonth = (new Date().getMonth() + 1).toString().padStart(2, '0'); // Преобразуем месяц в формат "MM"

    const selectedMonth = document.getElementById('month-select');
    const selectedYear = document.getElementById('year-select');
    selectedMonth.value = currentMonth;
    selectedYear.value = new Date().getFullYear();

    const selectedMonthUpcoming = document.getElementById('upcomingAnimeDiagramContainer').querySelector('input[type="month"]');
    selectedMonthUpcoming.value = new Date().toISOString().split('T')[0].slice(0, 7);
    selectedMonthUpcoming.addEventListener('change', createBarChartForUpcomingAnime);
});

//document.addEventListener("DOMContentLoaded", function () {
//    const stars = document.querySelectorAll('.star-rating input[type="radio"]');
//    let lastCheckedStar = null;
//
//    stars.forEach(star => {
//        star.addEventListener('click', function () {
//            if (lastCheckedStar === this) {
//                this.checked = !this.checked;
//                lastCheckedStar = null;
//            } else {
//                lastCheckedStar = this;
//            }
//        });
//    });
//});

let workers = {};
const anime_library = new AnimeLibrary();

function generateProcessId() {
    return 'worker-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
}

function stopWorker(workerId) {
    if (workers[workerId]) {
        workers[workerId].terminate(); // Завершаем worker
        delete workers[workerId]; // Удаляем worker из словаря
    }
}

function createPosterWithColors(imgSrc, season, container, predefinedColors = null) {
    const wrapper = document.createElement('div');
    wrapper.classList.add('poster-wrapper');
    wrapper.style.position = 'relative';
    wrapper.style.marginBottom = '15px';
    wrapper.style.display = 'flex';
    wrapper.style.flexDirection = 'row';
    wrapper.style.alignItems = 'flex-start';
    wrapper.style.width = '100%';
    wrapper.style.gap = '20px';

    container.appendChild(wrapper);

    const img = document.createElement('img');
    img.src = imgSrc;
    img.style.maxWidth = '240px';
    img.style.borderRadius = '10px';

    const seasonInput = document.createElement('input');
    seasonInput.type = 'text';
    seasonInput.value = `${season}`;
    seasonInput.style.marginTop = '10px';
    seasonInput.style.textAlign = 'center';
    seasonInput.style.background = '#3c3c3c';
    seasonInput.style.color = '#fff';
    seasonInput.style.border = '1px solid #555';
    seasonInput.style.borderRadius = '6px';
    seasonInput.style.padding = '6px';

    const removeButton = document.createElement('button');
    removeButton.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" fill="currentColor" viewBox="0 0 24 24">
        <path d="M9 3V4H4V6H5V19C5 20.1 5.9 21 7 21H17C18.1 21 19 20.1 19 19V6H20V4H15V3H9ZM7 6H17V19H7V6ZM9 8V17H11V8H9ZM13 8V17H15V8H13Z" fill="#dc3545"/>
    </svg>`;
    removeButton.classList.add('remove-season');
    removeButton.style.margin = '0';

    const recalcButton = document.createElement('button');
    recalcButton.innerHTML = `
        <svg class="icon" xmlns="http://www.w3.org/2000/svg" fill="none" stroke="currentColor"
            stroke-width="2" viewBox="0 0 24 24" width="20" height="20">
            <path d="M3 12a9 9 0 0115.5-6.36M3 4v5h5M21 12a9 9 0 01-15.5 6.36M21 20v-5h-5"/>
        </svg>
        Пересчитать цвета`;
    recalcButton.classList.add('add-character-button');
    recalcButton.style.display = 'inline-flex';
    recalcButton.style.alignItems = 'center';
    recalcButton.style.padding = '8px 12px';

    const buttonContainer = document.createElement('div');
    buttonContainer.style.display = 'flex';
    buttonContainer.style.marginTop = '10px';
    buttonContainer.appendChild(recalcButton);

    const leftSide = document.createElement('div');
    leftSide.style.display = 'flex';
    leftSide.style.flexDirection = 'column';
    leftSide.style.alignItems = 'center';
    leftSide.style.gap = '10px';
    leftSide.style.position = 'relative';

    const rightSide = document.createElement('div');
    rightSide.style.display = 'flex';
    rightSide.style.flexDirection = 'column';
    rightSide.style.alignItems = 'center';
    rightSide.style.gap = '10px';
    rightSide.style.position = 'relative';

    const colorsContainer = document.createElement('div');
    colorsContainer.style.display = 'flex';
    colorsContainer.style.alignItems = 'flex-start';
    colorsContainer.style.gap = '12px';
    colorsContainer.style.width = '100%';

    leftSide.appendChild(img);
    leftSide.appendChild(seasonInput);

    rightSide.appendChild(colorsContainer);

    wrapper.appendChild(leftSide);
    wrapper.appendChild(rightSide);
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

        recalcButton.remove();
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
        colorWrapper.style.display = 'flex';
        colorWrapper.style.justifyContent = 'center';
        colorWrapper.style.gap = '8px';

        const colorHexWrapper = document.createElement('div');
        colorHexWrapper.style.display = 'flex';
        colorHexWrapper.style.flexDirection = 'column';
        colorHexWrapper.style.justifyContent = 'space-around';
        colorHexWrapper.style.gap = '8px';

        const bar = document.createElement('div');
        bar.style.display = 'flex';
        bar.style.flexDirection = 'column';
        bar.style.height = '200px';
        bar.style.width = '30px';
        bar.style.border = '1px solid #555';
        bar.style.borderRadius = '6px';
        bar.style.overflow = 'hidden';

        const totalSize = colors.reduce((sum, c) => sum + c.size, 0);

        colors.forEach(({ color, size }) => {
            const [r, g, b] = color;
            const hex = rgbToHex(r, g, b);

            const segment = document.createElement('div');
            segment.style.height = `${(size / totalSize) * 100}%`;
            segment.style.width = '100%';
            segment.style.backgroundColor = hex;
            bar.appendChild(segment);
        });

        colorWrapper.appendChild(bar);

        colors.forEach(color => {
            const [r, g, b] = color.color;
            const hex = rgbToHex(r, g, b);

            const colorRow = document.createElement('div');
            colorRow.style.display = 'flex';
            colorRow.style.alignItems = 'center';
            colorRow.style.gap = '8px';

            const swatch = document.createElement('div');
            swatch.style.width = '20px';
            swatch.style.height = '20px';
            swatch.style.borderRadius = '4px';
            swatch.style.backgroundColor = hex;
            swatch.style.border = '1px solid #444';

            const label = document.createElement('span');
            label.textContent = hex;
            label.style.color = '#ccc';
            label.style.fontSize = '12px';

            colorRow.appendChild(swatch);
            colorRow.appendChild(label);
            colorHexWrapper.appendChild(colorRow);
        });

        colorWrapper.appendChild(colorHexWrapper);
        colorsContainer.appendChild(colorWrapper);
    };

    // Создание индикатора загрузки
    const createLoadingWrapper = () => {
        const loadingWrapper = document.createElement('div');
        loadingWrapper.style.display = 'flex';
        loadingWrapper.style.padding = '40px 0 0';
        loadingWrapper.style.marginLeft = '20px';
        loadingWrapper.style.alignItems = 'center';
        loadingWrapper.style.flexDirection = 'column';

        const loadingIndicator = document.createElement('div');
        loadingIndicator.style.border = '4px solid #f3f3f3';
        loadingIndicator.style.borderTop = '4px solid #3498db';
        loadingIndicator.style.borderRadius = '50%';
        loadingIndicator.style.width = '40px';
        loadingIndicator.style.height = '40px';
        loadingIndicator.style.animation = 'pulseRotate 2s infinite linear';

        const loadingText = document.createElement('div');
        loadingText.textContent = 'Поиск цветов';
        loadingText.style.marginTop = '20px';
        loadingText.style.fontSize = '14px';
        loadingText.style.color = '#aaa';

        loadingWrapper.appendChild(loadingIndicator);
        loadingWrapper.appendChild(loadingText);

        return loadingWrapper;
    };

    // Обработчик результатов
    const handleResult = (result) => {
        if (result.error) {
            colorsContainer.innerHTML = '';

            const errorWrapper = document.createElement('div');
            errorWrapper.style.width = '100%';
            errorWrapper.style.textAlign = 'center';
            errorWrapper.style.padding = '60px 0 0';

            const errorMsg = document.createElement('div');
            errorMsg.textContent = result.error;
            errorMsg.style.color = 'red';
            errorMsg.style.fontSize = '14px';
            errorMsg.style.marginBottom = '8px';

            const retryButton = document.createElement('button');
            retryButton.classList.add('add-character-button', 'retry-button');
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
            rightSide.appendChild(recalcButton);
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

    recalcButton.onclick = startWorker;

    // Инициализация
    if (predefinedColors) {
        // Конвертируем hex в формат для displayColors
        const colors = predefinedColors.map(hex => ({
            color: hexToRgb(hex),
            size: 1 // Равный размер для всех
        }));
        displayColors(colors);
        rightSide.appendChild(recalcButton);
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

document.getElementById('animePreview').addEventListener('change', function(event) {
    const files = Array.from(event.target.files);
    const imgContainer = document.getElementById('imgContainer');
    const imgCount = imgContainer.childElementCount;

    files.forEach((file, index) => {
        if (file) {
            const reader = new FileReader();
            const season = `${imgCount + index + 1} сезон`;

            reader.onload = function(e) {
                const dataURL = e.target.result;
                createPosterWithColors(dataURL, season, imgContainer);
            };

            reader.readAsDataURL(file);
        }
    });

    event.target.value = ''; // Сброс input после выбора
});

// Перенумеровка сезонов после удаления
function updateSeasonNumbers() {
    const wrappers = document.querySelectorAll('.poster-wrapper');
    wrappers.forEach((wrapper, index) => {
        const input = wrapper.querySelector('input[type="text"]');
        if (input) {
            input.value = `${index + 1} сезон`;
        }
    });
}

function rgbToHex(r, g, b) {
    return '#' + [r, g, b]
        .map(x => parseInt(x).toString(16).padStart(2, '0'))
        .join('');
}

function hexToRgb(hex) {
    hex = hex.replace('#', '');
    const bigint = parseInt(hex, 16);
    const r = (bigint >> 16) & 255;
    const g = (bigint >> 8) & 255;
    const b = bigint & 255;
    return [r, g, b];
}

document.getElementById('watchedAnimeDiagram').addEventListener('wheel', (event) => {
    event.preventDefault();

    const monthSelect = document.getElementById('month-select');
    const yearSelect = document.getElementById('year-select');

    const selectedIndex = monthSelect.selectedIndex;

    if (event.deltaY < 0) { // Прокрутка вверх
        if (selectedIndex > 0) {
            monthSelect.selectedIndex--;
        } else { // Если достигли начала, уменьшаем год
            if (yearSelect.selectedIndex > 1) {
                yearSelect.selectedIndex--;
                monthSelect.selectedIndex = 12; // Переход на декабрь
            }
        }
    } else { // Прокрутка вниз
        if (selectedIndex < 12) {
            monthSelect.selectedIndex++;
        } else { // Если достигли конца, увеличиваем год
            if (yearSelect.selectedIndex < yearSelect.options.length - 1) {
                yearSelect.selectedIndex++;
                monthSelect.selectedIndex = 0; // Переход на январь
            }
        }
    }
    createBarChartForWatchedAnime()
})

function parseDate(dateString) {
    const checkLetter = Number(dateString);
    if (!isNaN(checkLetter)) {
        const exactDate = new Date(dateString);
        if (exactDate.toDateString() !== 'Invalid Date') {
            return { type: 0, date: exactDate };
        }
    }

    try {
        const newDate = dateString.split('.');
        const date = new Date(newDate[2], newDate[1] - 1, newDate[0]);
        if (date.toDateString() !== 'Invalid Date') {
            return { type: 0, date: date };
        }
    } catch {}

    // noinspection NonAsciiCharacters
    const months = {
        january: 0, января: 0, январь: 0, Январь: 0,
        february: 1, февраль: 1, февраля: 1, Февраль: 1,
        march: 2, март: 2, марта: 2, Март: 2,
        april: 3, апрель: 3, апреля: 3, Апрель: 3,
        may: 4, май: 4, мая: 4, Май: 4,
        june: 5, июнь: 5, июня: 5, Июнь: 5,
        july: 6, июль: 6, июля: 6, Июль: 6,
        august: 7, август: 7, августа: 7, Август: 7,
        september: 8, сентябрь: 8, сентября: 8, Сентябрь: 8,
        october: 9, октябрь: 9, октября: 9, Октябрь: 9,
        november: 10, ноябрь: 10, ноября: 10, Ноябрь: 10,
        december: 11, декабрь: 11, декабря: 11, Декабрь: 11
    };

    const seasons = {
        spring: 4, весна: 4, весной: 4,
        summer: 7, лето: 7, летом: 7,
        autumn: 10, осень: 10, осенью: 10,
        winter: 1, зима: 1, зимой: 1
    };

    const yearMonth = /^((\d{2})|([a-zA-Zа-яА-Я]+))[-/.\s]?(\d{4})$/.exec(dateString);
    if (yearMonth) {
        const month = Number(yearMonth[1]) ? parseInt(yearMonth[1], 10) - 1 : months[yearMonth[1].toLowerCase()];
        if (month >= 0 && month <= 11) {
            return { type: 1, date: new Date(Number(yearMonth[4]), month) };
        }
    }

    const yearSeason = /^([a-zA-Zа-яА-Я]+)[-/.\s]?(\d{4})$/.exec(dateString);
    if (yearSeason) {
        const season = seasons[yearSeason[1].toLowerCase()];
        if (season !== undefined) {
            return { type: 2, date: new Date(Number(yearSeason[2]), season) };
        }
    }

    const year = /^(\d{4})$/.exec(dateString);
    if (year) {
        return { type: 3, date: new Date(Number(year[0]), 0) };
    }

    return null;
}

function compareDates(dateString1, dateString2) {
    const parsedDate1 = parseDate(dateString1);
    const parsedDate2 = parseDate(dateString2);

    if (!parsedDate1 || !parsedDate2) {
        throw new Error("Invalid date format");
    }

    return parsedDate1.date < parsedDate2.date && parsedDate1.date > new Date();
}

const notFoundHTML = `
    <div class="series" id="notFound">
        <h2>Ничего не найдено</h2>
    </div>
`;
const errorHTML = (errorMessage) => `
    <div class="series flex-col" style="align-items: normal;" id="errorMessage">
        <h2>Ошибка при загрузке данных</h2>
        <p>${errorMessage}</p>
        <p>Попробуйте перезагрузить страницу или проверьте соединение</p>
    </div>
`;
const voiceActingHTML = Object.entries(voiceActing).map(([key, value]) =>
    `<div data-value="${key}">${value}</div>`
  ).join('');
let isRemoved = false;
let isShowModal = false;

function fillGenresAndThemes() {
    const genreFilterContainer = document.getElementById('genreFilterContainer');
    const themeFilterContainer = document.getElementById('themeFilterContainer');

    for (const genre in genres) {
        const label = document.createElement('label');
        label.classList.add('checkbox-btn');

        const input = document.createElement('input');
        input.type = 'checkbox';
        input.value = genre;

        const span = document.createElement('span');
        span.textContent = genres[genre];

        // Добавляем обработчик изменения состояния чекбокса
        input.onchange = function() {
            handleFilterChange(input, 'genres');
        }

        label.appendChild(input);
        label.appendChild(span);
        genreFilterContainer.appendChild(label);
    }

    for (const theme in themes) {
        const label = document.createElement('label');
        label.classList.add('checkbox-btn');

        const input = document.createElement('input');
        input.type = 'checkbox';
        input.value = theme;

        const span = document.createElement('span');
        span.textContent = themes[theme];

        // Добавляем обработчик изменения состояния чекбокса
        input.onchange = function() {
            handleFilterChange(input, 'themes');
        }

        label.appendChild(input);
        label.appendChild(span);
        themeFilterContainer.appendChild(label);
    }
}

function handleFilterChange(input, filterType) {
    const value = input.value;
    const isChecked = input.checked;

    if (isChecked) {
        // Добавляем значение в список, если его там нет
        if (!filters[filterType].includes(value)) {
            filters[filterType].push(value);
        }
    } else {
        // Удаляем значение из списка
        filters[filterType] = filters[filterType].filter(item => item !== value);
    }

    searchAnime()
}

function checkScreenWidth() {
    const lastWatchedAnime = document.getElementById('lastWatchedAnime');
    const searchInput = document.getElementById('searchInput');
    const numberOfAnimeWatched = document.getElementById('numberOfAnimeWatched');
    const animeList2 = document.getElementById('animeList2');
    const animeList = document.getElementById('animeList');

    const animeContainer = document.querySelector('.anime-list');
    const header = document.getElementById('animeContainer');
    const headerHeight = header.offsetHeight;
    const windowHeight = window.innerHeight;
    animeContainer.style.maxHeight = `calc(${windowHeight}px - ${headerHeight + 80}px)`;
    animeContainer.style.height = `calc(${windowHeight}px - ${headerHeight + 80}px)`;

    redesignAnimeList();

    if (window.innerWidth < 1920 && window.innerWidth >= 768) {
        lastWatchedAnime.style.display = 'none';
        searchInput.style.display = 'none';
        numberOfAnimeWatched.style.display = 'none';
        animeList2.style.display = 'flex';
//        animeList.style.width = 'calc(100% - 300px)';
    } else if (window.innerWidth < 768) {
        lastWatchedAnime.style.display = 'none';
        searchInput.style.display = 'none';
        numberOfAnimeWatched.style.display = 'none';
        animeList2.style.display = 'none';
        animeList.style.width = '100%';
    } else {
        lastWatchedAnime.style.display = 'block'
        searchInput.style.display = 'block'
        numberOfAnimeWatched.style.display = 'block'
        animeList2.style.display = 'flex';
//        animeList.style.width = 'calc(100% - 300px)';
    }
}

function redesignAnimeList() {
    const animeList = document.getElementById('animeList');
    let animeListItems = animeList.children;
    animeListItems = Array.from(animeListItems).reverse();

    const tableMax = document.getElementById('radio-8');
    const tableMin = document.getElementById('radio-9');

    animeList.innerHTML = '';

    if (tableMax.checked) {
//        animeList.style.display = 'flex';
        animeList.style.flexWrap = 'wrap';
        animeList.style.gap = '10px';
        animeList.style.alignContent = 'flex-start';
        animeList.style.flexDirection = 'row';
    } else if (tableMin.checked) {
//        animeList.style.display = 'flex';
        animeList.style.flexWrap = 'wrap';
        animeList.style.gap = '10px';
        animeList.style.alignContent = 'flex-start';
        animeList.style.flexDirection = 'row';
    } else {
//        animeList.style.display = 'block';
        animeList.style.flexDirection = 'column';
        animeList.style.alignContent = 'normal';
        animeList.style.flexWrap = 'nowrap';
    }

    animeListItems.forEach(anime => {
        if (anime.getAttribute('id') === 'notFound') {
            animeList.insertAdjacentHTML('afterbegin', notFoundHTML)
        } else if (anime.getAttribute('id') === 'errorMessage') {
            animeList.insertAdjacentHTML('afterbegin', anime.outerHTML)
        } else {
            const animeId = anime.getAttribute('animeId')
            const dataContent = anime_library.getById(Number(animeId));
            const displayStyle = anime.style.display;
            createOrEditAnimeHTML(dataContent, animeId, false, displayStyle)
        }
    });
}

function reverseAnimeList() {
    const animeList = document.getElementById('animeList');
    let animeListItems = animeList.children;
    animeListItems = Array.from(animeListItems).reverse();

    animeList.innerHTML = '';

    animeListItems.forEach(anime => {
        animeList.appendChild(anime);
    });
}

function sortByAnimeId() {
    const animeList = document.getElementById('animeList');
    let animeListItems = animeList.children;
    animeListItems = Array.from(animeListItems).sort((a, b) => {
        const animeIdA = a.getAttribute('animeId');
        const animeIdB = b.getAttribute('animeId');
        return animeIdA - animeIdB;
    });

    const reverseRadioButton = document.getElementById('radio-6')

    if (!reverseRadioButton.checked) animeListItems = animeListItems.reverse();

    animeList.innerHTML = '';

    animeListItems.forEach(anime => {
        animeList.appendChild(anime);
    });
}

function sortByAnimeTitle() {
    const animeList = document.getElementById('animeList');
    const reverseRadioButton = document.getElementById('radio-6');

    // Преобразуем HTMLCollection в массив
    let animeListItems = Array.from(animeList.children);

    // Сортируем элементы по количеству серий
    animeListItems.sort((a, b) => {
        // Получаем ID из атрибутов элементов
        const idA = a.getAttribute('animeId');
        const idB = b.getAttribute('animeId');

        // Получаем объекты аниме из библиотеки
        const animeA = anime_library.getById(Number(idA));
        const animeB = anime_library.getById(Number(idB));

        const animeTitleA = animeA.title;
        const animeTitleB = animeB.title;
        return animeTitleA.localeCompare(animeTitleB);
    });

    // Если выбрана обратная сортировка - разворачиваем массив
    if (reverseRadioButton.checked) {
        animeListItems = animeListItems.reverse();
    }

    // Очищаем список и добавляем отсортированные элементы
    animeList.innerHTML = '';
    animeListItems.forEach(item => {
        animeList.appendChild(item);
    });
}

function sortByAnimeRating() {
    const animeList = document.getElementById('animeList');
    const reverseRadioButton = document.getElementById('radio-6');

    // Преобразуем HTMLCollection в массив
    let animeListItems = Array.from(animeList.children);

    // Сортируем элементы по количеству серий
    animeListItems.sort((a, b) => {
        // Получаем ID из атрибутов элементов
        const idA = a.getAttribute('animeId');
        const idB = b.getAttribute('animeId');

        // Получаем объекты аниме из библиотеки
        const animeA = anime_library.getById(Number(idA));
        const animeB = anime_library.getById(Number(idB));

        // Извлекаем количество серий
        const countA = animeA.getMiddleRating() || 0;
        const countB = animeB.getMiddleRating() || 0;

        // Сортируем по возрастанию
        return countA - countB;
    });

    // Если выбрана обратная сортировка - разворачиваем массив
    if (!reverseRadioButton.checked) {
        animeListItems = animeListItems.reverse();
    }

    // Очищаем список и добавляем отсортированные элементы
    animeList.innerHTML = '';
    animeListItems.forEach(item => {
        animeList.appendChild(item);
    });
}

function sortByAnimeSeriesCount() {
    const animeList = document.getElementById('animeList');
    const reverseRadioButton = document.getElementById('radio-6');

    // Преобразуем HTMLCollection в массив
    let animeListItems = Array.from(animeList.children);

    // Сортируем элементы по количеству серий
    animeListItems.sort((a, b) => {
        // Получаем ID из атрибутов элементов
        const idA = a.getAttribute('animeId');
        const idB = b.getAttribute('animeId');

        // Получаем объекты аниме из библиотеки
        const animeA = anime_library.getById(Number(idA));
        const animeB = anime_library.getById(Number(idB));

        // Извлекаем количество серий
        const countA = animeA.getTotalSeriesCount() || 0;
        const countB = animeB.getTotalSeriesCount() || 0;

        // Сортируем по возрастанию
        return countA - countB;
    });

    // Если выбрана обратная сортировка - разворачиваем массив
    if (!reverseRadioButton.checked) {
        animeListItems = animeListItems.reverse();
    }

    // Очищаем список и добавляем отсортированные элементы
    animeList.innerHTML = '';
    animeListItems.forEach(item => {
        animeList.appendChild(item);
    });
}

window.onload = checkScreenWidth;
window.onresize = checkScreenWidth;

function openTab(evt, tabName) {
    let i, tabContent, tabLinks;

    tabContent = document.getElementsByClassName("tab-content");
    for (i = 0; i < tabContent.length; i++) {
        tabContent[i].style.display = "none";
    }

    tabLinks = document.getElementsByClassName("tab-links");
    for (i = 0; i < tabLinks.length; i++) {
        tabLinks[i].className = tabLinks[i].className.replace(" active", "");
    }

    document.getElementById(tabName).style.display = "flex";
    evt.currentTarget.className += " active";
}

// Переменная для хранения диаграммы
let watchedAnimeDiagram;
let upcomingAnimeDiagram;
let genrePieChart;
let themePieChart;
let ratingDiagram;
let dataTooltip = [];

const getOrCreateTooltip = (chart) => {
    let tooltipEl = chart.canvas.parentNode.querySelector('div[class="tooltip"]');

    if (!tooltipEl) {
        tooltipEl = document.createElement('div');
        tooltipEl.classList.add('tooltip');
        tooltipEl.style.background = 'rgba(0, 0, 0, 0.7)';
        tooltipEl.style.borderRadius = '10px';
        tooltipEl.style.color = 'white';
        tooltipEl.style.opacity = '1';
        tooltipEl.style.pointerEvents = 'none';
        tooltipEl.style.position = 'absolute';
        tooltipEl.style.transform = 'translate(-50%, 0)';
        tooltipEl.style.transition = 'all .1s ease';

        const table = document.createElement('table');
        table.style.margin = '0px';

        tooltipEl.appendChild(table);
        chart.canvas.parentNode.appendChild(tooltipEl);
    }

    return tooltipEl;
};

const externalTooltipHandler = (context) => {
    // Tooltip Element
    const {chart, tooltip} = context;
    const tooltipEl = getOrCreateTooltip(chart);

    // Hide if no tooltip
    if (tooltip.opacity === 0) {
        tooltipEl.style.opacity = 0;
        return;
    }

    // Set Text
    if (tooltip.body) {
        const titleLines = tooltip.title || [];
        const bodyLines = tooltip.body.map(b => b.lines);

        const tableHead = document.createElement('thead');

        titleLines.forEach(title => {
            const tr = document.createElement('tr');
            tr.style.borderWidth = '0';

            const th = document.createElement('th');
            th.style.borderWidth = '0';
            const text = document.createTextNode(title);

            th.appendChild(text);
            tr.appendChild(th);
            tableHead.appendChild(tr);
        });

        const tableBody = document.createElement('tbody');
        bodyLines.forEach((body, i) => {
            const colors = tooltip.labelColors[i];

            const span = document.createElement('span');
            span.style.background = colors.backgroundColor;
            span.style.borderColor = colors.borderColor;
            span.style.borderWidth = '2px';
            span.style.marginRight = '10px';
            span.style.height = '10px';
            span.style.width = '10px';
            span.style.display = 'inline-block';

            const tr = document.createElement('tr');
            tr.style.backgroundColor = 'inherit';
            tr.style.borderWidth = '0';

            const td = document.createElement('td');
            td.style.borderWidth = '0';

            const text = document.createElement('span');
            text.innerHTML = body;

            td.appendChild(span);
            td.appendChild(text);
            tr.appendChild(td);
            tableBody.appendChild(tr);
        });

//        const tdElements = tableBody.querySelectorAll('td');
//        tdElements[tdElements.length - 1].querySelectorAll('span')[1].innerHTML += dataTooltip[tooltip.dataPoints[0].dataIndex];

        const tableRoot = tooltipEl.querySelector('table');

        // Remove old children
        while (tableRoot.firstChild) {
            tableRoot.firstChild.remove();
        }

        // Add new children
        tableRoot.appendChild(tableHead);
        tableRoot.appendChild(tableBody);
    }

    const {offsetLeft: positionX, offsetTop: positionY} = chart.canvas;

    // Определяем, с какой стороны отображать тултип
    const chartWidth = chart.width;
    const tooltipX = positionX + tooltip.caretX;

    if (tooltipX > chartWidth / 2) {
        // Если тултип правее центра графика, отображаем его слева
        tooltipEl.style.transform = 'translate(-100%, 0)';  // Смещаем тултип влево
    } else {
        // Если тултип левее центра графика, отображаем его справа
        tooltipEl.style.transform = 'translate(0, 0)';  // Смещаем тултип вправо
    }

    tooltipEl.style.opacity = '1';
    tooltipEl.style.left = tooltipX + 'px';
    tooltipEl.style.top = positionY + tooltip.caretY + 'px';
    tooltipEl.style.font = tooltip.options.bodyFont.string;
    tooltipEl.style.padding = tooltip.options.padding + 'px ' + tooltip.options.padding + 'px';
};

function diagramTooltipInfo(elements, context, diagramInfo) {
    if (elements.length > 0) {
        const index = elements[0].index;
        const tooltip = context.tooltip;
        const bodyLines = tooltip.body.map(b => b.lines);

        // Заголовок столбца (дата)
        const titleHTML = document.createElement('h2');
        titleHTML.className = 'tooltip-title';
        titleHTML.textContent = tooltip.title;

        // Таблица со сводкой
        const linesHTML = document.createElement('div');
        linesHTML.className = 'tooltip-summary';

        bodyLines.forEach((body, i) => {
            const colors = tooltip.labelColors[i];

            const row = document.createElement('div');
            row.className = 'tooltip-row';

            const colorIndicator = document.createElement('span');
            colorIndicator.className = 'tooltip-color-indicator';
            colorIndicator.style.backgroundColor = colors.backgroundColor;
            colorIndicator.style.borderColor = colors.borderColor;

            const label = document.createElement('span');
            label.className = 'tooltip-label';
            label.innerHTML = body;

            row.appendChild(colorIndicator);
            row.appendChild(label);
            linesHTML.appendChild(row);
        });

        diagramInfo.innerHTML = '';
        diagramInfo.appendChild(titleHTML);
        diagramInfo.appendChild(linesHTML);

        // Добавляем содержимое dataTooltip
        const detailWrapper = document.createElement('div');
        detailWrapper.className = 'tooltip-detail';
        detailWrapper.innerHTML = dataTooltip[index];

        diagramInfo.appendChild(detailWrapper);
    }
}

function drawBarChart(ctx, data, infoContainer) {
    return new Chart(ctx, {
        type: 'bar',
        data: {
            labels: data[0].label, // Подписи оси X
            datasets: [{
                    label: data[0].datasetLabel,
                    data: data[0].data, // Значения для каждого столбца
                    backgroundColor: context => {
                        const ctx = context.chart.ctx;
                        // Создание градиента для фона столбцов
                        const gradient = ctx.createLinearGradient(0, 0, 0, 400);
                        gradient.addColorStop(0, 'rgba(255, 99, 132, 0.8)');
                        gradient.addColorStop(1, 'rgba(255, 99, 132, 0.3)');
                        return gradient;
                    },
                    borderColor: 'rgba(255, 99, 132, 0.8)',
                    borderWidth: 1,
                    hoverBackgroundColor: 'rgba(255, 99, 132, 1)',
                    hoverBorderColor: 'rgba(255, 99, 132, 1)',
                    hoverBorderWidth: 2,
                    borderRadius: 8, // Скругление углов столбцов
                    barThickness: 20, // Толщина столбцов
                },
                ...(data.length > 1
                    ? [{
                        label: data[1].datasetLabel,
                        data: data[1].data, // Значения для каждого столбца
                        backgroundColor: context => {
                            const ctx = context.chart.ctx;
                            const gradient = ctx.createLinearGradient(0, 0, 0, 400);
                            gradient.addColorStop(0, 'rgba(54, 162, 235, 0.8)');
                            gradient.addColorStop(1, 'rgba(54, 162, 235, 0.3)');
                            return gradient;
                        },
                        borderColor: 'rgba(54, 162, 235, 0.8)',
                        borderWidth: 1,
                        hoverBackgroundColor: 'rgba(54, 162, 235, 1)',
                        hoverBorderColor: 'rgba(54, 162, 235, 1)',
                        hoverBorderWidth: 2,
                        borderRadius: 8,
                        barThickness: 20,
                    }]
                    : []
                )]
        },
        options: {
            animation: {
                duration: 500,
                easing: 'easeOutQuart',
                properties: ['shadow']
            },
            hover: {
                mode: 'nearest',
                intersect: true,
                onHover: (event, elements) => {
                    if (elements.length) {
                        event.native.target.style.cursor = 'pointer';
                        event.native.target.style.filter = 'drop-shadow(0 0 15px currentColor)';
                    } else {
                        event.native.target.style.cursor = 'default';
                        event.native.target.style.filter = 'drop-shadow(0 0 10px rgba(255,255,255,0.2))';
                    }
                }
            },
            plugins: {
                // Добавляем кастомный плагин для теней
                glow: {
                    beforeDatasetsDraw: (chart) => {
                        const ctx = chart.ctx;
                        ctx.shadowColor = 'rgba(255, 99, 132, 0.6)'; // Цвет свечения для первого датасета
                        ctx.shadowBlur = 20;
                        ctx.shadowOffsetX = 0;
                        ctx.shadowOffsetY = 0;
                    }
                },
                tooltip: {
                    mode: 'index',
                    enabled: false,
                    position: 'nearest',
                    external: externalTooltipHandler,
                },
                legend: {
                    labels: {
                        color: '#e0e0e0',  // Изменение цвета текста label в легенде
                        font: {
                            size: 16, // Размер текста label
                            family: 'Arial', // Шрифт текста label
                            weight: 'bold' // Толщина шрифта
                        }
                    }
                }
            },
            scales: {
                x: {
                    ticks: {
                        color: '#e0e0e0',  // Задаем цвет подписей оси X
                        font: {
                            size: 14,  // Размер шрифта
                            weight: 'bold', // Толщина шрифта
                        }
                    },
                    grid: {
                        color: 'rgba(255, 255, 255, 0.2)', // Цвет сетки
                        borderColor: 'rgba(255, 255, 255, 0.1)', // Цвет границы сетки
                        lineWidth: 0.5,
                    },
                    stacked: true
                },
                y: {
                    ticks: {
                        color: '#e0e0e0',  // Задаем цвет подписей оси Y
                        font: {
                            size: 14,
                            weight: 'bold',
                        },
                        beginAtZero: true
                    },
                    grid: {
                        color: 'rgba(255, 255, 255, 0.2)', // Цвет сетки для оси Y
                        borderColor: 'rgba(255, 255, 255, 0.1)',
                        lineWidth: 0.5,
                    },
                    stacked: true
                }
            },
            onClick: (event, elements, context) => {
                diagramTooltipInfo(elements, context, infoContainer);
            }
        },
        plugins: [{
            // Плагин для разных цветов свечения разных датасетов
            beforeDatasetDraw: (chart, args) => {
                const ctx = chart.ctx;
                const datasetIndex = args.index;

                // Настройки свечения для каждого датасета
                const glowColors = [
                    'rgba(255, 99, 132, 0.6)', // Для первого датасета
                    'rgba(54, 162, 235, 0.6)'  // Для второго датасета
                ];

                ctx.shadowColor = glowColors[datasetIndex];
                ctx.shadowBlur = 15;
            },
            afterDatasetDraw: (chart) => {
                // Отключаем тень после отрисовки датасета
                chart.ctx.shadowColor = 'transparent';
            }
        }]
    });
}

function createGeneralStatisticsTab() {
    const allId = anime_library.getAllId();
    const generalStatistics = document.getElementById('generalStatistics');
    const animeFactsPanel = document.getElementById('animeFactsPanel');

    const calculateAiredEpisodes = (startDate, totalEpisodes) => {
        if (!startDate) return 0;
        const start = new Date(startDate);
        const now = new Date();
        const diffDays = Math.floor((now - start) / (1000 * 60 * 60 * 24));
        const aired = Math.floor(diffDays / 7) + 1;
        return totalEpisodes !== '?' ? Math.min(aired, totalEpisodes) : aired; // не больше общего числа эпизодов
    };

    const formatDate = (isoDate) => {
        if (!isoDate) return 'неизвестно';
        const date = new Date(isoDate);
        return date.toLocaleDateString('ru-RU', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit'
        });
    };

    let totalAnimeCount = allId.length;
    let totalSeriesCount = 0;
    let totalFilmsCount = 0;

    const yearCount = {};
    const genreCount = {};
    const themeCount = {};

    const ongoingSeasons = [];
    const announcementSeasons = [];

    allId.forEach(animeId => {
        const dataContent = anime_library.getById(Number(animeId));
        const seasons = dataContent.seasons;
        const films = dataContent.films;

        // Сначала фильтруем только вышедшие сезоны
        const releasedSeasons = seasons.filter(season => season.status === 'released');
        // Затем суммируем количество эпизодов
        totalSeriesCount += releasedSeasons.map(season => season.episode_count).reduce((a, b) => a + b, 0);
        totalFilmsCount += films.length;

        // Самый насыщенный год
        dataContent.seasons.forEach(season => {
            season.watched_date.forEach(group => {
                group.forEach(interval => {
                    const year = new Date(interval.date).toLocaleDateString().split('.')[2];
                    yearCount[year] = (yearCount[year] || 0) + 1;
                });
            });
        });

        dataContent.films.forEach(film => {
            film.watched_date.forEach(date => {
                const year = new Date(date).toLocaleDateString().split('.')[2];
                yearCount[year] = (yearCount[year] || 0) + 1;
            });
        });

        // Любимые жанры и темы
        const genres = dataContent.details?.genres || [];
        genres.forEach(genre => {
            genreCount[genre] = (genreCount[genre] || 0) + 1;
        });

        const themes = dataContent.details?.themes || [];
        themes.forEach(theme => {
            themeCount[theme] = (themeCount[theme] || 0) + 1;
        });

        const title = dataContent.title;

        seasons.forEach(season => {
            const seasonNumber = season.season_number;
            const totalEpisodes = season.episode_count || '?';
            const rawDate = season.announcement_date;

            if (!rawDate) return;

            const isOngoing = season.status === 'ongoing';
            const startDate = isOngoing ? formatDate(rawDate) : rawDate;
            const airedEpisodes = isOngoing
                ? calculateAiredEpisodes(rawDate, totalEpisodes)
                : null;

            const seasonInfo = {
                animeTitle: title,
                seasonTitle: seasonNumber,
                episodes: totalEpisodes,
                airedEpisodes,
                startDate,
            };

            if (isOngoing) {
                ongoingSeasons.push(seasonInfo);
            } else if (season.status === 'announcement') {
                announcementSeasons.push(seasonInfo);
            }
        });
    });

    const totalTimeMinutes = (totalSeriesCount * 24 + totalFilmsCount * 90);
    const totalTimeHoursMinutes = Math.floor(totalTimeMinutes / 60) + ' ч ' + totalTimeMinutes % 60 + ' мин';


    generalStatistics.innerHTML = `
        <h1 class="series-title">For all time</h1>
        <div class="statistics-cards">
            <div class="stat-card">
                <h2>🎞️ Количество аниме</h2>
                <p><span>${totalAnimeCount}</span></p>
            </div>
            <div class="stat-card">
                <h2>📺 Количество серий</h2>
                <p><span>${totalSeriesCount}</span></p>
            </div>
            <div class="stat-card">
                <h2>🎬 Количество фильмов</h2>
                <p><span>${totalFilmsCount}</span></p>
            </div>
            <div class="stat-card">
                <h2>⏳ Время просмотра</h2>
                <p><span>${totalTimeHoursMinutes}</span></p>
            </div>
        </div>
    `;

    const getMostFrequent = obj => Object.entries(obj).sort((a, b) => b[1] - a[1])[0]?.[0] || '—';

    const busiestYear = getMostFrequent(yearCount);
    const favoriteGenre = getMostFrequent(genreCount);
    const favoriteTheme = getMostFrequent(themeCount);

    animeFactsPanel.innerHTML = `
        <h1 class="series-title">Interesting facts</h1>
        <div class="statistics-cards">
            <div class="stat-card">
                <h2>📅 Самый насыщенный год</h2>
                <p><span>${busiestYear}</span></p>
            </div>
            <div class="stat-card">
                <h2>🏷️ Любимый жанр</h2>
                <p><span>${favoriteGenre}</span></p>
            </div>
            <div class="stat-card">
                <h2>🎭 Любимая тема</h2>
                <p><span>${favoriteTheme}</span></p>
            </div>
        </div>
    `;

    // Сортировки
    const sortedOngoings = ongoingSeasons
        .filter(s => !isNaN(s.airedEpisodes))
        .sort((a, b) => b.airedEpisodes - a.airedEpisodes)
        .slice(0, 3);

    const sortedAnnouncements = announcementSeasons
        .filter(s => s.startDate)
        .sort((a, b) => new Date(a.startDate) - new Date(b.startDate))
        .slice(0, 3);

    const renderCards = (list, isOngoing) => {
        if (list.length === 0) {
            return `<p><span>Нет данных</span></p>`;
        }

        return `
            <div class="statistics-cards">
                ${list.map(item => `
                    <div class="stat-card">
                        <h2>${item.animeTitle}</h2>
                        <p>Сезон: ${item.seasonTitle}</p>
                        <p>📅 Дата начала: ${item.startDate || 'неизвестно'}</p>
                        ${isOngoing ? `<p>🎞️ Серии: ${item.airedEpisodes}/${item.episodes}</p>` : `<p>🎞️ Эпизодов: ${item.episodes}</p>`}
                    </div>
                `).join('')}
            </div>
        `;
    };

    document.getElementById('ongoingPanel').innerHTML = `
        <h1 class="series-title">Ongoings</h1>
        ${renderCards(sortedOngoings, true)}
    `;

    document.getElementById('announcementPanel').innerHTML = `
        <h1 class="series-title">Announcements</h1>
        ${renderCards(sortedAnnouncements, false)}
    `;
}

function createBarChartForWatchedAnime() {
    const watchedAnimeDiagramContainer = document.getElementById('watchedAnimeDiagramContainer');
    const selectedMonth = watchedAnimeDiagramContainer.querySelector('select[name="month"]').value;
    const selectedYear = watchedAnimeDiagramContainer.querySelector('select[name="year"]').value;

    const resultsOfTheYearContainer = document.getElementById('resultsOfTheYearContainer');
    const watchedAnimeDiagramInfo = document.getElementById('watchedAnimeDiagramInfo');
    resultsOfTheYearContainer.innerHTML = '';
    watchedAnimeDiagramInfo.innerHTML = '';

    watchedAnimeDiagramInfo.style.maxHeight = !selectedMonth ? '694px' : '435px';

    if (selectedMonth === '' && selectedYear === '') return;

    const labels = [];
    const labelsMonth = [
        'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
        'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'
    ];
    const dataSeries = [];
    const dataFilms = [];
    dataTooltip = [];

    // Инициализация данных
    if (selectedMonth) {
        const daysInMonth = new Date(selectedYear, selectedMonth, 0).getDate();
        for (let day = 1; day <= daysInMonth; day++) {
            labels.push(`${day.toString().padStart(2, '0')}.${selectedMonth}.${selectedYear}`);
            dataSeries.push(0);
            dataFilms.push(0);
            dataTooltip.push('');
        }
    } else {
        for (let month = 1; month <= 12; month++) {
            labels.push(`${month.toString().padStart(2, '0')}.${selectedYear}`);
            dataSeries.push(0);
            dataFilms.push(0);
            dataTooltip.push('');
        }
    }

    const allId = anime_library.getAllId();

    allId.forEach(animeId => {
        const dataContent = anime_library.getById(Number(animeId));
        const title = dataContent.title;

        // Обработка сезонов с вложенными интервалами
        dataContent.seasons.forEach(season => {
            if ((season.status === 'released' || season.status === 'ongoing') && season.watched_date) {
                // Первый уровень: группы интервалов
                season.watched_date.forEach((intervalGroup, index) => {
                    // Второй уровень: отдельные интервалы
                    intervalGroup.forEach(interval => {
                        processSeasonInterval(interval, title, season, index);
                    });
                });
            }
        });

        // Обработка фильмов с одиночными датами
        dataContent.films.forEach(film => {
            film.watched_date.forEach((date, index) => processFilmDate(date, title, film, index))
        });
    });

    function parseDate(dateString) {
        const [year, month, day] = new Date(dateString).toLocaleDateString().split('.').reverse();
        return { year, month, day };
    }

    function processSeasonInterval(interval, title, season, dateIndex) {
        const { year: y, month: m, day: d } = parseDate(interval.date);

        if (y !== selectedYear) return;
        if (selectedMonth && m !== selectedMonth) return;

        const formattedDate = selectedMonth
            ? `${d}.${m}.${y}`
            : `${m}.${y}`;

        const index = labels.indexOf(formattedDate);
        if (index === -1) return;

        // Расчет эпизодов
        const episodes = interval.to - interval.from + 1;
        dataSeries[index] += episodes;
        updateTooltip(index, title, 'season', {
            season,
            episodes,
            interval,
            dateIndex
        });
    }

    function processFilmDate(dateString, title, film, dateIndex) {
        const { year: y, month: m, day: d } = parseDate(dateString);

        if (y !== selectedYear) return;
        if (selectedMonth && m !== selectedMonth) return;

        const formattedDate = selectedMonth
            ? `${d}.${m}.${y}`
            : `${m}.${y}`;

        const index = labels.indexOf(formattedDate);
        if (index === -1) return;

        dataFilms[index]++;
        updateTooltip(index, title, 'film', { film, dateIndex });
    }

    function updateTooltip(index, title, type, context) {
        const parser = new DOMParser();
        const doc = parser.parseFromString(dataTooltip[index], 'text/html');

        let entryContent = '';
        if (type === 'season') {
            const { season, episodes, interval, dateIndex } = context;
            entryContent = `
                <p>
                    ${season.season_number} ${season.season_name || ''}
                    - эп. ${interval.from}-${interval.to} (${episodes} серий)
                    ${dateIndex !== 0 ? `<span class="rewatch-count" style="color: #ff9800; font-weight: bold;"> | ${dateIndex} повтор</span>` : ''}
                </p>
            `;
        } else {
            const { film, dateIndex } = context;
            entryContent = `
                <p>
                    Фильм${film.title ? ` \"${film.title}\"` : ''}
                    ${dateIndex !== 0 ? `<span class="rewatch-count" style="color: #ff9800; font-weight: bold;"> | ${dateIndex} повтор</span>` : ''}
                </p>
            `;
        }

        const existingEntry = Array.from(doc.querySelectorAll('.tooltip-entry'))
            .find(entry => entry.querySelector('h3').textContent === title);

        if (existingEntry) {
            existingEntry.innerHTML += entryContent;
        } else {
            const newEntry = doc.createElement('div');
            newEntry.className = 'tooltip-entry';
            newEntry.innerHTML = `<h3>${title}</h3>${entryContent}`;
            doc.body.appendChild(newEntry);
        }

        dataTooltip[index] = doc.body.innerHTML;
    }

    let totalAnimeCountOfTheYear = 0;
    let totalSeriesCountOfTheYear = 0;
    let totalFilmsCountOfTheYear = 0;

    if (!selectedMonth) {
        dataTooltip.forEach((data, index) => {
            const labelCount = data.split('</div>').length - 1;

            totalAnimeCountOfTheYear += labelCount;
            totalSeriesCountOfTheYear += dataSeries[index];
            totalFilmsCountOfTheYear += dataFilms[index];

            const seriesTimeMinutes = dataSeries[index] * 24;
            const seriesTimeHoursMinutes = Math.floor(seriesTimeMinutes / 60) + ' ч ' + seriesTimeMinutes % 60 + ' мин';
            const filmsTimeMinutes = dataFilms[index] * 90;
            const filmsTimeHoursMinutes = Math.floor(filmsTimeMinutes / 60) + ' ч ' + filmsTimeMinutes % 60 + ' мин';
            const totalAnimeTimeHoursMinutes = Math.floor((seriesTimeMinutes + filmsTimeMinutes) / 60) + ' ч ' + (seriesTimeMinutes + filmsTimeMinutes) % 60 + ' мин';

            const daysInMonth = new Date(selectedYear, index + 1, 0).getDate();
            const hoursInMonth = daysInMonth * 24;

            const seriesTimePercentage = (seriesTimeMinutes / (hoursInMonth * 60) * 100).toFixed(1);
            const filmsTimePercentage = (filmsTimeMinutes / (hoursInMonth * 60) * 100).toFixed(1);
            const totalAnimeTimePercentage = ((seriesTimeMinutes + filmsTimeMinutes) / (hoursInMonth * 60) * 100).toFixed(1);

            dataTooltip[index] = `
                <div class="tooltip-entry">
                    <h2 class="tooltip-heading">📊 Время на аниме за месяц: ~${totalAnimeTimeHoursMinutes}
                        <small>(${totalAnimeTimePercentage}% от месяца)</small>
                    </h2>
                    <p class="tooltip-text">🕒 На серии: ~${seriesTimeHoursMinutes} (${seriesTimePercentage}% от месяца)</p>
                    <p class="tooltip-text">🎬 На фильмы: ~${filmsTimeHoursMinutes} (${filmsTimePercentage}% от месяца)</p>
                </div>

                <div class="tooltip-entry">
                    <h2 class="tooltip-heading">📈 Количество аниме за месяц: ${labelCount}</h2>
                </div>

                ${data}
            `;
        });

        const totalAnimeTimeMinutes = (totalSeriesCountOfTheYear * 24 + totalFilmsCountOfTheYear * 90);
        const totalAnimeTimeHoursMinutes = Math.floor(totalAnimeTimeMinutes / 60) + ' ч ' + totalAnimeTimeMinutes % 60 + ' мин';

        const totalSeriesTimeMinutes = totalSeriesCountOfTheYear * 24;
        const totalSeriesTimeHoursMinutes = Math.floor(totalSeriesTimeMinutes / 60) + ' ч ' + totalSeriesTimeMinutes % 60 + ' мин';
        const totalFilmsTimeMinutes = totalFilmsCountOfTheYear * 90;
        const totalFilmsTimeHoursMinutes = Math.floor(totalFilmsTimeMinutes / 60) + ' ч ' + totalFilmsTimeMinutes % 60 + ' мин';

        const totalAnimeTimePercentage = (totalAnimeTimeMinutes / (365 * 24 * 60) * 100).toFixed(1);
        const totalSeriesTimePercentage = (totalSeriesTimeMinutes / (365 * 24 * 60) * 100).toFixed(1);
        const totalFilmsTimePercentage = (totalFilmsTimeMinutes / (365 * 24 * 60) * 100).toFixed(1);

        resultsOfTheYearContainer.innerHTML = `
            <div class="year-stats-box-horizontal series">
                <div class="stat-column">
                    <h2 class="section-title">📊 Время на аниме за год</h2>
                    <p class="highlight">
                        ~<span>${totalAnimeTimeHoursMinutes}</span>
                        <small>(${totalAnimeTimePercentage}% от года)</small>
                    </p>
                    <div class="sub-stats">
                        <p>🕒 На серии: <strong>${totalSeriesTimeHoursMinutes}</strong> (${totalSeriesTimePercentage}%)</p>
                        <p>🎬 На фильмы: <strong>${totalFilmsTimeHoursMinutes}</strong> (${totalFilmsTimePercentage}%)</p>
                    </div>
                </div>

                <div class="divider"></div>

                <div class="stat-column">
                    <h2 class="section-title">📈 Количество аниме за год</h2>
                    <p class="highlight"><span>${totalAnimeCountOfTheYear}</span></p>
                    <div class="sub-stats margin-top">
                        <p>📅 В день: <strong>${(totalSeriesCountOfTheYear / 365).toFixed(2)}</strong> серий</p>
                        <p>🗓️ В месяц: <strong>${(totalSeriesCountOfTheYear / 12).toFixed(1)}</strong> серий</p>
                    </div>
                </div>
            </div>
        `;
    }

    if (watchedAnimeDiagram) watchedAnimeDiagram.destroy();

    watchedAnimeDiagramInfo.innerHTML = `<h2 style="text-align: center; opacity: 0.8">👈 Нажмите на столбец, чтобы узнать подробности</h2>`;

    const ctx = document.getElementById('watchedAnimeDiagram').getContext('2d');

    const data = [
        {
            label: selectedMonth ? labels : labelsMonth,
            datasetLabel: selectedMonth ? 'Количество серий за день' : 'Количество серий за месяц',
            data: dataSeries
        },
        {
            datasetLabel: selectedMonth ? 'Количество фильмов за день' : 'Количество фильмов за месяц',
            data: dataFilms
        }
    ];
    watchedAnimeDiagram = drawBarChart(ctx, data, watchedAnimeDiagramInfo);
}

function createBarChartForUpcomingAnime() {
    const upcomingAnimeDiagramContainer = document.getElementById('upcomingAnimeDiagramContainer');
    const selectedMonthYear = upcomingAnimeDiagramContainer.querySelector('input[type="month"]').value.split('-').reverse().join('.');
    const upcomingAnimeDiagramInfo = document.getElementById('upcomingAnimeDiagramInfo');

    const [month, year] = selectedMonthYear.split('.'); // Получаем выбранный месяц и год
    const daysInMonth = new Date(Number(year), Number(month), 0).getDate(); // Определяем количество дней в выбранном месяце

    const labels = [];
    const data = [];
    dataTooltip.length = 0;
    upcomingAnimeDiagramInfo.innerHTML = '';

    // Заполняем labels датами месяца и data нулями
    for (let day = 1; day <= daysInMonth; day++) {
        const formattedDay = day.toString().padStart(2, '0'); // Преобразуем день в формат '01', '02' и т.д.
        const label = `${formattedDay}.${month}.${year}`;
        labels.push(label);
        data.push(0);
        dataTooltip.push('');
    }

    const allId = anime_library.getAllId();

    allId.forEach(animeId => {
        const dataContent = anime_library.getById(Number(animeId));
        const seasons = dataContent.seasons;
        const title = dataContent.title;
        seasons.forEach(season => {
            if (season.status === 'announcement') {
                const label = new Date(parseDate(season.announcement_date).date.toISOString()).toLocaleDateString();
                const seasonName = season.season_name;
                const seasonNumber = season.season_number;
                const seasonEpisodes = season.episode_count ? season.episode_count + ' серий' : 'Количество серий неизвестно';

                if (label.includes(selectedMonthYear)) {
                    if (labels.includes(label)) {
                        const index = labels.indexOf(label);
                        data[index]++;
                        if (dataTooltip[index].includes(title)) {
                            dataTooltip[index] += `<p>${seasonNumber} ${seasonName ? '"' + seasonName + '"' : ''} - ${seasonEpisodes}</p>`;
                        } else {
                            dataTooltip[index] += `<h2>${title}</h2><p>${seasonNumber} ${seasonName ? '"' + seasonName + '"' : ''} - ${seasonEpisodes}</p>`;
                        }
                    } else {
                        labels.push(label);
                        data.push(1);
                    }
                }
            }
        });
    });

    if (upcomingAnimeDiagram) upcomingAnimeDiagram.destroy();

    upcomingAnimeDiagramInfo.innerHTML = `<h2 style="text-align: center; opacity: 0.8">👈 Нажмите на столбец, чтобы узнать подробности</h2>`;

    const ctx = document.getElementById('upcomingAnimeDiagram').getContext('2d');

    const chartData = [{
            label: labels,
            datasetLabel: 'Количество аниме в месяце',
            data: data
    }];

    upcomingAnimeDiagram = drawBarChart(ctx, chartData, upcomingAnimeDiagramInfo);
}

function createGenreBarChart() {
    const genreLabels = Object.values(genres);
    const genreValues = new Array(genreLabels.length).fill(0);
    const genreDiagramInfo = document.getElementById('genreDiagramInfo');
    genreDiagramInfo.innerHTML = '';

    const allId = anime_library.getAllId();
    // Заменяем dataTooltip на массив объектов
    dataTooltip = new Array(genreLabels.length).fill(null).map(() => ({
        summary: '',
        titles: new Set()
    }));

    allId.forEach(animeId => {
        const dataContent = anime_library.getById(Number(animeId));
        const genres = dataContent.details.genres || [];
        const title = dataContent.title;

        genres.forEach(genre => {
            const index = genreLabels.indexOf(genre);
            if (index === -1) return;

            genreValues[index]++;
            dataTooltip[index].titles.add(title); // Добавляем название аниме
        });
    });

    // Формируем итоговые HTML-строки
    dataTooltip.forEach((item, index) => {
        const count = dataTooltip[index].titles.size;
        const percentage = (count / allId.length * 100).toFixed(1);

        // Обобщающая запись
        const summaryHTML = `
            <div class="tooltip-entry">
                <h2 class="tooltip-heading">${count} / ${allId.length} аниме (${percentage}%)</h2>
            </div>
        `;

        // Список аниме
        let titlesHTML = '';
        dataTooltip[index].titles.forEach(title => {
            titlesHTML += `<div class="tooltip-entry"><h3>${title}</h3></div>`;
        });

        // Комбинируем обе части
        dataTooltip[index] = summaryHTML + titlesHTML;
    });

    if (genrePieChart) genrePieChart.destroy();

    genreDiagramInfo.innerHTML = `<h2 style="text-align: center; opacity: 0.8">👈 Нажмите на столбец, чтобы узнать подробности</h2>`;

    // Создаем круговую диаграмму для жанров
    const ctx = document.getElementById('genreDiagram').getContext('2d');

    const data = [
        {
            label: genreLabels,
            datasetLabel: 'Количество аниме с жанром',
            data: genreValues
        },
    ]
    genrePieChart = drawBarChart(ctx, data, genreDiagramInfo);
}

function createThemeBarChart() {
    const themeLabels = Object.values(themes);
    const themeValues = new Array(themeLabels.length).fill(0);
    const themeDiagramInfo = document.getElementById('themeDiagramInfo');
    themeDiagramInfo.innerHTML = '';

    const allId = anime_library.getAllId();
    // Создаем массив для хранения данных темы
    const themeData = new Array(themeLabels.length).fill(null).map(() => ({
        count: 0,
        titles: new Set()
    }));

    allId.forEach(animeId => {
        const dataContent = anime_library.getById(Number(animeId));
        const themes = dataContent.details.themes || [];
        const title = dataContent.title;

        themes.forEach(theme => {
            const index = themeLabels.indexOf(theme);
            if (index === -1) return;

            themeValues[index]++;
            themeData[index].count++;
            themeData[index].titles.add(title);
        });
    });

    // Фильтрация нулевых элементов
    const nonZeroIndices = [];
    const filteredThemeLabels = [];
    const filteredThemeValues = [];
    const filteredDataTooltip = [];

    themeData.forEach((item, index) => {
        if (item.count > 0) {
            nonZeroIndices.push(index);
            filteredThemeLabels.push(themeLabels[index]);
            filteredThemeValues.push(themeValues[index]);

            // Формируем HTML для текущей темы
            const percentage = (item.count / allId.length * 100).toFixed(1);
            let tooltipHTML = `
                <div class="tooltip-entry">
                    <h2 class="tooltip-heading">${item.count} / ${allId.length} аниме (${percentage}%)</h2>
                </div>
            `;

            item.titles.forEach(title => {
                tooltipHTML += `<div class="tooltip-entry"><h3>${title}</h3></div>`;
            });

            filteredDataTooltip.push(tooltipHTML);
        }
    });

    // Обновляем исходные массивы
    themeLabels.length = 0;
    Array.prototype.push.apply(themeLabels, filteredThemeLabels);

    themeValues.length = 0;
    Array.prototype.push.apply(themeValues, filteredThemeValues);

    dataTooltip.length = 0;
    Array.prototype.push.apply(dataTooltip, filteredDataTooltip);

    // Добавляем информационную строку
    const totalThemes = themeData.length;
    const viewedCount = nonZeroIndices.length;
    const viewedThemes = document.getElementById('viewedThemes');
    viewedThemes.textContent = `Показано ${viewedCount} / ${totalThemes} тем`;

    if (themePieChart) themePieChart.destroy();

    themeDiagramInfo.innerHTML = `<h2 style="text-align: center; opacity: 0.8">👈 Нажмите на столбец, чтобы узнать подробности</h2>`;

    // Создаем круговую диаграмму для тем
    const ctx = document.getElementById('themeDiagram').getContext('2d');

    const data = [
        {
            label: themeLabels,
            datasetLabel: 'Количество аниме с темой',
            data: themeValues
        },
    ]
    themePieChart = drawBarChart(ctx, data, themeDiagramInfo);
}

function createBarChartForRating() {
    const labels = ["★", "★★", "★★★", "★★★★", "★★★★★"];
    const ratings = [];
    const data = [];
    dataTooltip.length = 0;

    for (let i = 0; i < 5; i++) {
        ratings.push(i + 1);
        data.push(0);
        dataTooltip.push('');
    }

    const allId = anime_library.getAllId();
    const ratingDiagramInfo = document.getElementById('ratingDiagramInfo');

    ratingDiagramInfo.innerHTML = `<h2>Нажмите на интересующий столбец для отображения информации.</h2>`
    ratingDiagramInfo.style.maxHeight = '435px';

    allId.forEach(animeId => {
        const dataContent = anime_library.getById(Number(animeId));
        const rating = dataContent.rating;
        const title = dataContent.title;

        const seasons = dataContent.seasons;
        const films = dataContent.films;

        let seriesCount = 0;
        let filmsCount = films.length;
        let dataTooltipCurrent = '';

        seasons.forEach(season => {
            if (season.status === 'released') {
                const seasonEpisodes = season.episode_count;
                seriesCount += seasonEpisodes;
            }
        });


        if (ratings.includes(rating)) {
            dataTooltipCurrent = `<br><label>${title} - ${seriesCount} серий${filmsCount ? ', ' + filmsCount + ' фильмов' : ''}</label>`;
            dataTooltip[ratings.indexOf(rating)] += dataTooltipCurrent;
            data[ratings.indexOf(rating)]++;
        }
    });

    if (ratingDiagram) ratingDiagram.destroy();

    const ctx = document.getElementById('ratingDiagram').getContext('2d');
    ratingDiagram = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels, // Подписи оси X
            datasets: [{
                label: 'Количество аниме',
                data: data, // Значения для каждого столбца
                backgroundColor: 'rgba(255, 99, 132, 0.5)',
                borderColor: 'rgba(255, 99, 132, 1)',
                borderWidth: 1
            }]
        },
        options: {
            plugins: {
                tooltip: {
                    mode: 'index',
                    enabled: false,
                    position: 'nearest',
                    external: externalTooltipHandler,
                },
                legend: {
                    labels: {
                        color: '#e0e0e0',  // Изменение цвета текста label в легенде
                        font: {
                            size: 16, // Размер текста label
                            family: 'Arial', // Шрифт текста label
                            weight: 'bold' // Толщина шрифта
                        }
                    }
                }
            },
            scales: {
                x: {
                    ticks: {
                        color: '#ffca08',  // Задаем цвет подписей оси X
                        font: {
                            size: 20, // Размер текста
                            family: 'Arial', // Шрифт текста
                            weight: 'bold' // Толщина шрифта
                        }
                    },
                    stacked: true
                },
                y: {
                    ticks: {
                        color: '#e0e0e0',  // Задаем цвет подписей оси Y
                        beginAtZero: true
                    },
                    stacked: true
                }
            },
            onClick: (event, elements, context) => {
                diagramTooltipInfo(elements, context, ratingDiagramInfo)
            }
        }
    });
}

function addAllTracks() {
    const allId = anime_library.getAllId().reverse();
    const tracksContainer = document.getElementById('allTracksContainer');
    const totalTracksCountEl = document.getElementById('totalTracksCount');

    let totalTrackCount = 0;
    let opCount = 0;
    let edCount = 0;

    const opCountEl = document.getElementById('opCount');
    const edCountEl = document.getElementById('edCount');
    tracksContainer.innerHTML = ''; // очищаем контейнер перед добавлением

    allId.forEach(animeId => {
        const dataContent = anime_library.getById(Number(animeId));
        const seasons = dataContent.seasons;
        const title = dataContent.title;

        const trackContainer = document.createElement('div');
        trackContainer.classList.add('track-anime-block'); // уже стилизованный блок
        trackContainer.style.display = 'block';

        const animeTitle = document.createElement('h2');
        animeTitle.textContent = title;
        trackContainer.appendChild(animeTitle);

        seasons.forEach(season => {
            const seasonName = season.season_name;
            const seasonNumber = season.season_number;
            const tracks = season.tracks;
            const status = season.status;

            if (status === 'released' && tracks.length) {
                const seasonHeader = document.createElement('h3');
                seasonHeader.textContent = `${seasonNumber}${seasonName ? ` — "${seasonName}"` : ''}`;
                trackContainer.appendChild(seasonHeader);

                const tracksList = document.createElement('ul');
                tracksList.classList.add('track-list');

                tracks.forEach(track => {
                    const li = document.createElement('li');
                    li.innerHTML = track.track_url
                        ? `<a href="${track.track_url}" target="_blank">${track.track_name}</a> — ${track.track_type} ${track.track_number}`
                        : `${track.track_name} — ${track.track_type} ${track.track_number}`;
                    tracksList.appendChild(li);

                    totalTrackCount++;

                    const type = track.track_type;
                    if (type === 'Opening') opCount++;
                    else if (type === 'Ending') edCount++;
                });

                trackContainer.appendChild(tracksList);
            }
        });

        const hasTracks = trackContainer.querySelector('ul');
        if (hasTracks) tracksContainer.appendChild(trackContainer);
    });

    totalTracksCountEl.textContent = `${totalTrackCount}`;
    opCountEl.textContent = `${opCount}`;
    edCountEl.textContent = `${edCount}`;

}

function showModal(title, isEdit = null) {
    isShowModal = true;
    const animeModal = document.getElementById('animeModal');
    animeModal.querySelector('h2').textContent = title;
    animeModal.style.display = 'block';
    animeModal.style.backgroundColor = 'rgba(0,0,0,0.7)'

//    if (window.innerWidth < 768) {
//        document.getElementById('animeDetails').style.width = 'auto';
//        document.getElementById('animeSeasons').style.width = 'auto';
//        document.getElementById('seasonsContainer').style.padding = '0';
//    } else {
//        document.getElementById('animeDetails').style.width = '33%';
//        document.getElementById('animeSeasons').style.width = '33%';
////        const maxHeight = window.innerHeight - 604;
////        document.getElementById('seasonsContainer').style.maxHeight = `${maxHeight}px`;
//    }


    if (isEdit) {
        document.getElementById('saveButton').setAttribute('onclick', `saveAnimeEdit(${isEdit})`);
    } else {
        document.getElementById('saveButton').setAttribute('onclick', `saveAnime()`);
    }
    checkAPIStatus();
}

function closeModal() {
    isShowModal = false;
    const modal = document.getElementById('animeModal');
    modal.style.animation = 'slideUp 0.5s';
    modal.style.backgroundColor = 'rgba(0,0,0,0)'

    // Добавляем слушатель события окончания анимации
    modal.addEventListener('animationend', function() {
        modal.style.display = 'none';
        modal.style.animation = ''; // Сбрасываем анимацию
    }, { once: true });

    // Завершаем все workers
    Object.values(workers).forEach(worker => {
        worker.terminate();  // Завершаем worker
    });

    // Очищаем словарь workers
    workers = {};

    clearModalInputs();
    document.getElementById('characterList').innerHTML = '';
}

function showInfo() {
    document.getElementById('statisticsModal').style.display = 'block';
    document.getElementById('statisticsModal').style.backgroundColor = 'rgba(0,0,0,0.7)';
    createGeneralStatisticsTab();
}

function closeInfo() {
    const modal = document.getElementById('statisticsModal');
    modal.style.animation = 'slideUp 0.5s';
    modal.style.backgroundColor = 'rgba(0,0,0,0)'

    // Добавляем слушатель события окончания анимации
    modal.addEventListener('animationend', function() {
        modal.style.display = 'none';
        modal.style.animation = ''; // Сбрасываем анимацию
    }, { once: true });
}

function calculateDifference(dateString) {
    const parsedDate = parseDate(dateString);
    const difference = (parsedDate.date.getTime() - new Date().getTime()) / (1000 * 3600 * 24);
    return Math.round(difference);
}

function getDayDeclension(dataString) {
    const days = calculateDifference(dataString);
    const daysAbs = Math.abs(days);
    const lastDigit = days % 10;
    const lastTwoDigits = days % 100;
    let daysString;

    if (lastTwoDigits >= 11 && lastTwoDigits <= 19) {
        daysString = daysAbs + ' дней';
    } else if (lastDigit === 1) {
        daysString = daysAbs + ' день';
    } else if (lastDigit >= 2 && lastDigit <= 4) {
        daysString = daysAbs + ' дня';
    } else {
        daysString = daysAbs + ' дней';
    }

    if (days < 0) {
        daysString = 'Должен был выйти ' + daysString + ' назад';
    } else {
        daysString = `До выхода ` + daysString;
    }

    return daysString;
}

function renderWatchDates(watched, totalEpisodes = null, voiceActingArray = []) {
    if (!Array.isArray(watched) || watched.length === 0) return '';

    return watched.map((viewingBlock, index) => {
        const isFirst = index === 0;
        const title = isFirst
            ? 'Первый просмотр'
            : `Повторный просмотр №${index}`;

        // Собираем просмотренные серии
        const watchedEpisodes = new Set();
        viewingBlock.forEach(entry => {
            for (let i = Number(entry.from); i <= Number(entry.to); i++) {
                watchedEpisodes.add(i);
            }
        });

        // Генерация пометки
        let completenessNote = '';
        if (totalEpisodes) {
            const watchedCount = watchedEpisodes.size;
            completenessNote = ` <span style="color: #aaa">(${watchedCount}/${totalEpisodes}${watchedCount < totalEpisodes ? ', не полностью' : ''})</span>`;
        }

        // Озвучка
        const vaKey = Array.isArray(voiceActingArray) && voiceActingArray.length > index ? voiceActingArray[index] : null;
        const vaLabel = vaKey && voiceActing[vaKey] ? voiceActing[vaKey] : 'Озвучка не указана';

        const entries = viewingBlock.map(entry => {
            const isSingle = entry.from === entry.to;
            const fromTo = isSingle
                ? `Серия ${entry.from}`
                : `Серии ${entry.from}–${entry.to}`;
            const date = new Date(entry.date).toLocaleDateString();
            return `<li>${fromTo}: ${date}</li>`;
        }).join('');

        return `
            <div class="watch-tile">
                <strong>${title}:${completenessNote}</strong>
                <div class="va-info">С озвучкой: ${vaLabel}</div>
                <ul>${entries}</ul>
            </div>
        `;
    }).join('');
}

function renderWatchDatesFilms(watched, voiceActingArray = []) {
    if (!Array.isArray(watched) || watched.length === 0) return '';

    return watched.map((date, index) => {
        const isFirst = index === 0;
        const title = isFirst
            ? 'Первый просмотр'
            : `Повторный просмотр №${index}`;

        // Озвучка
        const vaKey = Array.isArray(voiceActingArray) && voiceActingArray.length > index ? voiceActingArray[index] : null;
        const vaLabel = vaKey && voiceActing[vaKey] ? voiceActing[vaKey] : 'Озвучка не указана';

        return `
            <div class="watch-tile">
                <strong>${title}</strong>
                <div class="va-info">С озвучкой: ${vaLabel}</div>
                <ul>${new Date(date).toLocaleDateString()}</ul>
            </div>
        `;
    }).join('');
}

function renderStaticStarRating(container, rating10) {
    const rating5 = rating10 / 2; // переводим в 5-балльную шкалу
    container.innerHTML = '';

    for (let i = 1; i <= 5; i++) {
        const star = document.createElement('span');
        star.classList.add('star');

        if (rating5 >= i) {
            star.classList.add('full');
        } else if (rating5 >= i - 0.5) {
            star.classList.add('half');
        }

        container.appendChild(star);
    }

    if (rating10 === 0) {
        container.innerHTML = '<span style="font-size: 90%; color: #999;">Без оценки</span>';
    }
}

function showAnimeInfo(button) {
    if (isShowModal) return;

    const animeInfoContainer = document.getElementById('animeInfo');
    const animeId = button.getAttribute('animeId'); // Преобразуем в число
    const dataContent = anime_library.getById(Number(animeId));
    const animeTitle = dataContent.title;
    const animeOriginalTitle = dataContent.original_title;
    const animeURL = dataContent.anime_url;
    const animePreviews = dataContent.anime_previews;
    let characters = dataContent.characters;

    if (characters[Number(animeId)]) {
        fetchCharactersInBatchesUnified(characters[Number(animeId)]?.slice(0, 6), 15, 1000)
            .then(charactersInfo => {
                characters[Number(animeId)].forEach((character, index) => {
                    character['info'] = charactersInfo[index];
                })
                addCharactersToContainer(characters[Number(animeId)].slice(0, 6), 'characterContainer');
            })
            .catch(error => {
                console.error('Ошибка при получении персонажей:', error);
            });
    }

    let genres = [];
    let themes = [];
    if (dataContent.details !== null) {
        genres = dataContent.details.genres || [];
        themes = dataContent.details.themes || [];
    }

    animeInfoContainer.style.display = 'block';
    animeInfoContainer.style.backgroundColor = 'rgba(0,0,0,0.7)';

    const modalContent = animeInfoContainer.querySelector('.modal-content');
    const h2 = modalContent.querySelector('h2');
    const h2Style = h2.style;
    h2.textContent = animeTitle;
    h2Style.textAlign = 'center';
    h2Style.padding = '10px';
    h2Style.borderRadius = '10px';
    h2Style.position = 'relative';

    const seasons = [];
    let seriesCount = 0;
    let filmsCount = 0;

    dataContent.seasons.forEach(season => {
        const {
            season_name: seasonName,
            season_number: seasonNumber,
            episode_count: seasonEpisodes,
            watched_date: seasonDate,
            announcement_date: announcementDate,
            tracks,
            status,
            voice_acting: seasonVoiceActing,
            type,
            studio,
            rating,
        } = season;

        if (status === 'released') seriesCount += seasonEpisodes;

        let statusText;
        let seriesText;
        if (status === 'released') {
            statusText = `
                <div class="watch-grid">
                    ${renderWatchDates(seasonDate, seasonEpisodes, seasonVoiceActing)}
                </div>
            `;
            seriesText = `${seasonEpisodes} серий`;
        } else if (status === 'announcement') {
            statusText = `Анонс: ${announcementDate} - ${getDayDeclension(announcementDate)}`;
            seriesText = seasonEpisodes ? `${seasonEpisodes} серий` : 'Количество серий неизвестно';
        } else {
            const today = new Date();
            const startDate = new Date(announcementDate.split('T')[0]);
            const differenceInDays = Math.floor((today - startDate) / (1000 * 60 * 60 * 24));
            const releasedSeasonEpisodes = Math.max(0, Math.floor(differenceInDays / 7));
            const nextDate = new Date(startDate);
            nextDate.setDate(startDate.getDate() + (releasedSeasonEpisodes + 1) * 7);

            const progressText = seasonEpisodes
                ? `Вышло: ${Math.min(releasedSeasonEpisodes, seasonEpisodes)}/${seasonEpisodes}`
                : `Вышло: ${releasedSeasonEpisodes}/?`;

            const nextText = (seasonEpisodes && releasedSeasonEpisodes >= seasonEpisodes)
                ? ''
                : ` – Следующая серия: ${nextDate.toLocaleDateString()}`;

            // если что-то уже смотрел
            if (Array.isArray(seasonDate) && seasonDate.length > 0) {
                statusText = `
                    <div class="watch-grid">
                        ${renderWatchDates(seasonDate, seasonEpisodes || null, seasonVoiceActing)}
                    </div>
                `;
            } else {
                statusText = `
                    <div class="status-line">Ещё не смотрел</div>
                `;
            }
            seriesText = progressText + nextText;
        }

        const styleByStatus = status === 'released'
            ? ''
            : status === 'announcement'
                ? 'border-color: #c82333; background: linear-gradient(170deg, #2e2e2e 30%, rgba(200,35,51,0.8));'
                : 'border-color: #ff8100; background: linear-gradient(170deg, #2e2e2e 30%, rgba(255,129,0,0.8));';

        seasons.push(`
            <div class="season-anime-info" style="${styleByStatus}">
                <h2 style="text-align: center">${seasonNumber}</h2>
                ${seasonName ? `<h2 style="text-align: center">"${seasonName}"</h2>` : ''}

                <div class="season-details">
                    <div class="season-info">
                        ${rating ? `<div style="margin-left: 10px" class="star-rating-display" data-rating="${rating}"></div>` : ''}
                        <!-- Основной контент -->
                        <p>${seriesText}</p>
                        <p>📺 Тип: ${type || 'не указано'}</p>
                        <p>🏢 Студия: ${studio || 'не указано'}</p>
                        <p>${statusText}</p>
                    </div>
                    <ul class="track-list">
                        ${tracks.map(track => `
                            <li style="margin: 5px">
                                ${track.track_type} ${track.track_number}:
                                ${track.track_url && track.track_url !== 'NaN' && track.track_url !== 'null'
                                    ? `<a href="${track.track_url}" target="_blank">${track.track_name}</a>`
                                    : track.track_name}
                            </li>`).join('')}
                    </ul>
                </div>
            </div>
        `);

    });

    dataContent.films.forEach(film => {
        const { title, watched_date, voice_acting, studio, rating } = film;
        filmsCount++;
        const statusText = `
            <div class="watch-grid">
                ${renderWatchDatesFilms(watched_date, voice_acting)}
            </div>
        `;

        seasons.push(`
            <div class="film-anime-info">
                <h2 style="text-align: center">Полнометражный фильм</h2>
                ${title ? `<h2 style="text-align: center">"${title}"</h2>` : ''}
                <div class="season-info">
                    ${rating ? `<div style="margin-left: 10px" class="star-rating-display" data-rating="${rating}"></div>` : ''}
                    <!-- Основной контент -->
                    <p>🏢 Студия: ${studio || 'не указано'}</p>
                    <p>${statusText}</p>
                </div>
            </div>
        `);
    });

    let currentPreviewIndex = 0;

    const animeFields = `
        <div class="details-anime-info" style="margin-bottom: 0">
            ${animeOriginalTitle ? `<label>Оригинальное название: ${animeOriginalTitle}</label>` : ''}
            ${genres.length ? `<label>Жанры: ${genres.join(', ')}</label>` : ''}
            ${themes.length ? `<label>Темы: ${themes.join(', ')}</label>` : ''}
            ${animeURL ? `<label>Ссылка на аниме: <a href="${animeURL}" target="_blank" style="color: #e0e0e0">${animeURL.split('//')[1].split('/')[0]}</a></label>` : ''}
            <label>${seriesCount} серий${filmsCount ? `, ${filmsCount} фильмов` : ''}</label>
        </div>
        <div class="details-anime-info" style='margin-bottom: 0; display: ${characters[Number(animeId)]?.length ? "" : "none"};'>
            <h2 style="margin-bottom: 20px; text-align: center; color: white; font-size: 24px;">Персонажи</h2>

            <div id="characterContainer" class="characters-container"></div>

            <div style="display: flex; justify-content: center; margin-top: 24px;">
                <button id="allCharactersBtn" class="add-character-button">
                    Все персонажи
                </button>
            </div>
        </div>
    `;

    const detailsContainer = document.getElementById('details');
    const previewContainer = document.getElementById('preview');
    const seasonsAndFilmsContainer = document.getElementById('seasonsAndFilms');

    const switcherPreview = `
        <div id="switcherPreview" style="display: flex; width: 100%; border-radius: 12px; overflow: hidden; background: linear-gradient(90deg, #ff758c, #ff7eb3); box-shadow: 0 0 10px rgba(255, 118, 151, 0.7);">
            <!-- Левая область -->
            <div id="prevArea" style="flex: 1; display: flex; align-items: center; justify-content: center; padding: 20px; cursor: pointer; transition: background 0.3s;">
                <span class="arrow-btn" style="font-size: 32px; color: white;">⟨</span>
            </div>

            <!-- Центр -->
            <div style="flex: 1; display: flex; align-items: center; justify-content: center; padding: 20px; position: relative;">
                <h2 id="currentPreviewIndex" style="padding: 10px; background: rgba(0, 0, 0, 0.2); border-radius: 15px; color: white; margin: 0; font-size: 20px; position: relative; z-index: 1;">1/${animePreviews.length}</h2>
            </div>

            <!-- Правая область -->
            <div id="nextArea" style="flex: 1; display: flex; align-items: center; justify-content: center; padding: 20px; cursor: pointer; transition: background 0.3s;">
                <span class="arrow-btn" style="font-size: 32px; color: white;">⟩</span>
            </div>
        </div>
    `;

    detailsContainer.innerHTML = animeFields;
    seasonsAndFilmsContainer.innerHTML = seasons.join('');

    if (animePreviews.length > 0 && animePreviews[0].image !== 'null') {
        previewContainer.innerHTML = `<img src="${animePreviews[0].image}" alt="${animeTitle}" style="width: 100%; border-radius: 10px;">` + switcherPreview;
        document.getElementById('prevArea').addEventListener('click', () => updatePreview(currentPreviewIndex - 1));
        document.getElementById('nextArea').addEventListener('click', () => updatePreview(currentPreviewIndex + 1));
    } else {
        previewContainer.innerHTML = `<img src="default_preview.png" alt="${animeTitle}" style="width: 100%; border-radius: 10px;">`;
    }

    const updatePreview = (index) => {
        if (index < 0 || index >= animePreviews.length) return;
        currentPreviewIndex = index;

        const preview = animePreviews[currentPreviewIndex];
        const colors = Array.isArray(preview.color) ? preview.color : [preview.color];

        // Берем основной цвет
        const mainColor = colors[0];
        const [r, g, b] = hexToRgb(mainColor);
        const rgba = (a) => `rgba(${r}, ${g}, ${b}, ${a})`;

        const imgElement = previewContainer.querySelector('img');
        if (imgElement) {
            imgElement.src = preview.image && preview.image !== 'null' ? preview.image : 'default_preview.png';
        }

        document.getElementById('currentPreviewIndex').textContent = `${currentPreviewIndex + 1}/${animePreviews.length}`;
        document.getElementById('switcherPreview').style.background = `linear-gradient(90deg, ${colors.map(color => color).join(', ')})`;
        document.getElementById('switcherPreview').style.boxShadow = `0 0 15px ${rgba(0.5)}`;
        document.getElementById('allCharactersBtn').onclick = function() {
             showAnimeInfoCharacter(colors, characters, Number(animeId));
        };


        // Обновляем общий фон и заголовки
        modalContent.style.background = `linear-gradient(135deg, ${colors.join(', ')})`;
        h2Style.background = `linear-gradient(90deg, ${colors.join(', ')})`;
        h2Style.boxShadow = `0 0 15px ${rgba(0.5)}`;

        // Адаптивный фон для preview/details/seasons
        previewContainer.style.background = `linear-gradient(160deg, ${rgba(0.3)}, #2a2a2a 80%)`;
        detailsContainer.style.background = `linear-gradient(160deg, ${rgba(0.3)}, #2a2a2a 80%)`;
        seasonsAndFilmsContainer.style.background = `linear-gradient(160deg, ${rgba(0.3)}, #2a2a2a 80%)`;

    };

    updatePreview(currentPreviewIndex);
    document.querySelectorAll('.star-rating-display').forEach(el => {
        const rating = parseInt(el.dataset.rating);
        renderStaticStarRating(el, rating);
    });
}

function addCharactersToContainer(charactersByAnime, containerId, currentAnimeId = null) {
    const container = document.getElementById(containerId);
    container.innerHTML = '';

    // Собираем всех персонажей с объединением по character_id
    const mergedCharacters = {};

    if (containerId !== 'characterContainer') {
        for (const animeId in charactersByAnime) {
            charactersByAnime[animeId].forEach(character => {
                const id = character.character_id;

                // Клонируем и добавляем [animeId] к каждой роли
                const updatedRoles = (character.roles || []).map(role => ({
                    ...role,
                    season: `[${animeId}] ${role.season}`,
                    anime_id: animeId  // На всякий случай, если нужно числовое сравнение
                }));

                if (!mergedCharacters[id]) {
                    mergedCharacters[id] = {
                        ...character,
                        roles: updatedRoles
                    };
                } else {
                    const existingRoles = mergedCharacters[id].roles;
                    updatedRoles.forEach(role => {
                        const isDuplicate = existingRoles.some(r =>
                            r.role === role.role && r.season === role.season
                        );
                        if (!isDuplicate) {
                            existingRoles.push(role);
                        }
                    });
                }
            });
        }
    } else {
        charactersByAnime.forEach(character => {
            const id = character.character_id;

            const updatedRoles = (character.roles || []).map(role => ({
                ...role,
                season: role.season,
            }));

            if (!mergedCharacters[id]) {
                mergedCharacters[id] = {
                    ...character,
                    roles: updatedRoles
                };
            }
        })
    }

    const filtersContainer = document.getElementById('characterContainerFilters');
    if (containerId !== 'characterContainer' && filtersContainer) {
        filtersContainer.innerHTML = '';

        const filterWrapper = document.createElement('div');
        filterWrapper.classList.add('filter-wrapper');
        filterWrapper.style.cssText = 'display: flex; flex-direction: column; gap: 20px; margin: 10px 0';

        const countLabel = document.createElement('div');
        countLabel.classList.add('filter-count');
        countLabel.style.marginTop = '8px';
        countLabel.textContent = 'Показано: 0';

        // Собираем фильтры по каждому anime_id
        for (const animeId in charactersByAnime) {
            const characters = charactersByAnime[animeId];
            const anime = anime_library.getById(Number(animeId));
            const animeTitle = anime.title;
            const animePreview = anime.anime_previews[0]?.image || '';

            const animeFilterSection = document.createElement('div');
            animeFilterSection.classList.add('filter-anime-section');
            animeFilterSection.style.display = 'flex';
            animeFilterSection.style.gap = '10px';

            const image = document.createElement('img');
            image.src = animePreview;
            image.style.width = '120px';
            image.style.borderRadius = '10px';

            const div = document.createElement('div');

            const title = document.createElement('div');
            title.classList.add('filter-anime-title');
            title.style.whiteSpace = 'pre-line';
            title.textContent = `ID аниме: [${animeId}]\r\n` + animeTitle;
            div.appendChild(title);

            const uniqueSeasons = new Set();
            characters.forEach(c => {
                c.roles?.forEach(r => {
                    if (r.season) uniqueSeasons.add(`[${animeId}] ${r.season}`);
                });
            });

            uniqueSeasons.forEach(season => {
                const filterButton = document.createElement('label');
                filterButton.classList.add('checkbox-btn');

                const checkbox = document.createElement('input');
                checkbox.type = 'checkbox';
                checkbox.dataset.season = season;

                const span = document.createElement('span');
                span.textContent = season.split(' ').slice(1).join(' ');

                filterButton.appendChild(checkbox);
                filterButton.appendChild(span);
                div.appendChild(filterButton);

                checkbox.addEventListener('change', () => applyCharacterFilters());
            });
            animeFilterSection.appendChild(image);
            animeFilterSection.appendChild(div);
            filterWrapper.appendChild(animeFilterSection);
        }

        filtersContainer.appendChild(filterWrapper);
        filtersContainer.appendChild(countLabel);

        function applyCharacterFilters() {
            const activeSeasons = [...filtersContainer.querySelectorAll('input[type="checkbox"]:checked')].map(cb => cb.dataset.season);
            let visibleCount = 0;

            const allCards = document.querySelectorAll(`#${containerId} .character-card`);
            allCards.forEach(card => {
                const characterId = card.querySelector('img')?.getAttribute('data-char-id');
                const character = Object.values(mergedCharacters).find(c => c.character_id.toString() === characterId.toString());
                if (!character) return;

                const hasMatch = character.roles?.some(r => activeSeasons.includes(r.season));

                const showCard = activeSeasons.length === 0 || hasMatch;
                card.style.display = showCard ? '' : 'none';

                if (showCard) {
                    visibleCount++;
                    const roleElements = card.querySelectorAll('.character-role');
                    roleElements.forEach(el => {
                        const seasonMatch = el.textContent.match(/(\[\d+] .*?)$/);
                        const season = seasonMatch?.[1] || '';

                        el.style.display = activeSeasons.length === 0 || activeSeasons.includes(season) ? '' : 'none';
                    });
                }
            });

            countLabel.textContent = `Показано: ${visibleCount}`;
        }
    }

    let visibleCount = 0;

    Object.values(mergedCharacters).forEach(character => {
        const characterCard = document.createElement('div');
        characterCard.classList.add('character-card');

        let genderClass = '';
        if (character.info.gender === 'null' || character.info.gender === null) {
            genderClass = 'null';
        } else if (character.info.gender === 'Male') {
            genderClass = 'male';
        } else if (character.info.gender === 'Female') {
            genderClass = 'female';
        } else {
            genderClass = 'other';
        }
        characterCard.classList.add(genderClass);

        const characterImage = document.createElement('img');
        characterImage.src = character.info.image.large;
        characterImage.classList.add('character-image');
        characterImage.setAttribute('data-char-id', character.character_id);
        characterCard.appendChild(characterImage);

        const characterName = document.createElement('div');
        characterName.classList.add('character-name');
        characterName.textContent = character.info.name.full;
        characterCard.appendChild(characterName);

        let showCard = true;

        if (containerId !== 'characterContainer') {
            const characterRoles = document.createElement('div');
            characterRoles.classList.add('character-roles');

            character.roles.forEach(role => {
                const characterRole = document.createElement('span');
                characterRole.classList.add('character-role');
                characterRole.textContent = `${roleMap[role.role]}\r\n${role.season}`;
                characterRoles.appendChild(characterRole);
            });
            characterCard.appendChild(characterRoles);
        }

        container.appendChild(characterCard);

        if (showCard) visibleCount++;
    });

    if (containerId !== 'characterContainer') {
        const countLabel = document.querySelector('#characterContainerFilters .filter-count');
        if (countLabel) {
            countLabel.textContent = `Показано: ${visibleCount}`;
        }
    }

}


function delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function fetchCharactersInBatchesUnified(characters, batchSize = 10, delayMs = 3000, titleText = '', containerId = 'progressBarContainer') {
    const allResults = [];
    const totalCharacters = characters.length;

    const progressBarContainer = document.getElementById(containerId);
    progressBarContainer.style.display = 'block';

    const progressWrapper = document.createElement('div');
    progressWrapper.className = 'progress-wrapper';

    const progressTitle = document.createElement('div');
    progressTitle.innerText = titleText;

    // Создаем элементы прогресс-бара
    const progressBarBackground = document.createElement('div');
    const progressBar = document.createElement('div');
    const progressText = document.createElement('span');

    // Настраиваем стили
    progressBarBackground.className = 'progress-bar-background';
    progressBar.className = 'progress-bar';
    progressText.className = 'progress-text';

    // Собираем структуру
    progressBar.appendChild(progressText);
    progressBarBackground.appendChild(progressBar);
    progressWrapper.appendChild(progressTitle);
    progressWrapper.appendChild(progressBarBackground);
    progressBarContainer.appendChild(progressWrapper);

    function updateProgress(completed) {
        const percentage = (completed / totalCharacters) * 100;
        progressBar.style.width = `${percentage}%`;
        progressText.textContent = `${completed} из ${totalCharacters}`;
    }

    for (let i = 0; i < characters.length; i += batchSize) {
        const batch = characters.slice(i, i + batchSize);

        try {
            const batchResult = await fetchCharactersBatchUnified(batch);
            allResults.push(...batchResult);
        } catch(error) {
            console.error('Ошибка партии:', error);
        }

        updateProgress(Math.min(i + batchSize, totalCharacters));

        if (i + batchSize < characters.length) {
            await new Promise(r => setTimeout(r, delayMs));
        }
    }

    // Удаляем прогресс-бар после завершения
    progressBarContainer.removeChild(progressWrapper);
    progressBarContainer.style.display = progressBarContainer.childElementCount > 0 ? 'block' : 'none';
    return allResults;
}

async function fetchCharactersBatchUnified(characters) {
    const queryParts = characters.map((character, index) => `
        char${index}: Character(id: ${character.character_id}) {
            id
            name {
                full
                native
            }
            image {
                large
            }
            gender
        }
    `);

    const fullQuery = `
        query {
            ${queryParts.join('\n')}
        }
    `;
    const response = await fetch('http://localhost:3000/anilist', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
        },
        body: JSON.stringify({ query: fullQuery }),
    });

    if (!response.ok) {
        throw new Error(`Ошибка запроса: ${response.status}`);
    }

    const json = await response.json();

    // Соберем данные в массив
    return Object.values(json.data);
}

function closeAnimeInfo() {
    const modal = document.getElementById('animeInfo');
    modal.style.animation = 'slideUp 0.5s';
    modal.style.backgroundColor = 'rgba(0,0,0,0)'

    // Добавляем слушатель события окончания анимации
    modal.addEventListener('animationend', function() {
        modal.style.display = 'none';
        modal.style.animation = ''; // Сбрасываем анимацию
    }, { once: true });
}

function showAnimeInfoCharacter(colors, characters, currentAnimeId) {
    const animeModal = document.getElementById('animeInfoCharacter');
    animeModal.style.display = 'block';
    animeModal.style.backgroundColor = 'rgba(0,0,0,0.7)'

    const progressBarContainer = document.getElementById('progressBarContainer');
    progressBarContainer.style.display = 'block';

    const modalContent = animeModal.querySelector('.modal-content');
    const h2 = modalContent.querySelector('h2');
    const h2Style = h2.style;

    // Берем основной цвет
    const mainColor = colors[0];
    const [r, g, b] = hexToRgb(mainColor);
    const rgba = (a) => `rgba(${r}, ${g}, ${b}, ${a})`;

    // Обновляем общий фон и заголовки
    modalContent.style.background = `linear-gradient(135deg, ${colors.join(', ')})`;
    h2Style.background = `linear-gradient(90deg, ${colors.join(', ')})`;
    h2Style.boxShadow = `0 0 15px ${rgba(0.5)}`;

    const animeIds = Object.keys(characters);
    const promises = animeIds.map(animeId => {
        const animeTitle = anime_library.getById(Number(animeId)).title;
        const title = 'Получение персонажей из аниме: ' + animeTitle;

        return fetchCharactersInBatchesUnified(characters[animeId], 15, 1000, title)
        .then(charactersInfo => {
            characters[animeId].forEach((character, index) => {
                character['info'] = charactersInfo[index];
            });
            return charactersInfo;
        })
    });

    // Ждем выполнения всех промисов и вызываем addCharactersToContainer
    Promise.all(promises)
        .then(() => {
            addCharactersToContainer(characters, 'characterContainerFull', currentAnimeId);
        })
        .catch(error => {
            console.error('Ошибка при получении персонажей:', error);
        });
}

function closeAnimeInfoCharacter() {
    const modal = document.getElementById('animeInfoCharacter');
    modal.style.animation = 'slideUp 0.5s';
    modal.style.backgroundColor = 'rgba(0,0,0,0)'

    // Добавляем слушатель события окончания анимации
    modal.addEventListener('animationend', function() {
        modal.style.display = 'none';
        modal.style.animation = ''; // Сбрасываем анимацию
    }, { once: true });

    document.getElementById('characterContainerFull').innerHTML = '';
    document.getElementById('characterContainerFilters').innerHTML = '';
}

function showGenreTheme() {
    const genreThemeModal = document.getElementById('genreThemeModal');
    genreThemeModal.style.display = 'block';
    genreThemeModal.style.backgroundColor = 'rgba(0,0,0,0)';

    const genreContainer = document.getElementById('genresContainer');
    const animeGenre = document.getElementById('animeGenre');

    const genreLabels = Object.values(genres);
    const genreValues = new Array(genreLabels.length).fill(0);

    const themeLabels = Object.values(themes);
    const themeValues = new Array(themeLabels.length).fill(0);

    const allId = anime_library.getAllId();

    allId.forEach(animeId => {
        const dataContent = anime_library.getById(animeId);
        const genres = dataContent.details.genres || [];
        const themes = dataContent.details.themes || [];

        // Добавляем каждый жанр отдельно в массив
        genres.forEach(genre => {
            const index = genreLabels.indexOf(genre);
            genreValues[index]++;
        });

        // Добавляем каждый тип отдельно в массив
        themes.forEach(theme => {
            const index = themeLabels.indexOf(theme);
            themeValues[index]++;
        });
    });
    // Определяем редко используемые жанры и темы
    const usageThreshold = 3; // Можно менять порог по необходимости

    const rareGenres = genreLabels.filter((genre, index) => genreValues[index] <= usageThreshold);
    const rareThemes = themeLabels.filter((theme, index) => themeValues[index] <= usageThreshold);

    genreContainer.innerHTML = `
        <input type="text" id="genreSearch" placeholder="Поиск жанра..." oninput="filterGenres()">
        <div id="genreList"></div>
        <button onclick="toggleHiddenGenres()">Показать больше</button>
    `;

    const genreList = document.getElementById('genreList');

    for (const genre in genres) {
        const label = document.createElement('label');
        label.classList.add('checkbox-btn');

        const input = document.createElement('input');
        input.type = 'checkbox';
        input.id = genre;
        input.checked = animeGenre.textContent.includes(genres[genre]);

        const span = document.createElement('span');
        span.textContent = genres[genre];

        label.appendChild(input);
        label.appendChild(span);

        if (rareGenres.includes(genres[genre])) {
            label.classList.add('hidden');
        }

        genreList.appendChild(label);
    }

    const themeContainer = document.getElementById('themesContainer');
    const animeTheme = document.getElementById('animeTheme');

    themeContainer.innerHTML = `
        <input type="text" id="themeSearch" placeholder="Поиск темы..." oninput="filterThemes()">
        <div id="themeList"></div>
        <button onclick="toggleHiddenThemes()">Показать больше</button>
    `;

    const themeList = document.getElementById('themeList');

    for (const theme in themes) {
        const label = document.createElement('label');
        label.classList.add('checkbox-btn');

        const input = document.createElement('input');
        input.type = 'checkbox';
        input.id = theme;
        input.checked = animeTheme.textContent.includes(themes[theme]);

        const span = document.createElement('span');
        span.textContent = themes[theme];

        label.appendChild(input);
        label.appendChild(span);

        if (rareThemes.includes(themes[theme])) {
            label.classList.add('hidden');
        }

        themeList.appendChild(label);
    }
}

function showCharacterModal() {
    const characterModal = document.getElementById('characterModal');
    characterModal.style.display = 'block';
    characterModal.style.backgroundColor = 'rgba(0,0,0,0.7)';
    document.querySelectorAll('.segmented-toggle-type').forEach(initStatusToggle);

    const targetContainer = document.getElementById('characterList');
    const container = document.getElementById('characterListDetails');

    targetContainer.dataset.characters = container.dataset.characters || JSON.stringify([]);
    const characters = JSON.parse(targetContainer.dataset.characters);

    const groupContainer = document.getElementById('characterGroups');
    groupContainer.innerHTML = ''; // очищаем, если открывается повторно
    targetContainer.innerHTML = ''; // очищаем персонажей

    const groupTitles = [...new Set(characters.flatMap(c => c.roles.map(r => r.season)))];

    // 1️⃣ Сначала создаем плитки всех групп
    groupTitles.forEach(seasonTitle => {
        // Парсим тип и название
        let [type = 'TV', ...rest] = seasonTitle.split(':');
        const rawTitle = rest.join(':').trim();

        const groupTile = document.createElement('div');
        groupTile.style.display = 'flex';
        groupTile.style.alignItems = 'center';
        groupTile.style.gap = '6px';
        groupTile.style.flexDirection = 'row';
        groupTile.style.flexWrap = 'nowrap';
        groupTile.dataset.seasonTitle = seasonTitle;
        groupTile.classList.add('row-1');

        const typeSelect = document.createElement('select');
        typeSelect.classList.add('group-type-select');
        typeSelect.style.width = '160px';
        typeSelect.onchange = () => {
            const newRaw = input.value.trim();
            if (!newRaw) return;

            const newFull = `${typeSelect.value}: ${newRaw}`;
            const oldTitle = groupTile.dataset.seasonTitle;
            groupTile.dataset.seasonTitle = newFull;

            const allCharacters = JSON.parse(targetContainer.dataset.characters || '[]');
            const updatedCharacters = allCharacters.map(c => {
                c.roles = c.roles.map(r =>
                    r.season === oldTitle ? { ...r, season: newFull } : r
                );
                return c;
            });

            targetContainer.dataset.characters = JSON.stringify(updatedCharacters);
            targetContainer.innerHTML = '';
            updatedCharacters.forEach(c => {
                if (c.roles.length > 0) drawCharacter(c, targetContainer, targetContainer.id);
            });
        };
        ['TV', 'Фильм', 'OVA', 'ONA', 'Спецвыпуск'].forEach(t => {
            const option = document.createElement('option');
            option.value = t;
            option.textContent = t;
            typeSelect.appendChild(option);
        });
        typeSelect.value = type.trim();

        const input = document.createElement('input');
        input.value = rawTitle;

        input.oninput = () => {
            const newRaw = input.value.trim();
            if (!newRaw) return;

            const newFull = `${typeSelect.value}: ${newRaw}`;
            const oldTitle = groupTile.dataset.seasonTitle;
            groupTile.dataset.seasonTitle = newFull;

            const allCharacters = JSON.parse(targetContainer.dataset.characters || '[]');
            const updatedCharacters = allCharacters.map(c => {
                c.roles = c.roles.map(r =>
                    r.season === oldTitle ? { ...r, season: newFull } : r
                );
                return c;
            });

            targetContainer.dataset.characters = JSON.stringify(updatedCharacters);
            targetContainer.innerHTML = '';
            updatedCharacters.forEach(c => {
                if (c.roles.length > 0) drawCharacter(c, targetContainer, targetContainer.id);
            });
        };

        const removeBtn = document.createElement('button');
        removeBtn.textContent = 'Удалить';
        removeBtn.classList.add('add-character-button', 'retry-button');

        removeBtn.onclick = () => {
            const updated = characters.filter(c => {
                c.roles = c.roles.filter(r => r.season !== groupTile.dataset.seasonTitle);
                return c.roles.length > 0;
            });

            targetContainer.dataset.characters = JSON.stringify(updated);
            groupTile.remove();
            targetContainer.innerHTML = '';
            updated.forEach(ch => drawCharacter(ch, targetContainer, targetContainer.id));
        };

        groupTile.appendChild(typeSelect);
        groupTile.appendChild(input);
        groupTile.appendChild(removeBtn);
        groupContainer.appendChild(groupTile);
    });

    // 2️⃣ После этого добавляем персонажей
    characters.forEach(character => {
        drawCharacter(character, targetContainer, targetContainer.id);
    });
}

function closeCharacterModal() {
    isShowModal = false;
    const modal = document.getElementById('characterModal');
    modal.style.animation = 'slideUp 0.5s';
    modal.style.backgroundColor = 'rgba(0,0,0,0)'

    // Добавляем слушатель события окончания анимации
    modal.addEventListener('animationend', function() {
        modal.style.display = 'none';
        modal.style.animation = ''; // Сбрасываем анимацию
    }, { once: true });

    const container = document.getElementById('characterList');
    const targetContainer = document.getElementById('characterListDetails');

    targetContainer.dataset.characters = container.dataset.characters;

    const characters = JSON.parse(container.dataset.characters);

    targetContainer.innerHTML = '';

    if (characters.length >= 4) {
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
    } else {
        // Если персонажей меньше 4 — показываем всех
        characters.forEach(character => {
            drawCharacter(character, targetContainer, 'characterListDetails');
        });
    }
    container.dataset.characters = '';
    container.innerHTML = '';
    document.getElementById('characterGroups').innerHTML = '';
}

function filterGenres() {
    const searchText = document.getElementById('genreSearch').value.toLowerCase();
    document.querySelectorAll('#genreList label').forEach(label => {
        label.style.display = label.textContent.toLowerCase().includes(searchText) ? 'inline-block' : 'none';
    });
}

function filterThemes() {
    const searchText = document.getElementById('themeSearch').value.toLowerCase();
    document.querySelectorAll('#themeList label').forEach(label => {
        label.style.display = label.textContent.toLowerCase().includes(searchText) ? 'inline-block' : 'none';
    });
}

function toggleHiddenGenres() {
    document.querySelectorAll('#genresContainer .hidden').forEach(label => {
        label.style.display = 'inline-block';
    });
}

function toggleHiddenThemes() {
    document.querySelectorAll('#themesContainer .hidden').forEach(label => {
        label.style.display = 'inline-block';
    });
}

function closeGenreTheme() {
    const modal = document.getElementById('genreThemeModal');
    modal.style.animation = 'slideUp 0.5s';
    // modal.style.backgroundColor = 'rgba(0,0,0,0)'

    const genreContainer = document.getElementById('genresContainer').querySelectorAll('.checkbox-btn');
    const selectedGenres = [];

    const themeContainer = document.getElementById('themesContainer').querySelectorAll('.checkbox-btn');
    const selectedThemes = [];

    genreContainer.forEach(genre => {
        const checkbox = genre.querySelector('input[type="checkbox"]');
        if (checkbox.checked) {
            selectedGenres.push(genre.querySelector('span').textContent);
        }
        genre.remove();
    });

    themeContainer.forEach(theme => {
        const checkbox = theme.querySelector('input[type="checkbox"]');
        if (checkbox.checked) {
            selectedThemes.push(theme.querySelector('span').textContent);
        }
        theme.remove();
    });

    const animeGenre = document.getElementById('animeGenre');
    if (selectedGenres.length) {
        animeGenre.textContent = `Жанры: ${selectedGenres.join(', ')}`;
        animeGenre.style.padding = '10px';
        animeGenre.attributes[1].value = JSON.stringify(selectedGenres);
    } else {
        animeGenre.textContent = '';
        animeGenre.style.padding = '0';
        animeGenre.attributes[1].value = '';
    }

    const animeTheme = document.getElementById('animeTheme');
    if (selectedThemes.length) {
        animeTheme.textContent = `Темы: ${selectedThemes.join(', ')}`;
        animeTheme.style.padding = '10px';
        animeTheme.attributes[1].value = JSON.stringify(selectedThemes);
    } else {
        animeTheme.textContent = '';
        animeTheme.style.padding = '0';
        animeTheme.attributes[1].value = '';
    }

    // Добавляем слушатель события окончания анимации
    modal.addEventListener('animationend', function() {
        modal.style.display = 'none';
        modal.style.animation = ''; // Сбрасываем анимацию
    }, { once: true });
}

function addOpening(button) {
    const seasonFields = button.parentElement.parentElement.parentElement;
    let openingContainer = seasonFields.querySelector('.opening');

    // Количество уже добавленных opening'ов
    const count = openingContainer
        ? openingContainer.querySelectorAll('.opening-item').length + 1
        : 1;

    const emptyTabMessage = openingContainer.querySelector('.empty-tab-message');
    if (emptyTabMessage) openingContainer.innerHTML = '';

    // Генерируем HTML для нового Opening
    const newOpeningHTML = `
        <div class="opening-item">
            <div class="opening-header">
                <span class="opening-number">Opening #${count}</span>
                <button class="remove-button-circle" onclick="removeOpeningEnding(this)" title="Удалить">
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M9 3V4H4V6H5V19C5 20.1 5.9 21 7 21H17C18.1 21 19 20.1 19 19V6H20V4H15V3H9ZM7 6H17V19H7V6ZM9 8V17H11V8H9ZM13 8V17H15V8H13Z" fill="#dc3545"/>
                    </svg>
                </button>
            </div>
            <div class="row-1 opening-inputs">
                <label style="color: #aaa;">Номер трека</label>
                <input type="number" placeholder="Номер (например, 1)" value="${count}" />
                <label style="color: #aaa;">Название трека</label>
                <input type="text" placeholder="Название трека" />
                <label style="color: #aaa;">Ссылка на трек</label>
                <input type="text" placeholder="Ссылка на видео или источник" />
            </div>
        </div>
    `;

    if (openingContainer) {
        openingContainer.insertAdjacentHTML('beforeend', newOpeningHTML);
    } else {
        const openingContainerHTML = `
            <div class="opening">
                <h2 style="text-align: center; margin-top: 5px; margin-bottom: 10px; color: white;">Opening</h2>
                ${newOpeningHTML}
            </div>
        `;
      button.parentElement.insertAdjacentHTML('beforebegin', openingContainerHTML);
    }
}

function addEnding(button) {
    const seasonFields = button.parentElement.parentElement.parentElement;
    let endingContainer = seasonFields.querySelector('.ending');

    const count = endingContainer
        ? endingContainer.querySelectorAll('.ending-item').length + 1
        : 1;

    const emptyTabMessage = endingContainer.querySelector('.empty-tab-message');
    if (emptyTabMessage) endingContainer.innerHTML = '';

    const newEndingHTML = `
        <div class="ending-item">
            <div class="ending-header">
                <span class="ending-number">Ending #${count}</span>
                <button class="remove-button-circle" onclick="removeOpeningEnding(this)" title="Удалить">
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M9 3V4H4V6H5V19C5 20.1 5.9 21 7 21H17C18.1 21 19 20.1 19 19V6H20V4H15V3H9ZM7 6H17V19H7V6ZM9 8V17H11V8H9ZM13 8V17H15V8H13Z" fill="#dc3545"/>
                    </svg>
                </button>
            </div>
            <div class="row-1 ending-inputs">
                <label style="color: #aaa;">Номер трека</label>
                <input type="number" placeholder="Номер (например, 1)" value="${count}" />
                <label style="color: #aaa;">Название трека</label>
                <input type="text" placeholder="Название трека" />
                <label style="color: #aaa;">Ссылка на трек</label>
                <input type="text" placeholder="Ссылка на видео или источник" />
            </div>
        </div>
    `;

    if (endingContainer) {
        endingContainer.insertAdjacentHTML('beforeend', newEndingHTML);
    } else {
        const endingContainerHTML = `
            <div class="ending">
                <h2 style="text-align: center; margin-top: 5px; margin-bottom: 10px; color: white;">Ending</h2>
                ${newEndingHTML}
            </div>
            `;
        button.parentElement.insertAdjacentHTML('beforebegin', endingContainerHTML);
    }
}

function removeOpeningEnding(button) {
    const openingEnding = button.parentElement.parentElement.parentElement;
    if (openingEnding.childElementCount > 1) {
        button.parentElement.parentElement.remove();
    } else {
        button.parentElement.parentElement.parentElement.innerHTML = `
            <div class="empty-tab-message">
                <span style="font-size: 16px; color: #aaa;">🔍 Здесь пока ничего нет</span>
            </div>
        `;
        button.parentElement.parentElement.remove();
    }
}

function switchBlock(targetClass, button) {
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
        tabContainer.style.display = 'block';
    } else {
        tabContainer.style.display = 'none';
    }

    // Найдём активный блок
    const currentActive = Object.values(blocks).find(b => b.classList.contains('active'));

    if (currentActive && currentActive !== targetBlock) {
        // 1. Сначала плавно скрываем текущий
        currentActive.classList.remove('show');
        setTimeout(() => {
            currentActive.classList.remove('active');

            // 2. Только после этого — показываем новый блок
            targetBlock.classList.add('active');
            setTimeout(() => targetBlock.classList.add('show'), 10);
        }, 300); // Время должно совпадать с CSS transition
    } else if (!currentActive) {
        // Если нет активного — просто показать
        targetBlock.classList.add('active');
        setTimeout(() => targetBlock.classList.add('show'), 10);
    }
}

function switchWatch(targetClass, button) {
    const container = button.closest('.season-fields');
    const watch_fields = container.querySelectorAll('.watch-fields');

    watch_fields.forEach(fields => {
        fields.style.display = targetClass === 'watch' ? 'block' : 'none'
    })
}

function addSeason({season = 1, part = null, newSeason = new Season({status: 'released', season_number: '1 сезон'})} = {})  {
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

    const seasonHTML = newSeason.render(title, season, part, seasonCount);

    seasonsContainer.insertAdjacentHTML('beforeend', seasonHTML);

    const lastSeason = seasonsContainer.querySelectorAll('.season-fields');
    const lastDropdown = lastSeason[lastSeason.length - 1].querySelectorAll('.dropdown-container');
    lastDropdown.forEach(dropdown => {addDropdownListeners(dropdown)});
    switchBlock(newSeason.status, lastSeason[lastSeason.length - 1]);
    document.querySelectorAll('.segmented-toggle-status').forEach(initStatusToggle);
    document.querySelectorAll('.segmented-toggle-type').forEach(initStatusToggle);
    document.querySelectorAll('.segmented-toggle-watch').forEach(initStatusToggle);
    document.querySelectorAll('.tab-container').forEach(initTabGroup);

    if (newSeason.rating.toString() !== '') {
        const stars = lastSeason[lastSeason.length - 1].querySelectorAll('.stars input[type="radio"]');

        stars.forEach(star => {
            if (star.value === newSeason.rating.toString()) {
                star.checked = true;
            }
        });
    }

    initStarRating(lastSeason[lastSeason.length - 1].querySelector('.star-rating'))

    const watched_date = newSeason.watched_date.length > 0 && newSeason.watched_date[0].length === 1 && Number(newSeason.watched_date[0][0].from) === 1 && Number(newSeason.watched_date[0][0].to) === Number(newSeason.episode_count) ? newSeason.watched_date[0][0].date : '';

    if (!watched_date && newSeason.watched_date.length > 0) {
        const selector = newSeason.status === 'released' ? 'released-block' : 'ongoing-block';
        const element = lastSeason[lastSeason.length - 1].querySelector(`.${selector} .add-icon-button`)
        newSeason.watched_date[0].forEach(row => {
            addWatchDate(element, row, selector);
        })
    }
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

function addWatchDate(button, date = {}, containerClass) {
    const container = button.parentElement;

    // Удалить одиночный блок даты, если нет выбора серий
    const simpleRows = container.querySelectorAll('.watch-date-row');
    if (simpleRows.length === 1 && !simpleRows[0].querySelector('.episode-from')) {
        simpleRows[0].remove();
    }

    // Получить максимальное число серий
    const seasonBlock = container.closest('.season-fields');
    const episodeInput = seasonBlock.querySelector('.released-block input[type="number"]');
    const maxEpisodes = episodeInput && episodeInput.value ? parseInt(episodeInput.value, 10) : null;

    const newRow = document.createElement('div');
    newRow.classList.add('watch-date-row');
    newRow.style.cssText = `
        display: flex;
        gap: 12px;
        align-items: flex-end;
        margin-top: 8px;
        border-top: 5px solid #555;
        padding-top: 10px;
        position: relative
    `;

    const inputColumn = (labelText, placeholder, className, type = 'text', min = null, max = null, value = '') => {
        const wrapper = document.createElement('div');
        wrapper.style.display = 'flex';
        wrapper.style.flexDirection = 'column';
        wrapper.style.gap = '5px';
        wrapper.style.width = '100%';

        const label = document.createElement('label');
        label.textContent = labelText;
        label.style.color = '#aaa';

        const input = document.createElement('input');
        input.type = type;
        input.placeholder = placeholder;
        input.className = `input-field ${className}`;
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
    removeBtn.className = 'remove-season';
    removeBtn.title = 'Убрать дату просмотра';
    removeBtn.style.cssText = `
        background: transparent;
        border: none;
        padding: 0;
        cursor: pointer;
    `;
    removeBtn.onclick = () => removeWatchDate(removeBtn, containerClass);
    removeBtn.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" viewBox="0 0 24 24">
            <path d="M9 3V4H4V6H5V19C5 20.1 5.9 21 7 21H17C18.1 21 19 20.1 19 19V6H20V4H15V3H9ZM7 6H17V19H7V6ZM9 8V17H11V8H9ZM13 8V17H15V8H13Z" fill="#dc3545"/>
        </svg>
    `;

    newRow.append(
        inputColumn('Серия с', 'Серия с', 'episode-from', 'number', 1, maxEpisodes, date !== {} ? date.from : ''),
        inputColumn('по', 'по', 'episode-to', 'number', 1, maxEpisodes, date !== {} ? date.to : ''),
        inputColumn('Дата', '', 'watch-date', 'date', null, null, date !== {} ? new Date(date.date).toLocaleDateString().split('.').reverse().join('-') : ''),
        removeBtn
    );

    container.appendChild(newRow);
    updateWatchProgress(container, containerClass);
}

document.addEventListener('input', (e) => {
    if (e.target.matches('.released-block input[placeholder="Количество серий"]')) {
        const newMax = parseInt(e.target.value, 10);
        const seasonBlock = e.target.closest('.season-fields');

        if (!isNaN(newMax)) {
            const inputs = seasonBlock.querySelectorAll('.episode-from, .episode-to');
            inputs.forEach(input => {
                input.max = newMax;
            });
        }
    }
});

function removeWatchDate(button, containerClass) {
    const row = button.closest('.watch-date-row');
    const container = row.closest('.watch-dates-container');

    row.remove();

    const remainingDetailedRows = container.querySelectorAll('.episode-from').length;

    // Если не осталось блоков с разбивкой по сериям — вернуть простой блок
    if (remainingDetailedRows === 0) {
        const defaultRow = document.createElement('div');
        defaultRow.classList.add('watch-date-row');
        defaultRow.style.display = 'flex';
        defaultRow.style.gap = '8px';
        defaultRow.style.alignItems = 'center';

        defaultRow.innerHTML = `
            <input type="date" class="input-field watch-date">
        `;
        container.appendChild(defaultRow);
    }
    updateWatchProgress(container, containerClass);
}

function updateWatchProgress(container, containerClass) {
    const seasonFields = container.closest('.season-fields');

    // Ищем блок, где указано общее количество серий (если есть)
    const totalEpisodesInput = seasonFields.querySelector(`.${containerClass}`).querySelector('input[placeholder="Количество серий"]');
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

// Функция для проверки подключения к AniList API
async function checkAPIStatus() {
    const apiStatusElement = document.getElementById('statusMessage');
    try {
        const response = await fetch('https://graphql.anilist.co', {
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
            const data = await response.json();
            apiStatusElement.textContent = 'Подключение установлено.';
            apiStatusElement.style.color = '#4CAF50'; // Зеленый цвет для успешного подключения
        } else {
            apiStatusElement.textContent = 'Ошибка подключения.';
            apiStatusElement.style.color = '#f44336'; // Красный цвет для ошибки
        }
    } catch (error) {
        apiStatusElement.textContent = 'Ошибка подключения.';
        apiStatusElement.style.color = '#f44336'; // Красный цвет для ошибки
    }
}

let currentSearchMode = 'character'; // character | anime

function updateSearchMode() {
    const selected = document.querySelector('input[name="searchMode"]:checked').value;
    currentSearchMode = selected;
    document.getElementById('characterSearch').placeholder = selected === 'anime' ? 'Поиск по названию аниме...' : 'Поиск персонажа...';
    document.getElementById('searchResults').innerHTML = '';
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
        div.style.display = 'flex';
        div.style.alignItems = 'center';
        div.style.gap = '12px';
        div.style.cursor = 'pointer';
        div.style.padding = '8px';
        div.style.borderRadius = '8px';
        div.style.background = '#3a3a3a';
        div.onmouseenter = () => div.style.background = '#444';
        div.onmouseleave = () => div.style.background = '#3a3a3a';
        if (!alreadyAdded) {
            div.onclick = () => addCharacterToList(character, "characterList");
        }

        const img = document.createElement('img');
        img.src = character.image.large;
        img.alt = character.name.full;
        img.dataset.charId = character.id;
        img.style.width = '50px';
        img.style.height = '70px';
        img.style.objectFit = 'cover';
        img.style.borderRadius = '6px';

        const info = document.createElement('div');
        info.style.display = 'flex';
        info.style.flexDirection = 'column';

        const name = document.createElement('span');
        name.textContent = character.name.full;
        name.style.color = '#fff';

        const originalRole = character.media.edges[0]?.characterRole || '';

        const role = document.createElement('span');
        role.textContent = roleMap[originalRole] || 'Неизвестная роль';
        role.style.color = '#aaa';
        role.style.fontSize = '12px';

        info.appendChild(name);
        info.appendChild(role);

        const animeTitle = character.media.edges[0]?.node.title.romaji || '—';

        const anime = document.createElement('span');
        anime.textContent = animeTitle;
        anime.style.color = '#aaa';
        anime.style.fontSize = '12px';

        info.appendChild(anime);

        div.appendChild(img);
        div.appendChild(info);

        // Добавим голубую галочку, если уже добавлен
        if (alreadyAdded) {
            const checkmark = document.createElement('span');
            checkmark.innerHTML = `<svg width="50" height="50" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <linearGradient id="blueGradient" x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stop-color="#00c6ff"/>
                    <stop offset="100%" stop-color="#0072ff"/>
                  </linearGradient>
                  <mask id="checkMask">
                    <rect width="100" height="100" fill="white"/>
                    <path d="M30 50 L45 65 L70 35" stroke="black" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
                  </mask>
                </defs>
                <circle cx="50" cy="50" r="45" fill="url(#blueGradient)" mask="url(#checkMask)"/>
              </svg>`;
            checkmark.style.position = 'absolute';
            checkmark.style.left = '80%';
            div.appendChild(checkmark);
        }

        searchResults.appendChild(div);
    });
}

function addAnimeToSearchResults(result) {
    const searchResults = document.getElementById('searchResults');
    searchResults.innerHTML = '';

    const allAnime = result.data.Page.media;

    allAnime.forEach(anime => {
        const div = document.createElement('div');
        div.style.display = 'flex';
        div.style.alignItems = 'center';
        div.style.gap = '12px';
        div.style.cursor = 'pointer';
        div.style.padding = '8px';
        div.style.borderRadius = '8px';
        div.style.background = '#3a3a3a';
        div.onmouseenter = () => div.style.background = '#444';
        div.onmouseleave = () => div.style.background = '#3a3a3a';

        div.onclick = () => {
            fetchAllCharactersForAnime(anime.id, anime.title.romaji);
        };

        const img = document.createElement('img');
        img.src = anime.coverImage.large;
        img.alt = anime.title.romaji;
        img.style.width = '50px';
        img.style.height = '70px';
        img.style.objectFit = 'cover';
        img.style.borderRadius = '6px';

        const info = document.createElement('div');
        info.style.display = 'flex';
        info.style.flexDirection = 'column';

        const name = document.createElement('span');
        name.textContent = anime.title.romaji;
        name.style.color = '#fff';

        const animeId = document.createElement('span');
        animeId.textContent = 'ID аниме: ' + anime.id;
        animeId.style.color = '#aaa';
        animeId.style.fontSize = '12px';

        info.appendChild(name);
        info.appendChild(animeId);

        div.appendChild(img);
        div.appendChild(info);

        searchResults.appendChild(div);
    });
}

async function fetchAllCharactersForAnime(animeId, animeTitle) {
    let allCharacters = [];
    let currentPage = 1;
    let hasNextPage = true;
    const container = document.getElementById('characterList');

    // Определяем сезон из названия
//    const seasonTitle = extractSeasonFromTitle(animeTitle);

    // Индикатор загрузки
    const loadingIndicator = document.createElement('div');
    loadingIndicator.style.border = '4px solid #f3f3f3';
    loadingIndicator.style.borderTop = '4px solid #3498db';
    loadingIndicator.style.borderRadius = '50%';
    loadingIndicator.style.width = '40px';
    loadingIndicator.style.height = '40px';
    loadingIndicator.style.animation = 'pulseRotate 2s infinite linear';

    const loadingText = document.createElement('div');
    loadingText.textContent = 'Загрузка персонажей';
    loadingText.style.marginTop = '20px';
    loadingText.style.fontSize = '14px';
    loadingText.style.color = '#aaa';

    const loadingWrapper = document.createElement('div');
    loadingWrapper.style.position = 'absolute';
    loadingWrapper.style.top = '20%';
    loadingWrapper.style.left = '50%';
    loadingWrapper.style.transform = 'translate(-50%, -50%)';
    loadingWrapper.style.display = 'flex';
    loadingWrapper.style.flexDirection = 'column';
    loadingWrapper.style.alignItems = 'center';

    loadingWrapper.appendChild(loadingIndicator);
    loadingWrapper.appendChild(loadingText);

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
        const response = await fetch('http://localhost:3000/anilist', {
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

function extractSeasonFromTitle(title) {
    const seasonRegex = /\b([IV]+|\d+)\b(?!-)|(?:(\d+)(?:st|nd|rd|th)\s+[Ss]eason)|\b[Pp]art\s*(\d+)/g;
    const matches = [...title.matchAll(seasonRegex)];

    const groups_match = matches.map(m => ({
        group1: m[1] !== undefined ? m[1] : undefined, // римские
        group2: m[2] !== undefined ? m[2] : undefined, // арабские
        group3: m[3] !== undefined ? m[3] : undefined  // part
    }));

    let groups = {};

    if (groups_match.length === 2) {
        groups['group1'] = groups_match[0]['group1'] ?? groups_match[0]['group2'];
        groups['group2'] = groups_match[1]['group3'];
    } else if (groups_match.length === 1) {
        groups['group1'] = groups_match[0]['group1'] ?? groups_match[0]['group2'];
        groups['group2'] = groups_match[0]['group3'];
    } else {
        groups['group1'] = undefined;
        groups['group2'] = undefined;
    }

    console.log(groups);

    if (groups_match.length > 0) {
        let seasonNumber = groups['group1'] ? isNaN(groups['group1']) ? romanToArabic(groups['group1']) : groups['group1'] : 1;
        let part = groups['group2'] ? groups['group2'] : null;

        return part ? `Сезон ${seasonNumber}, часть ${part}` : `Сезон ${seasonNumber}`;
    }

    return "Сезон 1"; // По умолчанию
}

// Функция для преобразования римских цифр в арабские
function romanToArabic(roman) {
    const romanNumerals = {
        I: 1,
        V: 5,
        X: 10,
        L: 50,
        C: 100,
        D: 500,
        M: 1000
    };

    let result = 0;
    let prevValue = 0;

    // Пройдем по строке справа налево
    for (let i = roman.length - 1; i >= 0; i--) {
        const currentValue = romanNumerals[roman[i].toUpperCase()];
        result += currentValue < prevValue ? -currentValue : currentValue;
        prevValue = currentValue;
    }

    return result;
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

    fetch('http://localhost:3000/anilist', {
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
        const statusMessage = document.getElementById('statusMessage');

        if (errorResponse.status === 429) {
            statusMessage.textContent = 'Слишком много запросов. Подождите немного...';
            statusMessage.style.color = 'orange';
        } else {
            statusMessage.textContent = 'Ошибка при обращении к API AniList.';
            statusMessage.style.color = 'red';
        }

        console.log("Ошибка:", errorData.error);
        console.log("Ответ от Anilist:", errorData.anilistResponse);

        setTimeout(() => {
            statusMessage.textContent = 'Ожидается ввод...';
            statusMessage.style.color = '#aaa';
        }, 5000);
    });
}

function addCharacterToList(character, containerId, seasonTitle) {
    const container = document.getElementById(containerId);
    const groupContainer = document.getElementById('characterGroups');
    const currentCharacters = JSON.parse(container.dataset.characters || '[]');

    // 1️⃣ Определяем тип на основе ключевых слов
    const lowered = seasonTitle.toLowerCase();
    let defaultType = 'TV';
    if (lowered.includes('movie') || lowered.includes('фильм')) defaultType = 'Фильм';
    else if (lowered.includes('ova')) defaultType = 'OVA';
    else if (lowered.includes('ona')) defaultType = 'ONA';
    else if (lowered.includes('special') || lowered.includes('спец')) defaultType = 'Спецвыпуск';

    // 2️⃣ Создаем итоговое название
    const fullSeasonTitle = `${defaultType}: ${seasonTitle.trim()}`;

    // 3️⃣ Ищем, есть ли уже такая группа
    let existingTile = document.querySelector(`[data-season-title="${fullSeasonTitle}"]`);
    if (!existingTile) {
        const groupTile = document.createElement('div');
        groupTile.style.display = 'flex';
        groupTile.style.alignItems = 'center';
        groupTile.style.gap = '6px';
        groupTile.style.flexDirection = 'row';
        groupTile.style.flexWrap = 'nowrap';
        groupTile.dataset.seasonTitle = fullSeasonTitle;
        groupTile.classList.add('row-1');

        const typeSelect = document.createElement('select');
        typeSelect.classList.add('group-type-select');
        typeSelect.style.width = '160px';
        typeSelect.onchange = () => {
            const newRaw = input.value.trim();
            if (!newRaw) return;

            const newFullTitle = `${typeSelect.value}: ${newRaw}`;
            const oldTitle = groupTile.dataset.seasonTitle;
            groupTile.dataset.seasonTitle = newFullTitle;

            const allCharacters = JSON.parse(container.dataset.characters || '[]');
            const updatedCharacters = allCharacters.map(c => {
                c.roles = c.roles.map(r =>
                    r.season === oldTitle ? { ...r, season: newFullTitle } : r
                );
                return c;
            });

            container.dataset.characters = JSON.stringify(updatedCharacters);
            container.innerHTML = '';
            updatedCharacters.forEach(c => {
                if (c.roles.length > 0) drawCharacter(c, container, containerId);
            });
        };
        ['TV', 'Фильм', 'OVA', 'ONA', 'Спецвыпуск'].forEach(type => {
            const option = document.createElement('option');
            option.value = type;
            option.textContent = type;
            typeSelect.appendChild(option);
        });
        typeSelect.value = defaultType;

        const input = document.createElement('input');
        input.value = seasonTitle;

        input.oninput = () => {
            const newRaw = input.value.trim();
            if (!newRaw) return;

            const newFullTitle = `${typeSelect.value}: ${newRaw}`;
            const oldTitle = groupTile.dataset.seasonTitle;
            groupTile.dataset.seasonTitle = newFullTitle;

            const allCharacters = JSON.parse(container.dataset.characters || '[]');
            const updatedCharacters = allCharacters.map(c => {
                c.roles = c.roles.map(r =>
                    r.season === oldTitle ? { ...r, season: newFullTitle } : r
                );
                return c;
            });

            container.dataset.characters = JSON.stringify(updatedCharacters);
            container.innerHTML = '';
            updatedCharacters.forEach(c => {
                if (c.roles.length > 0) drawCharacter(c, container, containerId);
            });
        };

        const removeBtn = document.createElement('button');
        removeBtn.textContent = 'Удалить';
        removeBtn.classList.add('add-character-button', 'retry-button');
        removeBtn.onclick = () => {
            const updated = currentCharacters.filter(c => {
                c.roles = c.roles.filter(r => r.season !== groupTile.dataset.seasonTitle);
                return c.roles.length > 0;
            });

            container.dataset.characters = JSON.stringify(updated);
            groupTile.remove();
            container.innerHTML = '';
            updated.forEach(ch => drawCharacter(ch, container, containerId));
        };

        groupTile.appendChild(typeSelect);
        groupTile.appendChild(input);
        groupTile.appendChild(removeBtn);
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
        role.style.color = '#aaa';
        role.style.fontSize = '12px';
        role.style.display = 'block'; // 👈 добавлено
        rolesContainer.appendChild(role);
    });

}

function drawCharacter(character, container, containerId) {
    const charBox = document.createElement('div');
    charBox.style.display = 'flex';
    charBox.style.alignItems = 'flex-start'; // чтобы текст не центрировался вертикально
    charBox.style.width = containerId === 'characterList' ? '32%' : 'auto';
    charBox.style.gap = '12px';
    charBox.style.padding = '8px';
    charBox.style.borderRadius = '8px';
    charBox.style.background = '#444';
    charBox.style.position = 'relative';
    charBox.style.flexWrap = 'nowrap'; // важно
    charBox.style.minHeight = '80px';
    charBox.style.boxSizing = 'border-box';

    charBox.onmouseenter = () => {
        const btn = charBox.querySelector('.remove-season');
        if (btn) btn.style.display = 'block';
    };
    charBox.onmouseleave = () => {
        const btn = charBox.querySelector('.remove-season');
        if (btn) btn.style.display = 'none';
    };

    const img = document.createElement('img');
    img.src = character.image.large;
    img.alt = character.name.full;
    img.dataset.charId = character.id;
    img.style.width = '50px';
    img.style.height = '70px';
    img.style.objectFit = 'cover';
    img.style.borderRadius = '6px';

    const info = document.createElement('div');
    info.classList.add('character-info');
    info.style.display = 'flex';
    info.style.flexDirection = 'column';
    info.style.overflow = 'hidden';
    info.style.flex = '1'; // занимает всё место, не даёт наезжать на кнопку

    const name = document.createElement('span');
    name.textContent = character.name.full;
    name.style.color = '#fff';

    const rolesContainer = document.createElement('div');
    rolesContainer.classList.add('roles');
    rolesContainer.style.display = 'flex';
    rolesContainer.style.flexDirection = 'column';
    rolesContainer.style.gap = '2px'; // немного расстояния между ролями
    rolesContainer.style.marginTop = '4px';
    rolesContainer.style.wordBreak = 'break-word'; // не даёт лезть за границу

    character.roles.forEach(r => {
        const role = document.createElement('span');
        role.textContent = `${roleMap[r.role] || 'Неизвестная роль'} (${r.season})`;
        role.style.color = '#aaa';
        role.style.fontSize = '12px';
        role.style.display = 'block';
        rolesContainer.appendChild(role);
    });

    info.appendChild(name);
    info.appendChild(rolesContainer);
    charBox.appendChild(img);
    charBox.appendChild(info);

    if (containerId === 'characterList') {
        const removeButton = document.createElement('button');
        removeButton.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" fill="currentColor" viewBox="0 0 24 24">
            <path d="M9 3V4H4V6H5V19C5 20.1 5.9 21 7 21H17C18.1 21 19 20.1 19 19V6H20V4H15V3H9ZM7 6H17V19H7V6ZM9 8V17H11V8H9ZM13 8V17H15V8H13Z" fill="#dc3545"/>
        </svg>`;
        removeButton.classList.add('remove-season');
        removeButton.style.margin = '0';
        removeButton.style.display = 'none'; // скрыта по умолчанию
        removeButton.onclick = function () {
            const container = document.getElementById(containerId);
            const currentCharacters = JSON.parse(container.dataset.characters || '[]');
            const updatedCharacters = currentCharacters.filter(c => c.id !== character.id);

            container.dataset.characters = JSON.stringify(updatedCharacters);
            charBox.remove();
        };

        charBox.appendChild(removeButton);
    }

    container.appendChild(charBox);

    // Очищаем поиск
    document.getElementById('characterSearch').value = '';
    document.getElementById('searchResults').innerHTML = '';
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
                characterGroups.innerHTML = '';
            }
        }, 300); // Должно совпадать с временем transition
    });

    // Если персонажей нет, сразу обнуляем счётчик
    if (characters.length === 0) {
        characterList.dataset.characters = JSON.stringify([]);
    }
}

function initStatusToggle(toggleElement) {
    const slider = toggleElement.querySelector('.slider');
    const radios = toggleElement.querySelectorAll('input[type="radio"]');

    slider.style.width = `${100 / radios.length}%`

    radios.forEach((radio, index) => {
        if (radio.checked) {
            slider.style.transform = `translateX(${index * 100}%)`;
            slider.style.backgroundColor = getSliderColor(radio.id);
        }

        radio.addEventListener('change', () => {
            slider.style.transform = `translateX(${index * 100}%)`;
            slider.style.backgroundColor = getSliderColor(radio.id);
        });
    });
}

function getSliderColor(status) {
    if (status.includes('released') || status.includes('character')) return '#00c853';     // Зеленый
    else if (status.includes('ongoing') || status.includes('anime')) return '#2196f3';      // Синий
    else if (status.includes('announcement')) return '#ff9800'; // Оранжевый
    else if (status.includes('tv')) return '#2196f3';         // TV
    else if (status.includes('special')) return '#9c27b0'; // Special
    else if (status.includes('ona')) return '#ffb300';     // ONA
    else if (status.includes('ova') || status.includes('not-watch')) return '#e53935';     // OVA
    else if (status.includes('watch')) return '#00c853';
    else return '#888';
}

function addRepeatView(button) {
    const seasonFields = button.closest('.season-fields');
    const repeatViewContainer = seasonFields.querySelector('.repeat-view-container');

    let episodeInput = seasonFields.querySelector('.released-block input[type="number"]').value;
    let containerClass = '\'released-block\'';
    if (!episodeInput) {
        episodeInput = seasonFields.querySelector('.ongoing-block input[type="number"]').value;
        containerClass = '\'ongoing-block\'';
    }

    const repeatViewHTMLCount = repeatViewContainer.querySelector('.empty-tab-message') ? 0 : repeatViewContainer.childElementCount;

    const emptyTabMessage = repeatViewContainer.querySelector('.empty-tab-message');
    if (emptyTabMessage) repeatViewContainer.innerHTML = '';

    const repeatViewHTML = `
        <div class="repeat-view row-1" style="border-radius: 10px; padding-left: 10px; border-left: 5px solid #42a5f5;">
            <div style="flex-direction: column; gap: 12px; padding: 16px; background: #2b2b2b; border-radius: 12px; box-shadow: 0 0 10px rgba(0,0,0,0.5); position: relative; z-index: 999; width: 100%">
                <div class="flex flex-between" style="margin-bottom: 10px;">
                    <span style="font-weight: bold; font-size: 16px; color: #fff;">${repeatViewHTMLCount + 1} Повторный просмотр</span>
                    <button class="remove-button-circle" style="margin-left: auto;" onclick="removeRepeatView(this)" title="Удалить просмотр">
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M9 3V4H4V6H5V19C5 20.1 5.9 21 7 21H17C18.1 21 19 20.1 19 19V6H20V4H15V3H9ZM7 6H17V19H7V6ZM9 8V17H11V8H9ZM13 8V17H15V8H13Z" fill="#dc3545"/>
                        </svg>
                    </button>
                </div>
                <div class="form-group dropdown-container" style="position: relative; width: 100%;">
                    <label style="color: #aaa;">Озвучка</label>
                    <input type="text" class="input-field" placeholder="Озвучка" >
                    <div class="dropdown-list scrollable-container">
                        ${voiceActingHTML}
                    </div>
                </div>
            </div>
            <div class="watch-dates-container" style="margin-top: 10px; flex-direction: column; gap: 12px; padding: 16px; background: #2b2b2b; border-radius: 12px; box-shadow: 0 0 10px rgba(0,0,0,0.5); position: relative; z-index: 1; width: 100%">
                <div style="display: flex; align-items: center; gap: 20px">
                    <label style="color: #aaa;">Даты просмотра</label>
                    <span class="watch-progress" style="color: #aaa; font-size: 12px;">${episodeInput || 0} / ${episodeInput || '?'} серий</span>
                </div>

                <button class="add-icon-button" onclick="addWatchDate(this, {}, ${containerClass})" title="Добавить" style="right: 10px; left: auto">
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#42a5f5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <line x1="12" y1="5" x2="12" y2="19" />
                        <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                </button>

                <div class="watch-date-row" style="display: flex; gap: 8px; align-items: center;">
                    <input type="date" class="input-field watch-date">
                </div>
            </div>
        </div>
    `;

    repeatViewContainer.insertAdjacentHTML('beforeend', repeatViewHTML);
    const lastRepeatView = repeatViewContainer.querySelectorAll('.repeat-view');
    const lastDropdown = lastRepeatView[lastRepeatView.length - 1].querySelector('.dropdown-container');
    addDropdownListeners(lastDropdown);
}

function addFilmRepeatView(button) {
    const seasonFields = button.closest('.film-fields');
    const repeatViewContainer = seasonFields.querySelector('.repeat-view-container');

    const repeatViewHTMLCount = repeatViewContainer.querySelector('.empty-tab-message') ? 0 : repeatViewContainer.childElementCount;

    const emptyTabMessage = repeatViewContainer.querySelector('.empty-tab-message');
    if (emptyTabMessage) repeatViewContainer.innerHTML = '';

    const repeatViewHTML = `
        <div class="repeat-view row-1" style="border-radius: 10px; padding-left: 10px; border-left: 5px solid #42a5f5;">
            <div style="flex-direction: column; gap: 12px; padding: 16px; background: #2b2b2b; border-radius: 12px; box-shadow: 0 0 10px rgba(0,0,0,0.5); position: relative; z-index: 999; width: 100%">
                <div class="flex flex-between" style="margin-bottom: 10px;">
                    <span style="font-weight: bold; font-size: 16px; color: #fff;">${repeatViewHTMLCount + 1} Повторный просмотр</span>
                    <button class="remove-button-circle" style="margin-left: auto;" onclick="removeRepeatView(this)" title="Удалить просмотр">
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M9 3V4H4V6H5V19C5 20.1 5.9 21 7 21H17C18.1 21 19 20.1 19 19V6H20V4H15V3H9ZM7 6H17V19H7V6ZM9 8V17H11V8H9ZM13 8V17H15V8H13Z" fill="#dc3545"/>
                        </svg>
                    </button>
                </div>
                <div class="form-group dropdown-container" style="position: relative; width: 100%;">
                    <label style="color: #aaa;">Озвучка</label>
                    <input type="text" class="input-field" placeholder="Озвучка" >
                    <div class="dropdown-list scrollable-container">
                        ${voiceActingHTML}
                    </div>
                </div>
            </div>
            <div class="watch-dates-container" style="margin-top: 10px; flex-direction: column; gap: 12px; padding: 16px; background: #2b2b2b; border-radius: 12px; box-shadow: 0 0 10px rgba(0,0,0,0.5); position: relative; z-index: 1; width: 100%">
                <div style="display: flex; align-items: center; gap: 20px">
                    <label style="color: #aaa;">Дата просмотра</label>
                </div>

                <div class="watch-date-row" style="display: flex; gap: 8px; align-items: center;">
                    <input type="date" class="input-field watch-date">
                </div>
            </div>
        </div>
    `;

    repeatViewContainer.insertAdjacentHTML('beforeend', repeatViewHTML);
    const lastRepeatView = repeatViewContainer.querySelectorAll('.repeat-view');
    const lastDropdown = lastRepeatView[lastRepeatView.length - 1].querySelector('.dropdown-container');
    addDropdownListeners(lastDropdown);
}

function initTabGroup(container) {
    const buttons = container.querySelectorAll('.tab-btn');
    const panels = container.querySelectorAll('.tab-panel');
    const slider = container.querySelector('.tab-slider');

    // Устанавливаем начальные стили
    slider.style.width = `${100 / buttons.length}%`;

    // Находим активную кнопку по умолчанию
    const activeBtn = container.querySelector('.tab-btn.active') || buttons[0];
    const initialIndex = Array.from(buttons).indexOf(activeBtn);

    // Инициализируем позицию слайдера
    slider.style.transform = `translateX(${initialIndex * 100}%)`;

    // Обработчик для кнопок
    buttons.forEach((btn, index) => {
        btn.addEventListener('click', () => {
            // Обновляем активное состояние
            buttons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            // Обновляем панели
            const targetTab = btn.dataset.tab;
            panels.forEach(panel => {
                panel.style.display = panel.classList.contains(`${targetTab}-panel`) ? 'flex' : 'none';
            });

            // Двигаем слайдер
            slider.style.transform = `translateX(${index * 100}%)`;
        });
    });
}

function removeRepeatView(button) {
    const element = button.parentElement.parentElement.parentElement;

    if (element.parentElement.childElementCount > 1) {
        element.remove();
    } else {
        element.parentElement.innerHTML = `
            <div class="empty-tab-message">
                <span style="font-size: 16px; color: #aaa;">🔍 Здесь пока ничего нет</span>
            </div>
        `;
        element.remove();
    }
}

function addFilm({title = '', date = '', filmVoiceActing = '', rating = ''} = {}) {
    const seasonsContainer = document.getElementById('seasonsContainer');
    const titleBlock = seasonsContainer.querySelectorAll('.film-fields').length + ' Полнометражный фильм';

    const newFilmHTML = `
        <div class="film-fields">
            <h2 style="text-align: center">Полнометражный фильм</h2>
            <div class="row-1">
                <div style="flex-direction: column; gap: 12px; padding: 16px; background: #2b2b2b; border-radius: 12px; box-shadow: 0 0 10px rgba(0,0,0,0.5); position: relative; z-index: 999;">
                    <label style="color: #aaa;">Название фильма</label>
                    <input type="text" placeholder="Название фильма" value="${title ? title : ''}">

                    <label style="color: #aaa;">Дата просмотра</label>
                    <input type="date" placeholder="Дата" value="${date ? new Date(date).toLocaleDateString().split('.').reverse().join('-') : ''}">

                    <label style="color: #aaa;">Озвучка</label>
                    <div class="dropdown-container" style="position: relative; z-index: 999;">
                        <input type="text" placeholder="Озвучка" value="${filmVoiceActing ? voiceActing[filmVoiceActing] : ''}" data-value="${filmVoiceActing}" class="input-field">
                        <div class="dropdown-list scrollable-container" style="background: #333; border: 1px solid #555; display: none;">
                            ${voiceActingHTML}
                        </div>
                    </div>
                </div>
            </div>
            <div class="row-1 info-block" style="margin-top: 10px; flex-direction: column; gap: 12px; padding: 16px; background: #2b2b2b; border-radius: 12px; box-shadow: 0 0 10px rgba(0,0,0,0.5);">
				<label style="color: #aaa;">ID фильма в AniList</label>
				<span style="margin-left: 5px; font-weight: bold; font-size: 16px; color: #ff4b2b;">Временно не поддерживается</span>
				<label style="color: #aaa;">Ваша оценка</label>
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
            <div class="tab-container mt-20">

				<div class="tab-switch">
					<button class="tab-btn active" data-tab="repeat">Повторные просмотры</button>
					<div class="tab-slider"></div>
				</div>

				<div class="tab-content">
					<div class="tab-panel repeat-view-container repeat-panel">
						<div class="empty-tab-message">
							<span style="font-size: 16px; color: #aaa;">🔍 Здесь пока ничего нет</span>
						</div>
					</div>
				</div>
			</div>
            <div class="dropdown-add-container">
                <button class="add-icon-button" onclick="toggleDropdown(this)" title="Добавить">
                    <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#42a5f5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <line x1="12" y1="5" x2="12" y2="19" />
                        <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                </button>
                <div style="width: auto; padding: 5px; flex-direction: column; gap: 5px;max-height: 200px; position: absolute; top: 60px;" class="dropdown-list scrollable-container">
                    <button onclick="addFilmRepeatView(this)">Добавить повторный просмотр</button>
                </div>
            </div>
            <button class="remove-season" onclick="removeSeason(this)">
                <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M9 3V4H4V6H5V19C5 20.1 5.9 21 7 21H17C18.1 21 19 20.1 19 19V6H20V4H15V3H9ZM7 6H17V19H7V6ZM9 8V17H11V8H9ZM13 8V17H15V8H13Z" fill="#dc3545"/>
                </svg>
            </button>
        </div>
    `;

    seasonsContainer.insertAdjacentHTML('beforeend', newFilmHTML);
    const lastFilm = seasonsContainer.querySelectorAll('.film-fields');
    const lastDropdown = lastFilm[lastFilm.length - 1].querySelectorAll('.dropdown-container');
    lastDropdown.forEach(dropdown => {addDropdownListeners(dropdown)});
    document.querySelectorAll('.tab-container').forEach(initTabGroup);

    if (rating.toString() !== '') {
        const stars = lastFilm[lastFilm.length - 1].querySelectorAll('.stars input[type="radio"]');

        stars.forEach(star => {
            if (star.value === rating.toString()) {
                star.checked = true;
            }
        });
    }

    initStarRating(lastFilm[lastFilm.length - 1].querySelector('.star-rating'))
}

function addDropdownListeners(dropdownContainer) {
    const input = dropdownContainer.querySelector('input[type="text"]');
    const dropdownList = dropdownContainer.querySelector('.dropdown-list');
    const options = dropdownList.querySelectorAll('div');

    input.addEventListener('focus', () => {
        dropdownList.style.display = 'block';
    });

    input.addEventListener('input', () => {
        input.dataset.value = ''; // сбрасываем key при ручном вводе
        const filter = input.value.toLowerCase();
        options.forEach(option => {
            option.style.display = option.textContent.toLowerCase().includes(filter) ? '' : 'none';
        });
    });

    dropdownList.addEventListener('click', (e) => {
        if (e.target.tagName === 'DIV') {
            input.value = e.target.textContent;
            dropdownList.style.display = 'none';
            input.dataset.value = e.target.dataset.value;
        }
    });

    document.addEventListener('click', (e) => {
        if (!dropdownContainer.contains(e.target)) {
            dropdownList.style.display = 'none';
        }
    });
}

function toggleDropdown(button) {
    const container = button.closest('.dropdown-add-container');
    const dropdownList = container.querySelector('.dropdown-list');
    dropdownList.classList.toggle('show');
}

// Чтобы закрыть все дропдауны при клике вне
window.addEventListener('click', function (e) {
    const dropdownContainer = e.target.closest('.dropdown-add-container');

    // Закрыть все дропдауны, если клик вне контейнера или по элементу списка
    if (!dropdownContainer || e.target.closest('.dropdown-list button')) {
        document.querySelectorAll('.dropdown-list').forEach(list => {
            list.classList.remove('show');
        });
    }
});

function removeSeason(element) {
    element.parentElement.remove();
}

function dataURLtoFile(dataurl, filename) {
    const arr = dataurl.split(',');
    const mime = arr[0].match(/:(.*?);/)[1];
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);

    while (n--) {
        u8arr[n] = bstr.charCodeAt(n);
    }

    return new File([u8arr], filename, { type: mime });
}

function toLatin(str) {
    const map = {
        'А': 'A', 'Б': 'B', 'В': 'V', 'Г': 'G', 'Д': 'D', 'Е': 'E', 'Ё': 'YO', 'Ж': 'ZH', 'З': 'Z',
        'И': 'I', 'Й': 'Y', 'К': 'K', 'Л': 'L', 'М': 'M', 'Н': 'N', 'О': 'O', 'П': 'P', 'Р': 'R',
        'С': 'S', 'Т': 'T', 'У': 'U', 'Ф': 'F', 'Х': 'KH', 'Ц': 'TS', 'Ч': 'CH', 'Ш': 'SH', 'Щ': 'SHCH',
        'Ы': 'Y', 'Э': 'E', 'Ю': 'YU', 'Я': 'YA', 'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd',
        'е': 'e', 'ё': 'yo', 'ж': 'zh', 'з': 'z', 'и': 'i', 'й': 'y', 'к': 'k', 'л': 'l', 'м': 'm',
        'н': 'n', 'о': 'o', 'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u', 'ф': 'f', 'х': 'kh',
        'ц': 'ts', 'ч': 'ch', 'ш': 'sh', 'щ': 'shch', 'ы': 'y', 'э': 'e', 'ю': 'yu', 'я': 'ya',
        'і': 'i', 'ї': 'yi', 'є': 'ye', 'ґ': 'g', 'Ь': '', 'ь': '', 'Ъ': '', 'ъ': '',
        ' ': '_', '!': '', '@': '', '#': '', '$': '', '%': '', '^': '', '&': '', '*': '',
        '(': '', ')': '', '+': '', '=': '', '{': '', '}': '', '[': '', ']': '', ';': '',
        ':': '', '"': '', "'": '', '\\': '', '|': '', ',': '', '<': '', '>': '', '/': '',
        '?': '', '~': '', '`': '', '—': '', '–': '', '.': ''
    };

    return str.split('')
        .map(char => map[char] || char)
        .join('')
        .replace(/[^\w\-]/g, '') // Убрали точку из разрешённых символов
        .replace(/_+/g, '_')     // Убираем дубли подчёркиваний
        .replace(/-+/g, '-');    // Убираем дубли дефисов
}

function getValuesFromForm() {
    const title = document.getElementById('animeTitle').value;
    const originalTitle = document.getElementById('animeOriginalTitle').value || null;
    const animeURL = document.getElementById('animeUrl').value || null;
    const seasonFields = document.querySelectorAll('.season-fields');
    const filmFields = document.querySelectorAll('.film-fields');
    let genres = document.getElementById('animeGenre').getAttribute('genres');
    let themes = document.getElementById('animeTheme').getAttribute('themes');
    if (genres !== '') genres = JSON.parse(genres);
    if (themes !== '') themes = JSON.parse(themes);

    let necessarily = true;
    let seasons = [];
    let films = [];
    const formData = new FormData();
    let animePreviews = [];
    let images = [];
    const dataContent = {
        title: title,
        original_title: originalTitle,
        anime_url: animeURL,
        anime_previews: [],
        seasons: [],
        films: [],
        details: {
            genres: genres,
            themes: themes,
        },
        characters: [],
    };

    const characterListDetails = document.getElementById('characterListDetails');

    // Проверяем, есть ли атрибут dataset.characters
    if (characterListDetails && characterListDetails.dataset.characters) {
        try {
            const characters = JSON.parse(characterListDetails.dataset.characters);
            dataContent.characters = characters.map(character => ({
                character_id: character.id,
                roles: character.roles
            }));
        } catch (error) {
            console.error('Ошибка при разборе списка персонажей:', error);
        }
    }

    // Сбросить стили перед проверкой
    Array.from(document.getElementById('animeModal').querySelectorAll('.input-error')).forEach(el => {
        el.classList.remove('input-error');
    });

    if (!title) {
        document.getElementById('animeTitle').classList.add('input-error');
        necessarily = false;
    }

    const posters = document.querySelectorAll('.poster-wrapper');

    posters.forEach(wrapper => {
        const img = wrapper.querySelector('img');
        const seasonInput = wrapper.querySelector('input[type="text"]');
        const colors = Array.from(wrapper.querySelectorAll('span'));

        if (img && seasonInput && colors) {
            animePreviews.push({
                image: '',
                season: seasonInput.value,
                color: colors.map(color => color.innerHTML)
            });
            const src = img.src;
            const isBase64 = /^data:image\/[a-z]+;base64,/.test(src);

            if (isBase64) {
                const filename =
                    toLatin(title).toLowerCase() +
                    '_' +
                    toLatin(seasonInput.value).toLowerCase() +
                    '.jpg';

                images.push(dataURLtoFile(src, filename));
            } else {
                images.push(src);
            }
        }
    });

    seasonFields.forEach(fields => {
        const season = fields.querySelector('h2').textContent;
        let seasonName = null;
        let seasonVoiceActing = [];
        let episodes;
        let watched_date = [];
        let announcementDate = null;
        let tracks = [];

        const status = fields.querySelector('.segmented-toggle-status input[type="radio"]:checked').value;
        const type = fields.querySelector('.segmented-toggle-type input[type="radio"]:checked')?.value;
        const rating = Number(fields.querySelector('.stars input[type="radio"]:checked')?.value) || 0;

        let seasonBlock;
        if (status === 'released') {
            seasonBlock = fields.querySelector('.released-block');
        } else if (status === 'ongoing') {
            seasonBlock = fields.querySelector('.ongoing-block');
        }
        if (seasonBlock) {
            episodes = Number(seasonBlock.querySelector('input[placeholder="Количество серий"]')?.value);
            seasonName = seasonBlock.querySelector('input[placeholder="Название сезона"]').value || null;

            const isWatching = fields.querySelector('.ongoing-block .segmented-toggle-watch input[value="watch"]:checked');
            const skipWatchDates = status === 'ongoing' && !isWatching;
            const isWatchRequired = status === 'released' || (status === 'ongoing' && isWatching);

            const selectors = (status === 'released'
                ? '.released-block'
                : '.ongoing-block'
            ) + ' input[placeholder="Озвучка"], .repeat-view input[placeholder="Озвучка"]';

            seasonVoiceActing = Array.from(fields.querySelectorAll(selectors)).map(input => {
                let key = input.dataset.value || null;
                const typedValue = input.value.trim();

                if (!skipWatchDates) {
                    // Если пользователь что-то ввёл вручную
                    if (!key && typedValue) {
                        const foundEntry = Object.entries(voiceActing).find(
                            ([_, val]) => val.toLowerCase() === typedValue.toLowerCase()
                        );

                        if (foundEntry) {
                            key = foundEntry[0];
                        } else {
                            input.classList.add('input-error');
                            necessarily = false;
                        }
                    }

                    // Проверка: если ключ некорректный — помечаем ошибку
                    if (key !== null && !(key in voiceActing)) {
                        input.classList.add('input-error');
                        necessarily = false;
                    }
                }

                return skipWatchDates ? null : key;
            });

            if (seasonVoiceActing.every(val => val === null)) seasonVoiceActing = [];

            const dateInput = seasonBlock.querySelector('input[placeholder="Дата выхода первой серии"]');
            if (dateInput) {
                if (!dateInput.value) {
                    necessarily = false;
                    dateInput.classList.add('input-error');
                } else {
                    announcementDate = new Date(dateInput.value).toISOString();
                }
            }

            const repeatBlock = fields.querySelector('.repeat-view');

            const containers = [
                ...seasonBlock?.querySelectorAll('.watch-dates-container') ?? [],
                ...repeatBlock?.querySelectorAll('.watch-dates-container') ?? []
            ];

            const simpleRows = containers.map(row => row.querySelectorAll('.watch-date-row'));

            if (!skipWatchDates) {
                simpleRows.forEach(rows => {
                    if (rows.length === 1 && !rows[0].querySelector('.episode-from')) {
                        const dateInput = rows[0].querySelector('input[type="date"]');
                        const date = dateInput.value;

                        if (!date && isWatchRequired) {
                            necessarily = false;
                            dateInput.classList.add('input-error');
                        } else if (date) {
                            watched_date.push([{
                                from: 1,
                                to: episodes,
                                date: new Date(date).toISOString(),
                            }]);
                        }
                    } else {
                        const watch = [];
                        rows.forEach(row => {
                            const dateInput = row.querySelector('input[type="date"]');
                            const fromInput = row.querySelector('input[placeholder="Серия с"]');
                            const toInput = row.querySelector('input[placeholder="по"]');

                            const date = dateInput.value;
                            const from = fromInput.value;
                            const to = toInput.value;

                            if (!from && isWatchRequired) {
                                necessarily = false;
                                fromInput.classList.add('input-error');
                            }
                            if (!to && isWatchRequired) {
                                necessarily = false;
                                toInput.classList.add('input-error');
                            }
                            if (!date && isWatchRequired) {
                                necessarily = false;
                                dateInput.classList.add('input-error');
                            } else if (from && to && date) {
                                watch.push({
                                    from: from,
                                    to: to,
                                    date: new Date(date).toISOString(),
                                });
                            }
                        });
                        if (watch.length > 0) watched_date.push(watch);
                    }
                });
            }

            const openingElement = fields.querySelector('.opening');
            if (openingElement) {
                const openingFields = openingElement.querySelectorAll('.opening-inputs');
                openingFields.forEach(opening => {
                    const openingNumber = opening.querySelector('input[placeholder="Номер (например, 1)"]').value;
                    const openingTrack = opening.querySelector('input[placeholder="Название трека"]').value;
                    const openingLink = opening.querySelector('input[placeholder="Ссылка на видео или источник"]').value || null;
                    tracks.push({
                        track_type: 'Opening',
                        track_number: openingNumber,
                        track_name: openingTrack,
                        track_url: openingLink,
                    });
                    if (!openingNumber) {
                        opening.querySelector('input[placeholder="Номер (например, 1)"]').classList.add('input-error');
                        necessarily = false;
                    }
                    if (!openingTrack) {
                        opening.querySelector('input[placeholder="Название трека"]').classList.add('input-error');
                        necessarily = false;
                    }
                });
            }

            const endingElement = fields.querySelector('.ending');
            if (endingElement) {
                const endingFields = endingElement.querySelectorAll('.ending-inputs');
                endingFields.forEach(ending => {
                    const endingNumber = ending.querySelector('input[placeholder="Номер (например, 1)"]').value;
                    const endingTrack = ending.querySelector('input[placeholder="Название трека"]').value;
                    const endingLink = ending.querySelector('input[placeholder="Ссылка на видео или источник"]').value || null;
                    tracks.push({
                        track_type: 'Ending',
                        track_number: endingNumber,
                        track_name: endingTrack,
                        track_url: endingLink,
                    });
                    if (!endingNumber) {
                        ending.querySelector('input[placeholder="Номер (например, 1)"]').classList.add('input-error');
                        necessarily = false;
                    }
                    if (!endingTrack) {
                        ending.querySelector('input[placeholder="Название трека"]').classList.add('input-error');
                        necessarily = false;
                    }
                });
            }

            if (!episodes && status === 'released') {
                seasonBlock.querySelector('input[placeholder="Количество серий"]').classList.add('input-error');
                necessarily = false;
            }
        } else if (status === 'announcement'){
            episodes = fields.querySelector('.announcement-block input[type="number"]').value || 0;
            announcementDate = fields.querySelector('.announcement-block input[type="text"]').value;

            if (!announcementDate) {
                fields.querySelector('.announcement-block input[type="text"]').classList.add('input-error');
                necessarily = false;
            }
        }
        seasons.push({
            status: status,
            announcement_date: announcementDate,
            season_number: season,
            season_name: seasonName,
            episode_count: episodes,
            watched_date: watched_date,
            voice_acting: seasonVoiceActing,
            type: type,
            studio: null,
            rating: rating,
            tracks: tracks,
        })
        const dataContentSeason = {
            status: status,
            announcement_date: announcementDate,
            season_number: season,
            season_name: seasonName,
            episode_count: episodes,
            watched_date: watched_date,
            voice_acting: seasonVoiceActing,
            type: type,
            studio: null,
            rating: rating,
            tracks: tracks,
        };
        dataContent['seasons'].push(dataContentSeason);
    });

    filmFields.forEach(fields => {
        const title = fields.querySelector('.row-1 input[placeholder="Название фильма"]').value || null;
        const watched_date = Array.from(fields.querySelectorAll('input[type="date"]')).map(date => {
            if (!date.value) {
                date.classList.add('input-error');
                necessarily = false;
            } else {
                return new Date(date.value).toISOString();
            }
        });

        const rating = Number(fields.querySelector('.stars input[type="radio"]:checked')?.value) || 0;

        let filmVoiceActing = Array.from(fields.querySelectorAll('input[placeholder="Озвучка"]')).map(input => {
            let key = input.dataset.value || null;
            const typedValue = input.value.trim();

            // Если пользователь что-то ввёл вручную
            if (!key && typedValue) {
                const foundEntry = Object.entries(voiceActing).find(
                    ([_, val]) => val.toLowerCase() === typedValue.toLowerCase()
                );

                if (foundEntry) {
                    key = foundEntry[0];
                } else {
                    input.classList.add('input-error');
                    necessarily = false;
                }
            }

            // Проверка: если ключ некорректный — помечаем ошибку
            if (key !== null && !(key in voiceActing)) {
                input.classList.add('input-error');
                necessarily = false;
            }

            return key;
        });

        if (filmVoiceActing.every(val => val === null)) filmVoiceActing = [];

        films.push({
            title: title,
            watched_date: watched_date,
            voice_acting: filmVoiceActing,
            studio: null,
            rating: rating,
        });
        const dataContentFilm = {
            title: title,
            watched_date: watched_date,
            voice_acting: filmVoiceActing,
            studio: null,
            rating: rating,
        };
        dataContent['films'].push(dataContentFilm);
    });

    formData.append('anime_index', (document.getElementById('animeList').childElementCount + 1).toString());
    formData.append('title', title);
    formData.append('original_title', originalTitle);
    formData.append('previews', JSON.stringify(animePreviews));
    images.forEach(file => {
        formData.append('images', file);
    });
    formData.append('anime_url', animeURL);
    formData.append('seasons', JSON.stringify(seasons));
    formData.append('films', JSON.stringify(films));
    formData.append('details', JSON.stringify(dataContent.details));
    formData.append('characters', JSON.stringify((dataContent.characters)))

    // Удалить класс 'input-error' после завершения анимации
    setTimeout(() => {
        Array.from(document.getElementById('animeModal').querySelectorAll('.input-error')).forEach(el => {
            el.classList.remove('input-error');
        });
    }, 1000);

    if (necessarily) {
        return { formData: formData, dataContent: dataContent };
    } else {
        return null;
    }
}

function saveAnime() {
    const values = getValuesFromForm();
    const { formData, dataContent} = values || {};

//    console.log(dataContent);
    if (formData) {
        fetch('http://localhost:3000/saveAnime', {
            method: 'POST',
            body: formData
        })
            .then(response => response.text())
            .then(data => {
                const {message, animeId, previewImages} = JSON.parse(data);
                dataContent.anime_previews = JSON.parse(previewImages);
                console.log('Success:', message);
                createOrEditAnimeHTML(dataContent, animeId);
                closeModal();
                clearModalInputs();
            })
            .catch((error) => {
                console.error('Error:', error);
            });
    }
}

function saveAnimeEdit(animeId) {
    const values = getValuesFromForm();
    const { formData, dataContent} = values || {};

//    console.log(dataContent);
    if (formData) {
        formData.set('anime_index', `${formData.get("anime_index") - 1}`);

        fetch(`http://localhost:3000/changeAnime/${animeId}`, {
            method: 'PUT',
            body: formData
        })
            .then(response => response.text())
            .then(data => {
                const {message, previewImages} = JSON.parse(data);
                dataContent.anime_previews = JSON.parse(previewImages);
                console.log('Success:', message);
                createOrEditAnimeHTML(dataContent, animeId, true);
                closeModal();
                clearModalInputs();
            })
            .catch((error) => {
                console.error('Error:', error);
            });
    }
}

function createOrEditAnimeHTML(dataContent, animeId, isEdit = false, displayStyle = '') {
    const {title, original_title, anime_previews, rating, seasons, films} = dataContent;

    const tableMax = document.getElementById('radio-8');
    const tableMin = document.getElementById('radio-9');

    let seasonHTML = '';
    let filmHTML = '';
    let seriesCount = 0;
    let filmsCount = 0;

    const anime_preview_url = anime_previews[0]?.image || null;

    seasons.forEach(season => {
        const seasonName = season.season_name;
        const seasonNumber = season.season_number;
        const seasonEpisodes = season.episode_count;
        const announcementDate = season.announcement_date;
        const tracks = season.tracks;
        const status = season.status;

        if (status === 'released' || status === 'ongoing') {
            seriesCount += status === 'released' ? seasonEpisodes : 0;
            let openingTracksHTML = '';
            let endingTracksHTML = '';

            let lastDate = '';
            let lastRangeText = '';
            let rewatchCount = season.watched_date?.length > 1 ? season.watched_date.length - 1 : 0;

            if (Array.isArray(season.watched_date)) {
                const lastViewBlock = season.watched_date[season.watched_date.length - 1];
                if (Array.isArray(lastViewBlock) && lastViewBlock.length > 0) {
                    const lastEntry = lastViewBlock[lastViewBlock.length - 1];
                    const from = lastEntry.from;
                    const to = lastEntry.to;
                    lastRangeText = from === to ? `серия ${from}` : `серии ${from}–${to}`;
                    lastDate = new Date(lastEntry.date).toLocaleDateString();
                }
            }

            let progressText;
            if (status === 'ongoing') {
                const today = new Date();
                const startDate = new Date(announcementDate.split('T')[0]);
                const differenceInDays = Math.floor((today - startDate) / (1000 * 60 * 60 * 24));
                const releasedSeasonEpisodes = Math.max(0, Math.floor(differenceInDays / 7));
                const nextDate = new Date(startDate);
                nextDate.setDate(startDate.getDate() + (releasedSeasonEpisodes + 1) * 7);

                progressText = seasonEpisodes
                    ? `Вышло: ${Math.min(releasedSeasonEpisodes, seasonEpisodes)}/${seasonEpisodes}`
                    : `Вышло: ${releasedSeasonEpisodes}/?`;
            }


            tracks.forEach(track => {
                if (track.track_type === 'Opening') {
                    if (!track.track_url) {
                        openingTracksHTML += `<li>Opening ${track.track_number}: ${track.track_name}</li>`;
                    } else {
                        openingTracksHTML += `
                        <li>Opening ${track.track_number}:
                            <a href="${track.track_url}" target="_blank" style="color: #e0e0e0">${track.track_name}</a>
                        </li>
                    `;
                    }
                } else {
                    if (!track.track_url) {
                        endingTracksHTML += `<li>Ending ${track.track_number}: ${track.track_name}</li>`;
                    } else {
                        endingTracksHTML += `
                        <li>Ending ${track.track_number}:
                            <a href="${track.track_url}" target="_blank" style="color: #e0e0e0">${track.track_name}</a>
                        </li>
                    `;
                    }
                }
            });

            seasonHTML += `
                <div class="${status === 'released' ? 'season-released' : 'season-ongoing'}">
                    <p>
                        ${seasonNumber}${seasonName ? ` "${seasonName}"` : ''}:
                        ${status === 'released' ? seasonEpisodes : progressText} серий
                        ${lastDate ? ` — <span class="date-highlight">${lastRangeText} (${lastDate})</span>` : ''}
                        ${rewatchCount > 0 ? `<span class="rewatch-count" style="color: #ff9800; font-weight: bold;"> | Повторов: ${rewatchCount}</span>` : ''}
                    </p>
                    ${openingTracksHTML ? `<ul class="track-list track-opening">${openingTracksHTML}</ul>` : ''}
                    ${endingTracksHTML ? `<ul class="track-list track-ending">${endingTracksHTML}</ul>` : ''}
                </div>
            `;
        } else if (status === 'announcement'){
            seasonHTML += `
                <div class="season-announcement">
                    <p>${seasonNumber}: ${seasonEpisodes ? seasonEpisodes + " серий" : "Количество серий неизвестно"} - Анонс: <span class="date-highlight">${announcementDate}</span></p>
                </div>
            `;
        }
    });

    films.forEach(film => {
        filmsCount++;

        const title = film.title;
        let lastDate = '';
        let rewatchCount = film.watched_date?.length > 1 ? film.watched_date.length - 1 : 0;

        if (Array.isArray(film.watched_date)) {
            const lastViewBlock = film.watched_date[film.watched_date.length - 1];
            lastDate = new Date(lastViewBlock).toLocaleDateString();
        }
        filmHTML += `
            <div class="film-entry">
                <p>
                    🎬 Полнометражный фильм${title ? ' "' + title + '"' : ''} —
                    <span class="date-highlight">${lastDate}</span>
                    ${rewatchCount > 0 ? `<span class="rewatch-count" style="color: #ff9800; font-weight: bold;"> | Повторов: ${rewatchCount}</span>` : ''}
                </p>
            </div>
        `;
    });

    let animeHTML;
    if (!tableMax.checked && !tableMin.checked) {
        animeHTML = `
            <div class="series hover added" animeId="${animeId}" onclick="showAnimeInfo(this)" style="display: ${displayStyle};">
                ${anime_preview_url !== 'null' && anime_preview_url !== null ? `<img src="${anime_preview_url}" alt="${title}" class="anime-thumbnail">` : ''}
                <div class="series-main">
                    <div class="series-header">
                        ${rating ? `<div class="star-rating-display" data-rating="${rating}"></div>` : ''}
                        <div class="series-title">
                            <h2 class="title">${title}</h2>
                            ${original_title ? `<h3 class="original-title">${original_title}</h3>` : ''}
                            ${seriesCount || filmsCount ? `<p class="count-info">${seriesCount ? seriesCount + ' серий' : ''}${filmsCount ? ` ${filmsCount} фильмов` : ''}</p>` : ''}
                        </div>
                    </div>
                    <div class="series-actions">
                        <button class="edit-button" onclick="editContent('${animeId}'); event.stopPropagation();">
                            ✏️ Редактировать
                        </button>
                        <button class="delete-button" onclick="showConfirmModal('${animeId}'); event.stopPropagation();">
                            🗑️ Удалить
                        </button>
                    </div>

                </div>
                <div class="series-extra">
                    ${seasons.length > 0 ? `<div class="season-column"><h3>📚 Сезоны</h3>${seasonHTML}</div>` : ''}
                    ${films.length > 0 ? `<div class="film-column"><h3>🎬 Фильмы</h3>${filmHTML}</div>` : ''}
                </div>
            </div>
        `;

    } else if (tableMax.checked){
        animeHTML = `
            <div class="series hover added" style="flex-direction: column; align-items: normal; width: 300px; display: ${displayStyle};" animeId="${animeId}" onclick="showAnimeInfo(this)">
            <div style="display: flex">
                ${anime_preview_url !== 'null' && anime_preview_url !== null ? `<img src="${anime_preview_url}" style="width: 120px" alt="${title}">` : ``}
                <div style="margin-left: 10px; margin-top: 20px">
                    ${rating ? `<div class="star-rating-display" data-rating="${rating}" style="margin-right: 20px"></div>` : ``}
                    <h2 contenteditable="false" style="font-size: 1.2em; margin-bottom: 0">
                        ${seriesCount ? seriesCount + ' серий' : ''}
                    </h2>
                    <h2 contenteditable="false" style="font-size: 1.2em; margin-bottom: 0">
                        ${filmsCount ? `${filmsCount} фильмов` : ''}
                    </h2>
                </div>
            </div>
                <div>
                    <h2 class="title" contenteditable="false">${title}</h2>
                    ${original_title !== null && original_title !== 'null' ?
            `<h2 class="original-title" style="font-size: 1.2em" contentEditable="false">${original_title}</h2>` : ''}
                </div>
                <button class="edit-button" onclick="editContent('${animeId}')">Редактировать</button>
                <button class="delete-button" onclick="showConfirmModal('${animeId}')">Удалить</button>
                <div class="season" aria-readonly="true" style="display: none">${seasonHTML}</div>
                <div class="film" aria-readonly="true" style="display: none">${filmHTML}</div>
            </div>
        `;
    } else if (tableMin.checked) {
        animeHTML = `
            <div class="flip-container" style="width: 200px; display: ${displayStyle};" animeId="${animeId}" onclick="showAnimeInfo(this)">
                <div class="series flipper added" style="padding: 20px;">
                    <div class="front">
                        ${anime_preview_url !== 'null' && anime_preview_url !== null ? `<img src="${anime_preview_url}" style="max-width: 160px; margin: 0" alt="${title}">` : ``}
                        <h2 class="title text-two-lines" style="margin: 0; max-width: 160px" contenteditable="false">${title}</h2>
                    </div>
                    <div class="back">
                        <button style="display: block; position: relative; width: 100%; right: 0; top: 0" class="edit-button" onclick="editContent('${animeId}')">Редактировать</button>
                        <button style="display: block; position: relative; width: 100%; right: 0; top: 0" class="delete-button" onclick="showConfirmModal('${animeId}')">Удалить</button>
                        ${rating ? `<div class="star-rating-display" data-rating="${rating}"></div>` : ``}
                        <h2 contenteditable="false" style="font-size: 1.2em; margin: 0">
                            ${seriesCount ? seriesCount + ' серий' : ''}
                        </h2>
                        ${filmsCount ? `<h2 contenteditable="false" style="font-size: 1.2em; margin: 0">${filmsCount} фильмов</h2>` : ''}
                    </div>
                </div>
                ${original_title !== null && original_title !== 'null' ?
            `<h2 class="original-title" style="font-size: 1.2em; display: none" contentEditable="false">${original_title}</h2>` : ''}
                <div class="season" aria-readonly="true" style="display: none">${seasonHTML}</div>
                <div class="film" aria-readonly="true" style="display: none">${filmHTML}</div>
            </div>
        `;
    }

    const container = document.getElementById('animeList');
    if (isEdit) {
        container.querySelector(`.series[animeId="${animeId}"]`).outerHTML = animeHTML;
    } else {
        container.insertAdjacentHTML('afterbegin', animeHTML);
    }
    setTimeout(() => {
        container.querySelector(`.series[animeId="${animeId}"]`).classList.remove('added');
    }, 700); // столько же сколько в animation-duration (0.7s)
}

function clearModalInputs() {
    document.getElementById('animeTitle').value = '';
    document.getElementById('animeOriginalTitle').value = '';

    document.getElementById('animeGenre').textContent = '';
    document.getElementById('animeGenre').style.padding = '0';
    document.getElementById('animeGenre').attributes[1].value = '';

    document.getElementById('animeTheme').textContent = '';
    document.getElementById('animeTheme').style.padding = '0';
    document.getElementById('animeTheme').attributes[1].value = '';

    document.getElementById('imgContainer').innerHTML = ``;
    document.getElementById('animeUrl').value = '';
    document.getElementById('animePreview').value = '';

    const stars = document.querySelectorAll('.star-rating input[type="radio"]');

    stars.forEach(star => {
        if (star.checked) star.click();
    });

    document.getElementById('seasonsContainer').innerHTML = '';

    const container = document.getElementById('characterListDetails');
    container.innerHTML = '';
    container.dataset.characters = '';
}

function editContent(animeId) {
    const dataContent = anime_library.getById(Number(animeId));
    const animeTitle = dataContent.title;
    const animeOriginalTitle = dataContent.original_title;
    const animeURL = dataContent.anime_url;
    const animePreviews = dataContent.anime_previews;
    const seasons = dataContent.seasons;
    const films = dataContent.films;
    const details = dataContent.details;
    const characters = dataContent.characters[Number(animeId)] || [];

    fetchCharactersInBatchesUnified(characters, 15, 1000, '', 'progressBarContainerModal')
        .then(charactersInfo => {
            characters.forEach((character, index) => {
                character['info'] = charactersInfo[index];
            })
            const targetContainer = document.getElementById('characterListDetails');

            const newCharacters = characters.map(character => ({
                id: character.character_id,
                name: character.info.name,
                image: character.info.image,
                media: {
                    edges: [{ characterRole: character.roles[0]}]
                },
                roles: character.roles
            }));

            targetContainer.dataset.characters = JSON.stringify(newCharacters);

            if (newCharacters.length >= 4) {
                // Показываем только первых 3
                const visibleCharacters = newCharacters.slice(0, 3);
                visibleCharacters.forEach(character => {
                    drawCharacter(character, targetContainer, 'characterListDetails');
                });

                // Добавляем надпись о скрытых
                const hiddenCount = newCharacters.length - visibleCharacters.length;
                const info = document.createElement('div');
                info.textContent = `И ещё ${hiddenCount} персонаж(а/ей) не показано`;
                info.style.color = '#aaa';
                info.style.padding = '8px';
                info.style.fontStyle = 'italic';
                targetContainer.appendChild(info);
            } else {
                // Если персонажей меньше 4 — показываем всех
                newCharacters.forEach(character => {
                    drawCharacter(character, targetContainer, 'characterListDetails');
                });
            }
        })
        .catch(error => {
            console.error('Ошибка при получении персонажей:', error);
        });

    // Получаем контейнер для полей ввода сезонов
    const seasonsContainer = document.getElementById('seasonsContainer');

    // Очищаем контейнер перед добавлением новых данных
    seasonsContainer.innerHTML = '';

    document.getElementById('animeTitle').value = animeTitle;
    document.getElementById('animeOriginalTitle').value = animeOriginalTitle;
    document.getElementById('animeUrl').value = animeURL;

    const imgContainer = document.getElementById('imgContainer');
    imgContainer.innerHTML = '';
    animePreviews.forEach(preview => {
        createPosterWithColors(preview.image, preview.season, imgContainer, preview.color);
    });

    const animeGenre = document.getElementById('animeGenre');
    if (details.genres.length) {
        animeGenre.textContent = `Жанр: ${details.genres.join(', ')}`;
        animeGenre.style.padding = '10px';
        animeGenre.attributes[1].value = JSON.stringify(details.genres);
    } else {
        animeGenre.textContent = '';
        animeGenre.style.padding = '0';
        // animeGenre.attributes[1].value = '';
    }

    const animeTheme = document.getElementById('animeTheme');
    if (details.themes.length) {
        animeTheme.textContent = `Тип: ${details.themes.join(', ')}`;
        animeTheme.style.padding = '10px';
        animeTheme.attributes[1].value = JSON.stringify(details.themes);
    } else {
        animeTheme.textContent = '';
        animeTheme.style.padding = '0';
        // animeTheme.attributes[1].value = '';
    }

    seasons.forEach(season => {
        const seasonNumber = season.season_number;
        const seasonEpisodes = season.episode_count;
        const seasonDate = season.watched_date;
        const tracks = season.tracks;
        const status = season.status;
        const seasonVoiceActing = season.voice_acting.length > 0 ? season.voice_acting : null;

        addSeason({
            season: Number(seasonNumber.split(' ')[0]),
            part: seasonNumber.includes('часть') ? seasonNumber.split(' ')[2] : null,
            newSeason: season
        });
        tracks.forEach(track => {
            const buttons = document.querySelectorAll('button[onclick="addOpening(this)"]');
            if (track.track_type === 'Opening') {
                addOpening(buttons[buttons.length - 1]);
                const openingFields = document.querySelectorAll('.opening-inputs');
                const newOpening = openingFields[openingFields.length - 1];
                newOpening.querySelector('input[placeholder="Номер (например, 1)"]').value = track.track_number;
                newOpening.querySelector('input[placeholder="Название трека"]').value = track.track_name;
                newOpening.querySelector('input[placeholder="Ссылка на видео или источник"]').value = track.track_url;
            } else {
                addEnding(buttons[buttons.length - 1]);
                const endingFields = document.querySelectorAll('.ending-inputs');
                const newEnding = endingFields[endingFields.length - 1];
                newEnding.querySelector('input[placeholder="Номер (например, 1)"]').value = track.track_number;
                newEnding.querySelector('input[placeholder="Название трека"]').value = track.track_name;
                newEnding.querySelector('input[placeholder="Ссылка на видео или источник"]').value = track.track_url;
            }
        });
        if (seasonDate?.length > 1) {
            seasonDate.slice(1, seasonDate.length).forEach((date, index) => {
                const buttons = document.querySelectorAll('button[onclick="addRepeatView(this)"]');
                addRepeatView(buttons[buttons.length - 1]);
                const lastSeason = seasonsContainer.querySelectorAll('.season-fields');
                const lastRepeatView = lastSeason[lastSeason.length - 1].querySelectorAll('.repeat-view');

                if (date.length === 1 && Number(date[0].from) === 1 && Number(date[0].to) === seasonEpisodes) {
                    const input = lastRepeatView[lastRepeatView.length - 1].querySelector('input[type="date"]');
                    input.value = new Date(date[0].date).toLocaleDateString().split('.').reverse().join('-');
                } else {
                    const element = lastRepeatView[lastRepeatView.length - 1].querySelector('.add-icon-button');
                    date.forEach(row => {
                        addWatchDate(element, row, status === 'released' ? 'released-block' : 'ongoing-block');
                    })
                }
                if (seasonVoiceActing) {
                    const input = lastRepeatView[lastRepeatView.length - 1].querySelector('input[type="text"]');
                    input.value = voiceActing[seasonVoiceActing[index + 1]] || '';
                    input.dataset.value = seasonVoiceActing[index + 1] || '';
                }
            });
        }
    });

    films.forEach(film => {
        const title = film.title;
        const watched_date = film.watched_date;
        const voice_acting = film.voice_acting;
        const studio = film.studio;
        const rating = film.rating;
        addFilm({
            title: title,
            date: watched_date[0],
            filmVoiceActing: voice_acting.length > 0 ? voice_acting[0] || '' : '',
            rating: rating,
        });
        if (watched_date?.length > 1) {
            watched_date.slice(1, watched_date.length).forEach((date, index) => {
                const buttons = document.querySelectorAll('button[onclick="addFilmRepeatView(this)"]');
                addFilmRepeatView(buttons[buttons.length - 1]);
                const lastFilm = seasonsContainer.querySelectorAll('.film-fields');
                const lastRepeatView = lastFilm[lastFilm.length - 1].querySelectorAll('.repeat-view');

                const input = lastRepeatView[lastRepeatView.length - 1].querySelector('input[type="date"]');
                input.value = new Date(date).toLocaleDateString().split('.').reverse().join('-');

                if (voice_acting.length > 1) {
                    const input = lastRepeatView[lastRepeatView.length - 1].querySelector('input[type="text"]');
                    input.value = voiceActing[voice_acting[index + 1]] || '';
                    input.dataset.value = voice_acting[index + 1] || '';
                }
            });
        }
    });

    showModal('Редактировать аниме', animeId);
}

function showConfirmModal(animeId) {
    const confirmModal = document.getElementById('confirmModal');
    const deletedData = document.getElementById('deletedData');
    const confirmPoster = document.getElementById('confirmPoster');
    const confirmDelete = document.getElementById('confirmDelete');

    confirmDelete.onclick = () => { deleteAnime(animeId) };

    confirmModal.style.display = 'block';
    confirmModal.style.backgroundColor = 'rgba(0,0,0,0.7)';

    const dataContent = anime_library.getById(Number(animeId));
    confirmModal.querySelector('h2').textContent = dataContent.title;

    deletedData.innerHTML = '';
    confirmPoster.innerHTML = '';

    deletedData.innerHTML += dataContent.anime_previews.length > 0
        ? `<li>Постеры: <span style="color: #ff5f6d">${dataContent.anime_previews.length}</span></li>`
        : '';

    deletedData.innerHTML += dataContent.seasons.length > 0
        ? `<li>Сезоны: <span style="color: #ff5f6d">${dataContent.seasons.length}</span></li>`
        : '';

    deletedData.innerHTML += dataContent.films.length > 0
        ? `<li>Фильмы: <span style="color: #ff5f6d">${dataContent.films.length}</span></li>`
        : '';

    deletedData.innerHTML += dataContent.getTracksCount() > 0
        ? `<li>Треки: <span style="color: #ff5f6d">${dataContent.getTracksCount()}</span></li>`
        : '';

    const { unique, nonUnique } = dataContent.getCharacterCountsForAnime(animeId);
    deletedData.innerHTML += unique + nonUnique > 0
        ? nonUnique > 0
            ? `<li>Персонажи: <span style="color: #ff5f6d">${unique}</span> / ${unique + nonUnique} (остальные <span style="color: #4facfe">${nonUnique}</span> используются в других аниме)</li>`
            : `<li>Персонажи: <span style="color: #ff5f6d">${unique}</span> / ${unique + nonUnique}</li>`
        : '';

    const poster = dataContent.anime_previews[0]?.image;

    if (poster) {
        const img = document.createElement('img');
        img.src = poster;
        img.style.width = '100px';
        img.style.borderRadius = '10px';
        confirmPoster.appendChild(img);
    }
}

function closeConfirmModal() {
    const confirmModal = document.getElementById('confirmModal');

    confirmModal.style.animation = 'slideUp 0.5s';
    confirmModal.style.backgroundColor = 'rgba(0,0,0,0)'

    // Добавляем слушатель события окончания анимации
    confirmModal.addEventListener('animationend', function() {
        confirmModal.style.display = 'none';
        confirmModal.style.animation = ''; // Сбрасываем анимацию
    }, { once: true });
}

function deleteAnime(animeId) {
    closeConfirmModal();

    const series = document.querySelector(`[animeid="${animeId}"]`)

    fetch(`http://localhost:3000/deleteAnime/${animeId}`, {
        method: 'DELETE',
    })
        .then(response => response.text())
        .then(data => {
            const {message} = JSON.parse(data);
            console.log('Success:', message);
            series.remove();
        })
        .catch((error) => {
            console.error('Error:', error);
        });
}

function backupDatabase(btn) {
    btn.disabled = true;
    btn.innerText = '⏳ Создание...';

    fetch('http://localhost:3000/backupDatabase')
        .then(response => {
            if (!response.ok) throw new Error('Ошибка при создании бэкапа');

            const disposition = response.headers.get('Content-Disposition');
            const filename = disposition ? disposition.split('filename=')[1].replace(/"/g, '') : 'backup.sql';

            return response.blob().then(blob => {
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = filename;
                a.style.display = 'none';
                document.body.appendChild(a);
                a.click();
                a.remove();
                window.URL.revokeObjectURL(url);
                btn.innerText = '✅ Бэкап готов';
            });
        })
        .catch(err => {
            console.error(err);
            btn.innerText = '❌ Ошибка';
        })
        .finally(() => setTimeout(() => {
            btn.disabled = false;
            btn.innerText = '💾 Бэкап';
        }, 3000));
}

async function loadAnime() {
    const container = document.getElementById('animeList');

    const lastWatchedAnimeTitle = document.getElementById('lastWatchedAnimeTitle');
    const lastWatchedAnimeDate = document.getElementById('lastWatchedAnimeDate');
    let lastWatchedAnime = {
        title: '',
        date: new Date(0),
    };

    const numberOfAnimeWatchedLabels = document.getElementById('numberOfAnimeWatched').querySelectorAll('p');

    const serverStatusElement = document.getElementById('serverStatusText');
    const dbStatusElement = document.getElementById('databaseStatusText');

    serverStatusElement.textContent = 'Проверка...';
    dbStatusElement.textContent = 'Проверка...';

    try {
        // 1. Проверка состояния сервера
        const serverStatusResponse = await fetch('http://localhost:3000/serverStatus');
        if (!serverStatusResponse.ok) throw new Error('Сервер не отвечает');

        const serverStatus = await serverStatusResponse.json();
        serverStatusElement.textContent = 'Запущен';
        serverStatusElement.className = 'status-text running';

        // 2. Проверка состояния БД
        const dbStatusResponse = await fetch('http://localhost:3000/dbStatus');
        if (!dbStatusResponse.ok) throw new Error('Нет подключения к базе данных');

        const dbStatus = await dbStatusResponse.json();
        dbStatusElement.textContent = 'Подключена';
        dbStatusElement.className = 'status-text running';


        // 3. Загрузка основных данных
        const animeResponse = await fetch('http://localhost:3000/getAnime');
        if (!animeResponse.ok) throw new Error(`Ошибка данных: ${animeResponse.statusText}`);

        let animeList = await animeResponse.json();
        animeList = animeList.sort((a, b) => a.anime_id - b.anime_id);

        container.innerHTML = '';

        let totalSeriesCount = 0;
        let totalFilmsCount = 0;

        animeList.forEach(anime => {
        	const animeData = new AnimeData({
        		title: anime.title,
        		original_title: anime.original_title?.replace('\'', '&apos;') || '',
        		anime_url: anime.anime_url || '',
        		anime_previews: (anime.preview_images || []).map(img => new AnimePreview({
        			color: Array.isArray(img.color) ? img.color : (img.color ? [img.color] : []),
        			image: img.image,
        			season: img.season,
        		})),
        		details: new Details(anime.details || {}),
        		// Обрабатываем объект characters { anime_id: [ { character_id, roles: [...] }, ... ] }
        		characters: Object.fromEntries(
        			Object.entries(anime.characters || {}).map(([animeId, chars]) => [
        				animeId,
        				chars.map(char => new Character({
        					character_id: char.character_id,
        					roles: (char.roles || []).map(role => new Role(role))
        				}))
        			])
        		),
        		seasons: [],
        		films: [],
        	});

        	anime.seasons.sort((a, b) => {
        		const extractNumbers = str => {
        			const numbers = str.match(/\d+/g) || [];
        			return {
        				season: parseInt(numbers[0]) || 0,
        				part: parseInt(numbers[1]) || 0
        			};
        		};
        		const aNum = extractNumbers(a.season_number);
        		const bNum = extractNumbers(b.season_number);
        		return aNum.season - bNum.season || aNum.part - bNum.part;
        	});

        	anime.seasons.forEach(season => {
        		if (season.status === 'released') {
        			totalSeriesCount += season.episode_count || 0;
        		}

        		const seasonData = new Season({
        			status: season.status,
        			announcement_date: season.announcement_date || '',
        			season_number: season.season_number,
        			season_name: season.season_name || '',
        			episode_count: season.episode_count || 0,
        			watched_date: (season.watched_date || []).map(group =>
        				group.map(entry => new WatchedDate(entry))
        			),
        			voice_acting: season.voice_acting || [],
        			type: season.type,
        			studio: season.studio || '',
        			rating: season.rating || 0,
        			tracks: (season.tracks || []).map(track => new Track({
        				track_type: track.track_type,
        				track_number: track.track_number,
        				track_name: track.track_name,
        				track_url: track.track_url || ''
        			}))
        		});

        		animeData.seasons.push(seasonData);
        	});

        	anime.films.forEach(film => {
        		totalFilmsCount++;
        		const filmData = new Film({
        			title: film.title || '',
        			watched_date: film.watched_date,
                    voice_acting: film.voice_acting,
                    studio: film.studio || '',
                    rating: film.rating || 0
        		});

        		animeData.films.push(filmData);
        	});

            anime_library.add(animeData, anime.anime_id);
        	createOrEditAnimeHTML(animeData, anime.anime_id);
        });

        const lastWatch = anime_library.getLastWatchedAnime();
        lastWatchedAnimeTitle.textContent = lastWatch?.title || '- Нет данных -';
        lastWatchedAnimeDate.textContent = lastWatch?.date.toLocaleDateString() || '- Нет данных -';

        const seriesTimeMinutes = totalSeriesCount * 24;
        const filmsTimeMinutes = totalFilmsCount * 90;
        const totalAnimeTimeHoursMinutes = Math.floor((seriesTimeMinutes + filmsTimeMinutes) / 60) + ' ч ' + (seriesTimeMinutes + filmsTimeMinutes) % 60 + ' мин';

        numberOfAnimeWatchedLabels[0].textContent = `${document.getElementById("animeList").childElementCount} аниме`;
        numberOfAnimeWatchedLabels[1].textContent = totalAnimeTimeHoursMinutes;

        document.querySelectorAll('.star-rating-display').forEach(el => {
            const rating = parseInt(el.dataset.rating);
            renderStaticStarRating(el, rating);
        });

    } catch (error) {
        console.error('Произошла ошибка:', error);

        // Обработка разных типов ошибок
        if (error.message.includes('Failed to fetch')) {
            serverStatusElement.textContent = 'Не запущен';
            serverStatusElement.className = 'status-text not-running';
            dbStatusElement.textContent = 'Отключена';
            dbStatusElement.className = 'status-text not-running';
            container.innerHTML = errorHTML('Сервер недоступен');
        }
        else if (error.message.includes('Нет подключения к базе данных')) {
            dbStatusElement.textContent = 'Отключена';
            dbStatusElement.className = 'status-text not-running';
            container.innerHTML = errorHTML('Проблема с подключением к базе данных');
        }
        else {
            serverStatusElement.textContent = 'Ошибка';
            serverStatusElement.className = 'status-text error-in-request';
            container.innerHTML = errorHTML(`Ошибка: ${error.message}`);
        }
    }
}

function removeHighlights(element) {
    const highlightedElements = element.querySelectorAll('.search-highlight');
    highlightedElements.forEach(highlight => {
        highlight.outerHTML = highlight.innerHTML; // Remove the <span> and keep the inner text
    });
}

function searchAnime() {
    const input = document.getElementById('searchInput');
    const filter = input.value.toLowerCase();
    const animeElements = document.querySelectorAll('.series[animeId]');
    const filtersField = document.getElementById('filtersField');
    filtersField.innerHTML = '';

    const filtersHTML = document.createElement('h2');
    filtersHTML.style.margin = '0';

    if (filters['genres'].length !== 0) {
        const genres_values = filters['genres'].map(key => genres[key]);
        filtersHTML.textContent += 'Жанры: ' + genres_values.join(', ')
    }
    if (filters['themes'].length !== 0) {
        const themes_values = filters['themes'].map(key => themes[key]);
        if (filtersHTML.textContent !== '') {
            filtersHTML.textContent += ' ';
        }
        filtersHTML.textContent += 'Темы: ' + themes_values.join(', ')
    }
    if (filters['status'].length !== 0) {
        if (filtersHTML.textContent !== '') {
            filtersHTML.textContent += ' ';
        }
        filtersHTML.textContent += 'Статус: ' + filters['status'][0];
    }

    if (filtersHTML.textContent !== '') {
        filtersField.appendChild(filtersHTML);
        filtersField.style.display = '';
    } else {
        filtersField.style.display = 'none'
    }

    let anyVisible = false;
    const notFoundElement = document.getElementById('notFound');
    if (notFoundElement) notFoundElement.remove();

    animeElements.forEach(animeEl => {
        const animeId = animeEl.getAttribute('animeId');
        const data = anime_library.getById(Number(animeId));
        if (!data) return;

        // Проверка фильтров (жанры/темы/статус)
        const genreMatch = filters.genres.length === 0 ||
                          filters.genres.every(g => data.details.genres.includes(genres[g]));

        const themeMatch = filters.themes.length === 0 ||
                         filters.themes.every(t => data.details.themes.includes(themes[t]));

        const statusMatch = checkStatusMatch(data);

        // Основная логика видимости
        const shouldShow = genreMatch && themeMatch && statusMatch &&
                         highlightMatches(animeEl, data, filter);

        animeEl.style.display = shouldShow ? '' : 'none';
        if (shouldShow) anyVisible = true;
    });

    // Показ "Не найдено"
    if (!anyVisible) {
        document.getElementById('animeList').insertAdjacentHTML('afterbegin', notFoundHTML);
    }
}

// Проверка соответствия статуса (сезоны + фильмы)
function checkStatusMatch(data) {
    if (filters.status.length === 0) return true;

    const targetStatus = filters.status[0];

    // Проверка сезонов
    const seasonMatch = data.seasons.some(season =>
        season.status === targetStatus
    );

    // Проверка фильмов (статус released)
    const filmMatch = targetStatus === 'released' &&
                    data.films.some(film => film.watched_date?.length > 0);

    return seasonMatch || filmMatch;
}

// Подсветка совпадений и проверка наличия matches
function highlightMatches(animeEl, data, filter) {
    let foundMatch = false;

    // Очистка предыдущей подсветки
    animeEl.querySelectorAll('.search-highlight').forEach(el => {
        el.outerHTML = el.innerHTML;
    });

    // Проверка основных заголовков
    const titleEl = animeEl.querySelector('.title');
    if (matchingValues(data.title, filter)) {
        titleEl.innerHTML = highlightMatch(data.title, filter);
        foundMatch = true;
    }

    const origTitleEl = animeEl.querySelector('.original-title');
    if (!foundMatch && origTitleEl && matchingValues(data.original_title, filter)) {
        origTitleEl.innerHTML = highlightMatch(data.original_title, filter);
        foundMatch = true;
    }

    // Поиск в сезонах
    if (!foundMatch) {
        const seasonBlocks = animeEl.querySelectorAll('.season > div');
        data.seasons.forEach((season, idx) => {
            if (!foundMatch && seasonBlocks[idx]) {
                foundMatch = checkSeasonMatches(seasonBlocks[idx], season, filter);
            }
        });
    }

    // Поиск в фильмах
    if (!foundMatch) {
        const filmBlocks = animeEl.querySelectorAll('.film-entry');
        data.films.forEach((film, idx) => {
            if (!foundMatch && filmBlocks[idx]) {
                foundMatch = checkFilmMatches(filmBlocks[idx], film, filter);
            }
        });
    }

    return foundMatch;
}

// Проверка совпадений в сезоне
function checkSeasonMatches(seasonEl, seasonData, filter) {
    // Элементы сезона
    const dateEl = seasonEl.querySelector('p');
    const trackEls = seasonEl.querySelectorAll('.track-list a');

    // Проверка полей
    const fields = [
        seasonData.announcement_date,
        seasonData.season_name,
        seasonData.watched_date
    ];

    if (fields.some(field => matchingValues(field, filter))) {
        dateEl.innerHTML = highlightMatch(dateEl.textContent, filter);
        return true;
    }

    // Проверка треков
    for (let i = 0; i < seasonData.tracks.length; i++) {
        if (matchingValues(seasonData.tracks[i].track_name, filter) && trackEls[i]) {
            trackEls[i].innerHTML = highlightMatch(trackEls[i].textContent, filter);
            return true;
        }
    }

    return false;
}

// Проверка совпадений в фильме
function checkFilmMatches(filmEl, filmData, filter) {
    const fields = [
        filmData.title,
        filmData.watched_date
    ];

    if (fields.some(field => matchingValues(field, filter))) {
        filmEl.querySelector('p').innerHTML = highlightMatch(filmEl.textContent, filter);
        return true;
    }
    return false;
}

// Вспомогательные функции (без изменений)
function matchingValues(text, filter) {
    if (text === null || text === undefined) return false;

    // Преобразование в строку для нестроковых значений
    const textString = typeof text === 'string' ? text : String(text);

    return textString.toLowerCase().includes(filter);
}

function highlightMatch(text, filter) {
    const regex = new RegExp(`(${filter})`, 'gi');
    return text.replace(regex, '<span class="search-highlight">$1</span>');
}

document.addEventListener('DOMContentLoaded', () => {
    const container = document.getElementById('characterList');
    const counter = document.getElementById('selectedCharacterCount');

    function updateCharacterCount() {
        const characterElements = container.querySelectorAll('[data-char-id]');
        counter.textContent = `Выбрано персонажей: ${characterElements.length}`;

        counter.classList.add('highlight-count');
        setTimeout(() => counter.classList.remove('highlight-count'), 400);
    }

    const observer = new MutationObserver(() => {
        updateCharacterCount();
    });

    observer.observe(container, { childList: true, subtree: false });

    updateCharacterCount(); // Инициализация при загрузке
});
