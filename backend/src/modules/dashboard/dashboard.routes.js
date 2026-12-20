const router = require('express').Router();
const auth = require('../../middleware/auth.middleware');
const c = require('./dashboard.controller');

router.use(auth);
router.get('/overview', c.overview);
router.get('/donations', c.donations);
router.get('/requests', c.requests);

module.exports = router;
