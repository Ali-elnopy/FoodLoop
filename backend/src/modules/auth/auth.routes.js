const router = require('express').Router();
const rateLimit = require('express-rate-limit');
const auth = require('../../middleware/auth.middleware');
const c = require('./auth.controller');

const loginLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 20, standardHeaders: true, legacyHeaders: false });

router.post('/login', loginLimiter, c.login);
router.get('/me', auth, c.me);

module.exports = router;
