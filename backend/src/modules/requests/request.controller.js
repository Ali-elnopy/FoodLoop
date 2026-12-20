const service = require('./request.service');
const { asyncHandler, ok } = require('../../utils/errors');
const { parseId } = require('../donations/donation.controller');

exports.create = asyncHandler(async (req, res) =>
  ok(res, await service.create(req.user, parseInt(req.body.donationId, 10)), 'Request submitted', 201));

exports.list = asyncHandler(async (req, res) => ok(res, await service.list(req.user, req.query)));

exports.get = asyncHandler(async (req, res) => ok(res, await service.getVisible(req.user, parseId(req.params.id))));

exports.accept = asyncHandler(async (req, res) => ok(res, await service.accept(req.user, parseId(req.params.id)), 'Request accepted'));
exports.reject = asyncHandler(async (req, res) => ok(res, await service.reject(req.user, parseId(req.params.id)), 'Request rejected'));
exports.cancel = asyncHandler(async (req, res) => ok(res, await service.cancel(req.user, parseId(req.params.id)), 'Request cancelled'));
exports.complete = asyncHandler(async (req, res) => ok(res, await service.complete(req.user, parseId(req.params.id)), 'Collection completed'));
