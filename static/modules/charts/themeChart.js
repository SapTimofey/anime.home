import { themes, featureAvailability, warningHTML } from '../constants.js';
import { drawBarChart } from './drawChart.js';
import { setDataTooltip, setDataTooltipHeader } from './tooltipUtils.js';
import { initSegSlider } from '../utils.js';

const SCROLL_STEP = 1;
const VISIBLE_BARS = 8;
let themeBarChart;
let isShowAllMode = false;
const globalDataTooltip = '( X / S ) * 100%\nX - Количество аниме с выбранной темой\nS - Общее количество аниме';

export function initThemeChart() {
    const themesSegmentedChart = document.getElementById('themesSegmentedChart');
    const switchViewMode = document.getElementById('switchViewMode');

    if (!themesSegmentedChart || !switchViewMode) {
        return;
    }

    if (!featureAvailability.themes) {
        themesSegmentedChart.classList.add('hidden');
        switchViewMode.classList.add('hidden');
        return;
    }

    const setActiveThemeSegment = segmentIndex => {
        const radios = themesSegmentedChart.querySelectorAll('input[type="radio"]');
        const slider = themesSegmentedChart.querySelector('.slider');

        if (!radios.length) return;
        const safeIndex = Math.max(0, Math.min(segmentIndex, radios.length - 1));

        radios[safeIndex].checked = true;

        if (slider) {
            slider.style.transform = `translateX(calc(${safeIndex * 100}% + ${safeIndex * 4}px))`;
        }
    };

    for (let i = 0; i < Object.keys(themes).length / VISIBLE_BARS; i++) {
        const segment = document.createElement('input');
        segment.type = 'radio';
        segment.name = 'themesSegmented';
        segment.id = `themesSegment${i}`;
        if (i === 0) segment.checked = true;

        segment.addEventListener('change', () => {
            if (!themeBarChart) return;
            themeBarChart.options.scales.x.min = i * VISIBLE_BARS;
            themeBarChart.options.scales.x.max = Math.min(Object.keys(themes).length - 1, (i + 1) * VISIBLE_BARS - 1);
            themeBarChart._lastXMax = themeBarChart.options.scales.x.max;
            themeBarChart._lastXMin = themeBarChart.options.scales.x.min;
            themeBarChart.update();
        });

        const label = document.createElement('label');
        label.htmlFor = `themesSegment${i}`;
        label.textContent = `${i * VISIBLE_BARS + 1} - ${Math.min((i + 1) * VISIBLE_BARS, Object.keys(themes).length)}`;

        themesSegmentedChart.appendChild(segment);
        themesSegmentedChart.appendChild(label);
    }

    initSegSlider(themesSegmentedChart);

    document.getElementById('themeDiagram').addEventListener('wheel', event => {
        if (!themeBarChart) return;
        event.preventDefault();

        const lastIndex = Object.keys(themes).length - 1;
        const lastSegmentStart = Math.floor(lastIndex / VISIBLE_BARS) * VISIBLE_BARS;

        if (event.deltaY < 0 && !isShowAllMode) {
            // Прокрутка влево (к началу)
            themeBarChart.options.scales.x.min = Math.max(0, themeBarChart.options.scales.x.min - SCROLL_STEP);
        } else if (!isShowAllMode) {
            // Прокрутка вправо (к концу)
            themeBarChart.options.scales.x.min = Math.min(lastSegmentStart, themeBarChart.options.scales.x.min + SCROLL_STEP);
        }

        if (!isShowAllMode) {
            themeBarChart.options.scales.x.max = Math.min(lastIndex, themeBarChart.options.scales.x.min + VISIBLE_BARS - 1);
        }

        if (!isShowAllMode) {
            themeBarChart._lastXMin = themeBarChart.options.scales.x.min;
            themeBarChart._lastXMax = themeBarChart.options.scales.x.max;

            const segmentIndex = Math.floor(themeBarChart.options.scales.x.min / VISIBLE_BARS);
            setActiveThemeSegment(segmentIndex);
        }
        themeBarChart.update();
    });

    initSegSlider(switchViewMode);

    document.getElementById('switchModeAll').addEventListener('change', () => {
        if (!themeBarChart) return;
        document.getElementById('themesSegmentedChart').classList.toggle('hidden', true);
        themeBarChart.options.scales.x.min = 0;
        themeBarChart.options.scales.x.max = Object.keys(themes).length - 1;
        themeBarChart.options.scales.x.ticks.display = false;
        themeBarChart.data.datasets[0].barThickness = 10;
        isShowAllMode = true;
        themeBarChart.update();
    });
    document.getElementById('switchModeSegments').addEventListener('change', () => {
        if (!themeBarChart) return;
        document.getElementById('themesSegmentedChart').classList.toggle('hidden', false);
        themeBarChart.options.scales.x.min = themeBarChart._lastXMin;
        themeBarChart.options.scales.x.max = themeBarChart._lastXMax;
        themeBarChart.options.scales.x.ticks.display = true;
        themeBarChart.data.datasets[0].barThickness = 20;
        isShowAllMode = false;
        const segmentIndex = Math.floor(themeBarChart.options.scales.x.min / VISIBLE_BARS);
        setActiveThemeSegment(segmentIndex);
        themeBarChart.update();
    });
}

export function createThemeBarChart(anime_library) {
    const themeLabels = Object.values(themes);
    const themeDiagramInfo = document.getElementById('themeDiagramInfo');
    const themeDiagramInfoHeader = document.getElementById('themeDiagramInfoHeader');

    if (!featureAvailability.themes || themeLabels.length === 0) {
        if (themeBarChart) {
            themeBarChart.destroy();
            themeBarChart = null;
        }

        themeDiagramInfoHeader.innerHTML = '<h2 class="tooltip-helper-text">Данные тем недоступны</h2>';
        themeDiagramInfo.innerHTML = warningHTML(
            'Таблицы тем отсутствуют в базе. Фильтрация и график тем временно отключены.'
        );
        return;
    }

    themeDiagramInfoHeader.innerHTML = `<h2 class="tooltip-helper-text">Нажмите на столбец, чтобы узнать подробности</h2>`;
    themeDiagramInfo.innerHTML = '';

    const themesSegment = document.getElementById('themesSegment0');
    if (themesSegment && !themesSegment.checked) {
        themesSegment.click();
    }

    const themeStats = anime_library.getThemeStatistics(Object.keys(themes));
    const currentDataTooltip = themeStats.items.map(titles => {
        let tooltipHTML = '';
        titles.forEach(title => {
            tooltipHTML += `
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
        return tooltipHTML;
    });

    if (themeBarChart) themeBarChart.destroy();

    const ctx = document.getElementById('themeDiagram').getContext('2d');

    const data = [
        {
            label: themeLabels,
            datasetLabel: 'Количество аниме с темой',
            data: themeStats.values
        },
    ]
    setDataTooltip(currentDataTooltip);
    setDataTooltipHeader(themeStats.headers, globalDataTooltip);
    themeBarChart = drawBarChart(ctx, data, themeDiagramInfo, themeDiagramInfoHeader, VISIBLE_BARS - 1);
    themeBarChart._lastXMin = 0;
    themeBarChart._lastXMax = VISIBLE_BARS - 1;
}
