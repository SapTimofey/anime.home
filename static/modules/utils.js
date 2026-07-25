import { AnimeData } from "./animeData.js";

export function rgbToHex(r, g, b) {
    return '#' + [r, g, b]
        .map(x => parseInt(x).toString(16).padStart(2, '0'))
        .join('');
}

export function hexToRgb(hex) {
    hex = hex.replace('#', '');
    const bigint = parseInt(hex, 16);
    const r = (bigint >> 16) & 255;
    const g = (bigint >> 8) & 255;
    const b = bigint & 255;
    return [r, g, b];
}

export function parseDate(dateString) {
    try {
        const exactDate = new Date(dateString);
        if (exactDate.toDateString() !== 'Invalid Date') {
            return { type: 0, date: exactDate };
        }
    } catch {
        // Ignore errors in date parsing
    }

    try {
        const newDate = dateString.split('.');
        const date = new Date(newDate[2], newDate[1] - 1, newDate[0]);
        if (date.toDateString() !== 'Invalid Date') {
            return { type: 0, date: date };
        }
    } catch {
        // Ignore errors in date parsing
    }

    // noinspection NonAsciiCharacters
    const months = {
        january: 0, января: 0, январь: 0, Январь: 0,
        february: 1, февраль: 1, февраля: 1, Февраль: 1,
        march: 2, март: 2, марта: 2, Март: 2,
        april: 3, апрель: 3, апреля: 3, Апрель: 3,
        may: 4, май: 4, мая: 4, Май: 4,
        june: 5, июнь: 5, июня: 5, Июнь: 5,
        july: 6, июль: 6, июля: 6, Июль: 6,
        august: 7, август: 7, августа: 7, Август: 7,
        september: 8, сентябрь: 8, сентября: 8, Сентябрь: 8,
        october: 9, октябрь: 9, октября: 9, Октябрь: 9,
        november: 10, ноябрь: 10, ноября: 10, Ноябрь: 10,
        december: 11, декабрь: 11, декабря: 11, Декабрь: 11
    };

    const seasons = {
        spring: 4, весна: 4, весной: 4,
        summer: 7, лето: 7, летом: 7,
        autumn: 10, осень: 10, осенью: 10,
        winter: 1, зима: 1, зимой: 1
    };

    const yearMonth = /^((\d{2})|([a-zA-Zа-яА-Я]+))[-/.\s]?(\d{4})$/.exec(dateString);
    if (yearMonth) {
        const month = Number(yearMonth[1]) ? parseInt(yearMonth[1], 10) - 1 : months[yearMonth[1].toLowerCase()];
        if (month >= 0 && month <= 11) {
            return { type: 1, date: new Date(Number(yearMonth[4]), month) };
        }
    }

    const yearSeason = /^([a-zA-Zа-яА-Я]+)[-/.\s]?(\d{4})$/.exec(dateString);
    if (yearSeason) {
        const season = seasons[yearSeason[1].toLowerCase()];
        if (season !== undefined) {
            return { type: 2, date: new Date(Number(yearSeason[2]), season) };
        }
    }

    const year = /^(\d{4})$/.exec(dateString);
    if (year) {
        return { type: 3, date: new Date(Number(year[0]), 0) };
    }

    return null;
}

function calculateDifference(dateString) {
    const parsedDate = parseDate(dateString);
    const difference = (parsedDate.date.getTime() - new Date().getTime()) / (1000 * 3600 * 24);
    return Math.round(difference);
}

export function getDayDeclension(dataString) {
    const days = calculateDifference(dataString);
    const daysAbs = Math.abs(days);

    const years = Math.floor(daysAbs / 365);
    let yearsString = '';
    const remainingDays = daysAbs % 365;
    if (years > 0) {
        if (years === 1) {
            yearsString = years + ' год ';
        } else if (years >= 2 && years <= 4) {
            yearsString = years + ' года ';
        } else {
            yearsString = years + ' лет ';
        }
    }
    
    let monthsString = '';
    const months = Math.floor(remainingDays / 30);
    const daysLeft = remainingDays % 30;
    if (months > 0) {
        if (months === 1) {
            monthsString = months + ' месяц ';
        } else if (months >= 2 && months <= 4) {
            monthsString = months + ' месяца ';
        } else {
            monthsString = months + ' месяцев ';
        }
    }

    let daysString = '';

    if (daysLeft >= 11 && daysLeft <= 19) {
        daysString = daysLeft + ' дней';
    } else if (daysLeft === 1) {
        daysString = daysLeft + ' день';
    } else if (daysLeft >= 2 && daysLeft <= 4) {
        daysString = daysLeft + ' дня';
    } else {
        daysString = daysLeft + ' дней';
    }

    const timeAgoString = yearsString + monthsString + daysString;

    return { timeAgoString: timeAgoString.trim(), isPast: days < 0 };
}

export function initSegSlider(toggleElement) {
    const slider = toggleElement.querySelector('.slider');
    const radios = toggleElement.querySelectorAll('input[type="radio"]');

    slider.style.width = `calc(${100 / radios.length}% - 6px)`;

    radios.forEach((radio, index) => {
        if (radio.checked) {
            slider.style.transform = `translateX(calc(${index * 100}% + ${index * 4}px))`;
        }

        radio.addEventListener('change', () => {
            slider.style.transform = `translateX(calc(${index * 100}% + ${index * 4}px))`;
        });
    });
}

export function applyPreviewBackground(container, colors) {
    if (!container) return;
    const palette = Array.isArray(colors) && colors.length > 0 ? colors : ['#777', '#555'];
    const c1 = palette[0] || '#777';
    const c2 = palette[1] || palette[0] || '#555';
    container.style.background = `
            radial-gradient(ellipse at top, ${c1}, transparent),
            radial-gradient(ellipse at bottom, ${c2}, transparent)`;
}

export function applyBrokenPreview(container, imgElement, colors) {
    if (imgElement) imgElement.classList.add('is-broken');
    if (container) container.classList.add('has-broken');
    applyPreviewBackground(container, colors);
}

export function getPreviewColors(preview) {
    const colors = preview?.color;
    if (Array.isArray(colors) && colors.length > 0) return colors;
    if (typeof colors === 'string' && colors) return [colors];
    return ['#777', '#555'];
}

export function clearBrokenPreview(container, imgElement) {
    if (imgElement) imgElement.classList.remove('is-broken');
    if (container) container.classList.remove('has-broken');
}

export function createNewAnimeData(anime, anime_id) {
    const addedIndex = Number(anime?.added_index);

    return new AnimeData({
        added_index: Number.isFinite(addedIndex) ? addedIndex : 0,
        anime_id: anime_id,
        title: anime.title,
        original_title: anime.original_title?.replace('\'', '&apos;') || '',
        anime_url: anime.anime_url || '',
        created_at: anime.created_at || null,
        anime_previews: anime.anime_previews || anime.preview_images || [],
        details: anime.details || {},
        // Обрабатываем объект characters { anime_id: [ { character_id, roles: [...] }, ... ] }
        characters: anime.characters || {},
        seasons: (anime.seasons || []).sort((a, b) => {
            const extractNumbers = str => {
                const numbers = str.match(/\d+/g) || [];
                return {
                    season: parseInt(numbers[0]) || 0,
                    part: parseInt(numbers[1]) || 0
                };
            };
            const aNum = extractNumbers(a.season_number);
            const bNum = extractNumbers(b.season_number);
            return aNum.season - bNum.season || aNum.part - bNum.part;
        }),
        films: anime.films || [],
    });
}

export function fillStatisticsBlocks(anime_library, showAnimeInfo) {
    const lastWatchedAnimeTitle = document.getElementById('lastWatchedAnimeTitle');
    const lastWatchedAnimeDate = document.getElementById('lastWatchedAnimeDate');
    const lastWatchedAnime = document.getElementById('lastWatchedAnime');

    const lastWatch = anime_library.getLastWatchedAnime();
    lastWatchedAnimeTitle.textContent = lastWatch?.title || '- Нет данных -';
    lastWatchedAnimeTitle.setAttribute('data-tooltip', lastWatch?.title || '- Нет данных -');
    lastWatchedAnimeDate.textContent = lastWatch?.date.toLocaleDateString() || '- Нет данных -';
    if (lastWatch?.animeId) {
        lastWatchedAnime.onclick = () => showAnimeInfo(lastWatch.animeId);
    }

    const numberOfAnimeWatchedLabels = document.getElementById('numberOfAnimeWatched').querySelectorAll('p');

    const totalAnimeCount = anime_library.getWatchedAnimeCount();
    const totalAnimeTimeHoursMinutes = anime_library.getTotalWatchTimeFormatted();
    numberOfAnimeWatchedLabels[0].textContent = `${totalAnimeCount} аниме`;
    numberOfAnimeWatchedLabels[1].textContent = `${totalAnimeTimeHoursMinutes}`;
}