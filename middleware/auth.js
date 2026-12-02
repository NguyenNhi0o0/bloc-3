const jwt = require('jsonwebtoken');
const secret = process.env.JWT_SECRET;
if (!secret || secret.length < 32) throw new Error('Configure JWT_SECRET (minimum 32 characters).');

const cookieOptions = { httpOnly: true, secure: process.env.COOKIE_SECURE === 'true', sameSite: 'lax', path: '/' };
function authenticate(req, res, next) {
    try {
        const { id, role, email } = jwt.verify(req.cookies.token, secret, {
            algorithms: ['HS256'], audience: 'library', issuer: 'library'
        });
        if (!Number.isSafeInteger(id) || id < 1) return res.status(401).json({ message: 'Session invalide.' });
        req.user = { id, role, email };
    } catch {
        return res.status(401).json({ message: 'Connexion requise.' });
    }
    next();
}
function issue(res, user) {
    const { id, role, email } = user;
    res.cookie('token', jwt.sign({ id, role, email }, secret, {
        expiresIn: '2h', algorithm: 'HS256', audience: 'library', issuer: 'library'
    }), { ...cookieOptions, maxAge: 7200000 });
}
function admin(req, res, next) {
    if (req.user.role !== 'admin') return res.status(403).json({ message: 'Accès interdit.' });
    next();
}
module.exports = { authenticate, issue, admin, cookieOptions };
