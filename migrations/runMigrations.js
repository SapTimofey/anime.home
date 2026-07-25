/* eslint-disable no-undef */
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

require('dotenv').config();

const MIGRATION_FILE_RE = /^\d+_.*\.sql$/i;

function getDbConfig() {
    return {
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT) || 3306,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME,
        multipleStatements: true
    };
}

function getMigrationFiles(migrationsDir) {
    return fs
        .readdirSync(migrationsDir)
        .filter((file) => MIGRATION_FILE_RE.test(file))
        .sort((a, b) => a.localeCompare(b, 'en'));
}

async function ensureMigrationHistoryTable(connection) {
    await connection.query(`
        CREATE TABLE IF NOT EXISTS migration_history (
            migration_name VARCHAR(255) PRIMARY KEY,
            executed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
    `);
}

async function getAppliedMigrations(connection) {
    const [rows] = await connection.query(
        'SELECT migration_name FROM migration_history'
    );
    return new Set(rows.map((row) => row.migration_name));
}

async function markMigrationAsApplied(connection, migrationName) {
    await connection.query(
        'INSERT IGNORE INTO migration_history (migration_name) VALUES (?)',
        [migrationName]
    );
}

async function applyMigration(connection, migrationsDir, fileName) {
    const filePath = path.join(migrationsDir, fileName);
    const sql = fs.readFileSync(filePath, 'utf8');

    if (!sql.trim()) {
        console.log(`[skip] ${fileName} is empty`);
        await markMigrationAsApplied(connection, fileName);
        return;
    }

    console.log(`[run ] ${fileName}`);
    await connection.query(sql);
    await markMigrationAsApplied(connection, fileName);
    console.log(`[done] ${fileName}`);
}

async function run() {
    const migrationsDir = path.resolve(__dirname);
    const files = getMigrationFiles(migrationsDir);

    if (files.length === 0) {
        console.log('No migration files found.');
        return;
    }

    const connection = await mysql.createConnection(getDbConfig());

    try {
        await ensureMigrationHistoryTable(connection);
        const applied = await getAppliedMigrations(connection);

        const pending = files.filter((file) => !applied.has(file));

        if (pending.length === 0) {
            console.log('Schema is up to date. No pending migrations.');
            return;
        }

        console.log(`Found ${pending.length} pending migration(s).`);

        for (const file of pending) {
            await applyMigration(connection, migrationsDir, file);
        }

        console.log('All pending migrations were applied successfully.');
    } finally {
        await connection.end();
    }
}

run().catch((error) => {
    console.error('Migration failed:', error.message || error);
    process.exit(1);
});
