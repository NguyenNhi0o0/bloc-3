const router = require('express').Router();
const bcrypt = require('bcryptjs');
const db = require('../services/database');
const { authenticate, admin, issue } = require('../middleware/auth');
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const profile = 'id, nom, prenom, email, date_inscription, role';
const valid = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
const emailValid = value => valid(value, 255) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const dummyHash = '$' + '2b$10$6UQGsRHPMkIjH.1RqeTN/Oo4XRCXwBJEBdOb9lNjddbRIIj3/Olk6';

router.get('/', authenticate, admin, wrap(async (_, res) => {
    const [rows] = await db.query('SELECT ' + profile + ' FROM utilisateurs');
    res.json(rows);
}));
router.post('/register', wrap(async (req, res) => {
    const { name, prenom, email, password } = req.body || {};
    if (!valid(name, 255) || !valid(prenom, 255) || !emailValid(email) ||
        typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) {
        return res.status(400).send('Saisissez un nom, un prénom, un email et un mot de passe de 8 caractères minimum (72 octets maximum).');
    }
    try {
        await db.execute('INSERT INTO utilisateurs (nom, prenom, email, mot_de_passe) VALUES (?, ?, ?, ?)',
            [name.trim(), prenom.trim(), email.toLowerCase(), await bcrypt.hash(password, 10)]);
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') return res.status(409).send('Inscription impossible avec ces informations.');
        throw error;
    }
    res.status(201).send('Utilisateur enregistré.');
}));
router.post('/login', wrap(async (req, res) => {
    const { email, password } = req.body || {};
    if (!valid(email, 255) || typeof password !== 'string' || Buffer.byteLength(password) > 72) {
        return res.status(401).send('Identifiants incorrects.');
    }
    const [rows] = await db.execute('SELECT id, email, role, mot_de_passe FROM utilisateurs WHERE email = ?', [email.toLowerCase()]);
    const user = rows[0];
    const matches = await bcrypt.compare(password, user?.mot_de_passe || dummyHash);
    if (!user || !matches) return res.status(401).send('Identifiants incorrects.');
    issue(res, user);
    res.json({ user: { id: user.id, role: user.role, email: user.email } });
}));
router.get('/user-role', authenticate, (req, res) => res.json({ role: req.user.role }));
router.get('/:id', authenticate, wrap(async (req, res) => {
    if (String(req.user.id) !== req.params.id && req.user.role !== 'admin') return res.sendStatus(403);
    const [rows] = await db.execute('SELECT ' + profile + ' FROM utilisateurs WHERE id = ?', [req.params.id]);
    res.json(rows);
}));
router.put('/:id', authenticate, wrap(async (req, res) => {
    if (String(req.user.id) !== req.params.id) return res.sendStatus(403);
    const { nom, prenom, email } = req.body || {};
    if (!valid(nom, 255) || !valid(prenom, 255) || !emailValid(email)) return res.sendStatus(400);
    try {
        const [result] = await db.execute('UPDATE utilisateurs SET nom = ?, prenom = ?, email = ? WHERE id = ?',
            [nom.trim(), prenom.trim(), email.toLowerCase(), req.user.id]);
        if (!result.affectedRows) return res.sendStatus(404);
    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') return res.sendStatus(409);
        throw error;
    }
    issue(res, { ...req.user, email: email.toLowerCase() });
    res.send('Utilisateur mis à jour.');
}));
module.exports = router;
