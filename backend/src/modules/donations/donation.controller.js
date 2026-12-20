const service = require('./donation.service');
const { asyncHandler, ok, AppError } = require('../../utils/errors');

const parseId = (v) => {
  const id = parseInt(v, 10);
  if (!Number.isInteger(id) || id < 1) throw new AppError(400, 'Invalid id');
  return id;
};
exports.parseId = parseId;

exports.create = asyncHandler(async (req, res) => {
  const d = await service.create(req.user, req.body, req.file);
  ok(res, d, 'Donation created successfully', 201);
});

exports.list = asyncHandler(async (req, res) => ok(res, await service.list(req.user, req.query)));

exports.get = asyncHandler(async (req, res) => ok(res, await service.getById(req.user, parseId(req.params.id))));

exports.update = asyncHandler(async (req, res) =>
  ok(res, await service.update(req.user, parseId(req.params.id), req.body), 'Donation updated'));

exports.updateStatus = asyncHandler(async (req, res) =>
  ok(res, await service.updateStatus(req.user, parseId(req.params.id), req.body.status), 'Donation status updated'));

exports.image = asyncHandler(async (req, res) =>
  ok(res, { url: await service.getImageUrl(req.user, parseId(req.params.id)) }));

exports.imageFile = asyncHandler(async (req, res) => {
  const filePath = await service.resolveLocalImageFile(parseId(req.params.id), req.query.exp, req.query.sig);
  res.setHeader('Cache-Control', 'private, max-age=300');
  res.sendFile(filePath, (err) => {
    if (err && !res.headersSent) res.status(404).json({ success: false, message: 'Image not found' });
  });
});
