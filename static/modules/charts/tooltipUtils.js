export let dataTooltip = [];
let dataTooltipHeader = [];
const accents = ['diagram-1', 'diagram-2'];
let types = ['Серий', 'Фильмов'];
let globalDataTooltip = '';

export function setTooltipTypes(newTypes) {
    if (Array.isArray(newTypes) && newTypes.length) {
        types = newTypes;
    }
}

export function setDataTooltipHeader(newData, newGlobalDataTooltipFlag = '') {
    dataTooltipHeader = newData;
    globalDataTooltip = newGlobalDataTooltipFlag;
}

export function setDataTooltip(newData) {
    dataTooltip = newData;
}

const getOrCreateTooltip = (chart) => {
    let tooltipEl = chart.canvas.parentNode.querySelector('.tooltip');

    if (!tooltipEl) {
        tooltipEl = document.createElement('div');
        tooltipEl.classList.add('tooltip');

        const table = document.createElement('table');

        tooltipEl.appendChild(table);
        chart.canvas.parentNode.appendChild(tooltipEl);
    }

    return tooltipEl;
};

export const externalTooltipHandler = (context) => {
    // Tooltip Element
    const {chart, tooltip} = context;
    const tooltipEl = getOrCreateTooltip(chart);

    // Hide if no tooltip
    if (tooltip.opacity === 0) {
        tooltipEl.classList.remove('show');
        return;
    }

    // Set Text
    if (tooltip.body) {
        const titleLines = tooltip.title || [];
        const bodyLines = tooltip.body.map(b => b.lines);

        const tableHead = document.createElement('thead');

        titleLines.forEach(title => {
            const tr = document.createElement('tr');

            const th = document.createElement('th');
            const text = document.createTextNode(title);

            th.appendChild(text);
            tr.appendChild(th);
            tableHead.appendChild(tr);
        });

        const tableBody = document.createElement('tbody');
        const meta = document.createElement('div');
        meta.classList.add('tooltip-meta');

        if (bodyLines.length === 1) {
            const count = bodyLines[0][0].split(': ')[1];

            const label = document.createElement('span');
            label.classList.add('tooltip-label', 'block-accent', accents[0], 'bottom');
            label.innerHTML = `Аниме: <span>${count}</span>`;

            meta.appendChild(label);
        } else {
            bodyLines.forEach((body, i) => {
                const count = body[0].split(': ')[1];

                const label = document.createElement('span');
                label.classList.add('tooltip-label', 'block-accent', accents[i], 'bottom');
                const typeLabel = types[i] ?? types[types.length - 1] ?? 'Значение';
                label.innerHTML = `${typeLabel}: <span>${count}</span>`;

                meta.appendChild(label);
            });
        }

        tableBody.appendChild(meta);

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
    // const chartWidth = chart.width;
    // const tooltipX = positionX + tooltip.caretX;

    // if (tooltipX > chartWidth / 2) {
    //     tooltipEl.style.transform = 'translate(-100%, 0)';  // Смещаем тултип влево
    // } else {
    //     tooltipEl.style.transform = 'translate(0, 0)';  // Смещаем тултип вправо
    // }

    tooltipEl.classList.add('show');

    tooltipEl.style.left = positionX + tooltip.caretX + 'px';
    tooltipEl.style.top = positionY + tooltip.caretY + 'px';
    tooltipEl.style.font = tooltip.options.bodyFont.string;
    tooltipEl.style.padding = tooltip.options.padding + 'px ' + tooltip.options.padding + 'px';
};

export function diagramTooltipInfo(elements, context, diagramInfo, diagramInfoHeader) {
    if (elements.length > 0) {
        const index = elements[0].index;
        const tooltip = context.tooltip;
        const bodyLines = tooltip.body.map(b => b.lines);
        const headerData = dataTooltipHeader[index] || {};

        // Заголовок столбца (дата)
        const titleHTML = document.createElement('h2');
        titleHTML.className = 'tooltip-title';
        titleHTML.textContent = tooltip.title;

        const linesHTML = document.createElement('div');
        linesHTML.classList.add('tooltip-summary');

        if ('customHTML' in headerData) {
            linesHTML.innerHTML = headerData.customHTML;
        } else {

            // Таблица со сводкой
            if (dataTooltipHeader.some(dict => 'time' in dict)) {
                const row1 = document.createElement('div');
                row1.classList.add('main-info');

                const totalAnimeTimeSpan = document.createElement('span');
                totalAnimeTimeSpan.classList.add('main-info__label');
                totalAnimeTimeSpan.innerHTML = 'Время';

                const totalAnimeTimeElemSpan = document.createElement('span');
                totalAnimeTimeElemSpan.classList.add('main-info__value');
                totalAnimeTimeElemSpan.innerHTML = `${dataTooltipHeader[index].time}`;

                row1.appendChild(totalAnimeTimeSpan);
                row1.appendChild(totalAnimeTimeElemSpan);
                linesHTML.appendChild(row1);

                const row2 = document.createElement('div');
                row2.classList.add('main-info');

                const totalAnimeCountSpan = document.createElement('span');
                totalAnimeCountSpan.classList.add('main-info__label');
                totalAnimeCountSpan.innerHTML = 'Аниме';

                const totalAnimeCountElemSpan = document.createElement('span');
                totalAnimeCountElemSpan.classList.add('main-info__value');
                totalAnimeCountElemSpan.innerHTML = `${dataTooltipHeader[index].animeCount}`;

                row2.appendChild(totalAnimeCountSpan);
                row2.appendChild(totalAnimeCountElemSpan);
                linesHTML.appendChild(row2);
            } else if (dataTooltipHeader.some(dict => 'summary' in dict)) {
                titleHTML.textContent = `${tooltip.title} · ${dataTooltipHeader[index].summary}`;
                if (globalDataTooltip) {
                    titleHTML.setAttribute('data-tooltip', globalDataTooltip);
                    titleHTML.setAttribute('data-tooltip-position', 'top');
                }
            } else {
                titleHTML.textContent = tooltip.title;
            }
        }
        
        if (!headerData.hideMeta) {
            const meta = document.createElement('div');
            meta.classList.add('tooltip-meta');

            if (bodyLines.length === 1) {
                const count = bodyLines[0][0].split(': ')[1];

                const label = document.createElement('span');
                label.classList.add('tooltip-label', 'block-accent', accents[0], 'bottom');
                label.innerHTML = `Аниме: <span>${count}</span>`;

                meta.appendChild(label);
            } else {
                bodyLines.forEach((body, i) => {
                    const count = body[0].split(': ')[1];
        
                    const label = document.createElement('span');
                    label.classList.add('tooltip-label', 'block-accent', accents[i], 'bottom');
                    const typeLabel = types[i] ?? types[types.length - 1] ?? 'Значение';
                    label.innerHTML = `${typeLabel}: <span>${count}</span>`;
        
                    meta.appendChild(label);
                });
            }

            linesHTML.appendChild(meta);
        }

        diagramInfoHeader.innerHTML = '';
        diagramInfoHeader.appendChild(titleHTML);
        diagramInfoHeader.appendChild(linesHTML);

        // Добавляем содержимое dataTooltip
        const detailWrapper = document.createElement('div');
        detailWrapper.classList.add('tooltip-detail');
        detailWrapper.innerHTML = dataTooltip[index];

        diagramInfo.innerHTML = '';
        diagramInfo.appendChild(detailWrapper);
    }
}