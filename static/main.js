import { loadAnime } from './modules/loadAnime.js';
import { fillGenresAndThemes } from './modules/filters.js';
import { checkScreenWidth } from './modules/ui.js';
import { initUploadPreview } from './modules/upload.js';
import { initRatingStars } from './modules/stars.js';
import { createBarChartForUpcomingAnime } from './modules/charts/upcomingChart.js';
import { createBarChartForWatchedAnime } from './modules/charts/watchedChart.js';

document.addEventListener('DOMContentLoaded', () => {
    loadAnime(); // Загрузка и отрисовка аниме
    fillGenresAndThemes(); // Генерация фильтров
    checkScreenWidth(); // Начальная адаптация под ширину экрана
    initUploadPreview(); // Обработчик загрузки постеров
    initRatingStars(); // Логика клика по звёздам

    // Установить активную вкладку по умолчанию
    const defaultTab = document.querySelector('.tab-links');
    if (defaultTab) defaultTab.click();

    // Установка текущих значений в селектах
    const now = new Date();
    const currentMonth = (now.getMonth() + 1).toString().padStart(2, '0');
    const currentYear = now.getFullYear();

    const selectedMonth = document.getElementById('month-select');
    const selectedYear = document.getElementById('year-select');

    if (selectedMonth && selectedYear) {
        selectedMonth.value = currentMonth;
        selectedYear.value = currentYear;
    }

    const upcomingMonthInput = document.getElementById('upcomingAnimeDiagramContainer')?.querySelector('input[type="month"]');
    if (upcomingMonthInput) {
        upcomingMonthInput.value = now.toISOString().slice(0, 7);
        upcomingMonthInput.addEventListener('change', createBarChartForUpcomingAnime);
    }

    const watchedChart = document.getElementById('watchedAnimeDiagram');
    if (watchedChart) {
        watchedChart.addEventListener('wheel', (event) => {
            event.preventDefault();
            handleScrollDateChange(event); // логика прокрутки в отдельном модуле
            createBarChartForWatchedAnime();
        });
    }
});
