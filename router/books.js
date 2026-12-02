const router = require('express').Router();
const db = require('../services/database');
const { authenticate, admin } = require('../middleware/auth');
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function fields(body) {
    const { title, author, date_publication, isbn, description, cover } = body || {};
    const values = [title, author, date_publication, isbn, description, cover];
    const sizes = [255, 255, 10, 13, 10000, 255];
    if (values.some((value, i) => typeof value !== 'string' || !value.trim() || value.length > sizes[i])) return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date_publication) || !/^https?:\/\//i.test(cover.trim())) return null;
    return values.map(value => value.trim());
}
router.get('/', wrap(async (_, res) => {
    const [rows] = await db.query('SELECT * FROM livres ORDER BY id');
    res.json(rows);
}));
router.get('/:id', wrap(async (req, res) => {
    const [rows] = await db.execute('SELECT * FROM livres WHERE id = ?', [req.params.id]);
    if (!rows.length) return res.status(404).json({ message: 'Livre introuvable.' });
    res.json(rows);
}));
router.post('/', authenticate, admin, wrap(async (req, res) => {
    const values = fields(req.body);
    if (!values) return res.status(400).send('Informations du livre invalides.');
    await db.execute('INSERT INTO livres (titre, auteur, date_publication, isbn, description, photo_url) VALUES (?, ?, ?, ?, ?, ?)', values);
    res.status(201).send('Livre ajouté.');
}));
router.put('/:id', authenticate, admin, wrap(async (req, res) => {
    const values = fields(req.body);
    if (!values) return res.status(400).send('Informations du livre invalides.');
    const [result] = await db.execute('UPDATE livres SET titre = ?, auteur = ?, date_publication = ?, isbn = ?, description = ?, photo_url = ? WHERE id = ?', [...values, req.params.id]);
    if (!result.affectedRows) return res.sendStatus(404);
    res.send('Livre mis à jour.');
}));
router.delete('/:id', authenticate, admin, wrap(async (req, res) => {
    try {
        const [result] = await db.execute('DELETE FROM livres WHERE id = ?', [req.params.id]);
        if (!result.affectedRows) return res.sendStatus(404);
    } catch (error) {
        if (error.code === 'ER_ROW_IS_REFERENCED_2') return res.status(409).send('Ce livre figure dans un historique d’emprunt.');
        throw error;
    }
    res.send('Livre supprimé.');
}));
module.exports = router;
