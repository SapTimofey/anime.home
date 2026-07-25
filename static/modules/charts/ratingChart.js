import { drawBarChart } from "./drawChart.js";
import { initSegSlider } from "../utils.js";
import { setDataTooltip, setDataTooltipHeader } from "./tooltipUtils.js";

let ratingDiagram;
let anime_library;
const ratings = Array.from({ length: 10 }, (_, i) => i + 1);
const values = new Array(ratings.length).fill(0);
const labels = ratings.map(rating => rating.toString());
let currentDataTooltip = new Array(ratings.length).fill(null).map(() => new Set());
let currentDataTooltipHeader = new Array(ratings.length).fill(null).map(() => ({ summary: '' }));
const globalDataTooltip = '( X / S ) * 100%\nX - Количество аниме с выбранной оценкой\nS - Общее количество аниме';

const types = {
    all: 'Все',
    TV: 'TV сериалы',
    Film: 'Фильмы',
    ONA: 'ONA',
    OVA: 'OVA',
    Special: 'Спецвыпуски'
};

export function initRatingChart(anime_library_link) {
    anime_library = anime_library_link;

    const switchTypeData = document.getElementById('switchTypeData');

    document.getElementById('switchTypeAll').addEventListener('change', () => {
        createBarChartForRating('all');
    });
    document.getElementById('switchTypeTV').addEventListener('change', () => {
        createBarChartForRating('TV');
    });
    document.getElementById('switchTypeFilms').addEventListener('change', () => {
        createBarChartForRating('Film');
    });
    document.getElementById('switchTypeONA').addEventListener('change', () => {
        createBarChartForRating('ONA');
    });
    document.getElementById('switchTypeOVA').addEventListener('change', () => {
        createBarChartForRating('OVA');
    });
    document.getElementById('switchTypeSpecial').addEventListener('change', () => {
        createBarChartForRating('Special');
    });

    initSegSlider(switchTypeData);
}

function calculateValues(type = 'all') {
    const ratingStats = anime_library.getRatingStatistics(type);
    values.forEach((_, i) => { values[i] = ratingStats.values[i]; });

    currentDataTooltip = ratingStats.items.map(titles => {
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

    currentDataTooltipHeader = ratingStats.headers.map(header => {
        return {
            summary: header.summary
        };
    });
}

export function createBarChartForRating(type = 'all') {
    calculateValues(type);

    const ratingDiagramInfo = document.getElementById('ratingDiagramInfo');
    const ratingDiagramInfoHeader = document.getElementById('ratingDiagramInfoHeader');

    ratingDiagramInfoHeader.innerHTML = `<h2 class="tooltip-helper-text">Нажмите на столбец, чтобы узнать подробности</h2>`;
    ratingDiagramInfo.innerHTML = '';


    if (ratingDiagram) ratingDiagram.destroy();

    const ctx = document.getElementById('ratingDiagram').getContext('2d');
    const data = [
        {
            label: labels,
            datasetLabel: types[type],
            data: values
        },
    ]
    setDataTooltip(currentDataTooltip);
    setDataTooltipHeader(currentDataTooltipHeader, globalDataTooltip);
    ratingDiagram = drawBarChart(ctx, data, ratingDiagramInfo, ratingDiagramInfoHeader);
}
