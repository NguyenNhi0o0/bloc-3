const mysql = require('mysql2/promise');

module.exports = mysql.createPool({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'library_app',
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME || 'library',
    allowPublicKeyRetrieval: ['127.0.0.1', 'localhost', '::1'].includes(process.env.DB_HOST || '127.0.0.1'),
    dateStrings: true,
    connectionLimit: 10,
});
