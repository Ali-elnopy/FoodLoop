const service = require('./auth.service');
const { asyncHandler, ok } = require('../../utils/errors');

exports.login = asyncHandler(async (req, res) => {
  const data = await service.login(req.body.email, req.body.password);
  ok(res, data, 'Login successful');
});

exports.me = (req, res) => ok(res, req.user);
