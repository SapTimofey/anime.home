import { externalTooltipHandler, diagramTooltipInfo } from "./tooltipUtils.js";

const chartTheme = {
    datasets: [
        '--color-diagram-1',
        '--color-diagram-2',
    ],

    grid: 'rgba(255,255,255,0.15)',
    text: '#e0e0e0',
    glowAlpha: 0.6
};

const cssVar = name =>
    getComputedStyle(document.documentElement)
        .getPropertyValue(name)
        .trim();

const withAlpha = (hex, alpha) =>
    hex.startsWith('#')
        ? `${hex}${Math.round(alpha * 255).toString(16).padStart(2, '0')}`
        : hex;


function verticalGradient(ctx, colorTop, colorBottom) {
    const gradient = ctx.createLinearGradient(0, 0, 0, 400);
    gradient.addColorStop(0, colorTop);
    gradient.addColorStop(1, colorBottom);
    return gradient;
}

export function drawBarChart(ctx, data, infoContainer = null, headerContainer = null, isScrollable = 0) {
    // eslint-disable-next-line no-undef
    return new Chart(ctx, {
        type: 'bar',
        data: {
            labels: data[0].label,
            datasets: [
                {
                    label: data[0].datasetLabel,
                    data: data[0].data,

                    backgroundColor: ctx =>
                        verticalGradient(
                            ctx.chart.ctx,
                            `${cssVar(chartTheme.datasets[0])}cc`,   // 80%
                            `${cssVar(chartTheme.datasets[0])}55`    // 30%
                        ),

                    borderColor: cssVar(chartTheme.datasets[0]),
                    borderWidth: 1,

                    hoverBackgroundColor: cssVar(chartTheme.datasets[0]),
                    hoverBorderColor: cssVar(chartTheme.datasets[0]),
                    hoverBorderWidth: 2,

                    borderRadius: 8,
                    barThickness: 20,
                },

                ...(data.length > 1 ? [{
                    label: data[1].datasetLabel,
                    data: data[1].data,

                    backgroundColor: ctx =>
                        verticalGradient(
                            ctx.chart.ctx,
                            `${cssVar(chartTheme.datasets[1])}cc`,
                            `${cssVar(chartTheme.datasets[1])}55`
                        ),

                    borderColor: cssVar(chartTheme.datasets[1]),
                    borderWidth: 1,

                    hoverBackgroundColor: cssVar(chartTheme.datasets[1]),
                    hoverBorderColor: cssVar(chartTheme.datasets[1]),
                    hoverBorderWidth: 2,

                    borderRadius: 8,
                    barThickness: 20,
                }] : [])
            ]
        },
        options: {
            animation: {
                duration: 500,
                easing: 'easeOutQuart'
            },
            hover: {
                mode: 'nearest',
                intersect: true,
                onHover: (event, elements) => {
                    event.native.target.style.cursor =
                        elements.length ? 'pointer' : 'default';
                }
            },
            plugins: {
                tooltip: {
                    enabled: false,
                    external: externalTooltipHandler,
                    mode: 'index'
                },

                legend: {
                    labels: {
                        color: chartTheme.text,
                        font: {
                            size: 14,
                            weight: 'bold'
                        }
                    }
                }
            },
            scales: {
                x: {
                    stacked: true,
                    ticks: {
                        color: chartTheme.text,
                        font: { size: 13, weight: 'bold' }
                    },
                    grid: {
                        color: chartTheme.grid,
                        lineWidth: 0.5
                    },
                    min: 0,
                    max: isScrollable ? isScrollable : data[0].label.length - 1,
                },
                y: {
                    stacked: true,
                    beginAtZero: true,
                    ticks: {
                        color: chartTheme.text,
                        font: { size: 13, weight: 'bold' }
                    },
                    grid: {
                        color: chartTheme.grid,
                        lineWidth: 0.5
                    }
                }
            },
            onClick: (event, elements, context) => {
                if (infoContainer && headerContainer) {
                    diagramTooltipInfo(elements, context, infoContainer, headerContainer);
                }
            }
        },
        plugins: [{
            beforeDatasetDraw(chart, args) {
                const ctx = chart.ctx;
                const colorVar = chartTheme.datasets[args.index];

                if (!colorVar) return;

                ctx.save();
                ctx.shadowColor = withAlpha(
                    cssVar(colorVar),
                    chartTheme.glowAlpha
                );
                ctx.shadowBlur = 16;
                ctx.shadowOffsetX = 0;
                ctx.shadowOffsetY = 0;
            },

            afterDatasetDraw(chart) {
                chart.ctx.restore();
            }
        },
        {
            id: 'bottomSegmentAccent',
            afterDraw(chart) {
                const {ctx, chartArea: {bottom}, scales: {x}, config: {data}} = chart;

                if (x.max === data.labels.length - 1 && x.min === 0) {
                    const startPx = x.getPixelForValue(chart._lastXMin);
                    const endPx = x.getPixelForValue(chart._lastXMax);
                    if (startPx == null || endPx == null) return;

                    ctx.beginPath();
                    ctx.roundRect(
                        startPx - chart.data.datasets[0].barThickness / 2,
                        bottom + 4,
                        endPx - startPx + chart.data.datasets[0].barThickness,
                        5,
                        4
                    );
                    ctx.fillStyle = cssVar(chartTheme.datasets[0]);
                    ctx.fill();

                    ctx.closePath();
                };
                
            }
        }]
    });
}

export function drawLineChart(ctx, data) {
    // eslint-disable-next-line no-undef
    return new Chart(ctx, {
        type: 'line',
        data: {
            labels: data[0].label,
            datasets: [
                {
                    label: data[0].datasetLabel,
                    data: data[0].data,
                    borderColor: cssVar(chartTheme.datasets[0]),
                    backgroundColor: cssVar(chartTheme.datasets[0]),
                    borderWidth: 2,
                    fill: false,
                    tension: 0.4,
                    pointBackgroundColor: cssVar(chartTheme.datasets[0]),
                    pointBorderColor: cssVar(chartTheme.datasets[0]),
                    pointHoverBackgroundColor: cssVar(chartTheme.datasets[0]),
                    pointHoverBorderColor: cssVar(chartTheme.datasets[0]),
                    pointRadius: 4,
                    pointHoverRadius: 6,
                },

                ...(data.length > 1 ? [{
                    label: data[1].datasetLabel,
                    data: data[1].data,
                    borderColor: cssVar(chartTheme.datasets[1]),
                    backgroundColor: cssVar(chartTheme.datasets[1]),
                    borderWidth: 2,
                    fill: false,
                    tension: 0.4,
                    pointBackgroundColor: cssVar(chartTheme.datasets[1]),
                    pointBorderColor: cssVar(chartTheme.datasets[1]),
                    pointHoverBackgroundColor: cssVar(chartTheme.datasets[1]),
                    pointHoverBorderColor: cssVar(chartTheme.datasets[1]),
                    pointRadius: 4,
                    pointHoverRadius: 6,
                }] : [])
            ]
        },
        options: {
            animation: {
                duration: 500,
                easing: 'easeOutQuart'
            },
            hover: {
                mode: 'nearest',
                intersect: true,
                onHover: (event, elements) => {
                    event.native.target.style.cursor =
                        elements.length ? 'pointer' : 'default';
                }
            },
            plugins: {
                tooltip: {
                    enabled: false,
                    external: externalTooltipHandler,
                    mode: 'index'
                },
                legend: {
                    labels: {
                        color: chartTheme.text,
                        font: {
                            size: 14,
                            weight: 'bold'
                        }
                    }
                }
            },
            scales: {
                x: {
                    ticks: {
                        color: chartTheme.text,
                        font: { size: 13, weight: 'bold' }
                    },
                    grid: {
                        color: chartTheme.grid,
                        lineWidth: 0.5
                    }
                },
                y: {
                    beginAtZero: true,
                    ticks: {
                        color: chartTheme.text,
                        font: { size: 13, weight: 'bold' }
                    },
                    grid: {
                        color: chartTheme.grid,
                        lineWidth: 0.5
                    }
                }
            },
            // onClick: (event, elements, context) => {
            //     if (infoContainer && headerContainer) {
            //         diagramTooltipInfo(elements, context, infoContainer, headerContainer);
            //     }
            // }
        }
    });
}