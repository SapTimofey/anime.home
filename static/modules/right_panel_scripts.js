const toggleGenreButton = document.getElementById('toggleGenreButton');
const toggleThemeButton = document.getElementById('toggleThemeButton');
const genreContainer = document.getElementById('genreFilterContainer');
const themeContainer = document.getElementById('themeFilterContainer');

// Инициализация высоты контейнера
genreContainer.style.height = `${genreContainer.scrollHeight}px`;
themeContainer.style.height = `${themeContainer.scrollHeight}px`;

function handleToggle(button, container) {
    // Если блок свернут (имеет класс hidden)
    if (container.classList.contains('hidden')) {
        // Разворачиваем блок
        container.classList.remove('hidden');
        // Устанавливаем высоту автоматически, чтобы применить анимацию
        container.style.height = `${container.scrollHeight}px`;
        button.textContent = 'Свернуть';
    } else {
        // Анимируем сворачивание
        container.style.height = `${container.scrollHeight}px`;
        // Добавляем асинхронность, чтобы анимация отработала корректно
        requestAnimationFrame(() => {
            container.style.height = '0';
        });
        container.classList.add('hidden');
        button.textContent = 'Развернуть';
    }
}

// Добавляем обработчик события
toggleGenreButton.addEventListener('click', () => handleToggle(toggleGenreButton, genreContainer));
toggleThemeButton.addEventListener('click', () => handleToggle(toggleThemeButton, themeContainer));

// Сбрасываем высоту после завершения анимации
genreContainer.addEventListener('transitionend', () => {
    if (!genreContainer.classList.contains('hidden')) {
        genreContainer.style.height = 'auto'; // Устанавливаем авторазмер после анимации
    }
});

themeContainer.addEventListener('transitionend', () => {
    if (!themeContainer.classList.contains('hidden')) {
        themeContainer.style.height = 'auto'; // Устанавливаем авторазмер после анимации
    }
});

