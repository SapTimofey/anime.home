async function loadAnime() {
    const container = document.getElementById('animeList');
    const status = document.getElementById('animeContainer');

    const lastWatchedAnimeTitle = document.getElementById('lastWatchedAnimeTitle');
    const lastWatchedAnimeDate = document.getElementById('lastWatchedAnimeDate');
    const lastWatchedAnimeModalTitle = document.getElementById('lastWatchedAnimeModalTitle');
    const lastWatchedAnimeModalDate = document.getElementById('lastWatchedAnimeModalDate');
    let lastWatchedAnime = {
        title: '',
        date: new Date(0),
    };

    const upcomingAnimeTitle = document.getElementById('upcomingAnimeTitle');
    const upcomingAnimeDate = document.getElementById('upcomingAnimeDate');
    const upcomingAnimeModalTitle = document.getElementById('upcomingAnimeModalTitle');
    const upcomingAnimeModalDate = document.getElementById('upcomingAnimeModalDate');
    let upcomingAnime = {
        title: '',
        date: '01.01.3000',
        difference: '',
    }

    const numberOfAnimeWatchedLabels = document.getElementById('numberOfAnimeWatched').querySelectorAll('h2');

    // Создаем элемент для отображения состояния сервера
    const serverStatusElement = document.createElement('div');
    serverStatusElement.id = 'serverStatus';
    serverStatusElement.className = 'server-status';
    serverStatusElement.textContent = 'server.js: Ожидание ответа...';
    status.prepend(serverStatusElement);

    try {
        // Проверяем состояние сервера
        const serverStatusResponse = await fetch('http://localhost:3000/serverStatus');
        const serverStatus = await serverStatusResponse.json();

        // Обновляем текст элемента состояния сервера
        serverStatusElement.textContent = `server.js: ${serverStatus.status === 'running' ? 'Запущен' : 'Не запущен'}`;

        // Добавляем соответствующий класс в зависимости от состояния сервера
        if (serverStatus.status === 'running') {
            serverStatusElement.classList.add('running');
        } else {
            serverStatusElement.classList.add('not-running');
        }

        const response = await fetch('http://localhost:3000/getAnime');
        let animeList = await response.json();
        animeList = animeList.sort((a, b) => {
            const animeIdA = a.anime_id;
            const animeIdB = b.anime_id;
            return animeIdA - animeIdB;
        });

        // Сохраняем статические элементы контейнера
        const staticElements = container.querySelectorAll('h1, .add-button, .clear-button');

        // Очистка контейнера перед загрузкой данных
        container.innerHTML = '';

        // Восстанавливаем статические элементы
        staticElements.forEach(element => {
            container.appendChild(element);
        });

        // Добавляем элемент состояния сервера в контейнер
        status.prepend(serverStatusElement);

        let totalSeriesCount = 0;
        let totalFilmsCount = 0;

        animeList.forEach(anime => {

            const dataContent = {
                title: anime.title,
                original_title: anime.original_title ? anime.original_title.includes('\'') ? anime.original_title.replace('\'', '&apos;') : anime.original_title : anime.original_title,
                anime_url: anime.anime_url,
                anime_previews: anime.preview_images,
                rating: anime.rating,
                seasons: [],
                films: [],
                details: anime.details,
            };
            anime.seasons.forEach(season => {
                let tracksData = season.tracks;
                if (season.status === 'released') {
                    totalSeriesCount += season.episode_count;
                    if (lastWatchedAnime.date <= new Date(season.watched_date)) {
                        lastWatchedAnime.title = anime.title + ': ' + season.season_number + (season.season_name ? " \"" + season.season_name + "\"" : "");
                        lastWatchedAnime.date = new Date(season.watched_date);
                    }
                } else if (season.status === 'announcement') {
                    if (compareDates(season.announcement_date, upcomingAnime.date)) {
                        upcomingAnime.title = anime.title + ': ' + season.season_number;
                        upcomingAnime.date = season.announcement_date;
                        upcomingAnime.difference = getDayDeclension(upcomingAnime.date);
                    }
                }
                const dataContentSeason = {
                    status: season.status,
                    announcement_date: season.announcement_date,
                    season_number: season.season_number,
                    season_name: season.season_name,
                    episode_count: season.episode_count,
                    watched_date: new Date(season.watched_date).toLocaleDateString(),
                    watched_date_iso: season.watched_date.split('T')[0],
                    voice_acting: season.voice_acting,
                    tracks: tracksData,
                };
                dataContent['seasons'].push(dataContentSeason);
            });
            anime.films.forEach(film => {
                totalFilmsCount++;
                const dataContentFilm = {
                    title: film.title,
                    watched_date: new Date(film.watched_date).toLocaleDateString(),
                    watched_date_iso: film.watched_date.split('T')[0],
                };
                dataContent['films'].push(dataContentFilm);
                if (lastWatchedAnime.date < new Date(film.watched_date)) {
                    lastWatchedAnime.title = anime.title + ': Полнометражный фильм "' + film.title + '"';
                    lastWatchedAnime.date = new Date(film.watched_date);
                }
            });

            createOrEditAnimeHTML(dataContent, anime.anime_id);
        });

        lastWatchedAnimeTitle.textContent = lastWatchedAnime.title;
        lastWatchedAnimeDate.textContent = lastWatchedAnime.date.toLocaleDateString();
        lastWatchedAnimeModalTitle.textContent = lastWatchedAnime.title;
        lastWatchedAnimeModalDate.textContent = lastWatchedAnime.date.toLocaleDateString();

        upcomingAnimeTitle.textContent = upcomingAnime.title;
        upcomingAnimeDate.textContent = upcomingAnime.date + ' - ' + upcomingAnime.difference;
        upcomingAnimeModalTitle.textContent = upcomingAnime.title;
        upcomingAnimeModalDate.textContent = upcomingAnime.date + ' - ' + upcomingAnime.difference;

        const seriesTimeMinutes = totalSeriesCount * 24;
        const filmsTimeMinutes = totalFilmsCount * 90;
        const totalAnimeTimeHoursMinutes = Math.floor((seriesTimeMinutes + filmsTimeMinutes) / 60) + ' ч ' + (seriesTimeMinutes + filmsTimeMinutes) % 60 + ' мин';

        numberOfAnimeWatchedLabels[0].textContent = `Просмотрено ${document.getElementById("animeList").childElementCount} аниме`;
        numberOfAnimeWatchedLabels[1].textContent = totalAnimeTimeHoursMinutes;

        // container.querySelectorAll('.edit-button').forEach(button => {
        //     button.addEventListener('click', () => editContent(button));
        // });
        // container.querySelectorAll('.delete-button').forEach(button => {
        //     button.addEventListener('click', () => deleteAnime(button));
        // });
    } catch (error) {
        console.error('Error loading anime:', error);
        // Если произошла ошибка при запросе данных, указываем, что сервер не запущен
        const status = `${error}`.includes('Failed to fetch') ? 'Не запущен' : 'Запущен';
        serverStatusElement.className = `server-status ${(status === 'Запущен') ? 'error-in-request' : 'not-running'}`
        serverStatusElement.textContent = `server.js: ${status} (Ошибка: ${error})`;
    }
}
