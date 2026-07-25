let addedSortIndexMap = new Map();

function isStartDirectionSelected() {
    return Boolean(document.getElementById('radio-6')?.checked);
}

function setSequentialIndexes(animeListItems, startsFromFirst = false) {
    const total = animeListItems.length;
    animeListItems.forEach((item, index) => {
        const indexElement = item.querySelector('.series-index');
        if (!indexElement) return;

        const displayedIndex = startsFromFirst ? index + 1 : total - index;
        indexElement.textContent = `#${displayedIndex}`;
    });
}

function setWatchedIndexes(animeListItems, startsFromFirst = false) {
    const watchedTotal = animeListItems.reduce((count, item) => {
        const hasWatchedIndex = item.dataset.hasWatchedIndex === '1';
        return hasWatchedIndex ? count + 1 : count;
    }, 0);

    let watchedCounter = startsFromFirst ? 1 : watchedTotal;

    animeListItems.forEach((item) => {
        const indexElement = item.querySelector('.series-index');
        if (!indexElement) return;

        const hasWatchedIndex = item.dataset.hasWatchedIndex === '1';
        if (!hasWatchedIndex) {
            indexElement.textContent = '#-';
            return;
        }

        indexElement.textContent = `#${watchedCounter}`;
        watchedCounter += startsFromFirst ? 1 : -1;
    });
}

function saveAddedSortIndexMap(animeListItems, startsFromFirst = false) {
    const total = animeListItems.length;
    addedSortIndexMap = new Map();
    animeListItems.forEach((item, index) => {
        const animeId = Number(item.getAttribute('animeId'));
        if (Number.isFinite(animeId)) {
            const displayedIndex = startsFromFirst ? index + 1 : total - index;
            addedSortIndexMap.set(animeId, displayedIndex);
        }
    });
}

function ensureAddedSortIndexMap(animeListItems) {
    if (addedSortIndexMap.size > 0) return;
    saveAddedSortIndexMap(animeListItems);
}

function setAddedSortIndexes(animeListItems) {
    ensureAddedSortIndexMap(animeListItems);
    const total = animeListItems.length;

    animeListItems.forEach((item, index) => {
        const animeId = Number(item.getAttribute('animeId'));
        const mappedIndex = addedSortIndexMap.get(animeId);
        const indexElement = item.querySelector('.series-index');
        if (!indexElement) return;

        indexElement.textContent = Number.isFinite(mappedIndex) ? `#${mappedIndex}` : `#${total - index}`;
    });
}

function getSelectedSortMode() {
    if (document.getElementById('radio-0')?.checked) return 'watched';
    if (document.getElementById('radio-1')?.checked) return 'added';
    return 'other';
}

function updateDisplayedIndexes(animeListItems, indexMode = 'added') {
    const startsFromFirst = isStartDirectionSelected();

    if (indexMode === 'added') {
        setSequentialIndexes(animeListItems, startsFromFirst);
        saveAddedSortIndexMap(animeListItems, startsFromFirst);
        return;
    }

    if (indexMode === 'watched') {
        setWatchedIndexes(animeListItems, startsFromFirst);
        return;
    }

    setAddedSortIndexes(animeListItems);
}

function applyItemsOrder(animeList, animeListItems, indexMode = 'added', options = {}) {
    const { preserveIndexes = false } = options;

    animeList.innerHTML = '';
    const fragment = document.createDocumentFragment();
    animeListItems.forEach((item) => {
        fragment.appendChild(item);
    });
    animeList.appendChild(fragment);

    if (!preserveIndexes) {
        updateDisplayedIndexes(animeListItems, indexMode);
    }
}

export function reverseAnimeList() {
    const animeList = document.getElementById('animeList');
    let animeListItems = animeList.children;
    animeListItems = Array.from(animeListItems).reverse();

    const currentSortMode = getSelectedSortMode();
    const indexMode = currentSortMode === 'watched' ? 'watched' : currentSortMode === 'added' ? 'added' : 'other';
    const shouldPreserveIndexes = currentSortMode === 'watched' || currentSortMode === 'added';

    applyItemsOrder(animeList, animeListItems, indexMode, { preserveIndexes: shouldPreserveIndexes });
}

export function sortByAddedIndex(anime_library) {
    const animeList = document.getElementById('animeList');
    let animeListItems = animeList.children;
    animeListItems = Array.from(animeListItems).sort((a, b) => {
        const idA = Number(a.getAttribute('animeId'));
        const idB = Number(b.getAttribute('animeId'));

        const animeA = anime_library.getById(idA);
        const animeB = anime_library.getById(idB);
        const addedIndexA = Number(animeA?.added_index);
        const addedIndexB = Number(animeB?.added_index);

        return (Number.isFinite(addedIndexA) ? addedIndexA : 0) - (Number.isFinite(addedIndexB) ? addedIndexB : 0);
    });

    const reverseRadioButton = document.getElementById('radio-6');
    if (!reverseRadioButton.checked) animeListItems = animeListItems.reverse();

    applyItemsOrder(animeList, animeListItems, 'added');
}

export function sortByWatchedIndex(anime_library) {
    const animeList = document.getElementById('animeList');
    let animeListItems = animeList.children;

    Array.from(animeListItems).forEach((item) => {
        const animeId = Number(item.getAttribute('animeId'));
        const anime = anime_library.getById(animeId);
        const watchedIndex = anime?.watched_index;
        const hasWatchedIndex =
            typeof watchedIndex === 'string'
                ? watchedIndex.trim().length > 0
                : watchedIndex !== null && watchedIndex !== undefined;
        item.dataset.hasWatchedIndex = hasWatchedIndex ? '1' : '0';
    });

    animeListItems = Array.from(animeListItems).sort((a, b) => {
        const idA = Number(a.getAttribute('animeId'));
        const idB = Number(b.getAttribute('animeId'));

        const animeA = anime_library.getById(idA);
        const animeB = anime_library.getById(idB);

        const watchedIndexA = Number(animeA?.watched_index);
        const watchedIndexB = Number(animeB?.watched_index);

        const normalizedA = Number.isFinite(watchedIndexA) ? watchedIndexA : -1;
        const normalizedB = Number.isFinite(watchedIndexB) ? watchedIndexB : -1;

        return normalizedA - normalizedB;
    });

    const reverseRadioButton = document.getElementById('radio-6');
    if (!reverseRadioButton.checked) animeListItems = animeListItems.reverse();

    applyItemsOrder(animeList, animeListItems, 'watched');
}

export function sortByAnimeTitle(anime_library) {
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
    applyItemsOrder(animeList, animeListItems, 'other');
}

export function sortByAnimeRating(anime_library) {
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
    applyItemsOrder(animeList, animeListItems, 'other');
}

export function sortByAnimeSeriesCount(anime_library) {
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
    applyItemsOrder(animeList, animeListItems, 'other');
}
