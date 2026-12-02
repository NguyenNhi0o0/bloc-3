const router = require('express').Router();
const db = require('../services/database');
const { authenticate } = require('../middleware/auth');
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const paris = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' });
function today() {
    const parts = Object.fromEntries(paris.formatToParts().map(({type,value}) => [type,value]));
    return [parts.year, parts.month, parts.day].join('-');
}
function date(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const parsed = new Date(value + 'T00:00:00Z');
    return Number.isNaN(+parsed) || parsed.toISOString().slice(0, 10) !== value ? null : +parsed;
}
const isId = value => /^[1-9]\d{0,9}$/.test(String(value)) && Number(value) <= 2147483647;
function fail(status, message) {
    const error = new Error(message);
    error.loanStatus = status;
    throw error;
}
async function transaction(operation) {
    const connection = await db.getConnection();
    try {
        await connection.beginTransaction();
        const result = await operation(connection);
        await connection.commit();
        return result;
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

router.use(authenticate);
router.get('/', wrap(async (req, res) => {
    const day = today();
    const [rows] = await db.execute(`
        SELECT e.id_emprunt, e.id_livre, l.titre, e.date_emprunt, e.date_retour_prevue, e.date_retour_effective,
               e.date_retour_effective IS NULL AND e.date_retour_prevue < ? AS retard,
               e.date_retour_effective IS NULL AND DATEDIFF(?, e.date_emprunt) > 30 AS rappel
        FROM emprunts e JOIN livres l ON l.id = e.id_livre
        WHERE e.id_utilisateur = ? ORDER BY e.date_emprunt DESC, e.id_emprunt DESC
    `, [day, day, req.user.id]);
    res.json(rows);
}));
router.post('/', wrap(async (req, res) => {
    const { bookId, dueDate } = req.body || {};
    const day = today();
    const from = date(day);
    const due = date(dueDate);
    if (!isId(bookId) || due === null || due < from || due > from + 30 * 86400000) {
        return res.status(400).json({ message: 'Choisissez une date entre aujourd’hui et le 30e jour inclus.' });
    }
    const loan = await transaction(async connection => {
        const [[book]] = await connection.execute('SELECT statut FROM livres WHERE id = ? FOR UPDATE', [bookId]);
        if (!book) fail(404, 'Livre introuvable.');
        if (book.statut !== 'disponible') fail(409, 'Ce livre est déjà emprunté.');
        const [result] = await connection.execute(
            'INSERT INTO emprunts (id_livre, id_utilisateur, date_emprunt, date_retour_prevue) VALUES (?, ?, ?, ?)',
            [bookId, req.user.id, day, dueDate]);
        await connection.execute("UPDATE livres SET statut = 'emprunté' WHERE id = ?", [bookId]);
        return { id_emprunt: result.insertId, date_emprunt: day, date_retour_prevue: dueDate };
    });
    res.status(201).json(loan);
}));
router.post('/:id/return', wrap(async (req, res) => {
    if (!isId(req.params.id)) return res.status(400).json({ message: 'Identifiant invalide.' });
    await transaction(async connection => {
        const [[loan]] = await connection.execute('SELECT id_livre, id_utilisateur FROM emprunts WHERE id_emprunt = ?', [req.params.id]);
        if (!loan) fail(404, 'Emprunt introuvable.');
        if (loan.id_utilisateur !== req.user.id) fail(403, 'Vous ne pouvez déclarer que vos propres retours.');
        await connection.execute('SELECT id FROM livres WHERE id = ? FOR UPDATE', [loan.id_livre]);
        const [result] = await connection.execute(`
            UPDATE emprunts SET date_retour_effective = ?
            WHERE id_emprunt = ? AND id_utilisateur = ? AND date_retour_effective IS NULL
        `, [today(), req.params.id, req.user.id]);
        if (!result.affectedRows) fail(409, 'Retour déjà déclaré.');
        await connection.execute("UPDATE livres SET statut = 'disponible' WHERE id = ?", [loan.id_livre]);
    });
    res.sendStatus(204);
}));
router.use((error, req, res, next) => {
    if (error.loanStatus) return res.status(error.loanStatus).json({ message: error.message });
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'Ce livre est déjà emprunté.' });
    next(error);
});
module.exports = router;
