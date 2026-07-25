import { drawBarChart } from "./drawChart.js";
import { voiceActing } from "../constants.js";

let voiceActingDiagram;
let anime_library;

export function initVoiceActingChart(anime_library_link) {
    anime_library = anime_library_link;
}

function calculateValues() {
    const voiceActingKeys = Object.keys(voiceActing);
    const nextValues = anime_library.getVoiceActingStatistics(voiceActingKeys);
    return {
        voiceActingKeys,
        labels: Object.values(voiceActing),
        values: nextValues
    };
}

export function createBarChartForVoiceActing() {
    const { labels, values } = calculateValues();
    if (voiceActingDiagram) voiceActingDiagram.destroy();

    const ctx = document.getElementById('voiceActingDiagram').getContext('2d');
    const data = [
        {
            label: labels,
            datasetLabel: 'Озвучка',
            data: values
        },
    ]
    voiceActingDiagram = drawBarChart(ctx, data);
}
