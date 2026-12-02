require('dotenv').config({ quiet: true });
const express = require('express');
const app = express();
app.disable('x-powered-by');
app.use(require('./server'));
const db = require('./services/database');
const port = Number(process.env.PORT || 3000);
db.query('SELECT 1 FROM emprunts LIMIT 1').then(() => {
    app.listen(port, '127.0.0.1', () => console.log('API listening on port ' + port));
}).catch(async error => {
    console.error('MySQL startup failed:', error.code);
    await db.end();
    process.exitCode = 1;
});
