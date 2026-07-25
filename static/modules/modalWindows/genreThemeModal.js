import { closeModal, openModal } from "./modalUtils.js";
import { genres, themes, featureAvailability, warningHTML } from "../constants.js";

let anime_library;

export function initGenreThemeModal(anime_library_link) {
    anime_library = anime_library_link
    document.getElementById('closeGenreThemeBtn')?.addEventListener('click', closeGenreTheme);
    document.getElementById('showGenreThemeButton')?.addEventListener('click', showGenreTheme);
}

function showGenreTheme() {
    openModal('genreThemeModal');
    renderGenreThemeModal();
}

function closeGenreTheme() {
    closeModal('genreThemeModal');

    const genreContainer = document.getElementById('genresContainer');
    const selectedGenres = [];

    const themeContainer = document.getElementById('themesContainer');
    const selectedThemes = [];

    genreContainer.querySelectorAll('.neon-checkbox').forEach(genre => {
        const checkbox = genre.querySelector('input[type="checkbox"]');
        if (checkbox.checked) {
            // selectedGenres.push(genre.querySelector('span').textContent);
            selectedGenres.push(checkbox.id);
        }
        genre.remove();
    });
    genreContainer.querySelector('button').style.display = 'block';

    themeContainer.querySelectorAll('.neon-checkbox').forEach(theme => {
        const checkbox = theme.querySelector('input[type="checkbox"]');
        if (checkbox.checked) {
            // selectedThemes.push(theme.querySelector('span').textContent);
            selectedThemes.push(checkbox.id);
        }
        theme.remove();
    });
    themeContainer.querySelector('button').style.display = 'block';

    setLabeledJsonText({
        elementId: 'animeGenre',
        values: selectedGenres,
        attrName: 'genres',
        className: 'genre-tag'
    });

    setLabeledJsonText({
        elementId: 'animeTheme',
        values: selectedThemes,
        attrName: 'themes',
        className: 'theme-tag'
    });
}

function setLabeledJsonText({ elementId, values, attrName, className }) {
    const el = document.getElementById(elementId);
    if (!el) return;

    el.innerHTML = '';

    if (Array.isArray(values) && values.length) {
        el.parentElement.classList.toggle('hidden', false);
        values.forEach(value => {
            const span = document.createElement('p');
            span.textContent = genres[value] || themes[value] || value;
            span.classList.add('tag', className);
            el.appendChild(span);
        });
        el.setAttribute(attrName, JSON.stringify(values));
        return;
    }

    el.textContent = '';
    el.parentElement.classList.toggle('hidden', true);
    el.setAttribute(attrName, '');
}

function upsertContainerWarning(container, warningText = '') {
    if (!container) return;

    let warning = container.querySelector('.taxonomy-warning');
    if (!warningText) {
        warning?.remove();
        return;
    }

    if (!warning) {
        warning = document.createElement('div');
        warning.className = 'taxonomy-warning';
        warning.style.marginTop = 'var(--padding-sm)';
        const input = container.querySelector('input');
        if (input) {
            input.insertAdjacentElement('afterend', warning);
        } else {
            container.prepend(warning);
        }
    }

    warning.innerHTML = warningHTML(warningText);
}

function renderGenreThemeModal() {
    const genreContainer = document.getElementById('genresContainer');
    const animeGenre = document.getElementById('animeGenre');
    const themeContainer = document.getElementById('themesContainer');
    const animeTheme = document.getElementById('animeTheme');

    const genreList = document.getElementById('genreList');
    const themeList = document.getElementById('themeList');

    if (!genreContainer || !themeContainer || !genreList || !themeList) {
        return;
    }

    genreList.innerHTML = '';
    themeList.innerHTML = '';

    const genreLabels = Object.keys(genres);
    const genreValues = new Array(genreLabels.length).fill(0);

    const themeLabels = Object.keys(themes);
    const themeValues = new Array(themeLabels.length).fill(0);

    const allId = anime_library.getAllId();

    allId.forEach(animeId => {
        const dataContent = anime_library.getById(animeId);
        const animeGenres = dataContent.details.genres || [];
        const animeThemes = dataContent.details.themes || [];

        // Добавляем каждый жанр отдельно в массив
        animeGenres.forEach(genre => {
            const index = genreLabels.indexOf(genre);
            if (index !== -1) {
                genreValues[index]++;
            }
        });

        // Добавляем каждый тип отдельно в массив
        animeThemes.forEach(theme => {
            const index = themeLabels.indexOf(theme);
            if (index !== -1) {
                themeValues[index]++;
            }
        });
    });
    // Определяем редко используемые жанры и темы
    const usageThreshold = 3; // Можно менять порог по необходимости

    const rareGenres = genreLabels.filter((genre, index) => genreValues[index] <= usageThreshold);
    const rareThemes = themeLabels.filter((theme, index) => themeValues[index] <= usageThreshold);

    const genreInput = genreContainer.querySelector('input');
    const genreButton = genreContainer.querySelector('button');
    const themeInput = themeContainer.querySelector('input');
    const themeButton = themeContainer.querySelector('button');

    const canUseGenres = featureAvailability.genres;
    const canUseThemes = featureAvailability.themes;

    upsertContainerWarning(
        genreContainer,
        canUseGenres ? '' : 'Таблицы жанров отсутствуют в базе. Добавление жанров временно недоступно.'
    );
    upsertContainerWarning(
        themeContainer,
        canUseThemes ? '' : 'Таблицы тем отсутствуют в базе. Добавление тем временно недоступно.'
    );

    if (genreInput) {
        genreInput.disabled = !canUseGenres;
        genreInput.value = '';
        genreInput.oninput = canUseGenres ? () => { filterGenres(genreInput.value) } : null;
    }

    if (themeInput) {
        themeInput.disabled = !canUseThemes;
        themeInput.value = '';
        themeInput.oninput = canUseThemes ? () => { filterThemes(themeInput.value) } : null;
    }

    if (genreButton) {
        genreButton.style.display = canUseGenres ? 'block' : 'none';
        genreButton.onclick = canUseGenres ? () => { toggleHiddenGenres(genreContainer) } : null;
    }

    if (themeButton) {
        themeButton.style.display = canUseThemes ? 'block' : 'none';
        themeButton.onclick = canUseThemes ? () => { toggleHiddenThemes(themeContainer) } : null;
    }

    if (canUseGenres) {
        for (const genre in genres) {
            const label = document.createElement('label');
            label.classList.add('neon-checkbox');

            const input = document.createElement('input');
            input.type = 'checkbox';
            input.id = genre;
            input.checked = animeGenre.textContent.includes(genres[genre]);

            const span = document.createElement('span');
            span.textContent = genres[genre];

            label.appendChild(input);
            label.appendChild(span);

            if (rareGenres.includes(genre)) {
                label.classList.add('hidden');
            }

            genreList.appendChild(label);
        }
    }

    if (canUseThemes) {
        for (const theme in themes) {
            const label = document.createElement('label');
            label.classList.add('neon-checkbox');

            const input = document.createElement('input');
            input.type = 'checkbox';
            input.id = theme;
            input.checked = animeTheme.textContent.includes(themes[theme]);

            const span = document.createElement('span');
            span.textContent = themes[theme];

            label.appendChild(input);
            label.appendChild(span);

            if (rareThemes.includes(theme)) {
                label.classList.add('hidden');
            }

            themeList.appendChild(label);
        }
    }
}

function filterGenres(value) {
    const text = value.toLowerCase();
    document.querySelectorAll('#genreList label').forEach(label => {
        label.style.display = label.textContent.toLowerCase().includes(text) ? 'flex' : 'none';
    });
}

function filterThemes(value) {
    const text = value.toLowerCase();
    document.querySelectorAll('#themeList label').forEach(label => {
        label.style.display = label.textContent.toLowerCase().includes(text) ? 'flex' : 'none';
    });
}

function toggleHiddenGenres(container) {
    container.querySelectorAll('.hidden').forEach(label => {
        label.classList.remove('hidden');
    });
    container.querySelector('button').style.display = 'none';
}

function toggleHiddenThemes(container) {
    container.querySelectorAll('.hidden').forEach(label => {
        label.classList.remove('hidden');
    });
    container.querySelector('button').style.display = 'none';
}