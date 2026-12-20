const router = require('express').Router();
const multer = require('multer');
const auth = require('../../middleware/auth.middleware');
const role = require('../../middleware/role.middleware');
const c = require('./donation.controller');
const predictionController = require('../predictions/prediction.controller');

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } });

// Signed local image endpoint for dev mode when S3_BUCKET is not set (validated via HMAC signature)
router.get('/:id/image-file', c.imageFile);

router.use(auth);

router.get('/', c.list);
router.post('/', role('FOOD_PROVIDER'), upload.single('image'), c.create);
router.get('/:id', c.get);
router.get('/:id/image', c.image);
router.get('/:id/predictions', role('ADMIN', 'FOOD_PROVIDER'), predictionController.history);
router.patch('/:id', role('FOOD_PROVIDER'), c.update);
router.patch('/:id/status', role('FOOD_PROVIDER'), c.updateStatus);

module.exports = router;
