const express = require('express');
const mysql = require('mysql2');
const bodyParser = require('body-parser');
const cors = require('cors');
const {query} = require("express");
const multer = require('multer');
const fs = require('fs');
const path = require('path');

const app = express();
const port = 3000;
let pool;
const LOCAL_PREFIX = 'http://localhost/uploads/';
const LOCAL_PREFIX_PORT = `http://localhost:${port}/uploads/`;
const STORAGE_PREFIX = 'uploads\\';
const STORAGE_PREFIX_PORT = 'uploads/';

const corsOptions = {
    origin: '*', // разрешить доступ со всех источников, можно настроить для конкретных доменов
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
    preflightContinue: false,
    optionsSuccessStatus: 204
};

app.use(cors(corsOptions));
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Разрешить тело запроса до 50mb
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use(express.static(__dirname + '/static'));
// Указываем путь к папке uploads
app.use('/uploads', express.static(__dirname + '/uploads'));
app.use('/backups', express.static(__dirname + '/backups'));

function createPool() {
    pool = mysql.createPool({
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || 'admin',
        database: process.env.DB_NAME || 'anime_database',
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0,
        connectTimeout: 10000,
        enableKeepAlive: true,
        keepAliveInitialDelay: 10000
    });

    pool.on('connection', (connection) => {
        console.log('MySQL connection established');
    });

    pool.on('error', (err) => {
        console.error('MySQL pool error:', err);
        if (err.code === 'PROTOCOL_CONNECTION_LOST' || err.fatal) {
            console.log('Recreating MySQL pool...');
            createPool(); // рекурсивно пересоздаёт пул
        }
    });
}

createPool();
//function handleDisconnect() {
//    const connection = mysql.createConnection({
//        host: process.env.DB_HOST || 'localhost',
//        user: process.env.DB_USER || 'root',
//        password: process.env.DB_PASSWORD || 'admin',
//        database: process.env.DB_NAME || 'anime_database',
//        connectTimeout: 60000  // Тайм-аут в миллисекундах
//    });
//
//    connection.connect((err) => {
//        if (err) {
//            console.error('Error connecting to MySQL:', err);
//            setTimeout(handleDisconnect, 2000);  // Повторное подключение через 2 секунды
//        } else {
//            console.log('Connected to MySQL');
//        }
//    });
//
//    connection.on('error', (err) => {
//        console.error('MySQL error:', err);
//        if (err.code === 'PROTOCOL_CONNECTION_LOST') {
//            handleDisconnect();  // Повторное подключение при потере соединения
//        } else {
//            throw err;
//        }
//    });
//
//    return connection;
//}
//
//const connection = handleDisconnect();

// Настройка multer
const storage = multer.diskStorage({
    destination: function(req, file, cb) {
        cb(null, 'uploads/');
    },
    filename: function(req, file, cb) {
        const fileFormat = file.originalname.split('.')[1]
        const fileName = file.originalname.split('.')[0]
        cb(null, fileName + '_' + new Date().toISOString()
            .split('.')[0]
            .replace(/T/, '_')
            .replace(/[:.-]/g, '_')
            .replace(/T/, '_') + '.' + fileFormat
        );
    }
});

const upload = multer({
    storage: storage,
    limits: {
        fileSize: 1024 * 1024 * 50 // 50mb
    }
});

app.get('/', (req, res) => {
    res.sendFile(__dirname + '/index.html')
});

app.get('/serverStatus', (req, res) => {
    res.json({ status: 'running' });
});

app.get('/dbStatus', (req, res) => {
    pool.query('SELECT 1', (err) => {
        if (err) {
            console.error('Database connection error:', err);
            return res.status(500).json({
                status: 'disconnected',
                error: 'Database connection failed'
            });
        }

        res.json({
            status: 'connected',
            version: '1.0', // Можно добавить дополнительную информацию
            timestamp: new Date().toISOString()
        });
    });
});

app.get('/getAnime', (req, res) => {
    pool.query('SELECT * FROM anime', (err, animeResults) => {
        if (err) {
            console.error('Error fetching anime:', err);
            res.status(500).send('Error fetching anime');
            return;
        }

        let animeData = [];
        let remainingQueries = animeResults.length;

        if (remainingQueries === 0) {
            res.json(animeData);
            return;
        }

        animeResults.forEach((anime) => {
            let seasonsData = [];
            let filmsData = [];
            let charactersData = [];

            // Сначала запрашиваем фильмы
            pool.query(
                'SELECT * FROM film WHERE anime_id = ?',
                [anime.anime_id],
                (err, filmResults) => {
                    if (err) {
                        console.error('Error fetching films:', err);
                        res.status(500).send('Error fetching films');
                        return;
                    }

                    filmsData = filmResults;

                    // Затем запрашиваем сезоны
                    pool.query(
                        'SELECT * FROM season WHERE anime_id = ?',
                        [anime.anime_id],
                        (err, seasonResults) => {
                            if (err) {
                                console.error('Error fetching seasons:', err);
                                res.status(500).send('Error fetching seasons');
                                return;
                            }

                            let remainingSeasonQueries = seasonResults.length;

                            if (remainingSeasonQueries === 0) {
                                // Если нет сезонов, переходим к персонажам
                                fetchCharacters();
                                return;
                            }

                            seasonResults.forEach((season) => {
                                pool.query(
                                    'SELECT * FROM track WHERE season_id = ?',
                                    [season.season_id],
                                    (err, trackResults) => {
                                        if (err) {
                                            console.error('Error fetching tracks:', err);
                                            res.status(500).send('Error fetching tracks');
                                            return;
                                        }

                                        seasonsData.push({ ...season, tracks: trackResults });

                                        remainingSeasonQueries--;
                                        if (remainingSeasonQueries === 0) {
                                            fetchCharacters();
                                        }
                                    }
                                );
                            });
                        }
                    );

                    function fetchCharacters() {
                        pool.query(
                            `
                            SELECT
                                ca2.anime_id,
                                ca2.character_id,
                                ca2.roles
                            FROM character_anime ca
                            JOIN character_anime ca2 ON ca.character_id = ca2.character_id
                            WHERE ca.anime_id = ?
                            ORDER BY ca2.anime_id, ca2.character_id;
                            `,
                            [anime.anime_id],
                            (err, characterResults) => {
                                if (err) {
                                    console.error('Error fetching characters:', err);
                                    res.status(500).send('Error fetching characters');
                                    return;
                                }

                                const charactersByAnime = {};

                                for (const row of characterResults) {
                                    const { anime_id, character_id } = row;

                                    let parsedRoles = [];
                                    try {
                                        parsedRoles = row.roles; // roles — JSON-массив [{role, season}, ...]
                                    } catch (e) {
                                        console.warn(`Invalid JSON in roles for character_id=${character_id}:`, row.roles);
                                    }

                                    if (!charactersByAnime[anime_id]) {
                                        charactersByAnime[anime_id] = [];
                                    }

                                    let characterEntry = charactersByAnime[anime_id].find(c => c.character_id === character_id);
                                    if (!characterEntry) {
                                        characterEntry = {
                                            character_id,
                                            roles: []
                                        };
                                        charactersByAnime[anime_id].push(characterEntry);
                                    }

                                    characterEntry.roles.push(...parsedRoles);
                                }

                                animeData.push({
                                    ...anime,
                                    seasons: seasonsData,
                                    films: filmsData,
                                    characters: charactersByAnime
                                });

                                remainingQueries--;
                                if (remainingQueries === 0) {
                                    res.json(animeData);
                                }
                            }
                        );
                    }
                }
            );
        });
    });
});

app.post('/saveAnime', upload.array('images', 10), (req, res) => {
    const { anime_index, title } = req.body;
    let { original_title } = req.body; if (original_title === 'null') original_title = null;
    let { seasons } = req.body;
    let { anime_url } = req.body; if (anime_url === 'null') anime_url = null;
    let { films } = req.body;
    const { details } = req.body;
    const { previews } = req.body;
    const { characters } = req.body;
    const preview_image_urls = req.files
        ? req.files.map(file => file.path)
        : [];

    let parsedPreviews = [];

    try {
        parsedPreviews = JSON.parse(previews); // если previews приходит как JSON-строка
    } catch (e) {
        console.error('Ошибка при разборе previews:', e);
    }

    const combined = JSON.stringify(parsedPreviews.map((item, index) => ({
        ...item,
        image: preview_image_urls[index] || null
    })));

    seasons = JSON.parse(seasons);
    films = JSON.parse(films);

    let parsedCharacters = [];
    try {
        parsedCharacters = JSON.parse(characters);
    } catch (e) {
        console.error('Ошибка при разборе characters:', e);
    }

    pool.query('INSERT INTO anime (anime_index, title, original_title, preview_images, anime_url, details) VALUES (?, ?, ?, ?, ?, ?)', [anime_index, title, original_title, combined, anime_url, details], (err, result) => {
        if (err) {
            console.error('Error inserting anime:', err);
            res.status(500).send('Error inserting anime');
            return;
        }

        const anime_id = result.insertId;

        seasons.forEach(season => {
            const { status, announcement_date, season_number, season_name, episode_count, watched_date, voice_acting, tracks, type, studio, rating} = season;
            pool.query('INSERT INTO season (anime_id, status, announcement_date, season_number, season_name, episode_count, watched_date, voice_acting, type, studio, rating) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', [anime_id, status, announcement_date, season_number, season_name, episode_count, JSON.stringify(watched_date), JSON.stringify(voice_acting), type, studio, rating], (err, result) => {
                if (err) {
                    console.error('Error inserting season:', err);
                    res.status(500).send('Error inserting season');
                    return;
                }

                const season_id = result.insertId;

                tracks.forEach((track) => {
                    const { track_type, track_number, track_name, track_url } = track;
                    pool.query('INSERT INTO track (season_id, track_type, track_number, track_name, track_url) VALUES (?, ?, ?, ?, ?)', [season_id, track_type, track_number, track_name, track_url], (err) => {
                        if (err) {
                            console.error('Error inserting track:', err);
                            res.status(500).send('Error inserting track');
                            return;
                        }
                    });
                });
            });
        });

        films.forEach((film) => {
            const { title, watched_date, voice_acting, studio, rating } = film;
            pool.query('INSERT INTO film (anime_id, title, watched_date, voice_acting, studio, rating) VALUES (?, ?, ?, ?, ?, ?)', [anime_id, title, JSON.stringify(watched_date), JSON.stringify(voice_acting), studio, rating], (err) => {
                if (err) {
                    console.error('Error inserting film:', err);
                    res.status(500).send('Error inserting film');
                    return;
                }
            });
        });

        // Сохраняем персонажей
        parsedCharacters.forEach(character => {
            const { character_id, roles } = character;

            // Сначала проверяем, есть ли такой персонаж в таблице character
            pool.query(
                'INSERT IGNORE INTO `character` (character_id) VALUES (?)',
                [character_id],
                (err) => {
                    if (err) {
                        console.error('Error inserting character:', err);
                        res.status(500).send('Error inserting character');
                        return;
                    }

                    const rolesJSON = JSON.stringify(roles);

                    pool.query(
                        'INSERT INTO character_anime (character_id, anime_id, roles) VALUES (?, ?, ?)',
                        [character_id, anime_id, rolesJSON],
                        (err) => {
                            if (err) {
                                console.error('Error inserting character_anime:', err);
                                res.status(500).send('Error inserting character_anime');
                                return;
                            }
                        }
                    );
                }
            );
        });

        res.send({ message: 'Anime saved successfully', animeId: anime_id, previewImages: combined});
    });
});

app.delete('/deleteAnime/:id', (req, res) => {
    const { id } = req.params;

    if (isNaN(id)) {
        res.status(400).send('Invalid ID');
        return;
    }

    // Function to retrieve the preview image path
    const getPreviewImagePaths = () => {
        return new Promise((resolve, reject) => {
            pool.query('SELECT preview_images FROM anime WHERE anime_id = ?', [id], (err, results) => {
                if (err) {
                    reject('Error fetching preview images: ' + err);
                } else if (results.length > 0) {
                    try {
                        const previewImages = results[0].preview_images;
                        const imageUrls = previewImages.map(item => item.image).filter(Boolean); // отфильтровывает null/undefined
                        resolve(imageUrls);
                    } catch (parseErr) {
                        reject('Error parsing preview images JSON: ' + parseErr);
                    }
                } else {
                    resolve([]);
                }
            });
        });
    };

    const deleteCharacterAnimeLinks = () => {
        return new Promise((resolve, reject) => {
            pool.query('SELECT character_id FROM character_anime WHERE anime_id = ?', [id], (err, results) => {
                if (err) {
                    reject('Error fetching character links: ' + err);
                } else {
                    const characterIds = results.map(row => row.character_id);

                    // Удаляем связи персонажей с этим аниме
                    pool.query('DELETE FROM character_anime WHERE anime_id = ?', [id], (err) => {
                        if (err) {
                            reject('Error deleting character_anime links: ' + err);
                        } else {
                            // Проверяем для каждого персонажа, остались ли у него другие аниме
                            if (characterIds.length === 0) {
                                resolve();
                                return;
                            }

                            const checkAndDeleteCharacters = characterIds.map(characterId => {
                                return new Promise((resolveCharacter) => {
                                    pool.query('SELECT COUNT(*) AS count FROM character_anime WHERE character_id = ?', [characterId], (err, results) => {
                                        if (err) {
                                            console.error('Error checking character usage:', err);
                                            resolveCharacter(); // Просто продолжаем
                                        } else {
                                            if (results[0].count === 0) {
                                                // Если нет больше связей, удаляем персонажа
                                                pool.query('DELETE FROM `character` WHERE character_id = ?', [characterId], (err) => {
                                                    if (err) {
                                                        console.error('Error deleting character:', err);
                                                    }
                                                    resolveCharacter();
                                                });
                                            } else {
                                                resolveCharacter();
                                            }
                                        }
                                    });
                                });
                            });

                            Promise.all(checkAndDeleteCharacters).then(() => resolve());
                        }
                    });
                }
            });
        });
    };

    // Function to delete tracks related to each season of the anime
    const deleteTracks = () => {
        return new Promise((resolve, reject) => {
            pool.query('DELETE track FROM track INNER JOIN season ON track.season_id = season.season_id WHERE season.anime_id = ?', [id], (err) => {
                if (err) {
                    reject('Error deleting tracks: ' + err);
                } else {
                    resolve();
                }
            });
        });
    };

    // Function to delete all seasons related to the anime
    const deleteSeasons = () => {
        return new Promise((resolve, reject) => {
            pool.query('DELETE FROM season WHERE anime_id = ?', [id], (err) => {
                if (err) {
                    reject('Error deleting seasons: ' + err);
                } else {
                    resolve();
                }
            });
        });
    };

    // Function to delete all films related to the anime
    const deleteFilms = () => {
        return new Promise((resolve, reject) => {
            pool.query('DELETE FROM film WHERE anime_id = ?', [id], (err) => {
                if (err) {
                    reject('Error deleting films: ' + err);
                } else {
                    resolve();
                }
            });
        });
    };

    // Function to delete the anime
    const deleteAnime = () => {
        return new Promise((resolve, reject) => {
            pool.query('DELETE FROM anime WHERE anime_id = ?', [id], (err) => {
                if (err) {
                    reject('Error deleting anime: ' + err);
                } else {
                    resolve();
                }
            });
        });
    };

    // Function to delete the preview image file
    const deletePreviewImageFile = (imageUrls) => {
        return Promise.all(
            imageUrls.map(imageUrl => {
                return new Promise((resolve) => {
                    const filePath = path.resolve(__dirname, imageUrl);
                    fs.unlink(filePath, (err) => {
                        if (err) {
                            console.error(`Error deleting image file ${imageUrl}:`, err);
                        }
                        resolve(); // Удаляем или пропускаем — не блокируем процесс
                    });
                });
            })
        );
    };

    // Perform all operations sequentially
    getPreviewImagePaths()
        .then(filePath => deleteTracks()
            .then(deleteSeasons)
            .then(deleteFilms)
            .then(deleteCharacterAnimeLinks)
            .then(deleteAnime)
            .then(() => deletePreviewImageFile(filePath))
        )
        .then(() => {
            res.send({ message: 'Anime and related data deleted successfully' });
        })
        .catch((error) => {
            console.error(error);
            res.status(500).send(error);
        });
});

app.put('/changeAnime/:id', upload.array('images', 10), (req, res) => {
    const { id } = req.params;

    if (isNaN(id)) {
        res.status(400).send('Invalid ID');
        return;
    }

    const { anime_index, title } = req.body;
    let { original_title } = req.body; if (original_title === 'null') original_title = null;
    let { seasons } = req.body;
    let { anime_url } = req.body; if (anime_url === 'null') anime_url = null;
    let { films } = req.body;
    const { details } = req.body;
    const { previews } = req.body;
    let { characters } = req.body;
    characters = JSON.parse(characters); // [{ character_id, roles }]


    let parsedPreviews = [];

    try {
        parsedPreviews = JSON.parse(previews); // если previews приходит как JSON-строка
    } catch (e) {
        console.error('Ошибка при разборе previews:', e);
    }

    // images может быть строкой или массивом
    let incomingImages = req.body.images || [];
    if (!Array.isArray(incomingImages)) {
        incomingImages = [incomingImages];
    }

    const preview_image_urls = req.files.map(file => file.path); // только новые загруженные файлы
    let fileIndex = 0;

    const combined = JSON.stringify(
        parsedPreviews.map((item, index) => {
            const imageSource = incomingImages[index];
            let image;

            if (imageSource &&
                (imageSource.startsWith(LOCAL_PREFIX)
                    || imageSource.startsWith(LOCAL_PREFIX_PORT))) {
                if (imageSource.startsWith(LOCAL_PREFIX)) {
                    // Заменяем префикс на локальный путь
                    image = imageSource.replace(LOCAL_PREFIX, STORAGE_PREFIX);
                } else if (imageSource.startsWith(LOCAL_PREFIX_PORT)) {
                    // Заменяем префикс на локальный путь
                    image = imageSource.replace(LOCAL_PREFIX_PORT, STORAGE_PREFIX_PORT);
                }

            } else {
                // Новый файл — берём путь из загруженных файлов
                image = preview_image_urls[fileIndex] || null;
                fileIndex++;
            }

            return {
                ...item,
                image
            };
        })
    );

    seasons = JSON.parse(seasons);
    films = JSON.parse(films);

    const fetchCurrentImageURLs = (newImages) => {
        return new Promise((resolve, reject) => {
            pool.query('SELECT preview_images FROM anime WHERE anime_id = ?', [id], (err, results) => {
                if (err) {
                    reject('Error fetching preview images: ' + err);
                } else if (results.length > 0) {
                    try {
                        const previewImages = results[0].preview_images;
                        const currentUrls = previewImages.map(item => item.image).filter(Boolean);

                        // Убедимся, что newImages — массив
                        if (!Array.isArray(newImages)) {
                            newImages = [newImages];
                        }

                        // Вернём только те, которых нет среди новых
                        const toDelete = currentUrls.filter(url => !newImages.includes(url));
                        resolve(toDelete);
                    } catch (parseErr) {
                        reject('Error parsing preview images JSON: ' + parseErr);
                    }
                } else {
                    resolve([]);
                }
            });
        });
    };

    const deleteOldImageFiles = (imageUrls) => {
        return Promise.all(
            imageUrls.map(imageUrl => {
                return new Promise((resolve) => {
                    const filePath = path.resolve(__dirname, imageUrl);
                    fs.unlink(filePath, (err) => {
                        if (err) {
                            console.error(`Error deleting image file ${imageUrl}:`, err);
                        }
                        resolve(); // Удаляем или пропускаем — не блокируем процесс
                    });
                });
            })
        );
    };

    // Function to delete tracks related to each season of the anime
    const deleteTracks = () => {
        return new Promise((resolve, reject) => {
            pool.query('DELETE track FROM track INNER JOIN season ON track.season_id = season.season_id WHERE season.anime_id = ?', [id], (err) => {
                if (err) {
                    reject('Error deleting tracks: ' + err);
                } else {
                    resolve();
                }
            });
        });
    };

    // Function to delete all seasons related to the anime
    const deleteSeasons = () => {
        return new Promise((resolve, reject) => {
            pool.query('DELETE FROM season WHERE anime_id = ?', [id], (err) => {
                if (err) {
                    reject('Error deleting seasons: ' + err);
                } else {
                    resolve();
                }
            });
        });
    };

    // Function to delete all films related to the anime
    const deleteFilms = () => {
        return new Promise((resolve, reject) => {
            pool.query('DELETE FROM film WHERE anime_id = ?', [id], (err) => {
                if (err) {
                    reject('Error deleting films: ' + err);
                } else {
                    resolve();
                }
            });
        });
    };

    // Function to update the anime details
    const updateAnime = () => {
        return new Promise((resolve, reject) => {
            pool.query('UPDATE anime SET anime_index = ?, title = ?, original_title = ?, preview_images = ?, anime_url = ?, details = ? WHERE anime_id = ?',
                [anime_index, title, original_title, combined, anime_url, details, id],
                (err) => {
                    if (err) {
                        reject('Error updating anime: ' + err);
                    } else {
                        resolve();
                    }
                }
            );
        });
    };

    // Function to insert new seasons and tracks
    const insertSeasonsAndTracks = () => {
        return Promise.all(seasons.map(season => {
            return new Promise((resolve, reject) => {
                const { status, announcement_date, season_number, season_name, episode_count, watched_date, tracks, voice_acting, type, studio, rating} = season;
                pool.query('INSERT INTO season (anime_id, status, announcement_date, season_number, season_name, episode_count, watched_date, voice_acting, type, studio, rating) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                    [id, status, announcement_date, season_number, season_name, episode_count, JSON.stringify(watched_date), JSON.stringify(voice_acting), type, studio, rating],
                    (err, result) => {
                        if (err) {
                            reject('Error inserting season: ' + err);
                            return;
                        }

                        const season_id = result.insertId;

                        const insertTracks = tracks.map(track => {
                            return new Promise((resolve, reject) => {
                                const { track_type, track_number, track_name, track_url } = track;
                                pool.query('INSERT INTO track (season_id, track_type, track_number, track_name, track_url) VALUES (?, ?, ?, ?, ?)',
                                    [season_id, track_type, track_number, track_name, track_url],
                                    (err) => {
                                        if (err) {
                                            reject('Error inserting track: ' + err);
                                        } else {
                                            resolve();
                                        }
                                    }
                                );
                            });
                        });

                        Promise.all(insertTracks)
                            .then(() => resolve())
                            .catch(err => reject(err));
                    }
                );
            });
        }));
    };

    // Function to insert new films
    const insertFilms = () => {
        return Promise.all(films.map(film => {
            return new Promise((resolve, reject) => {
                const { title, watched_date, voice_acting, studio, rating } = film;
                pool.query('INSERT INTO film (anime_id, title, watched_date, voice_acting, studio, rating) VALUES (?, ?, ?, ?, ?, ?)',
                    [id, title, JSON.stringify(watched_date), JSON.stringify(voice_acting), studio, rating],
                    (err) => {
                        if (err) {
                            reject('Error inserting film: ' + err);
                        } else {
                            resolve();
                        }
                    }
                );
            });
        }));
    };

    const syncCharacterAnimeLinks = () => {
        return new Promise((resolve, reject) => {
            // Получаем существующие связи персонажей с этим аниме
            pool.query('SELECT character_id FROM character_anime WHERE anime_id = ?', [id], (err, charAnimeResults) => {
                if (err) {
                    reject('Error fetching existing character links: ' + err);
                    return;
                }

                const existingCharacterAnimeIds = charAnimeResults.map(row => row.character_id);
                const incomingCharacterIds = characters.map(c => c.character_id);

                // Получаем ID всех персонажей, существующих в таблице character
                pool.query('SELECT character_id FROM `character`', (err, charResults) => {
                    if (err) {
                        reject('Error fetching characters: ' + err);
                        return;
                    }

                    const existingCharacterIds = charResults.map(row => row.character_id);

                    const toInsertIntoCharacter = characters.filter(c => !existingCharacterIds.includes(c.character_id));
                    const toInsertIntoCharacterAnime = characters.filter(c => !existingCharacterAnimeIds.includes(c.character_id));
                    const toUpdate = characters.filter(c => existingCharacterAnimeIds.includes(c.character_id));
                    const toDelete = existingCharacterAnimeIds.filter(id => !incomingCharacterIds.includes(id));

                    // Вставка новых персонажей в character
                    const insertCharacterPromises = toInsertIntoCharacter.map(c => {
                        return new Promise((resolveInsert) => {
                            pool.query(
                                'INSERT INTO `character` (character_id) VALUES (?)',
                                [c.character_id],
                                err => {
                                    if (err) console.error('Insert into character error:', err);
                                    resolveInsert();
                                }
                            );
                        });
                    });

                    // Вставка новых связей
                    const insertAnimeLinksPromises = toInsertIntoCharacterAnime.map(c => {
                        return new Promise((resolveInsert) => {
                            pool.query(
                                'INSERT INTO character_anime (anime_id, character_id, roles) VALUES (?, ?, ?)',
                                [id, c.character_id, JSON.stringify(c.roles)],
                                err => {
                                    if (err) console.error('Insert character_anime error:', err);
                                    resolveInsert();
                                }
                            );
                        });
                    });

                    // Обновление ролей
                    const updatePromises = toUpdate.map(c => {
                        return new Promise((resolveUpdate) => {
                            pool.query(
                                'UPDATE character_anime SET roles = ? WHERE anime_id = ? AND character_id = ?',
                                [JSON.stringify(c.roles), id, c.character_id],
                                err => {
                                    if (err) console.error('Update character_anime error:', err);
                                    resolveUpdate();
                                }
                            );
                        });
                    });

                    // Удаление старых связей
                    const deletePromises = toDelete.map(character_id => {
                        return new Promise((resolveDelete) => {
                            pool.query(
                                'DELETE FROM character_anime WHERE anime_id = ? AND character_id = ?',
                                [id, character_id],
                                err => {
                                    if (err) console.error('Delete character_anime error:', err);
                                    resolveDelete();
                                }
                            );
                        });
                    });

                    // Выполняем все операции
                    Promise.all([
                        ...insertCharacterPromises,
                        ...insertAnimeLinksPromises,
                        ...updatePromises,
                        ...deletePromises
                    ])
                    .then(() => resolve())
                    .catch(err => reject('Error syncing character and character_anime: ' + err));
                });
            });
        });
    };


    const newImagePaths = JSON.parse(combined).map(item => item.image);

    // Perform all operations sequentially
    fetchCurrentImageURLs(newImagePaths)
        .then(currentImageURLs => {
            deleteOldImageFiles(currentImageURLs)
        })
        .then(deleteTracks)
        .then(deleteSeasons)
        .then(deleteFilms)
        .then(updateAnime)
        .then(syncCharacterAnimeLinks) // 👈 добавили сюда
        .then(insertSeasonsAndTracks)
        .then(insertFilms)
        .then(() => {
            res.send({ message: 'Anime and related data updated successfully', previewImages: combined });
        })
        .catch((error) => {
            console.error(error);
            res.status(500).send(error);
        });
});

app.post('/anilist', async (req, res) => {
    try {
        const response = await fetch('https://graphql.anilist.co/', {
            method: 'POST',  // метод запроса
            headers: {
                'Content-Type': 'application/json',  // тип контента
            },
            body: JSON.stringify(req.body),  // тело запроса
        });

        if (!response.ok) {
            const data = await response.json();
            return res.status(response.status).json({
                error: 'Error with API request',
                anilistResponse: data,  // вложим оригинальный ответ от Anilist
            });
        }

        const data = await response.json();  // получаем данные
        res.json(data);  // отправляем данные клиенту
    } catch (error) {
        // если произошла ошибка в процессе запроса
        res.status(500).json({ error: 'Internal server error' });
    }
});

const { exec } = require('child_process');
const iconv = require('iconv-lite'); // Добавим декодирование кодировок

const getMysqldumpPath = () => {
    // 1. Проверяем явное указание пути
    if (process.env.MYSQLDUMP_PATH && process.env.MYSQLDUMP_PATH !== 'auto') {
        return process.env.MYSQLDUMP_PATH;
    }

    // 2. Автодетект для разных ОС
    const isWindows = process.platform === 'win32';
    const defaultPaths = {
        win32: 'C:\\Program Files\\MySQL\\MySQL Server 8.4\\bin\\mysqldump.exe',
        linux: 'mysqldump',
        darwin: '/usr/local/mysql/bin/mysqldump'
    };

    // 3. Проверяем наличие в PATH
    try {
        require('child_process').execSync(
            isWindows ? 'where mysqldump' : 'which mysqldump',
            { stdio: 'pipe' }
        );
        return 'mysqldump'; // Если найден в PATH
    } catch (e) {
        return defaultPaths[process.platform] || 'mysqldump';
    }
};

app.get('/backupDatabase', async (req, res) => {
    try {
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const backupsDir = path.join(__dirname, 'backups');

        // Создаем директорию, если ее нет
        await fs.promises.mkdir(backupsDir, { recursive: true });

        const filePath = path.join(backupsDir, `backup-${timestamp}.sql`);

        const mysqldumpPath = getMysqldumpPath();

        // Формируем параметры подключения
        const connectionParams = process.platform === 'win32'
            ? '-u root -padmin'
            : '-h mysql-container -P 3306 -u root -padmin';

        const command = `"${mysqldumpPath}" ${connectionParams} --default-character-set=utf8mb4 anime_database --result-file="${filePath}"`;

        // Запускаем mysqldump и ждем завершения
        const errorMessage = await new Promise((resolve, reject) => {
            const child = exec(
                command,
                { encoding: 'buffer' }, // Важно для правильного декодирования
                (error, stdout, stderr) => {
                    if (error) {
                        const decodedStderr = iconv.decode(stderr, 'cp866');
                        console.error('Ошибка mysqldump:', decodedStderr);
                        return reject(decodedStderr);
                    }
                    resolve();
                }
            );
        });

        // Отправляем файл пользователю
        res.setHeader('Content-Disposition', `attachment; filename=backup-${timestamp}.sql`);
        res.setHeader('Content-Type', 'application/sql');
        fs.createReadStream(filePath).pipe(res);

    } catch (error) {
        console.error('Полная ошибка:', error);
        res.status(500).json({
            message: 'Ошибка при создании бэкапа',
            error: error.toString()
        });
    }
});

app.listen(port, '0.0.0.0', () => {
    console.log(`Server is running on port ${port}`);
});
