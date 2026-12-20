const service = require('./prediction.service');
const { asyncHandler, ok } = require('../../utils/errors');
const { parseId } = require('../donations/donation.controller');

exports.create = asyncHandler(async (req, res) =>
  ok(res, await service.create(req.user, parseInt(req.body.donationId, 10)), 'Prediction generated', 201));

exports.get = asyncHandler(async (req, res) => ok(res, await service.getById(req.user, parseId(req.params.id))));

exports.history = asyncHandler(async (req, res) => ok(res, await service.history(req.user, parseId(req.params.id))));

exports.list = asyncHandler(async (_req, res) => ok(res, await service.listAll()));
