import { genres, featureAvailability, warningHTML } from '../constants.js';
import { drawBarChart } from './drawChart.js';
import { setDataTooltip, setDataTooltipHeader } from './tooltipUtils.js';

let genreBarChart;
const globalDataTooltip = '( X / S ) * 100%\nX - Количество аниме с выбранным жанром\nS - Общее количество аниме';

export function createGenreBarChart(anime_library) {
    const genreLabels = Object.values(genres);
    const genreDiagramInfo = document.getElementById('genreDiagramInfo');
    const genreDiagramInfoHeader = document.getElementById('genreDiagramInfoHeader');

    if (!featureAvailability.genres || genreLabels.length === 0) {
        if (genreBarChart) {
            genreBarChart.destroy();
            genreBarChart = null;
        }

        genreDiagramInfoHeader.innerHTML = '<h2 class="tooltip-helper-text">Данные жанров недоступны</h2>';
        genreDiagramInfo.innerHTML = warningHTML(
            'Таблицы жанров отсутствуют в базе. Фильтрация и график жанров временно отключены.'
        );
        return;
    }

    genreDiagramInfoHeader.innerHTML = `<h2 class="tooltip-helper-text">Нажмите на столбец, чтобы узнать подробности</h2>`;
    genreDiagramInfo.innerHTML = '';

    const genreStats = anime_library.getGenreStatistics(Object.keys(genres));

    const currentDataTooltip = genreStats.items.map(titles => {
        let titlesHTML = '';
        titles.forEach(title => {
            titlesHTML += `
                <div class="tooltip-entry block-section">
                    <div class="tooltip-row d-flex items-center">
                        <span class="tooltip-label text-two-lines" data-tooltip="${title}">${title}</span>
                        <svg class="tooltip-icon" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M13.5 10.5L21 3" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                            <path d="M16 3L21 3L21 8" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                            <path d="M21 14V19C21 20.1046 20.1046 21 19 21H12H5C3.89543 21 3 20.1046 3 19V5C3 3.89543 3.89543 3 5 3H10" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                    </div>
                </div>
            `;
        });
        return titlesHTML;
    });

    if (genreBarChart) genreBarChart.destroy();

    const ctx = document.getElementById('genreDiagram').getContext('2d');

    const data = [
        {
            label: genreLabels,
            datasetLabel: 'Количество аниме с жанром',
            data: genreStats.values
        },
    ]
    setDataTooltip(currentDataTooltip);
    setDataTooltipHeader(genreStats.headers, globalDataTooltip);
    genreBarChart = drawBarChart(ctx, data, genreDiagramInfo, genreDiagramInfoHeader);
}
