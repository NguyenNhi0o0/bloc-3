const express = require('express');
const path = require('node:path');
const db = require('./services/database');
const { authenticate, cookieOptions } = require('./middleware/auth');
const router = express.Router();
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

router.use('/api', express.json({ limit: '32kb' }), require('cookie-parser')());
router.use('/api', (req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' });
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
        const origin = req.get('Origin');
        const allowed = (process.env.APP_ORIGINS || 'http://localhost:3000,http://localhost:5174').split(',');
        if (origin && !allowed.includes(origin)) return res.status(403).json({ message: 'Origine refusée.' });
    }
    next();
});
router.use('/api/books', require('./router/books'));
router.use('/api/users', require('./router/users'));
router.use('/api/loans', require('./router/loans'));
router.post('/api/logout', (req, res) => {
    res.clearCookie('token', cookieOptions);
    res.json({ message: 'Déconnexion réussie.' });
});
router.get('/api/session', authenticate, (req, res) => res.json({ user: req.user }));
router.get('/api/statistics', wrap(async (_, res) => {
    const [[stats]] = await db.query('SELECT (SELECT COUNT(*) FROM livres) total_books, (SELECT COUNT(*) FROM utilisateurs) total_users');
    res.json(stats);
}));
router.use('/api', (_, res) => res.status(404).json({ message: 'Route introuvable.' }));
const assets = path.join(__dirname, 'webpub');
router.use(express.static(assets));
router.get('*', (_, res, next) => res.sendFile(path.join(assets, 'index.html'), error => {
    if (error) next(error);
}));
router.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    const status = [400, 404, 413].includes(error.status) ? error.status : 500;
    if (status === 500) console.error(error.code || error.name);
    res.status(status).json({ message: status === 500 ? 'Erreur interne.' : 'Requête invalide.' });
});
module.exports = router;
