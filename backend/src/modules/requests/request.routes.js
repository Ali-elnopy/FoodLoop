const router = require('express').Router();
const auth = require('../../middleware/auth.middleware');
const role = require('../../middleware/role.middleware');
const c = require('./request.controller');

router.use(auth);

router.post('/', role('CHARITY'), c.create);
router.get('/', c.list);
router.get('/:id', c.get);
router.patch('/:id/accept', role('FOOD_PROVIDER'), c.accept);
router.patch('/:id/reject', role('FOOD_PROVIDER'), c.reject);
router.patch('/:id/cancel', role('CHARITY'), c.cancel);
router.patch('/:id/complete', role('FOOD_PROVIDER'), c.complete);

module.exports = router;
