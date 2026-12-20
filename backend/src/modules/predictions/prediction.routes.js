const router = require('express').Router();
const auth = require('../../middleware/auth.middleware');
const role = require('../../middleware/role.middleware');
const c = require('./prediction.controller');

router.use(auth);

// User-triggered to control SageMaker cost (proposed decision).
router.post('/', role('ADMIN', 'FOOD_PROVIDER'), c.create);
router.get('/', role('ADMIN'), c.list);
router.get('/:id', role('ADMIN', 'FOOD_PROVIDER'), c.get);

module.exports = router;
