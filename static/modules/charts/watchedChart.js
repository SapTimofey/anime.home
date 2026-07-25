import { setDataTooltip, setDataTooltipHeader, setTooltipTypes } from "./tooltipUtils.js";
import { drawBarChart, drawLineChart } from "./drawChart.js";
import { CustomSelect } from "../customSelector.js";
import { initSegSlider } from '../utils.js';

const labelsMonth = [
    'Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь',
    'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'
];

let anime_library;
let watchedAnimeDiagram;
let monthSelector;
let yearSelector;
let compareAnimeDiagram;
let compareYearSelector;
let compareMonthSelector;

export function initSelectorsForWatchedAnime(anime_library_link) {
    anime_library = anime_library_link;

    const currentMonth = (new Date().getMonth() + 1).toString().padStart(2, '0');

    // Инициализация кастомного селектора для месяца
    const monthSelectorContainer = document.getElementById('watchedAnimeMonthSelector');
    monthSelector = new CustomSelect(monthSelectorContainer);
    monthSelector.setValue(currentMonth);

    monthSelectorContainer.querySelector('input').addEventListener('valueChange', () => {
        createBarChartForWatchedAnime();
    });

    // Инициализация кастомного селектора для года
    const yearSelectorContainer = document.getElementById('watchedAnimeYearSelector');
    yearSelector = new CustomSelect(yearSelectorContainer);
    yearSelector.setValue(new Date().getFullYear().toString());

    yearSelectorContainer.querySelector('input').addEventListener('valueChange', () => {
        createBarChartForWatchedAnime();
    });

    // Инициализация кастомного селектора для года (сравнения)
    const compareYearSelectorContainer = document.getElementById('comparisonYearSelector');
    compareYearSelector = new CustomSelect(compareYearSelectorContainer);
    compareYearSelector.setValue(new Date().getFullYear().toString());

    // Инициализация кастомного селектора для месяца (сравнения)
    const compareMonthSelectorContainer = document.getElementById('comparisonMonthSelector');
    compareMonthSelector = new CustomSelect(compareMonthSelectorContainer);
    compareMonthSelector.setValue('');

    compareYearSelectorContainer.querySelector('input').addEventListener('valueChange', () => {
        createLineChartForWatchedAnime();
    });

    compareMonthSelectorContainer.querySelector('input').addEventListener('valueChange', () => {
        createLineChartForWatchedAnime();
    });

    // Обработчик прокрутки для диаграммы
    const watchedDiagram = document.getElementById('watchedAnimeDiagram');
    if (watchedDiagram) {
        watchedDiagram.addEventListener('wheel', (event) => handleDiagramScroll(event));
    }

    initSegSlider(document.getElementById('switchStatisticsMode'));
    document.getElementById('switchModeStatistics').addEventListener('change', () => {
        document.getElementById('statisticsPage').classList.toggle('hidden', false);
        document.getElementById('statisticsPageTooltip').classList.toggle('hidden', false);
        document.getElementById('comparisonPage').classList.toggle('hidden', true);
        document.getElementById('comparisonPageTooltip').classList.toggle('hidden', true);
        createBarChartForWatchedAnime();
    });
    document.getElementById('switchModeCompare').addEventListener('change', () => {
        document.getElementById('statisticsPage').classList.toggle('hidden', true);
        document.getElementById('statisticsPageTooltip').classList.toggle('hidden', true);
        document.getElementById('comparisonPage').classList.toggle('hidden', false);
        document.getElementById('comparisonPageTooltip').classList.toggle('hidden', false);
        createLineChartForWatchedAnime();
    });
}

function handleDiagramScroll(event) {
    event.preventDefault();
    
    if (!monthSelector || !yearSelector) return;

    const selectedIndex = monthSelector.getSelectedIndex();
    const optionsLength = monthSelector.getOptionsLength() - 1;

    if (event.deltaY < 0) { // Прокрутка вверх
        if (selectedIndex < optionsLength) {
            monthSelector.setNextValue();
        } else if (yearSelector.getSelectedIndex() > 0) {
            yearSelector.setPreviousValue();
            monthSelector.setValueByIndex(0);
        }
    } else { // Прокрутка вниз
        if (selectedIndex > 0) {
            monthSelector.setPreviousValue();
        } else if (yearSelector.getSelectedIndex() < yearSelector.getOptionsLength() - 1) {
            yearSelector.setNextValue();
            monthSelector.setValueByIndex(optionsLength);
        }
    }
    
    // Вызываем функцию обновления диаграммы
    createBarChartForWatchedAnime();
}

export function createBarChartForWatchedAnime() {
    setTooltipTypes(['Серий', 'Фильмов']);

    const selectedMonth = monthSelector.getValue();
    const selectedYear = yearSelector.getValue();

    const resultsOfTheYearContainer = document.getElementById('resultsOfTheYearContainer');
    const watchedAnimeDiagramInfo = document.getElementById('watchedAnimeDiagramInfo');
    const watchedAnimeDiagramInfoHeader = document.getElementById('watchedAnimeDiagramInfoHeader');

    watchedAnimeDiagramInfoHeader.innerHTML = `<h2 class="tooltip-helper-text">Нажмите на столбец, чтобы узнать подробности</h2>`;
    resultsOfTheYearContainer.innerHTML = `<h2 class="tooltip-helper-text">Выберите вариант “Весь год”, чтобы увидеть сводку за год</h2>`;
    watchedAnimeDiagramInfo.innerText = '';

    if (selectedMonth === '' && selectedYear === '') return;
    const watchedStats = anime_library.getWatchedStatistics(selectedYear, selectedMonth);
    const currentDataTooltip = watchedStats.tooltipEntries.map(entries => entries.map(entry => {
        const seasonHTML = entry.seasons.map(season => `
            <div class="block-section__content block-accent">
                <p>
                    ${season.seasonNumber} ${season.seasonName || ''}
                    - эп. ${season.from}-${season.to} (${season.episodes} серий)
                </p>
                ${season.repeatIndex !== 0 ? `
                    <div class="meta">
                        <span class="rewatch-count">${season.repeatIndex}-й повтор</span>
                    </div>
                ` : ''}
            </div>
        `).join('');
        const filmHTML = entry.films.map(film => `
            <div class="block-section__content block-accent">
                <p>Фильм${film.title ? ` "${film.title}"` : ''}</p>
                ${film.repeatIndex !== 0 ? `
                    <div class="meta">
                        <span class="rewatch-count">${film.repeatIndex}-й повтор</span>
                    </div>
                ` : ''}
            </div>
        `).join('');

        return `
            <div class="tooltip-entry block-section stack-xs">
                <h3 class="block-section__title">
                    <span class="text-two-lines" data-tooltip="${entry.title}">${entry.title}</span>
                </h3>
                ${seasonHTML}
                ${filmHTML}
            </div>
        `;
    }).join(''));

    if (watchedStats.totals) {
        resultsOfTheYearContainer.innerHTML = `
            <h1 class="statistics-section__title">За ${selectedYear} год</h1>
            <div class="statistics-section">
                <div class="block-accent">
                    <div class="stat-card">
                        <h3 class="stat-card__title">Количество аниме</h3>
                        <span class="stat-value">${watchedStats.totals.animeCount}</span>
                    </div>
                </div>
                <div class="block-accent">
                    <div class="stat-card">
                        <h3 class="stat-card__title">Количество серий</h3>
                        <span class="stat-value">${watchedStats.totals.seriesCount}</span>
                    </div>
                </div>
                <div class="block-accent">
                    <div class="stat-card">
                        <h3 class="stat-card__title">Количество фильмов</h3>
                        <span class="stat-value">${watchedStats.totals.filmsCount}</span>
                    </div>
                </div>
                <div class="block-accent">
                    <div class="stat-card">
                        <h3 class="stat-card__title">Время просмотра</h3>
                        <span class="stat-value">${watchedStats.totals.time}</span>
                    </div>
                </div>
            </div>
        `;
    }

    if (watchedAnimeDiagram) watchedAnimeDiagram.destroy();

    const ctx = document.getElementById('watchedAnimeDiagram').getContext('2d');

    const data = [
        {
            label: selectedMonth ? watchedStats.displayLabels : labelsMonth,
            datasetLabel: selectedMonth ? 'Количество серий за день' : 'Количество серий за месяц',
            data: watchedStats.dataSeries
        },
        {
            datasetLabel: selectedMonth ? 'Количество фильмов за день' : 'Количество фильмов за месяц',
            data: watchedStats.dataFilms
        }
    ];

    setDataTooltip(currentDataTooltip);
    setDataTooltipHeader(watchedStats.tooltipHeaders);
    watchedAnimeDiagram = drawBarChart(ctx, data, watchedAnimeDiagramInfo, watchedAnimeDiagramInfoHeader);
}

function createLineChartForWatchedAnime() {
    const selectedYear = compareYearSelector.getValue();
    const selectedMonth = compareMonthSelector?.getValue() ?? '';

    const previousYear = (Number(selectedYear) - 1).toString();

    // Period B depends on mode:
    // - Whole year: previous year
    // - Selected month: previous month (Jan -> Dec of previous year)
    const periodBYear = selectedMonth
        ? (selectedMonth === '01' ? previousYear : selectedYear)
        : previousYear;
    const periodBMonth = selectedMonth
        ? (selectedMonth === '01'
            ? '12'
            : String(Number(selectedMonth) - 1).padStart(2, '0'))
        : '';
    
    let legendA = "Количество серий и фильмов за ";
    let legendB = "Количество серий и фильмов за ";
    const periodALabel = selectedMonth
        ? `${labelsMonth[Number(selectedMonth) - 1]} ${selectedYear}`
        : selectedYear;
    const periodBLabel = selectedMonth
        ? `${labelsMonth[Number(periodBMonth) - 1]} ${periodBYear}`
        : previousYear;
    
    legendA += periodALabel;
    legendB += periodBLabel;

    const comparisonPageTooltip = document.getElementById('comparisonPageTooltip');
    const scenarioPhrases = document.getElementById('scenarioPhrases');

    if (!selectedYear) return;

    // В режиме сравнения 2 датасета: период A / период B
    setTooltipTypes([periodALabel, periodBLabel]);

    const compareStats = anime_library.getWatchComparisonStatistics(selectedYear, selectedMonth);
    const labels = selectedMonth ? [] : labelsMonth;
    const pointsCount = compareStats.pointsCount;

    function formatTimeMinutes(minutes) {
        const hours = Math.floor(minutes / 60);
        const mins = minutes % 60;
        return `${hours} ч ${mins} мин`;
    }

    function formatSignedNumber(value) {
        if (value > 0) return `+${value}`;
        return `${value}`;
    }

    function formatSignedTimeMinutes(minutes) {
        const sign = minutes > 0 ? '+' : minutes < 0 ? '-' : '';
        const abs = Math.abs(minutes);
        return `${sign}${formatTimeMinutes(abs)}`;
    }

    function getDiffMeta(current, previous) {
        const diff = current - previous;
        const diffClass = diff > 0 ? 'up' : diff < 0 ? 'down' : 'same';
        const arrow = diff > 0 ? '▲' : diff < 0 ? '▼' : '•';

        let percent;
        if (previous === 0) {
            percent = current === 0 ? '0%' : 'новое';
        } else {
            percent = `${((diff / previous) * 100).toFixed(1)}%`;
        }

        return { diff, diffClass, arrow, percent };
    }

    function pickPhrase(variants, seed) {
        if (!variants.length) return '';
        return variants[Math.abs(seed) % variants.length];
    }

    function safePercentDiff(current, previous) {
        if (previous === 0) return current === 0 ? 0 : Number.POSITIVE_INFINITY;
        return ((current - previous) / previous) * 100;
    }

    function getScenarioPhrases(metricsA, metricsB, periodDays, seed = 0) {
        const phrases = [];

        const totalA = metricsA.episodes + metricsA.films;
        const totalB = metricsB.episodes + metricsB.films;
        const totalDiffPercent = safePercentDiff(totalA, totalB);
        const timeDiffPercent = safePercentDiff(metricsA.timeMinutes, metricsB.timeMinutes);

        if (totalDiffPercent >= 100) {
            phrases.push(pickPhrase([
                'Резкий скачок активности по сравнению с прошлым периодом',
                'Активность выросла в несколько раз',
                'Период с аномально высокой вовлеченностью',
                'Один из самых продуктивных периодов'
            ], seed + 11));
        } else if (totalDiffPercent >= 30) {
            phrases.push(pickPhrase([
                'Значительное увеличение просмотров',
                'Существенный прирост по всем показателям',
                'Общая динамика положительная',
                'Активность заметно ускорилась'
            ], seed + 13));
        } else if (totalDiffPercent <= -40) {
            phrases.push(pickPhrase([
                'Заметное снижение активности',
                'Просмотры сократились по сравнению с прошлым периодом',
                'Снижение вовлеченности',
                'В этот период темп заметно просел'
            ], seed + 17));
        } else if (totalDiffPercent <= -15) {
            phrases.push(pickPhrase([
                'Более спокойный период',
                'Активность ниже среднего уровня',
                'Похоже, приоритеты временно сместились'
            ], seed + 19));
        } else {
            phrases.push(pickPhrase([
                'Уровень активности остался примерно на прежнем уровне',
                'Существенных изменений не наблюдается',
                'Динамика без резких колебаний',
                'Без сюрпризов, все стабильно'
            ], seed + 23));
        }

        if (metricsA.timeMinutes > metricsB.timeMinutes && totalA > totalB && totalDiffPercent >= 20) {
            phrases.push('Наблюдается рост интереса к просмотрам');
        } else if (metricsA.timeMinutes < metricsB.timeMinutes && totalA < totalB && totalDiffPercent <= -20) {
            phrases.push('Вовлеченность снижается');
        }

        const hoursPerDay = periodDays > 0 ? (metricsA.timeMinutes / 60) / periodDays : 0;
        const equivalentFullDays = metricsA.timeMinutes / (60 * 24);

        if (hoursPerDay >= 8) {
            phrases.push('Это уже сопоставимо с полноценной занятостью');
        } else if (hoursPerDay >= 4) {
            phrases.push('Объем просмотров сравним с рабочим графиком');
        } else if (hoursPerDay >= 1.5) {
            phrases.push(`Это примерно ${hoursPerDay.toFixed(1)} часов в день`);
        }

        if (equivalentFullDays >= 3) {
            phrases.push(`Эквивалентно ${equivalentFullDays.toFixed(1)} полным дням непрерывного просмотра`);
        }

        const episodesDiff = metricsA.episodes - metricsB.episodes;
        const filmsDiff = metricsA.films - metricsB.films;
        const animeDiff = metricsA.animeCount - metricsB.animeCount;

        if (episodesDiff > 0 && filmsDiff <= 0 && timeDiffPercent < 20) {
            phrases.push('Рост активности в основном за счет сериалов');
        }

        if (episodesDiff > 0 && timeDiffPercent > 0 && timeDiffPercent < 20 && totalDiffPercent >= 30) {
            phrases.push('Резкий рост количества серий при умеренном увеличении времени');
        }

        if (animeDiff > 0 && Math.abs(timeDiffPercent) < 10) {
            phrases.push('Увеличение числа тайтлов без значительного роста времени');
        }

        if (totalDiffPercent < 0 && Math.abs(timeDiffPercent) < 10) {
            phrases.push('Снижение количества просмотров при стабильном времени');
        }

        return phrases.slice(0, 4);
    }

    function renderScenarioPhrases(metricsA, metricsB, periodDays, seed = 0) {
        const phrases = getScenarioPhrases(metricsA, metricsB, periodDays, seed);
        if (!phrases.length) return '';

        return `
            <h3 class="block-section__title">Интерпретация</h3>
            <div class="block-section__content">
                ${phrases.map((phrase) => `<p class="block-accent">${phrase}</p>`).join('')}
            </div>
        `;
    }

    function renderMetricCard(title, yearA, yearB, valueA, valueB, formatValue, formatDiff) {
        const { diff, diffClass, arrow, percent } = getDiffMeta(valueA, valueB);
        const diffText = formatDiff(diff);
        return `
            <div class="block-section">
                <div class="compare-card">
                    <h2 class="block-section__title">${title}</h2>
                    <p class="compare-line"><span class="compare-label">${yearA}</span><span class="compare-value">${formatValue(valueA)}</span></p>
                    <p class="compare-line"><span class="compare-label">${yearB}</span><span class="compare-value">${formatValue(valueB)}</span></p>
                    <p class="compare-diff-line"><span class="compare-value compare-diff__value ${diffClass}">${arrow} ${diffText} <span class="compare-diff__percent">(${percent})</span></span></p>
                </div>
            </div>
        `;
    }

    function renderComparisonCards(title, yearA, yearB, metricsA, metricsB) {
        return `
            <h3 class="heading-reset text-center">${title}</h3>
            <div class="stack-sm">
                ${renderMetricCard('Время', yearA, yearB, metricsA.timeMinutes, metricsB.timeMinutes, formatTimeMinutes, formatSignedTimeMinutes)}
                ${renderMetricCard('Количество серий', yearA, yearB, metricsA.episodes, metricsB.episodes, String, formatSignedNumber)}
                ${renderMetricCard('Количество фильмов', yearA, yearB, metricsA.films, metricsB.films, String, formatSignedNumber)}
                ${renderMetricCard('Количество аниме', yearA, yearB, metricsA.animeCount, metricsB.animeCount, String, formatSignedNumber)}
            </div>
        `;
    }

    // Labels (месяцы или дни)
    if (selectedMonth) {
        for (let day = 1; day <= pointsCount; day++) {
            labels.push(`${day.toString().padStart(2, '0')}.${selectedMonth}`);
        }
    }

    // Сводка (за год или за выбранный месяц)
    const selectedYearMetrics = compareStats.metricsA;
    const previousYearMetrics = compareStats.metricsB;

    if (comparisonPageTooltip) {
        const title = selectedMonth
            ? `Сравнение за ${labelsMonth[Number(selectedMonth) - 1]} ${selectedYear} / ${labelsMonth[Number(periodBMonth) - 1]} ${periodBYear}`
            : `Сравнение за ${selectedYear} / ${previousYear}`;

        comparisonPageTooltip.innerHTML = renderComparisonCards(
            title,
            periodALabel,
            periodBLabel,
            selectedYearMetrics,
            previousYearMetrics
        );
        scenarioPhrases.innerHTML = renderScenarioPhrases(
            selectedYearMetrics,
            previousYearMetrics,
            pointsCount,
            selectedYearMetrics.timeMinutes + previousYearMetrics.timeMinutes
        )
    }

    const selectedYearTotal = compareStats.totalsA.slice();
    const previousYearTotal = compareStats.totalsB.slice();

    if (compareAnimeDiagram) compareAnimeDiagram.destroy();

    const ctx = document.getElementById('comparisonDiagram').getContext('2d');

    const data = [
        {
            label: labels,
            datasetLabel: legendA,
            data: selectedYearTotal
        },
        {
            datasetLabel: legendB,
            data: previousYearTotal
        }
    ];

    compareAnimeDiagram = drawLineChart(ctx, data);
}
