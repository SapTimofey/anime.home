/* eslint-disable no-undef */
const mysql = require('mysql2/promise');

require('dotenv').config();

async function init() {
    const connection = await mysql.createConnection({
        host: process.env.DB_HOST,
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        port: process.env.DB_PORT || 3306
    });

    await connection.query(
        `CREATE DATABASE IF NOT EXISTS ${process.env.DB_NAME}
     CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    console.log('Database created/verified.');
    await connection.end();
}

init().catch(console.error);