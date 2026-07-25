/* eslint-disable no-undef */
const express = require('express');
const mysql = require('mysql2');
const bodyParser = require('body-parser');
const cors = require('cors');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const archiver = require('archiver')
const AdmZip = require('adm-zip');

require('dotenv').config();

const app = express();
const APP_PORT = process.env.APP_PORT || 3000;
const DB_NAME = process.env.DB_NAME;
const DB_PORT = process.env.DB_PORT || 3306;
const DB_HOST = process.env.DB_HOST;
const DB_USER = process.env.DB_USER;
const DB_PASSWORD = process.env.DB_PASSWORD;
let pool;
const LOCAL_PREFIX_PORT = `http://localhost:${APP_PORT}/uploads/`;
const STORAGE_PREFIX = 'uploads/';

const REQUIRED_SCHEMA_TABLES = [
    'anime',
    'season',
    'track',
    'film',
    'character',
    'character_anime',
    'watch_sessions',
    'watch_segments',
];
const OPTIONAL_SCHEMA_TABLES = [
    'anime_previews',
    'genres',
    'themes',
    'genres_localization',
    'themes_localization',
    'anime_genres',
    'anime_themes',
    'voice_actings',
    'voice_actings_localization',
    'watch_session_voice_acting',
];

const REQUIRED_SCHEMA_COLUMNS = {
    anime: ['added_index'],
};

const UNUSED_SCHEMA_COLUMNS = {
    anime: ['anime_index', 'preview_images', 'details'],
    season: ['watched_date', 'voice_acting'],
    film: ['watched_date', 'voice_acting']
};

let schemaCheckCache = null;
let schemaCheckCacheAt = 0;
const SCHEMA_CACHE_TTL_MS = 15000;
const MIGRATION_FILE_RE = /^(\d+)_.*\.sql$/i;
const MIGRATIONS_DIR = path.join(__dirname, 'migrations');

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
        host: DB_HOST,
        user: DB_USER,
        password: DB_PASSWORD,
        database: DB_NAME,
        port: Number(DB_PORT),
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0,
        connectTimeout: 10000,
        enableKeepAlive: true,
        keepAliveInitialDelay: 10000
    });

    pool.on('connection', (connection) => {
        console.log('MySQL connection established (ID: ' + connection.threadId + ')');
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

function ensureDirExists(dirPath) {
    if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
    }
}

function query(sql, params = []) {
    return pool.promise().query(sql, params).then(([rows]) => rows);
}

function extractMigrationNumber(value) {
    const source = String(value || '').trim();
    const match = source.match(/^(\d+)$/);
    if (!match) {
        return null;
    }

    const parsed = Number.parseInt(match[1], 10);
    return Number.isFinite(parsed) ? parsed : null;
}

function getLatestServerMigrationNumber() {
    try {
        if (!fs.existsSync(MIGRATIONS_DIR)) {
            return null;
        }

        const files = fs.readdirSync(MIGRATIONS_DIR);
        const migrationNumbers = files
            .map((fileName) => {
                const match = String(fileName).match(MIGRATION_FILE_RE);
                if (!match) {
                    return null;
                }
                return Number.parseInt(match[1], 10);
            })
            .filter((value) => Number.isFinite(value));

        if (migrationNumbers.length === 0) {
            return null;
        }

        return Math.max(...migrationNumbers);
    } catch (error) {
        console.error('Failed to read migrations directory:', error);
        return null;
    }
}

function listServerMigrationFiles() {
    try {
        if (!fs.existsSync(MIGRATIONS_DIR)) {
            return [];
        }

        const files = fs.readdirSync(MIGRATIONS_DIR)
            .filter((fileName) => String(fileName).toLowerCase().endsWith('.sql'))
            .map((fileName) => {
                const match = String(fileName).match(MIGRATION_FILE_RE);
                const migrationNumber = match ? Number.parseInt(match[1], 10) : null;
                return {
                    name: fileName,
                    migrationNumber: Number.isFinite(migrationNumber) ? migrationNumber : null
                };
            })
            .sort((a, b) => {
                const aHasNum = Number.isFinite(a.migrationNumber);
                const bHasNum = Number.isFinite(b.migrationNumber);

                if (aHasNum && bHasNum && a.migrationNumber !== b.migrationNumber) {
                    return a.migrationNumber - b.migrationNumber;
                }

                if (aHasNum !== bHasNum) {
                    return aHasNum ? -1 : 1;
                }

                return a.name.localeCompare(b.name, 'en');
            });

        return files;
    } catch (error) {
        console.error('Failed to read migration files:', error);
        return [];
    }
}

function isSafeTableName(tableName) {
    return /^[0-9A-Za-z_]+$/.test(String(tableName || ''));
}

function getExpectedSchemaTables() {
    return [...new Set([
        ...REQUIRED_SCHEMA_TABLES,
        ...OPTIONAL_SCHEMA_TABLES,
        'migration_history'
    ])].sort((a, b) => a.localeCompare(b, 'en'));
}

async function getAppliedMigrationNamesSafe() {
    try {
        const rows = await query('SELECT migration_name FROM migration_history');
        return new Set(rows.map((row) => String(row.migration_name || '').trim()).filter(Boolean));
    } catch (error) {
        console.error('Failed to read applied migration names:', error);
        return new Set();
    }
}

async function getMysqlVersionSafe() {
    try {
        const rows = await query('SELECT VERSION() AS version');
        return rows?.[0]?.version ? String(rows[0].version) : null;
    } catch (error) {
        console.error('Failed to read MySQL version:', error);
        return null;
    }
}

async function getDatabaseSizeSafe() {
    try {
        const rows = await query(
            `
            SELECT SUM(COALESCE(DATA_LENGTH, 0) + COALESCE(INDEX_LENGTH, 0)) AS databaseSize
            FROM INFORMATION_SCHEMA.TABLES
            WHERE TABLE_SCHEMA = ?
            `,
            [DB_NAME]
        );

        const size = Number(rows?.[0]?.databaseSize);
        return Number.isFinite(size) ? size : 0;
    } catch (error) {
        console.error('Failed to read database size:', error);
        return null;
    }
}

async function getTableRowCountSafe(tableName) {
    if (!isSafeTableName(tableName)) {
        return null;
    }

    try {
        const escapedTableName = `\`${String(tableName).replace(/`/g, '``')}\``;
        const rows = await query(`SELECT COUNT(*) AS total FROM ${escapedTableName}`);
        const total = Number(rows?.[0]?.total);
        return Number.isFinite(total) ? total : null;
    } catch (error) {
        console.error(`Failed to count rows for table ${tableName}:`, error);
        return null;
    }
}

function isImageFilename(fileName) {
    const lower = String(fileName || '').toLowerCase();
    return lower.endsWith('.jpg')
        || lower.endsWith('.jpeg')
        || lower.endsWith('.png')
        || lower.endsWith('.gif')
        || lower.endsWith('.webp')
        || lower.endsWith('.bmp')
        || lower.endsWith('.svg')
        || lower.endsWith('.avif');
}

function isBackupDataFilename(fileName) {
    const lower = String(fileName || '').toLowerCase();
    return lower.endsWith('.zip') || lower.endsWith('.sql');
}

async function getUploadsStatsSafe() {
    const uploadsDir = path.join(__dirname, 'uploads');
    if (!fs.existsSync(uploadsDir)) {
        return {
            directory: uploadsDir,
            imageCount: 0,
            totalBytes: 0,
            fileCount: 0
        };
    }

    try {
        const entries = await fs.promises.readdir(uploadsDir, { withFileTypes: true });
        const files = entries.filter((entry) => entry.isFile());

        let totalBytes = 0;
        let imageCount = 0;

        await Promise.all(
            files.map(async (file) => {
                const filePath = path.join(uploadsDir, file.name);
                const stats = await fs.promises.stat(filePath);

                if (Number.isFinite(stats.size)) {
                    totalBytes += stats.size;
                }

                if (isImageFilename(file.name)) {
                    imageCount += 1;
                }
            })
        );

        return {
            directory: uploadsDir,
            imageCount,
            totalBytes,
            fileCount: files.length
        };
    } catch (error) {
        console.error('Failed to read uploads stats:', error);
        return {
            directory: uploadsDir,
            imageCount: null,
            totalBytes: null,
            fileCount: null
        };
    }
}

async function getBackupsStatsSafe() {
    const backupsDir = path.join(__dirname, 'backups');
    if (!fs.existsSync(backupsDir)) {
        return {
            directory: backupsDir,
            backupCount: 0,
            totalBytes: 0,
            fileCount: 0
        };
    }

    try {
        const entries = await fs.promises.readdir(backupsDir, { withFileTypes: true });
        const backupFiles = entries
            .filter((entry) => entry.isFile() && isBackupDataFilename(entry.name));

        let totalBytes = 0;

        await Promise.all(
            backupFiles.map(async (entry) => {
                const filePath = path.join(backupsDir, entry.name);
                const stats = await fs.promises.stat(filePath);

                if (Number.isFinite(stats.size)) {
                    totalBytes += stats.size;
                }
            })
        );

        return {
            directory: backupsDir,
            backupCount: backupFiles.length,
            totalBytes,
            fileCount: backupFiles.length
        };
    } catch (error) {
        console.error('Failed to read backups stats:', error);
        return {
            directory: backupsDir,
            backupCount: null,
            totalBytes: null,
            fileCount: null
        };
    }
}

async function getLatestAppliedMigrationNumber() {
    const rows = await query(
        `
        SELECT
            MAX(CAST(SUBSTRING_INDEX(migration_name, '_', 1) AS UNSIGNED)) AS migrationNumber
        FROM migration_history
        WHERE migration_name REGEXP '^[0-9]+_'
        `
    );

    return extractMigrationNumber(rows?.[0]?.migrationNumber);
}

async function getLatestAppliedMigrationNumberSafe() {
    try {
        return await getLatestAppliedMigrationNumber();
    } catch (error) {
        console.error('Failed to read latest applied migration number:', error);
        return null;
    }
}

async function getLatestAppliedMigrationInfo() {
    const rows = await query(
        `
        SELECT migration_name, executed_at
        FROM migration_history
        ORDER BY executed_at DESC, migration_name DESC
        LIMIT 1
        `
    );

    const row = rows?.[0] || null;
    if (!row) {
        return {
            migrationName: null,
            executedAt: null
        };
    }

    const migrationName = row?.migration_name ? String(row.migration_name) : null;
    const executedAtRaw = row?.executed_at;
    const executedAtDate = executedAtRaw ? new Date(executedAtRaw) : null;
    const executedAt = executedAtDate && !Number.isNaN(executedAtDate.getTime())
        ? executedAtDate.toISOString()
        : null;

    return {
        migrationName,
        executedAt
    };
}

async function getLatestAppliedMigrationInfoSafe() {
    try {
        return await getLatestAppliedMigrationInfo();
    } catch (error) {
        console.error('Failed to read latest applied migration info:', error);
        return {
            migrationName: null,
            executedAt: null
        };
    }
}

function parseMaybeJson(value, fallback = []) {
    if (value == null) return fallback;
    if (typeof value !== 'string') return value;

    try {
        return JSON.parse(value);
    } catch {
        return fallback;
    }
}

function normalizeStringList(value) {
    const arr = Array.isArray(value) ? value : value ? [value] : [];
    return [...new Set(arr.map((item) => String(item || '').trim()).filter(Boolean))];
}

function normalizePreviewImages(previewImages) {
    const parsed = parseMaybeJson(previewImages, []);
    return Array.isArray(parsed) ? parsed : [];
}

function normalizePreviewRows(previewImages) {
    return normalizePreviewImages(previewImages)
        .map((item) => ({
            season: item?.season ? String(item.season).trim() : null,
            image: normalizeStorageImagePath(item?.image),
            color: Array.isArray(item?.color) ? item.color : (item?.color ? [item.color] : [])
        }))
        .filter((item) => Boolean(item.image));
}

function buildNormalizedDetails(detailsInput) {
    const parsed = parseMaybeJson(detailsInput, {});
    const source = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? { ...parsed } : {};

    delete source.genres;
    delete source.themes;

    return Object.keys(source).length > 0 ? source : null;
}

function extractDetailsPayload(detailsInput) {
    const parsed = parseMaybeJson(detailsInput, {});
    const detailsObj = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};

    const genres = normalizeStringList(detailsObj.genres);
    const themes = normalizeStringList(detailsObj.themes);
    const normalizedDetails = buildNormalizedDetails(detailsObj);

    return {
        genres,
        themes,
        detailsJson: normalizedDetails ? JSON.stringify(normalizedDetails) : null
    };
}

function buildOptionalAvailability(tableSet = new Set()) {
    const hasGenresTaxonomy = tableSet.has('genres') && tableSet.has('anime_genres');
    const hasThemesTaxonomy = tableSet.has('themes') && tableSet.has('anime_themes');

    return {
        previews: tableSet.has('anime_previews'),
        genres: hasGenresTaxonomy,
        themes: hasThemesTaxonomy,
        genresAndThemes: hasGenresTaxonomy && hasThemesTaxonomy,
        localizations: tableSet.has('genres')
            && tableSet.has('themes')
            && tableSet.has('voice_actings')
            && tableSet.has('genres_localization')
            && tableSet.has('themes_localization')
            && tableSet.has('voice_actings_localization')
    };
}

async function getCurrentSchemaSnapshot() {
    const latestDbMigrationNumber = await getLatestAppliedMigrationNumberSafe();
    const latestServerMigrationNumber = getLatestServerMigrationNumber();

    const tables = await query(
        'SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = ?',
        [DB_NAME]
    );

    const tableSet = new Set(tables.map((row) => row.TABLE_NAME));

    const columns = await query(
        'SELECT TABLE_NAME, COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = ?',
        [DB_NAME]
    );

    const columnsByTable = columns.reduce((acc, row) => {
        if (!acc[row.TABLE_NAME]) {
            acc[row.TABLE_NAME] = new Set();
        }
        acc[row.TABLE_NAME].add(row.COLUMN_NAME);
        return acc;
    }, {});

    return {
        latestDbMigrationNumber,
        latestServerMigrationNumber,
        tableSet,
        columnsByTable
    };
}

function extractOptionalFeaturesFromSchemaCheck(schemaCheck = {}) {
    const optionalTableSet = new Set(
        OPTIONAL_SCHEMA_TABLES.filter((tableName) => !(schemaCheck.missingOptionalTables || []).includes(tableName))
    );
    return buildOptionalAvailability(optionalTableSet);
}

const META_TYPE_CONFIG = Object.freeze({
    genres: {
        entityTable: 'genres',
        entityPk: 'id',
        entityNameColumn: 'name',
        localizationTable: 'genres_localization',
        localizationFk: 'genre_id'
    },
    themes: {
        entityTable: 'themes',
        entityPk: 'id',
        entityNameColumn: 'name',
        localizationTable: 'themes_localization',
        localizationFk: 'theme_id'
    },
    voiceActing: {
        entityTable: 'voice_actings',
        entityPk: 'id',
        entityNameColumn: 'name',
        localizationTable: 'voice_actings_localization',
        localizationFk: 'voice_acting_id'
    }
});

function normalizeMetaType(rawType) {
    const type = String(rawType || '').trim();
    return Object.prototype.hasOwnProperty.call(META_TYPE_CONFIG, type) ? type : null;
}

function normalizeMetaInput(value) {
    return String(value || '').trim();
}

function isMetaTypeEditable(type, schemaCheck = {}) {
    const missingOptionalTables = new Set(schemaCheck.missingOptionalTables || []);

    if (type === 'genres') {
        return !missingOptionalTables.has('genres')
            && !missingOptionalTables.has('genres_localization');
    }

    if (type === 'themes') {
        return !missingOptionalTables.has('themes')
            && !missingOptionalTables.has('themes_localization');
    }

    return !missingOptionalTables.has('voice_actings')
        && !missingOptionalTables.has('voice_actings_localization');
}

async function checkSchemaCompatibility() {
    const {
        latestDbMigrationNumber,
        latestServerMigrationNumber,
        tableSet,
        columnsByTable
    } = await getCurrentSchemaSnapshot();

    const missingTables = REQUIRED_SCHEMA_TABLES.filter((table) => !tableSet.has(table));
    const missingOptionalTables = OPTIONAL_SCHEMA_TABLES.filter((table) => !tableSet.has(table));

    const missingRequiredColumns = [];
    Object.entries(REQUIRED_SCHEMA_COLUMNS).forEach(([tableName, columnNames]) => {
        const tableColumns = columnsByTable[tableName] || new Set();
        columnNames.forEach((columnName) => {
            if (!tableColumns.has(columnName)) {
                missingRequiredColumns.push(`${tableName}.${columnName}`);
            }
        });
    });

    const forbiddenColumnsPresent = [];
    Object.entries(UNUSED_SCHEMA_COLUMNS).forEach(([tableName, columnNames]) => {
        const tableColumns = columnsByTable[tableName] || new Set();
        columnNames.forEach((columnName) => {
            if (tableColumns.has(columnName)) {
                forbiddenColumnsPresent.push(`${tableName}.${columnName}`);
            }
        });
    });

    const migrationNumbersMatch = latestServerMigrationNumber == null
        || latestDbMigrationNumber === latestServerMigrationNumber;

    // Optional tables may be absent on partially migrated databases; this should not block startup.
    const migrationBlocking = migrationNumbersMatch || missingOptionalTables.length > 0;

    const ok = missingTables.length === 0
        && missingRequiredColumns.length === 0
        && forbiddenColumnsPresent.length === 0
        && migrationBlocking;

    const optionalFeatures = buildOptionalAvailability(tableSet);

    return {
        ok,
        schemaVersion: latestServerMigrationNumber,
        databaseSchemaVersion: latestDbMigrationNumber,
        missingTables,
        missingOptionalTables,
        missingRequiredColumns,
        forbiddenColumnsPresent,
        migrationNumbersMatch,
        optionalFeatures
    };
}

async function getSchemaCompatibilityCached() {
    const now = Date.now();
    if (schemaCheckCache && (now - schemaCheckCacheAt) < SCHEMA_CACHE_TTL_MS) {
        return schemaCheckCache;
    }

    schemaCheckCache = await checkSchemaCompatibility();
    schemaCheckCacheAt = now;
    return schemaCheckCache;
}

function sendSchemaMismatch(res, schemaCheck) {
    return res.status(409).json({
        status: 'schema_mismatch',
        code: 'SCHEMA_VERSION_MISMATCH',
        message: 'Схема БД не соответствует версии сайта. Запустите миграции.',
        schemaVersion: schemaCheck.schemaVersion,
        databaseSchemaVersion: schemaCheck.databaseSchemaVersion,
        missingTables: schemaCheck.missingTables || [],
        missingOptionalTables: schemaCheck.missingOptionalTables || [],
        missingRequiredColumns: schemaCheck.missingRequiredColumns || [],
        forbiddenColumnsPresent: schemaCheck.forbiddenColumnsPresent || [],
        migrationNumbersMatch: Boolean(schemaCheck.migrationNumbersMatch),
        optionalFeatures: schemaCheck.optionalFeatures || {},
        timestamp: new Date().toISOString()
    });
}

async function ensureSchemaCompatibleResponse(res) {
    try {
        const schemaCheck = await getSchemaCompatibilityCached();
        if (!schemaCheck.ok) {
            sendSchemaMismatch(res, schemaCheck);
            return false;
        }
        return true;
    } catch (error) {
        console.error('Schema check error:', error);
        res.status(500).json({
            status: 'error',
            message: 'Не удалось проверить версию схемы БД',
            error: error.message
        });
        return false;
    }
}

async function getPreviewImagePaths(animeId) {
    const schemaCheck = await getSchemaCompatibilityCached();
    const optionalFeatures = extractOptionalFeaturesFromSchemaCheck(schemaCheck);
    if (!optionalFeatures.previews) {
        return [];
    }

    const results = await query('SELECT image FROM anime_previews WHERE anime_id = ?', [animeId]);
    return results
        .map((row) => normalizeStorageImagePath(row.image))
        .filter(Boolean);
}

async function replaceAnimePreviewRows(animeId, previewRows) {
    const schemaCheck = await getSchemaCompatibilityCached();
    const optionalFeatures = extractOptionalFeaturesFromSchemaCheck(schemaCheck);
    if (!optionalFeatures.previews) {
        return;
    }

    await query('DELETE FROM anime_previews WHERE anime_id = ?', [animeId]);

    await Promise.all(
        previewRows.map((preview) => query(
            'INSERT INTO anime_previews (anime_id, season, image, colors) VALUES (?, ?, ?, ?)',
            [animeId, preview.season || null, preview.image, preview.color.length ? JSON.stringify(preview.color) : null]
        ))
    );
}

async function syncAnimeTaxonomyLinks({ animeId, genres = [], themes = [] }) {
    const schemaCheck = await getSchemaCompatibilityCached();
    const optionalFeatures = extractOptionalFeaturesFromSchemaCheck(schemaCheck);
    if (!optionalFeatures.genres && !optionalFeatures.themes) {
        return;
    }

    const normalizedGenres = normalizeStringList(genres);
    const normalizedThemes = normalizeStringList(themes);

    if (optionalFeatures.genres) {
        await query('DELETE FROM anime_genres WHERE anime_id = ?', [animeId]);
    }
    if (optionalFeatures.themes) {
        await query('DELETE FROM anime_themes WHERE anime_id = ?', [animeId]);
    }

    if (optionalFeatures.genres && normalizedGenres.length > 0) {
        await Promise.all(
            normalizedGenres.map((genreName) => query('INSERT IGNORE INTO genres (name) VALUES (?)', [genreName]))
        );

        const genrePlaceholders = normalizedGenres.map(() => '?').join(', ');
        const genreRows = await query(
            `SELECT id FROM genres WHERE name IN (${genrePlaceholders})`,
            normalizedGenres
        );

        await Promise.all(
            genreRows.map((genreRow) => query(
                'INSERT IGNORE INTO anime_genres (anime_id, genre_id) VALUES (?, ?)',
                [animeId, genreRow.id]
            ))
        );
    }

    if (optionalFeatures.themes && normalizedThemes.length > 0) {
        await Promise.all(
            normalizedThemes.map((themeName) => query('INSERT IGNORE INTO themes (name) VALUES (?)', [themeName]))
        );

        const themePlaceholders = normalizedThemes.map(() => '?').join(', ');
        const themeRows = await query(
            `SELECT id FROM themes WHERE name IN (${themePlaceholders})`,
            normalizedThemes
        );

        await Promise.all(
            themeRows.map((themeRow) => query(
                'INSERT IGNORE INTO anime_themes (anime_id, theme_id) VALUES (?, ?)',
                [animeId, themeRow.id]
            ))
        );
    }
}

async function deleteImageFiles(imageUrls) {
    await Promise.all(
        imageUrls.map(async (imageUrl) => {
            const normalizedImagePath = normalizeStorageImagePath(imageUrl);
            if (!normalizedImagePath || !normalizedImagePath.startsWith('uploads/')) {
                return;
            }

            const filePath = path.resolve(__dirname, normalizedImagePath);
            const uploadsDirPath = path.resolve(__dirname, 'uploads');

            if (!filePath.startsWith(uploadsDirPath + path.sep)) {
                return;
            }

            try {
                await fs.promises.unlink(filePath);
            } catch (error) {
                console.error(`Error deleting image file ${normalizedImagePath}:`, error);
            }
        })
    );
}

async function deleteAnimeRelations(animeId) {
    await query(
        'DELETE track FROM track INNER JOIN season ON track.season_id = season.season_id WHERE season.anime_id = ?',
        [animeId]
    );
    await query('DELETE FROM season WHERE anime_id = ?', [animeId]);
    await query('DELETE FROM film WHERE anime_id = ?', [animeId]);
}

async function deleteCharacterAnimeLinks(animeId) {
    const characterLinks = await query(
        'SELECT character_id FROM character_anime WHERE anime_id = ?',
        [animeId]
    );
    const characterIds = characterLinks.map(row => row.character_id);

    await query('DELETE FROM character_anime WHERE anime_id = ?', [animeId]);

    await Promise.all(
        characterIds.map(async (characterId) => {
            try {
                const results = await query(
                    'SELECT COUNT(*) AS count FROM character_anime WHERE character_id = ?',
                    [characterId]
                );

                if (results[0]?.count === 0) {
                    await query('DELETE FROM `character` WHERE character_id = ?', [characterId]);
                }
            } catch (error) {
                console.error('Error checking character usage:', error);
            }
        })
    );
}

async function syncCharacterAnimeLinks(animeId, characters = []) {
    const [charAnimeResults, charResults] = await Promise.all([
        query('SELECT character_id FROM character_anime WHERE anime_id = ?', [animeId]),
        query('SELECT character_id FROM `character`')
    ]);

    const existingCharacterAnimeIds = new Set(charAnimeResults.map(row => row.character_id));
    const existingCharacterIds = new Set(charResults.map(row => row.character_id));
    const incomingCharacterIds = new Set(characters.map(character => character.character_id));

    await Promise.all(
        characters
            .filter(character => !existingCharacterIds.has(character.character_id))
            .map(character => query(
                'INSERT INTO `character` (character_id) VALUES (?)',
                [character.character_id]
            ).catch(error => {
                console.error('Insert into character error:', error);
            }))
    );

    await Promise.all(
        characters
            .filter(character => !existingCharacterAnimeIds.has(character.character_id))
            .map(character => query(
                'INSERT INTO character_anime (anime_id, character_id, roles) VALUES (?, ?, ?)',
                [animeId, character.character_id, JSON.stringify(character.roles)]
            ).catch(error => {
                console.error('Insert character_anime error:', error);
            }))
    );

    await Promise.all(
        characters
            .filter(character => existingCharacterAnimeIds.has(character.character_id))
            .map(character => query(
                'UPDATE character_anime SET roles = ? WHERE anime_id = ? AND character_id = ?',
                [JSON.stringify(character.roles), animeId, character.character_id]
            ).catch(error => {
                console.error('Update character_anime error:', error);
            }))
    );

    await Promise.all(
        [...existingCharacterAnimeIds]
            .filter(characterId => !incomingCharacterIds.has(characterId))
            .map(characterId => query(
                'DELETE FROM character_anime WHERE anime_id = ? AND character_id = ?',
                [animeId, characterId]
            ).catch(error => {
                console.error('Delete character_anime error:', error);
            }))
    );
}

function sanitizeBackupFilename(originalName) {
    const base = path.basename(originalName);
    // Windows-safe filename: replace reserved characters and control chars
    return base
        .replace(/[<>:"/\\|?*]/g, '_')
        .replace(/\s+/g, ' ')
        .trim();
}

function getUniquePath(dirPath, filename) {
    const ext = path.extname(filename);
    const nameWithoutExt = filename.slice(0, Math.max(0, filename.length - ext.length));

    let candidate = filename;
    let i = 1;
    while (fs.existsSync(path.join(dirPath, candidate))) {
        candidate = `${nameWithoutExt}__${i}${ext}`;
        i += 1;
    }
    return candidate;
}

const backupsUpload = multer({
    storage: multer.diskStorage({
        destination: function (req, file, cb) {
            const backupsDir = path.join(__dirname, 'backups');
            ensureDirExists(backupsDir);
            cb(null, backupsDir);
        },
        filename: function (req, file, cb) {
            const backupsDir = path.join(__dirname, 'backups');
            ensureDirExists(backupsDir);

            const sanitized = sanitizeBackupFilename(file.originalname);
            const unique = getUniquePath(backupsDir, sanitized);
            cb(null, unique);
        }
    }),
    limits: {
        // Бэкап ZIP с изображениями может быть большим
        fileSize: 1024 * 1024 * 1024 // 1gb
    },
    fileFilter: function (req, file, cb) {
        const lower = String(file.originalname || '').toLowerCase();
        const ok = lower.endsWith('.zip') || lower.endsWith('.sql') || lower.endsWith('.metadata.json');
        if (!ok) {
            return cb(new Error('Разрешены только файлы .zip, .sql или .metadata.json'));
        }
        cb(null, true);
    }
});

app.get('/', (req, res) => {
    res.sendFile(__dirname + '/index.html')
});

app.get('/serverStatus', (req, res) => {
    res.json({ status: 'running' });
});

app.post('/uploadBackup', (req, res) => {
    backupsUpload.single('backupFile')(req, res, (err) => {
        if (err) {
            return res.status(400).json({
                message: err.message || 'Ошибка загрузки файла'
            });
        }

        if (!req.file) {
            return res.status(400).json({ message: 'Файл не передан' });
        }

        return res.json({
            ok: true,
            filename: req.file.filename,
            size: req.file.size
        });
    });
});

app.delete('/deleteBackup', async (req, res) => {
    try {
        const backupsDir = path.join(__dirname, 'backups');
        ensureDirExists(backupsDir);

        const name = String(req.query.name || '').trim();
        if (!name) {
            return res.status(400).json({ message: 'Параметр name обязателен' });
        }

        const safeName = path.basename(name);
        const lower = safeName.toLowerCase();
        const isBackupFile = lower.endsWith('.zip') || lower.endsWith('.sql') || lower.endsWith('.metadata.json');
        if (!isBackupFile) {
            return res.status(400).json({ message: 'Недопустимое имя файла' });
        }

        const filePath = path.join(backupsDir, safeName);
        if (!filePath.startsWith(backupsDir)) {
            return res.status(400).json({ message: 'Недопустимый путь файла' });
        }

        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ message: 'Файл не найден' });
        }

        await fs.promises.unlink(filePath);

        // Если это zip/sql — удаляем sidecar метаданные, если есть
        if (lower.endsWith('.zip') || lower.endsWith('.sql')) {
            const metadataName = safeName.replace(/\.(zip|sql)$/i, '.metadata.json');
            const metadataPath = path.join(backupsDir, metadataName);
            try {
                if (fs.existsSync(metadataPath)) {
                    await fs.promises.unlink(metadataPath);
                }
            } catch {
                // ignore
            }
        }

        return res.json({ ok: true });
    } catch (error) {
        console.error('Ошибка при удалении бэкапа:', error);
        return res.status(500).json({ message: 'Ошибка при удалении бэкапа' });
    }
});

app.get('/dbStatus', async (req, res) => {
    try {
        await query('SELECT 1');
    } catch (err) {
        console.error('Database connection error:', err);
        return res.status(500).json({
            status: 'disconnected',
            error: 'Database connection failed'
        });
    }

    let schemaCheck;
    try {
        schemaCheck = await getSchemaCompatibilityCached();
    } catch (error) {
        console.error('Schema check error:', error);
        return res.status(500).json({
            status: 'error',
            message: 'Не удалось проверить версию схемы БД',
            error: error.message
        });
    }

    if (!schemaCheck.ok) {
        return sendSchemaMismatch(res, schemaCheck);
    }

    return res.json({
        status: 'connected',
        version: '1.0',
        schemaVersion: schemaCheck.databaseSchemaVersion,
        serverSchemaVersion: schemaCheck.schemaVersion,
        missingOptionalTables: schemaCheck.missingOptionalTables || [],
        optionalFeatures: schemaCheck.optionalFeatures || {},
        timestamp: new Date().toISOString()
    });
});

app.get('/dbSummary', async (req, res) => {
    try {
        const expectedTables = getExpectedSchemaTables();
        const migrationFiles = listServerMigrationFiles();
        const latestServerMigrationNumber = getLatestServerMigrationNumber();

        const [uploads, backups] = await Promise.all([
            getUploadsStatsSafe(),
            getBackupsStatsSafe()
        ]);

        let dbConnected = true;
        let dbConnectionError = null;
        let schemaCheck = null;
        let mysqlVersion = null;
        let databaseSize = null;
        let appliedMigrationNames = new Set();
        let latestAppliedMigrationInfo = {
            migrationName: null,
            executedAt: null
        };
        let latestAppliedMigrationNumber = null;
        let tableRows = [];

        try {
            await query('SELECT 1');

            const dbRelatedResult = await Promise.all([
                getSchemaCompatibilityCached(),
                getMysqlVersionSafe(),
                getDatabaseSizeSafe(),
                getAppliedMigrationNamesSafe(),
                getLatestAppliedMigrationInfoSafe(),
                getLatestAppliedMigrationNumberSafe(),
                query(
                    `
                    SELECT TABLE_NAME, DATA_LENGTH, INDEX_LENGTH
                    FROM INFORMATION_SCHEMA.TABLES
                    WHERE TABLE_SCHEMA = ?
                    `,
                    [DB_NAME]
                )
            ]);

            schemaCheck = dbRelatedResult[0];
            mysqlVersion = dbRelatedResult[1];
            databaseSize = dbRelatedResult[2];
            appliedMigrationNames = dbRelatedResult[3];
            latestAppliedMigrationInfo = dbRelatedResult[4];
            latestAppliedMigrationNumber = dbRelatedResult[5];
            tableRows = Array.isArray(dbRelatedResult[6]) ? dbRelatedResult[6] : [];
        } catch (error) {
            dbConnected = false;
            dbConnectionError = error?.message || String(error);
            console.error('Database connection error while loading dbSummary:', error);
        }

        const existingTableNames = tableRows
            .map((row) => String(row.TABLE_NAME || '').trim())
            .filter(Boolean)
            .sort((a, b) => a.localeCompare(b, 'en'));

        const existingTableSet = new Set(existingTableNames);
        const missingTables = expectedTables.filter((tableName) => !existingTableSet.has(tableName));
        const unexpectedTables = existingTableNames.filter((tableName) => !expectedTables.includes(tableName));

        const tableSizeByName = new Map(
            tableRows.map((row) => {
                const name = String(row.TABLE_NAME || '').trim();
                const dataLength = Number(row.DATA_LENGTH);
                const indexLength = Number(row.INDEX_LENGTH);
                const safeDataLength = Number.isFinite(dataLength) ? dataLength : 0;
                const safeIndexLength = Number.isFinite(indexLength) ? indexLength : 0;
                return [name, safeDataLength + safeIndexLength];
            })
        );

        const rowCounts = await Promise.all(
            existingTableNames.map(async (tableName) => ({
                name: tableName,
                rowCount: await getTableRowCountSafe(tableName),
                sizeBytes: tableSizeByName.has(tableName) ? tableSizeByName.get(tableName) : null,
                expected: expectedTables.includes(tableName)
            }))
        );

        return res.json({
            status: dbConnected ? 'connected' : 'degraded',
            message: dbConnected
                ? null
                : 'Нет подключения к базе данных. Показаны только данные, не зависящие от БД.',
            dbConnection: {
                connected: dbConnected,
                error: dbConnectionError
            },
            database: DB_NAME,
            generatedAt: new Date().toISOString(),
            mysqlVersion,
            databaseSize,
            uploads,
            backups,
            schema: {
                databaseVersion: dbConnected ? (schemaCheck?.databaseSchemaVersion ?? null) : null,
                serverVersion: schemaCheck?.schemaVersion ?? latestServerMigrationNumber,
                versionsMatch: dbConnected ? Boolean(schemaCheck?.migrationNumbersMatch) : null,
                isCompatible: dbConnected ? Boolean(schemaCheck?.ok) : null
            },
            tables: {
                expected: expectedTables,
                existing: rowCounts,
                missing: missingTables,
                unexpected: unexpectedTables,
                totalExisting: existingTableNames.length
            },
            migrations: {
                directory: MIGRATIONS_DIR,
                files: migrationFiles.map((file) => ({
                    name: file.name,
                    migrationNumber: file.migrationNumber,
                    applied: dbConnected ? appliedMigrationNames.has(file.name) : null
                })),
                latestAppliedMigrationNumber,
                latestAppliedMigrationName: latestAppliedMigrationInfo?.migrationName ?? null,
                latestAppliedExecutedAt: latestAppliedMigrationInfo?.executedAt ?? null,
                latestServerMigrationNumber
            }
        });
    } catch (error) {
        console.error('Error while building dbSummary:', error);
        return res.status(500).json({
            status: 'error',
            message: 'Не удалось сформировать сводку по базе данных',
            error: error.message
        });
    }
});

const migrationJobs = new Map();
let migrationInProgress = false;
let currentMigrationJobId = null;

function pushMigrationJobEvent(jobId, evt) {
    const job = migrationJobs.get(jobId);
    if (!job) return;

    if (!Array.isArray(job.events)) {
        job.events = [];
    }

    job.events.push({
        ts: new Date().toISOString(),
        ...evt
    });

    if (job.events.length > 500) {
        job.events = job.events.slice(-500);
    }

    migrationJobs.set(jobId, job);
}

function updateMigrationJob(jobId, patch) {
    const job = migrationJobs.get(jobId);
    if (!job) return;

    const before = {
        status: job.status,
        message: job.message,
        error: job.error
    };

    Object.assign(job, patch);

    const changed = before.status !== job.status
        || before.message !== job.message
        || before.error !== job.error;

    if (changed) {
        pushMigrationJobEvent(jobId, {
            level: job.status === 'error' ? 'error' : 'info',
            status: job.status,
            message: job.error || job.message || ''
        });
    }

    migrationJobs.set(jobId, job);
}

function streamProcessOutputToMigrationJob(jobId, stream, level) {
    let buffer = '';

    stream.on('data', (chunk) => {
        const text = Buffer.isBuffer(chunk) ? chunk.toString('utf8') : String(chunk || '');
        buffer += text;

        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? '';

        lines
            .map((line) => String(line || '').trim())
            .filter(Boolean)
            .forEach((line) => {
                pushMigrationJobEvent(jobId, {
                    level,
                    status: 'running',
                    message: line
                });
            });
    });

    stream.on('end', () => {
        const tail = String(buffer || '').trim();
        if (!tail) return;

        pushMigrationJobEvent(jobId, {
            level,
            status: 'running',
            message: tail
        });
    });
}

app.post('/runMigrations', async (req, res) => {
    if (migrationInProgress) {
        return res.status(409).json({
            code: 'MIGRATIONS_ALREADY_RUNNING',
            message: 'Миграции уже выполняются. Дождитесь завершения текущего запуска.',
            jobId: currentMigrationJobId
        });
    }

    let schemaCheck;
    try {
        schemaCheck = await getSchemaCompatibilityCached();
    } catch (error) {
        console.error('Schema check error before migration run:', error);
        return res.status(500).json({
            code: 'SCHEMA_CHECK_FAILED',
            message: 'Не удалось проверить версии схемы перед запуском миграций.',
            error: error.message
        });
    }

    if (schemaCheck?.migrationNumbersMatch) {
        const latestAppliedMigrationInfo = await getLatestAppliedMigrationInfoSafe();
        return res.status(409).json({
            code: 'NO_MIGRATIONS_REQUIRED',
            message: 'Миграции не требуются: версии схемы уже совпадают.',
            schemaVersion: schemaCheck?.schemaVersion ?? null,
            databaseSchemaVersion: schemaCheck?.databaseSchemaVersion ?? null,
            lastAppliedMigrationName: latestAppliedMigrationInfo?.migrationName ?? null,
            lastAppliedMigrationExecutedAt: latestAppliedMigrationInfo?.executedAt ?? null
        });
    }

    const scriptPath = path.join(__dirname, 'migrations', 'runMigrations.js');
    if (!fs.existsSync(scriptPath)) {
        return res.status(500).json({
            code: 'MIGRATION_SCRIPT_NOT_FOUND',
            message: 'Скрипт миграций не найден: migrations/runMigrations.js'
        });
    }

    const jobId = randomUUID();
    migrationJobs.set(jobId, {
        jobId,
        status: 'running',
        message: 'Запуск миграций',
        error: null,
        startedAt: new Date().toISOString(),
        finishedAt: null,
        events: []
    });

    pushMigrationJobEvent(jobId, {
        level: 'info',
        status: 'running',
        message: `Запуск скрипта миграций: ${path.basename(scriptPath)}`
    });

    migrationInProgress = true;
    currentMigrationJobId = jobId;
    res.json({ ok: true, jobId });

    const child = spawn(process.execPath, [scriptPath], {
        cwd: __dirname,
        env: process.env,
        stdio: ['ignore', 'pipe', 'pipe']
    });

    streamProcessOutputToMigrationJob(jobId, child.stdout, 'info');
    streamProcessOutputToMigrationJob(jobId, child.stderr, 'error');

    child.on('error', (error) => {
        updateMigrationJob(jobId, {
            status: 'error',
            message: 'Ошибка запуска миграций',
            error: error?.message || String(error),
            finishedAt: new Date().toISOString()
        });
        migrationInProgress = false;
        currentMigrationJobId = null;
    });

    child.on('close', (code) => {
        schemaCheckCache = null;
        schemaCheckCacheAt = 0;

        if (code === 0) {
            updateMigrationJob(jobId, {
                status: 'done',
                message: 'Миграции успешно завершены',
                error: null,
                finishedAt: new Date().toISOString()
            });
        } else {
            updateMigrationJob(jobId, {
                status: 'error',
                message: 'Скрипт миграций завершился с ошибкой',
                error: `Код завершения: ${code}`,
                finishedAt: new Date().toISOString()
            });
        }

        migrationInProgress = false;
        currentMigrationJobId = null;
    });
});

app.get('/runMigrationsStatus', (req, res) => {
    const id = String(req.query.id || '').trim();
    if (!id) {
        return res.status(400).json({ message: 'Параметр id обязателен' });
    }

    const job = migrationJobs.get(id);
    if (!job) {
        return res.status(404).json({ message: 'Job не найден' });
    }

    return res.json(job);
});

app.get('/localizations', async (req, res) => {
    try {
        const local = String(req.query.local || 'ru').trim() || 'ru';

        const schemaCheck = await getSchemaCompatibilityCached();
        const optionalFeatures = extractOptionalFeaturesFromSchemaCheck(schemaCheck);

        const hasGenreTables = !schemaCheck.missingOptionalTables.includes('genres');
        const hasThemeTables = !schemaCheck.missingOptionalTables.includes('themes');
        const hasVoiceActings = !schemaCheck.missingOptionalTables.includes('voice_actings');
        const hasGenreLocalization = !schemaCheck.missingOptionalTables.includes('genres_localization');
        const hasThemeLocalization = !schemaCheck.missingOptionalTables.includes('themes_localization');
        const hasVoiceLocalization = !schemaCheck.missingOptionalTables.includes('voice_actings_localization');

        const [genreRows, themeRows, voiceActingRows] = await Promise.all([
            hasGenreTables
                ? query(
                    hasGenreLocalization
                        ? `
                        SELECT g.name AS dict_key, gl.name AS dict_value
                        FROM genres AS g
                        JOIN genres_localization AS gl ON gl.genre_id = g.id
                        WHERE gl.local = ?
                        ORDER BY gl.name ASC, g.name ASC
                        `
                        : `
                        SELECT g.name AS dict_key, g.name AS dict_value
                        FROM genres AS g
                        ORDER BY g.name ASC
                        `,
                    hasGenreLocalization ? [local] : []
                )
                : Promise.resolve([]),
            hasThemeTables
                ? query(
                    hasThemeLocalization
                        ? `
                        SELECT t.name AS dict_key, tl.name AS dict_value
                        FROM themes AS t
                        JOIN themes_localization AS tl ON tl.theme_id = t.id
                        WHERE tl.local = ?
                        ORDER BY tl.name ASC, t.name ASC
                        `
                        : `
                        SELECT t.name AS dict_key, t.name AS dict_value
                        FROM themes AS t
                        ORDER BY t.name ASC
                        `,
                    hasThemeLocalization ? [local] : []
                )
                : Promise.resolve([]),
            hasVoiceActings
                ? query(
                    hasVoiceLocalization
                        ? `
                        SELECT va.name AS dict_key, val.name AS dict_value
                        FROM voice_actings AS va
                        JOIN voice_actings_localization AS val ON val.voice_acting_id = va.id
                        WHERE val.local = ?
                        ORDER BY va.id ASC
                        `
                        : `
                        SELECT va.name AS dict_key, va.name AS dict_value
                        FROM voice_actings AS va
                        ORDER BY va.id ASC
                        `,
                    hasVoiceLocalization ? [local] : []
                )
                : Promise.resolve([])
        ]);

        const toDictionary = (rows) => rows.reduce((acc, row) => {
            acc[row.dict_key] = row.dict_value;
            return acc;
        }, {});

        return res.json({
            local,
            genres: toDictionary(genreRows),
            themes: toDictionary(themeRows),
            voiceActing: toDictionary(voiceActingRows),
            capabilities: {
                ...optionalFeatures,
                voiceActing: hasVoiceActings,
                genresLocalization: hasGenreLocalization,
                themesLocalization: hasThemeLocalization,
                voiceActingLocalization: hasVoiceLocalization
            }
        });
    } catch (error) {
        console.error('Error fetching localizations:', error);
        return res.status(500).json({
            message: 'Ошибка при загрузке локализаций',
            error: error.message
        });
    }
});

app.post('/localizations/:type', async (req, res) => {
    if (!(await ensureSchemaCompatibleResponse(res))) {
        return;
    }

    const type = normalizeMetaType(req.params.type);
    if (!type) {
        return res.status(400).json({
            message: 'Неизвестный тип справочника'
        });
    }

    const schemaCheck = await getSchemaCompatibilityCached();
    if (!isMetaTypeEditable(type, schemaCheck)) {
        return res.status(409).json({
            message: 'Таблицы справочника или локализации недоступны для выбранного типа'
        });
    }

    const config = META_TYPE_CONFIG[type];
    const local = normalizeMetaInput(req.body.local) || 'ru';
    const key = normalizeMetaInput(req.body.key);
    const value = normalizeMetaInput(req.body.value);

    if (!key || !value) {
        return res.status(400).json({
            message: 'Поля key и value обязательны'
        });
    }

    try {
        await query(
            `INSERT INTO ${config.entityTable} (${config.entityNameColumn}) VALUES (?)`,
            [key]
        );

        const entityRows = await query(
            `SELECT ${config.entityPk} AS id FROM ${config.entityTable} WHERE ${config.entityNameColumn} = ? LIMIT 1`,
            [key]
        );
        const entityId = entityRows[0]?.id;

        if (!entityId) {
            throw new Error('Не удалось определить идентификатор созданного элемента');
        }

        await query(
            `INSERT INTO ${config.localizationTable} (${config.localizationFk}, local, name) VALUES (?, ?, ?)`,
            [entityId, local, value]
        );

        return res.status(201).json({
            type,
            local,
            entry: {
                key,
                value
            }
        });
    } catch (error) {
        if (error?.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'Ключ уже существует'
            });
        }

        console.error(`Error adding localization entry for ${type}:`, error);
        return res.status(500).json({
            message: 'Ошибка при добавлении записи справочника',
            error: error.message
        });
    }
});

app.put('/localizations/:type/:key', async (req, res) => {
    if (!(await ensureSchemaCompatibleResponse(res))) {
        return;
    }

    const type = normalizeMetaType(req.params.type);
    if (!type) {
        return res.status(400).json({
            message: 'Неизвестный тип справочника'
        });
    }

    const schemaCheck = await getSchemaCompatibilityCached();
    if (!isMetaTypeEditable(type, schemaCheck)) {
        return res.status(409).json({
            message: 'Таблицы справочника или локализации недоступны для выбранного типа'
        });
    }

    const config = META_TYPE_CONFIG[type];
    const currentKey = normalizeMetaInput(req.params.key);
    const nextKey = normalizeMetaInput(req.body.nextKey ?? req.body.key);
    const nextValue = normalizeMetaInput(req.body.nextValue ?? req.body.value);
    const local = normalizeMetaInput(req.body.local) || 'ru';

    if (!currentKey || !nextKey || !nextValue) {
        return res.status(400).json({
            message: 'Поля key и value обязательны'
        });
    }

    try {
        const entityRows = await query(
            `SELECT ${config.entityPk} AS id FROM ${config.entityTable} WHERE ${config.entityNameColumn} = ? LIMIT 1`,
            [currentKey]
        );
        const entityId = entityRows[0]?.id;

        if (!entityId) {
            return res.status(404).json({
                message: 'Элемент справочника не найден'
            });
        }

        await query(
            `UPDATE ${config.entityTable} SET ${config.entityNameColumn} = ? WHERE ${config.entityPk} = ?`,
            [nextKey, entityId]
        );

        await query(
            `
            INSERT INTO ${config.localizationTable} (${config.localizationFk}, local, name)
            VALUES (?, ?, ?)
            ON DUPLICATE KEY UPDATE name = VALUES(name)
            `,
            [entityId, local, nextValue]
        );

        return res.json({
            type,
            local,
            previousKey: currentKey,
            entry: {
                key: nextKey,
                value: nextValue
            }
        });
    } catch (error) {
        if (error?.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                message: 'Ключ уже существует'
            });
        }

        console.error(`Error updating localization entry for ${type}:`, error);
        return res.status(500).json({
            message: 'Ошибка при обновлении записи справочника',
            error: error.message
        });
    }
});

app.delete('/localizations/:type/:key', async (req, res) => {
    if (!(await ensureSchemaCompatibleResponse(res))) {
        return;
    }

    const type = normalizeMetaType(req.params.type);
    if (!type) {
        return res.status(400).json({
            message: 'Неизвестный тип справочника'
        });
    }

    const schemaCheck = await getSchemaCompatibilityCached();
    if (!isMetaTypeEditable(type, schemaCheck)) {
        return res.status(409).json({
            message: 'Таблицы справочника или локализации недоступны для выбранного типа'
        });
    }

    const config = META_TYPE_CONFIG[type];
    const key = normalizeMetaInput(req.params.key);
    if (!key) {
        return res.status(400).json({
            message: 'Параметр key обязателен'
        });
    }

    try {
        const entityRows = await query(
            `SELECT ${config.entityPk} AS id FROM ${config.entityTable} WHERE ${config.entityNameColumn} = ? LIMIT 1`,
            [key]
        );
        const entityId = entityRows[0]?.id;

        if (!entityId) {
            return res.status(404).json({
                message: 'Элемент справочника не найден'
            });
        }

        await query(
            `DELETE FROM ${config.entityTable} WHERE ${config.entityPk} = ?`,
            [entityId]
        );

        return res.json({
            type,
            deletedKey: key
        });
    } catch (error) {
        console.error(`Error deleting localization entry for ${type}:`, error);
        return res.status(500).json({
            message: 'Ошибка при удалении записи справочника',
            error: error.message
        });
    }
});

app.get('/getAnime', async (req, res) => {
    if (!(await ensureSchemaCompatibleResponse(res))) {
        return;
    }

    try {
        const schemaCheck = await getSchemaCompatibilityCached();
        const optionalFeatures = extractOptionalFeaturesFromSchemaCheck(schemaCheck);
        const animeResults = await query('SELECT * FROM anime');

        const animeData = await Promise.all(
            animeResults.map(async (anime) => {
                const [filmsData, seasonResults, characterResults, previewRows, genreRows, themeRows] = await Promise.all([
                    query('SELECT * FROM film WHERE anime_id = ?', [anime.anime_id]),
                    query('SELECT * FROM season WHERE anime_id = ?', [anime.anime_id]),
                    query(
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
                        [anime.anime_id]
                    ),
                    optionalFeatures.previews
                        ? query('SELECT season, image, colors FROM anime_previews WHERE anime_id = ? ORDER BY id ASC', [anime.anime_id])
                        : Promise.resolve([]),
                    optionalFeatures.genres
                        ? query(
                            `
                            SELECT g.name
                            FROM anime_genres ag
                            JOIN genres g ON g.id = ag.genre_id
                            WHERE ag.anime_id = ?
                            ORDER BY g.name ASC
                            `,
                            [anime.anime_id]
                        )
                        : Promise.resolve([]),
                    optionalFeatures.themes
                        ? query(
                            `
                            SELECT t.name
                            FROM anime_themes at
                            JOIN themes t ON t.id = at.theme_id
                            WHERE at.anime_id = ?
                            ORDER BY t.name ASC
                            `,
                            [anime.anime_id]
                        )
                        : Promise.resolve([])
                ]);

                const seasonWatchMap = await buildLegacySeasonWatchDataBySeasonIds(
                    seasonResults.map((season) => season.season_id)
                );

                const filmWatchMap = await buildLegacyFilmWatchDataByFilmIds(
                    filmsData.map((film) => film.film_id)
                );

                const seasonsData = await Promise.all(
                    seasonResults.map(async (season) => {
                        const legacyWatch = seasonWatchMap.get(season.season_id) || { watched_date: [], voice_acting: [] };
                        const trackRows = await query('SELECT * FROM track WHERE season_id = ?', [season.season_id]);

                        return {
                            ...season,
                            watched_date: legacyWatch.watched_date,
                            voice_acting: legacyWatch.voice_acting,
                            tracks: trackRows.map((track) => {
                                const normalizedTrack = normalizeTrackPayload(track);
                                return {
                                    ...track,
                                    track_name: normalizedTrack.track_name,
                                    track_author: normalizedTrack.track_author
                                };
                            })
                        };
                    })
                );

                const normalizedFilmsData = filmsData.map((film) => {
                    const legacyWatch = filmWatchMap.get(film.film_id) || { watched_date: [], voice_acting: [] };

                    return {
                        ...film,
                        watched_date: legacyWatch.watched_date,
                        voice_acting: legacyWatch.voice_acting
                    };
                });

                const charactersByAnime = characterResults.reduce((acc, row) => {
                    const { anime_id, character_id } = row;
                    const parsedRoles = Array.isArray(row.roles) ? row.roles : parseMaybeJson(row.roles, []);

                    if (!acc[anime_id]) {
                        acc[anime_id] = [];
                    }

                    let characterEntry = acc[anime_id].find(character => character.character_id === character_id);
                    if (!characterEntry) {
                        characterEntry = {
                            character_id,
                            roles: []
                        };
                        acc[anime_id].push(characterEntry);
                    }

                    characterEntry.roles.push(...parsedRoles);
                    return acc;
                }, {});

                // details JSON column was removed by migrations; build client payload from normalized links.
                const normalizedDetails = {
                    genres: genreRows.map((row) => row.name),
                    themes: themeRows.map((row) => row.name)
                };

                const normalizedPreviews = previewRows.map((row) => ({
                    season: row.season,
                    image: row.image,
                    color: (() => {
                        const parsedColor = parseMaybeJson(row.colors, []);
                        if (Array.isArray(parsedColor)) return parsedColor;
                        return parsedColor ? [parsedColor] : [];
                    })()
                }));

                return {
                    ...anime,
                    details: normalizedDetails,
                    anime_previews: normalizedPreviews,
                    preview_images: normalizedPreviews,
                    seasons: seasonsData,
                    films: normalizedFilmsData,
                    characters: charactersByAnime
                };
            })
        );

        res.json(animeData);
    } catch (error) {
        console.error('Error fetching anime:', error);
        res.status(500).send('Error fetching anime');
    }
});

app.post('/saveAnime', upload.array('images', 10), async (req, res) => {
    if (!(await ensureSchemaCompatibleResponse(res))) {
        return;
    }

    try {
        const { added_index, title } = req.body;
        const addedIndex = parseAddedIndex(added_index);
        if (addedIndex === null) {
            return res.status(400).json({ message: 'Поле added_index должно быть целым числом больше 0' });
        }

        const original_title = toNullableString(req.body.original_title);
        const anime_url = toNullableString(req.body.anime_url);
        const seasons = parseMaybeJson(req.body.seasons, []);
        const films = parseMaybeJson(req.body.films, []);
        const characters = parseMaybeJson(req.body.characters, []);
        const parsedPreviews = parseMaybeJson(req.body.previews, []);

        const uploadedPreviewPaths = (req.files || []).map((file) => file.path);
        const combinedPreviews = parsedPreviews.map((item, index) => ({
            ...item,
            image: uploadedPreviewPaths[index] || null
        }));

        const normalizedPreviewRows = normalizePreviewRows(combinedPreviews);
        const { genres, themes } = extractDetailsPayload(req.body.details);

        const insertResult = await query(
            'INSERT INTO anime (added_index, title, original_title, anime_url) VALUES (?, ?, ?, ?)',
            [addedIndex, title, original_title, anime_url]
        );
        const animeId = insertResult.insertId;

        await Promise.all([
            insertSeasonsAndTracks(animeId, seasons),
            insertFilms(animeId, films),
            syncCharacterAnimeLinks(animeId, characters),
            replaceAnimePreviewRows(animeId, normalizedPreviewRows),
            syncAnimeTaxonomyLinks({ animeId, genres, themes })
        ]);

        return res.send({
            message: 'Anime saved successfully',
            animeId,
            previewImages: JSON.stringify(normalizedPreviewRows)
        });
    } catch (error) {
        console.error('Error saving anime:', error);
        return res.status(500).send('Error saving anime');
    }
});

function toNullableString(value) {
    return value === 'null' ? null : value;
}

function parseAddedIndex(value) {
    const parsed = Number.parseInt(String(value ?? '').trim(), 10);
    if (!Number.isFinite(parsed) || parsed < 1) {
        return null;
    }

    return parsed;
}

function hasExplicitPort(rawUrl) {
    try {
        const parsed = new URL(String(rawUrl || ''));
        return Boolean(parsed.port);
    } catch {
        return false;
    }
}

function mapPreviewSourceToStoragePath(imageSource) {
    if (!imageSource) return null;
    if (imageSource.startsWith('uploads/')) return imageSource;
    if (imageSource.startsWith('uploads\\')) return imageSource.replace(/\\/g, '/');
    if (imageSource.startsWith(LOCAL_PREFIX_PORT)) return imageSource.replace(LOCAL_PREFIX_PORT, STORAGE_PREFIX);

    // Generic absolute URL support, e.g. http://<host>:<port>/uploads/<file>
    const uploadsMarker = '/uploads/';
    const markerIndex = imageSource.indexOf(uploadsMarker);
    if (markerIndex !== -1) {
        if (!hasExplicitPort(imageSource)) {
            return null;
        }
        return imageSource.slice(markerIndex + 1);
    }

    return null;
}

function normalizeStorageImagePath(imageSource) {
    if (!imageSource) return null;

    const raw = String(imageSource).trim();
    if (!raw) return null;

    const mapped = mapPreviewSourceToStoragePath(raw) ?? raw;
    return mapped.replace(/\\/g, '/');
}

function buildCombinedPreviewImages({ previews, incomingImages, uploadedFiles }) {
    const previewImageUrls = uploadedFiles.map(file => file.path);
    let fileIndex = 0;

    return previews.map((item, index) => ({
        ...item,
        image: mapPreviewSourceToStoragePath(incomingImages[index]) ?? previewImageUrls[fileIndex++] ?? null
    }));
}

function normalizeLegacySeasonWatchInput(watchedDateInput) {
    const parsed = parseMaybeJson(watchedDateInput, []);
    if (!Array.isArray(parsed)) return [];

    return parsed.map((session) => {
        const segments = Array.isArray(session) ? session : [];

        return segments
            .map((segment) => {
                const episodeFrom = Number.parseInt(segment?.from, 10);
                const episodeTo = Number.parseInt(segment?.to, 10);
                const rawDate = segment?.date;

                if (!Number.isFinite(episodeFrom) || episodeFrom <= 0) return null;
                if (!Number.isFinite(episodeTo) || episodeTo <= 0) return null;
                if (!rawDate) return null;

                const parsedDate = new Date(rawDate);
                if (Number.isNaN(parsedDate.getTime())) return null;

                return {
                    from: episodeFrom,
                    to: episodeTo,
                    date: parsedDate
                };
            })
            .filter(Boolean);
    });
}

function normalizeLegacyVoiceActingInput(voiceActingInput) {
    const parsed = parseMaybeJson(voiceActingInput, []);
    if (!Array.isArray(parsed)) return [];

    return parsed.map((item) => {
        if (Array.isArray(item)) {
            const first = item.map((value) => String(value || '').trim()).find(Boolean);
            return first || null;
        }

        const value = String(item || '').trim();
        return value || null;
    });
}

function normalizeLegacyFilmWatchInput(watchedDateInput) {
    const parsed = parseMaybeJson(watchedDateInput, []);
    if (!Array.isArray(parsed)) return [];

    return parsed
        .map((value) => {
            if (!value) return null;

            const parsedDate = new Date(value);
            if (Number.isNaN(parsedDate.getTime())) return null;

            return parsedDate;
        })
        .filter(Boolean);
}

async function syncSeasonWatchData(seasonId, watchedDateInput, voiceActingInput) {
    const normalizedSessions = normalizeLegacySeasonWatchInput(watchedDateInput);
    const normalizedVoiceActing = normalizeLegacyVoiceActingInput(voiceActingInput);
    const sessionCount = Math.max(normalizedSessions.length, normalizedVoiceActing.length);

    for (let watchIteration = 0; watchIteration < sessionCount; watchIteration += 1) {
        const insertSessionResult = await query(
            'INSERT INTO watch_sessions (season_id, watch_iteration) VALUES (?, ?)',
            [seasonId, watchIteration]
        );

        const watchSessionId = insertSessionResult.insertId;
        const sessionSegments = normalizedSessions[watchIteration] || [];

        if (sessionSegments.length > 0) {
            await Promise.all(
                sessionSegments.map((segment) => query(
                    'INSERT INTO watch_segments (watch_session_id, episode_from, episode_to, `date`) VALUES (?, ?, ?, ?)',
                    [watchSessionId, segment.from, segment.to, segment.date]
                ))
            );
        }

        const voiceActingName = normalizedVoiceActing[watchIteration];
        if (voiceActingName) {
            await query('INSERT IGNORE INTO voice_actings (name) VALUES (?)', [voiceActingName]);
            const voiceRows = await query('SELECT id FROM voice_actings WHERE name = ? LIMIT 1', [voiceActingName]);
            const voiceActingId = voiceRows[0]?.id;

            if (voiceActingId) {
                await query(
                    'INSERT IGNORE INTO watch_session_voice_acting (watch_session_id, voice_acting_id) VALUES (?, ?)',
                    [watchSessionId, voiceActingId]
                );
            }
        }
    }
}

async function syncFilmWatchData(filmId, watchedDateInput, voiceActingInput) {
    const normalizedDates = normalizeLegacyFilmWatchInput(watchedDateInput);
    const normalizedVoiceActing = normalizeLegacyVoiceActingInput(voiceActingInput);
    const sessionCount = Math.max(normalizedDates.length, normalizedVoiceActing.length);

    for (let watchIteration = 0; watchIteration < sessionCount; watchIteration += 1) {
        const insertSessionResult = await query(
            'INSERT INTO watch_sessions (film_id, watch_iteration) VALUES (?, ?)',
            [filmId, watchIteration]
        );

        const watchSessionId = insertSessionResult.insertId;
        const watchDate = normalizedDates[watchIteration] || null;

        if (watchDate) {
            await query(
                'INSERT INTO watch_segments (watch_session_id, episode_from, episode_to, `date`) VALUES (?, ?, ?, ?)',
                [watchSessionId, 1, 1, watchDate]
            );
        }

        const voiceActingName = normalizedVoiceActing[watchIteration];
        if (voiceActingName) {
            await query('INSERT IGNORE INTO voice_actings (name) VALUES (?)', [voiceActingName]);
            const voiceRows = await query('SELECT id FROM voice_actings WHERE name = ? LIMIT 1', [voiceActingName]);
            const voiceActingId = voiceRows[0]?.id;

            if (voiceActingId) {
                await query(
                    'INSERT IGNORE INTO watch_session_voice_acting (watch_session_id, voice_acting_id) VALUES (?, ?)',
                    [watchSessionId, voiceActingId]
                );
            }
        }
    }
}

function normalizeWatchSegmentDateForClient(value) {
    if (!value) return null;
    if (value instanceof Date) return value.toISOString();
    return String(value);
}

function normalizeTrackPayload(track = {}) {
    const rawName = track?.track_name == null ? '' : String(track.track_name);
    const rawAuthor = track?.track_author == null ? '' : String(track.track_author);

    let normalizedName = rawName.trim();
    let normalizedAuthor = rawAuthor.trim();

    if (!normalizedAuthor && normalizedName) {
        const dashCount = (normalizedName.match(/-/g) || []).length;
        if (dashCount === 1) {
            const [authorPart, namePart] = normalizedName.split('-');
            normalizedAuthor = String(authorPart || '').trim();
            normalizedName = String(namePart || '').trim();
        }
    }

    return {
        track_name: normalizedName,
        track_author: normalizedAuthor || null
    };
}

async function buildLegacySeasonWatchDataBySeasonIds(seasonIds = []) {
    const normalizedSeasonIds = [...new Set(seasonIds.map((id) => Number(id)).filter((id) => Number.isFinite(id) && id > 0))];
    const watchBySeasonId = new Map();

    normalizedSeasonIds.forEach((seasonId) => {
        watchBySeasonId.set(seasonId, {
            watched_date: [],
            voice_acting: []
        });
    });

    if (normalizedSeasonIds.length === 0) {
        return watchBySeasonId;
    }

    const seasonPlaceholders = normalizedSeasonIds.map(() => '?').join(', ');
    const sessionRows = await query(
        `SELECT id, season_id, watch_iteration FROM watch_sessions WHERE season_id IN (${seasonPlaceholders}) ORDER BY season_id ASC, watch_iteration ASC, id ASC`,
        normalizedSeasonIds
    );

    if (sessionRows.length === 0) {
        return watchBySeasonId;
    }

    const sessionIds = sessionRows.map((row) => row.id);
    const sessionPlaceholders = sessionIds.map(() => '?').join(', ');

    const [segmentRows, voiceRows] = await Promise.all([
        query(
            `SELECT watch_session_id, episode_from, episode_to, \`date\` FROM watch_segments WHERE watch_session_id IN (${sessionPlaceholders}) ORDER BY watch_session_id ASC, id ASC`,
            sessionIds
        ),
        query(
            `
            SELECT wsva.watch_session_id, va.name
            FROM watch_session_voice_acting wsva
            JOIN voice_actings va ON va.id = wsva.voice_acting_id
            WHERE wsva.watch_session_id IN (${sessionPlaceholders})
            ORDER BY wsva.watch_session_id ASC, wsva.id ASC
            `,
            sessionIds
        )
    ]);

    const segmentsBySessionId = segmentRows.reduce((acc, row) => {
        if (!acc.has(row.watch_session_id)) {
            acc.set(row.watch_session_id, []);
        }

        acc.get(row.watch_session_id).push({
            from: row.episode_from,
            to: row.episode_to,
            date: normalizeWatchSegmentDateForClient(row.date)
        });

        return acc;
    }, new Map());

    const voicesBySessionId = voiceRows.reduce((acc, row) => {
        if (!acc.has(row.watch_session_id)) {
            acc.set(row.watch_session_id, []);
        }

        acc.get(row.watch_session_id).push(row.name);
        return acc;
    }, new Map());

    sessionRows.forEach((sessionRow) => {
        const seasonPayload = watchBySeasonId.get(sessionRow.season_id) || { watched_date: [], voice_acting: [] };
        const watchIteration = Number(sessionRow.watch_iteration);
        const safeWatchIteration = Number.isFinite(watchIteration) && watchIteration >= 0 ? watchIteration : 0;

        while (seasonPayload.watched_date.length <= safeWatchIteration) {
            seasonPayload.watched_date.push([]);
        }

        while (seasonPayload.voice_acting.length <= safeWatchIteration) {
            seasonPayload.voice_acting.push(null);
        }

        seasonPayload.watched_date[safeWatchIteration] = segmentsBySessionId.get(sessionRow.id) || [];

        const sessionVoices = voicesBySessionId.get(sessionRow.id) || [];
        seasonPayload.voice_acting[safeWatchIteration] = sessionVoices[0] || null;

        watchBySeasonId.set(sessionRow.season_id, seasonPayload);
    });

    return watchBySeasonId;
}

async function buildLegacyFilmWatchDataByFilmIds(filmIds = []) {
    const normalizedFilmIds = [...new Set(filmIds.map((id) => Number(id)).filter((id) => Number.isFinite(id) && id > 0))];
    const watchByFilmId = new Map();

    normalizedFilmIds.forEach((filmId) => {
        watchByFilmId.set(filmId, {
            watched_date: [],
            voice_acting: []
        });
    });

    if (normalizedFilmIds.length === 0) {
        return watchByFilmId;
    }

    const filmPlaceholders = normalizedFilmIds.map(() => '?').join(', ');
    const sessionRows = await query(
        `SELECT id, film_id, watch_iteration FROM watch_sessions WHERE film_id IN (${filmPlaceholders}) ORDER BY film_id ASC, watch_iteration ASC, id ASC`,
        normalizedFilmIds
    );

    if (sessionRows.length === 0) {
        return watchByFilmId;
    }

    const sessionIds = sessionRows.map((row) => row.id);
    const sessionPlaceholders = sessionIds.map(() => '?').join(', ');

    const [segmentRows, voiceRows] = await Promise.all([
        query(
            `SELECT watch_session_id, \`date\` FROM watch_segments WHERE watch_session_id IN (${sessionPlaceholders}) ORDER BY watch_session_id ASC, id ASC`,
            sessionIds
        ),
        query(
            `
            SELECT wsva.watch_session_id, va.name
            FROM watch_session_voice_acting wsva
            JOIN voice_actings va ON va.id = wsva.voice_acting_id
            WHERE wsva.watch_session_id IN (${sessionPlaceholders})
            ORDER BY wsva.watch_session_id ASC, wsva.id ASC
            `,
            sessionIds
        )
    ]);

    const dateBySessionId = segmentRows.reduce((acc, row) => {
        if (!acc.has(row.watch_session_id)) {
            acc.set(row.watch_session_id, normalizeWatchSegmentDateForClient(row.date));
        }

        return acc;
    }, new Map());

    const voicesBySessionId = voiceRows.reduce((acc, row) => {
        if (!acc.has(row.watch_session_id)) {
            acc.set(row.watch_session_id, []);
        }

        acc.get(row.watch_session_id).push(row.name);
        return acc;
    }, new Map());

    sessionRows.forEach((sessionRow) => {
        const filmPayload = watchByFilmId.get(sessionRow.film_id) || { watched_date: [], voice_acting: [] };
        const watchIteration = Number(sessionRow.watch_iteration);
        const safeWatchIteration = Number.isFinite(watchIteration) && watchIteration >= 0 ? watchIteration : 0;

        while (filmPayload.watched_date.length <= safeWatchIteration) {
            filmPayload.watched_date.push(null);
        }

        while (filmPayload.voice_acting.length <= safeWatchIteration) {
            filmPayload.voice_acting.push(null);
        }

        filmPayload.watched_date[safeWatchIteration] = dateBySessionId.get(sessionRow.id) || null;

        const sessionVoices = voicesBySessionId.get(sessionRow.id) || [];
        filmPayload.voice_acting[safeWatchIteration] = sessionVoices[0] || null;

        watchByFilmId.set(sessionRow.film_id, filmPayload);
    });

    return watchByFilmId;
}

async function insertSeasonsAndTracks(animeId, seasons) {
    await Promise.all(
        seasons.map(async (season) => {
            const { status, announcement_date, season_number, season_name, episode_count, episode_duration, watched_date, watched_index, tracks, voice_acting, type, studio, rating } = season;
            const parsedEpisodeDuration = Number.parseInt(String(episode_duration ?? '').trim(), 10);
            const normalizedEpisodeDuration = Number.isFinite(parsedEpisodeDuration) && parsedEpisodeDuration > 0
                ? parsedEpisodeDuration
                : null;
            const result = await query(
                'INSERT INTO season (anime_id, status, announcement_date, season_number, season_name, episode_count, episode_duration, watched_index, type, studio, rating) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                [animeId, status, announcement_date, season_number, season_name, episode_count, normalizedEpisodeDuration, watched_index ?? null, type, studio, rating]
            );

            await Promise.all(
                (tracks || []).map((track) => {
                    const normalizedTrack = normalizeTrackPayload(track);

                    return query(
                        'INSERT INTO track (season_id, track_type, track_number, track_name, track_author, track_url) VALUES (?, ?, ?, ?, ?, ?)',
                        [
                            result.insertId,
                            track.track_type,
                            track.track_number,
                            normalizedTrack.track_name,
                            normalizedTrack.track_author,
                            track.track_url
                        ]
                    );
                })
            );

            await syncSeasonWatchData(result.insertId, watched_date, voice_acting);
        })
    );
}

async function insertFilms(animeId, films) {
    await Promise.all(
        films.map(async (film) => {
            const result = await query(
                'INSERT INTO film (anime_id, title, watched_index, studio, rating) VALUES (?, ?, ?, ?, ?)',
                [animeId, film.title, film.watched_index ?? null, film.studio, film.rating]
            );

            await syncFilmWatchData(result.insertId, film.watched_date, film.voice_acting);
        })
    );
}

app.delete('/deleteAnime/:id', async (req, res) => {
    if (!(await ensureSchemaCompatibleResponse(res))) {
        return;
    }

    const animeId = Number(req.params.id);

    if (Number.isNaN(animeId)) {
        res.status(400).send('Invalid ID');
        return;
    }

    try {
        const previewImagePaths = await getPreviewImagePaths(animeId);

        await deleteAnimeRelations(animeId);
        await deleteCharacterAnimeLinks(animeId);
        await query('DELETE FROM anime WHERE anime_id = ?', [animeId]);
        await deleteImageFiles(previewImagePaths);

        res.send({ message: 'Anime and related data deleted successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).send(String(error));
    }
});

app.put('/changeAnime/:id', upload.array('images', 10), async (req, res) => {
    if (!(await ensureSchemaCompatibleResponse(res))) {
        return;
    }

    const animeId = Number(req.params.id);

    if (Number.isNaN(animeId)) {
        res.status(400).send('Invalid ID');
        return;
    }

    const { added_index, title, previews } = req.body;
    const addedIndex = parseAddedIndex(added_index);
    if (addedIndex === null) {
        res.status(400).json({ message: 'Поле added_index должно быть целым числом больше 0' });
        return;
    }

    const original_title = toNullableString(req.body.original_title);
    const anime_url = toNullableString(req.body.anime_url);
    const seasons = parseMaybeJson(req.body.seasons, []);
    const films = parseMaybeJson(req.body.films, []);
    const characters = parseMaybeJson(req.body.characters, []);
    const parsedPreviews = parseMaybeJson(previews, []);
    const incomingImages = Array.isArray(req.body.images) ? req.body.images : req.body.images ? [req.body.images] : [];
    const combined = buildCombinedPreviewImages({
        previews: parsedPreviews,
        incomingImages,
        uploadedFiles: req.files || []
    });
    const normalizedPreviewRows = normalizePreviewRows(combined);
    const { genres, themes } = extractDetailsPayload(req.body.details);

    try {
        const nextImagePathSet = new Set(
            normalizedPreviewRows
                .map((item) => normalizeStorageImagePath(item.image))
                .filter(Boolean)
        );
        const currentImagePaths = await getPreviewImagePaths(animeId);
        const staleImagePaths = currentImagePaths.filter(
            (imagePath) => !nextImagePathSet.has(normalizeStorageImagePath(imagePath))
        );

        await deleteImageFiles(staleImagePaths);
        await deleteAnimeRelations(animeId);
        await query(
            'UPDATE anime SET added_index = ?, title = ?, original_title = ?, anime_url = ? WHERE anime_id = ?',
            [addedIndex, title, original_title, anime_url, animeId]
        );
        await syncCharacterAnimeLinks(animeId, characters);
        await insertSeasonsAndTracks(animeId, seasons);
        await insertFilms(animeId, films);
        await replaceAnimePreviewRows(animeId, normalizedPreviewRows);
        await syncAnimeTaxonomyLinks({ animeId, genres, themes });

        res.send({ message: 'Anime and related data updated successfully', previewImages: JSON.stringify(normalizedPreviewRows) });
    } catch (error) {
        console.error(error);
        res.status(500).send(String(error));
    }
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
        res.status(500).json({ error: 'Internal server error: ' + error.toString() });
    }
});

const { exec, spawn } = require('child_process');
const iconv = require('iconv-lite'); // Добавим декодирование кодировок
const { randomUUID } = require('crypto');

const getMySqlDumpPath = () => {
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
    } catch {
        return defaultPaths[process.platform] || 'mysqldump';
    }
};

async function createFullZipBackup({ backupsDir, backupMode }) {
    let tempDir;
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');

    try {
        // Создаем временную директорию для подготовки архива
        tempDir = path.join(__dirname, `temp-backup-${timestamp}`);
        await fs.promises.mkdir(tempDir, { recursive: true });

        // Создаем директорию бэкапов, если ее нет
        await fs.promises.mkdir(backupsDir, { recursive: true });

        const sqlFilePath = path.join(tempDir, `backup-${timestamp}.sql`);

        // Получаем информацию о количестве записей в таблицах
        let tableStats = {};

        // Получаем список всех таблиц в базе данных
        await new Promise((resolve, reject) => {
            pool.query(
                `SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = '${DB_NAME}'`,
                (err, results) => {
                    if (err) {
                        console.error('Ошибка при получении списка таблиц:', err);
                        tableStats = { error: 'Не удалось получить статистику таблиц' };
                        resolve();
                        return;
                    }

                    // Для каждой таблицы получаем количество записей
                    const tablePromises = results.map(table => {
                        return new Promise((tableResolve) => {
                            const escapedTableName = `\`${table.TABLE_NAME}\``;
                            pool.query(
                                `SELECT COUNT(*) as count FROM ${escapedTableName}`,
                                (err, countResults) => {
                                    if (err) {
                                        console.error(`Ошибка при подсчете записей в таблице ${table.TABLE_NAME}:`, err);
                                        tableStats[table.TABLE_NAME] = 'Ошибка';
                                    } else {
                                        tableStats[table.TABLE_NAME] = countResults[0].count;
                                    }
                                    tableResolve();
                                }
                            );
                        });
                    });

                    Promise.all(tablePromises).then(resolve).catch(reject);
                }
            );
        });

        // Создаем дамп базы данных
        const mySqlDumpPath = getMySqlDumpPath();
        const connectionParams = process.platform === 'win32'
            ? `-u ${DB_USER} -p${DB_PASSWORD}`
            : `-h ${DB_HOST} -P ${DB_PORT} -u ${DB_USER} -p${DB_PASSWORD}`;

        const command = `"${mySqlDumpPath}" ${connectionParams} --default-character-set=utf8mb4 ${DB_NAME} --result-file="${sqlFilePath}"`;

        await new Promise((resolve, reject) => {
            exec(
                command,
                { encoding: 'buffer' },
                (error, stdout, stderr) => {
                    if (error) {
                        const decodedStderr = iconv.decode(stderr, 'cp866');
                        console.error('Ошибка mysqldump:', decodedStderr);
                        return reject(new Error(decodedStderr));
                    }
                    resolve();
                }
            );
        });

        // Получаем количество изображений
        let imageCount = 0;
        const uploadsDir = path.join(__dirname, 'uploads');
        const backupUploadsDir = path.join(tempDir, 'uploads');

        if (fs.existsSync(uploadsDir)) {
            await fs.promises.mkdir(backupUploadsDir, { recursive: true });

            const files = await fs.promises.readdir(uploadsDir);
            imageCount = files.filter(file => {
                const sourcePath = path.join(uploadsDir, file);
                return fs.existsSync(sourcePath) && fs.statSync(sourcePath).isFile();
            }).length;

            // Копируем файлы
            for (const file of files) {
                const sourcePath = path.join(uploadsDir, file);
                const destPath = path.join(backupUploadsDir, file);

                const stats = await fs.promises.stat(sourcePath);
                if (stats.isFile()) {
                    await fs.promises.copyFile(sourcePath, destPath);
                }
            }
        }

        const latestDbMigrationNumber = await getLatestAppliedMigrationNumberSafe();

        // Создаем файл с метаданными
        const metadata = {
            timestamp: new Date().toISOString(),
            schemaVersion: latestDbMigrationNumber,
            backupMode: backupMode,
            tableStats: tableStats,
            imageCount: imageCount,
            database: DB_NAME
        };

        const metadataPath = path.join(tempDir, 'metadata.json');
        await fs.promises.writeFile(metadataPath, JSON.stringify(metadata, null, 2));

        // Создаем ZIP-архив
        const zipFileName = `${backupMode}-backup-${timestamp}.zip`;
        const zipFilePath = path.join(backupsDir, zipFileName);
        const output = fs.createWriteStream(zipFilePath);
        const archive = archiver('zip', {
            zlib: { level: 9 }
        });

        await new Promise((resolve, reject) => {
            output.on('close', resolve);
            output.on('error', reject);
            archive.on('error', reject);

            archive.pipe(output);

            archive.file(sqlFilePath, { name: `backup-${timestamp}.sql` });
            archive.file(metadataPath, { name: 'metadata.json' });

            if (fs.existsSync(backupUploadsDir)) {
                archive.directory(backupUploadsDir, 'uploads');
            }

            archive.finalize();
        });

        // Сохраняем метаданные отдельно для быстрого доступа
        const metadataBackupPath = path.join(backupsDir, `${backupMode}-backup-${timestamp}.metadata.json`);
        await fs.promises.writeFile(metadataBackupPath, JSON.stringify(metadata, null, 2));

        return {
            zipFileName,
            zipFilePath,
            metadata
        };
    } finally {
        if (tempDir && fs.existsSync(tempDir)) {
            try {
                await fs.promises.rm(tempDir, { recursive: true, force: true });
            } catch (cleanupError) {
                console.error('Ошибка при очистке временных файлов:', cleanupError);
            }
        }
    }
}

app.get('/backupDatabase', async (req, res) => {
    try {
        const backupsDir = path.join(__dirname, 'backups');

        const modeRaw = String(req.query.mode || '').toLowerCase();
        const backupMode = (modeRaw === 'auto' || modeRaw === 'automatic') ? 'automatic' : 'manual';
        
        const created = await createFullZipBackup({ backupsDir, backupMode });

        // Отправляем ZIP-архив пользователю
        res.setHeader('Content-Disposition', `attachment; filename=${created.zipFileName}`);
        res.setHeader('Content-Type', 'application/zip');

        const fileStream = fs.createReadStream(created.zipFilePath);
        fileStream.pipe(res);
    } catch (error) {
        console.error('Полная ошибка:', error);

        res.status(500).json({
            message: 'Ошибка при создании бэкапа',
            error: error.toString()
        });
    }
});

app.get('/getBackups', async (req, res) => {
    try {
        const backupsDir = path.join(__dirname, 'backups');
        
        if (!fs.existsSync(backupsDir)) {
            return res.json([]);
        }

        const files = await fs.promises.readdir(backupsDir);
        
        const backupFiles = files.filter(file => 
            file.endsWith('.zip') || file.endsWith('.sql')
        );

        const readMetadataFromZip = (zipPath) => {
            try {
                const zip = new AdmZip(zipPath);
                const entry = zip.getEntry('metadata.json');
                if (!entry) return null;
                const content = entry.getData().toString('utf8');
                return JSON.parse(content);
            } catch {
                return null;
            }
        };

        const backups = await Promise.all(
            backupFiles.map(async (file) => {
                const filePath = path.join(backupsDir, file);
                const stats = await fs.promises.stat(filePath);
                
                // Пытаемся загрузить метаданные
                let metadata = null;

                // 1) Для ZIP сначала пробуем прочитать metadata.json из архива
                if (file.endsWith('.zip')) {
                    metadata = readMetadataFromZip(filePath);
                }

                // 2) Если не нашли в ZIP (или это SQL), ищем рядом как раньше
                const metadataPath = path.join(backupsDir, file.replace(/\.(zip|sql)$/, '.metadata.json'));
                
                try {
                    if (!metadata) {
                        await fs.promises.access(metadataPath);
                        const metadataContent = await fs.promises.readFile(metadataPath, 'utf8');
                        metadata = JSON.parse(metadataContent);
                    }
                } catch {
                    // Метаданные не найдены или повреждены - это нормально для старых бэкапов
                }
                
                return {
                    name: file,
                    size: stats.size,
                    modified: stats.mtime,
                    type: file.endsWith('.zip') ? 'zip' : 'sql',
                    path: filePath,
                    metadata: metadata
                };
            })
        );

        backups.sort((a, b) => new Date(b.modified) - new Date(a.modified));

        res.json(backups);

    } catch (error) {
        console.error('Ошибка при получении списка бэкапов:', error);
        res.status(500).json({
            message: 'Ошибка при получении списка бэкапов',
            error: error.message
        });
    }
});

function escapeRegExp(string) {
    return String(string).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function scanSqlFileForRequiredTables(sqlFilePath, requiredTables) {
    const foundTables = new Set();
    const patterns = requiredTables.map((table) => {
        const t = escapeRegExp(table);
        return {
            table,
            re: new RegExp(
                '(?:CREATE\\s+TABLE|INSERT\\s+INTO|ALTER\\s+TABLE|DROP\\s+TABLE\\s+IF\\s+EXISTS|LOCK\\s+TABLES)\\s+`?' + t + '`?',
                'i'
            )
        };
    });

    await new Promise((resolve, reject) => {
        const stream = fs.createReadStream(sqlFilePath, { encoding: 'utf8' });

        let tail = '';
        stream.on('data', (chunk) => {
            const text = tail + chunk;

            for (const { table, re } of patterns) {
                if (!foundTables.has(table) && re.test(text)) {
                    foundTables.add(table);
                }
            }

            // keep a small tail for patterns spanning chunk boundary
            tail = text.slice(-512);

            if (foundTables.size === requiredTables.length) {
                stream.destroy();
                resolve();
            }
        });

        stream.on('error', reject);
        stream.on('close', resolve);
    });

    const missingTables = requiredTables.filter((t) => !foundTables.has(t));
    return {
        foundTables: Array.from(foundTables),
        missingTables
    };
}

function scanSqlTextForRequiredTables(sqlText, requiredTables) {
    const foundTables = new Set();

    for (const table of requiredTables) {
        const t = escapeRegExp(table);
        const re = new RegExp(
            '(?:CREATE\\s+TABLE|INSERT\\s+INTO|ALTER\\s+TABLE|DROP\\s+TABLE\\s+IF\\s+EXISTS|LOCK\\s+TABLES)\\s+`?' + t + '`?',
            'i'
        );
        if (re.test(sqlText)) {
            foundTables.add(table);
        }
    }

    const missingTables = requiredTables.filter((t) => !foundTables.has(t));
    return {
        foundTables: Array.from(foundTables),
        missingTables
    };
}

app.get('/verifyBackup', async (req, res) => {
    try {
        const backupsDir = path.join(__dirname, 'backups');
        ensureDirExists(backupsDir);

        const name = String(req.query.name || '').trim();
        if (!name) {
            return res.status(400).json({ message: 'Параметр name обязателен' });
        }

        const safeName = path.basename(name);
        const lower = safeName.toLowerCase();
        const isZip = lower.endsWith('.zip');
        const isSql = lower.endsWith('.sql');
        if (!isZip && !isSql) {
            return res.status(400).json({ message: 'Поддерживаются только .zip и .sql' });
        }

        const filePath = path.join(backupsDir, safeName);
        if (!filePath.startsWith(backupsDir)) {
            return res.status(400).json({ message: 'Недопустимый путь файла' });
        }
        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ message: 'Файл не найден' });
        }

        const requiredTables = [
            'anime',
            'season',
            'track',
            'film',
            'character',
            'character_anime',
            'anime_previews',
            'genres',
            'themes',
            'genres_localization',
            'themes_localization',
            'voice_actings_localization',
            'anime_genres',
            'anime_themes',
            'watch_sessions',
            'watch_segments',
            'voice_actings',
            'watch_session_voice_acting'
        ];

        if (isSql) {
            const sqlCheck = await scanSqlFileForRequiredTables(filePath, requiredTables);
            return res.json({
                ok: sqlCheck.missingTables.length === 0,
                type: 'sql',
                name: safeName,
                requiredTables,
                foundTables: sqlCheck.foundTables,
                missingTables: sqlCheck.missingTables
            });
        }

        // ZIP case
        const zip = new AdmZip(filePath);
        const entries = zip.getEntries();

        // Find SQL entry inside zip
        const sqlEntry = entries.find((e) => !e.isDirectory && String(e.entryName).toLowerCase().endsWith('.sql'));
        if (!sqlEntry) {
            return res.json({
                ok: false,
                type: 'zip',
                name: safeName,
                requiredTables,
                foundTables: [],
                missingTables: requiredTables,
                images: {
                    hasUploadsFolder: entries.some((e) => String(e.entryName).replace(/\\/g, '/').startsWith('uploads/')),
                    imageCount: 0,
                    hasImages: false
                },
                message: 'В ZIP не найден SQL файл (.sql)'
            });
        }

        const sqlText = sqlEntry.getData().toString('utf8');
        const sqlCheck = scanSqlTextForRequiredTables(sqlText, requiredTables);

        const imageExt = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.svg']);
        let imageCount = 0;
        let hasUploadsFolder = false;

        for (const e of entries) {
            const normalized = String(e.entryName).replace(/\\/g, '/');
            if (normalized.startsWith('uploads/')) {
                hasUploadsFolder = true;
                if (!e.isDirectory) {
                    const ext = path.extname(normalized).toLowerCase();
                    if (imageExt.has(ext)) {
                        imageCount += 1;
                    }
                }
            }
        }

        return res.json({
            ok: sqlCheck.missingTables.length === 0,
            type: 'zip',
            name: safeName,
            requiredTables,
            foundTables: sqlCheck.foundTables,
            missingTables: sqlCheck.missingTables,
            images: {
                hasUploadsFolder,
                imageCount,
                hasImages: imageCount > 0
            }
        });
    } catch (error) {
        console.error('Ошибка при проверке бэкапа:', error);
        return res.status(500).json({
            message: 'Ошибка при проверке бэкапа',
            error: error.message
        });
    }
});

// ---------------------- Restore backup (job-based) ----------------------

const restoreJobs = new Map();
let restoreInProgress = false;

function stepToPercent(step) {
    switch (String(step || '')) {
        case 'init':
            return 1;
        case 'validate':
            return 10;
        case 'safety-backup':
            return 25;
        case 'extract':
            return 40;
        case 'restore-db':
            return 75;
        case 'run-migrations':
            return 85;
        case 'restore-uploads':
            return 90;
        case 'done':
            return 100;
        case 'error':
            return 100;
        default:
            return null;
    }
}

function pushRestoreJobEvent(jobId, evt) {
    const job = restoreJobs.get(jobId);
    if (!job) return;

    if (!Array.isArray(job.events)) {
        job.events = [];
    }

    job.events.push({
        ts: new Date().toISOString(),
        ...evt
    });

    // Keep bounded history
    if (job.events.length > 200) {
        job.events = job.events.slice(-200);
    }

    restoreJobs.set(jobId, job);
}

function getMysqlClientPath() {
    if (process.env.MYSQL_PATH && process.env.MYSQL_PATH !== 'auto') {
        return process.env.MYSQL_PATH;
    }

    const isWindows = process.platform === 'win32';
    try {
        require('child_process').execSync(
            isWindows ? 'where mysql' : 'which mysql',
            { stdio: 'pipe' }
        );
        return 'mysql';
    } catch {
        return isWindows ? 'mysql.exe' : 'mysql';
    }
}

function getMysqlConnectionArgs() {
    const connectionParams = process.platform === 'win32'
        ? `-u ${DB_USER} -p${DB_PASSWORD}`
        : `-h ${DB_HOST} -P ${DB_PORT} -u ${DB_USER} -p${DB_PASSWORD}`;

    // IMPORTANT: -pPASSWORD must not have a space
    return connectionParams;
}

function updateRestoreJob(jobId, patch) {
    const job = restoreJobs.get(jobId);
    if (!job) return;

    const before = {
        status: job.status,
        step: job.step,
        message: job.message,
        error: job.error
    };

    Object.assign(job, patch);

    // Update percent if step changed
    const percent = stepToPercent(job.step);
    if (percent !== null) {
        job.percent = percent;
    }

    const after = {
        status: job.status,
        step: job.step,
        message: job.message,
        error: job.error
    };

    const changed =
        before.status !== after.status ||
        before.step !== after.step ||
        before.message !== after.message ||
        before.error !== after.error;

    if (changed) {
        pushRestoreJobEvent(jobId, after);
    }

    restoreJobs.set(jobId, job);
}

function runCommand(command) {
    return new Promise((resolve, reject) => {
        exec(
            command,
            {
                encoding: 'buffer',
                maxBuffer: 50 * 1024 * 1024
            },
            (error, stdout, stderr) => {
                if (error) {
                    const out = stdout ? stdout.toString('utf8') : '';
                    // stderr may be localized on Windows; iconv decode attempt
                    let errText = '';
                    try {
                        errText = iconv.decode(stderr, 'cp866');
                    } catch {
                        errText = stderr ? stderr.toString('utf8') : '';
                    }
                    return reject(new Error([errText, out].filter(Boolean).join('\n') || String(error)));
                }
                resolve({
                    stdout: stdout ? stdout.toString('utf8') : '',
                    stderr: stderr ? stderr.toString('utf8') : ''
                });
            }
        );
    });
}

function safeJoin(baseDir, relativePath) {
    const normalized = String(relativePath).replace(/\\/g, '/');
    if (normalized.includes('..')) {
        return null;
    }
    const outPath = path.join(baseDir, normalized);
    if (!outPath.startsWith(baseDir)) {
        return null;
    }
    return outPath;
}

async function readBackupMetadata({ backupsDir, safeName, filePath, isZip }) {
    // 1) ZIP: try metadata.json inside archive
    if (isZip) {
        try {
            const zip = new AdmZip(filePath);
            const entry = zip.getEntry('metadata.json');
            if (entry) {
                const content = entry.getData().toString('utf8');
                return JSON.parse(content);
            }
        } catch {
            // ignore
        }
    }

    // 2) Sidecar: backup-xxx.metadata.json
    const sidecar = path.join(backupsDir, safeName.replace(/\.(zip|sql)$/i, '.metadata.json'));
    try {
        if (fs.existsSync(sidecar)) {
            const text = await fs.promises.readFile(sidecar, 'utf8');
            return JSON.parse(text);
        }
    } catch {
        // ignore
    }

    return null;
}

async function createSafetySqlBackup(backupsDir, includeUploads) {
    // Если пользователь собирается восстанавливать uploads/, то и защитный бэкап
    // лучше делать полноценным ZIP (SQL + uploads), используя уже готовую логику.
    if (includeUploads) {
        const created = await createFullZipBackup({ backupsDir, backupMode: 'automatic' });
        return { zipName: created.zipFileName };
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const sqlName = `safety-backup-${timestamp}.sql`;
    const sqlPath = path.join(backupsDir, sqlName);

    const mySqlDumpPath = getMySqlDumpPath();
    const args = getMysqlConnectionArgs();

    // Use mysqldump to file (no uploads, faster)
    const command = `"${mySqlDumpPath}" ${args} --default-character-set=utf8mb4 ${DB_NAME} --result-file="${sqlPath}"`;
    await runCommand(command);

    const latestDbMigrationNumber = await getLatestAppliedMigrationNumberSafe();
    const metadata = {
        timestamp: new Date().toISOString(),
        schemaVersion: latestDbMigrationNumber,
        backupMode: 'automatic',
        database: DB_NAME,
        type: 'safety-sql'
    };
    const metaPath = path.join(backupsDir, sqlName.replace(/\.sql$/i, '.metadata.json'));
    await fs.promises.writeFile(metaPath, JSON.stringify(metadata, null, 2));

    return { sqlName };
}

async function extractZipToTemp({ zipPath, tempDir, includeUploads }) {
    const zip = new AdmZip(zipPath);
    const entries = zip.getEntries();

    const sqlEntry = entries.find((e) => !e.isDirectory && String(e.entryName).toLowerCase().endsWith('.sql'));
    if (!sqlEntry) {
        throw new Error('В ZIP не найден SQL файл (.sql)');
    }

    const sqlTempPath = path.join(tempDir, 'restore.sql');
    await fs.promises.writeFile(sqlTempPath, sqlEntry.getData());

    let uploadsTempPath = null;
    if (includeUploads) {
        uploadsTempPath = path.join(tempDir, 'uploads');
        await fs.promises.mkdir(uploadsTempPath, { recursive: true });

        for (const e of entries) {
            const normalized = String(e.entryName).replace(/\\/g, '/');
            if (!normalized.startsWith('uploads/')) continue;

            const rel = normalized.slice('uploads/'.length);
            const destBase = uploadsTempPath;
            const dest = safeJoin(destBase, rel);
            if (!dest) continue;

            if (e.isDirectory) {
                await fs.promises.mkdir(dest, { recursive: true });
            } else {
                await fs.promises.mkdir(path.dirname(dest), { recursive: true });
                await fs.promises.writeFile(dest, e.getData());
            }
        }
    }

    return { sqlTempPath, uploadsTempPath };
}

async function replaceUploadsFolder({ uploadsTempPath }) {
    const uploadsDir = path.join(__dirname, 'uploads');
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const oldDir = path.join(__dirname, `uploads__old_${timestamp}`);

    if (!uploadsTempPath || !fs.existsSync(uploadsTempPath)) {
        return;
    }

    if (fs.existsSync(uploadsDir)) {
        await fs.promises.rename(uploadsDir, oldDir);
    }

    await fs.promises.rename(uploadsTempPath, uploadsDir);

    // Best-effort cleanup of old uploads
    try {
        if (fs.existsSync(oldDir)) {
            await fs.promises.rm(oldDir, { recursive: true, force: true });
        }
    } catch {
        // ignore
    }
}

async function restoreDatabaseFromSql(sqlFilePath) {
    const mysqlPath = getMysqlClientPath();
    const args = getMysqlConnectionArgs();

    // To avoid fragile identifier quoting across shells, allow only safe MySQL identifiers here
    const safeDb = String(DB_NAME);
    if (!/^[0-9A-Za-z_]+$/.test(safeDb)) {
        throw new Error('Недопустимое имя базы данных для восстановления');
    }

    const recreateCommand = `"${mysqlPath}" ${args} -e "DROP DATABASE IF EXISTS ${safeDb}; CREATE DATABASE ${safeDb} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"`;
    await runCommand(recreateCommand);

    // Import via shell redirection
    const importCommand = `"${mysqlPath}" ${args} ${safeDb} < "${sqlFilePath}"`;
    await runCommand(importCommand);
}

async function runMigrationsAfterRestore() {
    const scriptPath = path.join(__dirname, 'migrations', 'runMigrations.js');

    if (!fs.existsSync(scriptPath)) {
        throw new Error('Скрипт миграций не найден: migrations/runMigrations.js');
    }

    // Use current node executable to avoid PATH/environment differences.
    const command = `"${process.execPath}" "${scriptPath}"`;
    await runCommand(command);
}

app.post('/restoreBackup', async (req, res) => {
    try {
        if (restoreInProgress) {
            return res.status(409).json({ message: 'Уже выполняется восстановление. Дождитесь завершения.' });
        }

        const backupsDir = path.join(__dirname, 'backups');
        ensureDirExists(backupsDir);

        const name = String(req.body?.name || '').trim();
        const includeUploads = Boolean(req.body?.includeUploads);
        const createSafetyBackup = Boolean(req.body?.createSafetyBackup);
        const runMigrations = req.body?.runMigrations === undefined
            ? true
            : Boolean(req.body?.runMigrations);

        if (!name) {
            return res.status(400).json({ message: 'Поле name обязательно' });
        }

        const safeName = path.basename(name);
        const lower = safeName.toLowerCase();
        const isZip = lower.endsWith('.zip');
        const isSql = lower.endsWith('.sql');
        if (!isZip && !isSql) {
            return res.status(400).json({ message: 'Поддерживаются только .zip и .sql' });
        }

        if (includeUploads && !isZip) {
            return res.status(400).json({ message: 'includeUploads доступен только для ZIP' });
        }

        const filePath = path.join(backupsDir, safeName);
        if (!filePath.startsWith(backupsDir)) {
            return res.status(400).json({ message: 'Недопустимый путь файла' });
        }
        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ message: 'Файл не найден' });
        }

        const metadata = await readBackupMetadata({ backupsDir, safeName, filePath, isZip });
        const rawBackupSchema = metadata?.schemaVersion;
        const backupSchema = extractMigrationNumber(metadata?.schemaVersion);

        if (rawBackupSchema == null || String(rawBackupSchema).trim() === '') {
            return res.status(409).json({
                message: 'Версия схемы в metadata бэкапа неизвестна. Восстановление недоступно.'
            });
        }

        if (backupSchema == null) {
            return res.status(409).json({
                message: `Версия схемы в metadata бэкапа имеет нечисловой формат (${String(rawBackupSchema)}). Восстановление недоступно.`
            });
        }

        const jobId = randomUUID();
        const job = {
            jobId,
            status: 'running',
            step: 'init',
            message: 'Подготовка',
            error: null,
            percent: 1,
            events: [],
            startedAt: new Date().toISOString(),
            finishedAt: null
        };
        restoreJobs.set(jobId, job);
        restoreInProgress = true;

        pushRestoreJobEvent(jobId, { status: 'running', step: 'init', message: 'Подготовка', error: null });

        res.json({ ok: true, jobId });

        // Run job in background
        (async () => {
            let tempDir = null;
            try {
                updateRestoreJob(jobId, { step: 'validate', message: 'Проверка бэкапа' });

                if (createSafetyBackup) {
                    updateRestoreJob(jobId, { step: 'safety-backup', message: 'Создание защитного SQL-бэкапа' });
                    await createSafetySqlBackup(backupsDir, includeUploads);
                }

                tempDir = path.join(__dirname, `temp-restore-${jobId}`);
                await fs.promises.mkdir(tempDir, { recursive: true });

                let sqlPath = filePath;
                let uploadsTempPath = null;

                if (isZip) {
                    updateRestoreJob(jobId, { step: 'extract', message: includeUploads ? 'Извлечение SQL и uploads из ZIP' : 'Извлечение SQL из ZIP' });
                    const extracted = await extractZipToTemp({ zipPath: filePath, tempDir, includeUploads });
                    sqlPath = extracted.sqlTempPath;
                    uploadsTempPath = extracted.uploadsTempPath;
                }

                updateRestoreJob(jobId, { step: 'restore-db', message: 'Восстановление базы данных (MySQL import)' });
                await restoreDatabaseFromSql(sqlPath);

                if (runMigrations) {
                    updateRestoreJob(jobId, { step: 'run-migrations', message: 'Запуск миграций после восстановления БД' });
                    await runMigrationsAfterRestore();
                }

                if (isZip && includeUploads) {
                    updateRestoreJob(jobId, { step: 'restore-uploads', message: 'Восстановление uploads/' });
                    await replaceUploadsFolder({ uploadsTempPath });
                }

                updateRestoreJob(jobId, {
                    status: 'done',
                    step: 'done',
                    message: 'Готово',
                    finishedAt: new Date().toISOString()
                });
            } catch (error) {
                updateRestoreJob(jobId, {
                    status: 'error',
                    step: 'error',
                    message: 'Ошибка восстановления',
                    error: error?.message || String(error),
                    finishedAt: new Date().toISOString()
                });
            } finally {
                restoreInProgress = false;
                if (tempDir) {
                    try {
                        await fs.promises.rm(tempDir, { recursive: true, force: true });
                    } catch {
                        // ignore
                    }
                }
            }
        })();
    } catch (error) {
        console.error('Ошибка запуска восстановления:', error);
        restoreInProgress = false;
        return res.status(500).json({ message: 'Ошибка запуска восстановления', error: error.message });
    }
});

app.get('/restoreBackupStatus', (req, res) => {
    const id = String(req.query.id || '').trim();
    if (!id) {
        return res.status(400).json({ message: 'Параметр id обязателен' });
    }

    const job = restoreJobs.get(id);
    if (!job) {
        return res.status(404).json({ message: 'Job не найден' });
    }

    res.json(job);
});

app.listen(APP_PORT, '0.0.0.0', () => {
    console.log(`Server is running on port ${APP_PORT}`);
});
