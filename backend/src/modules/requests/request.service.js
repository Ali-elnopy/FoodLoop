const prisma = require('../../config/database');
const { AppError } = require('../../utils/errors');

const include = {
  donation: { select: { id: true, foodType: true, quantity: true, quantityUnit: true, expirationDate: true, status: true, providerId: true } },
  charity: { select: { id: true, fullName: true } },
};

async function create(user, donationId) {
  if (!Number.isInteger(donationId)) throw new AppError(400, 'Validation failed', [{ field: 'donationId', message: 'donationId is required' }]);

  const donation = await prisma.donation.findUnique({ where: { id: donationId } });
  if (!donation || donation.status !== 'AVAILABLE' || donation.expirationDate <= new Date())
    throw new AppError(409, 'Donation is not available');

  const existing = await prisma.request.findFirst({
    where: { donationId, charityId: user.id, status: { in: ['PENDING', 'ACCEPTED'] } },
  });
  if (existing) throw new AppError(409, 'You already have an active request for this donation');

  return prisma.request.create({ data: { donationId, charityId: user.id }, include });
}

async function list(user, query) {
  const where = {};
  if (user.role === 'CHARITY') where.charityId = user.id;
  if (user.role === 'FOOD_PROVIDER') where.donation = { providerId: user.id };
  if (query.status) where.status = query.status;
  if (query.donationId) where.donationId = parseInt(query.donationId, 10);
  return prisma.request.findMany({ where, include, orderBy: { requestedAt: 'desc' }, take: 200 });
}

async function getVisible(user, id) {
  const r = await prisma.request.findUnique({ where: { id }, include });
  if (!r) throw new AppError(404, 'Request not found');
  if (user.role === 'CHARITY' && r.charityId !== user.id) throw new AppError(403, 'Not your request');
  if (user.role === 'FOOD_PROVIDER' && r.donation.providerId !== user.id) throw new AppError(403, 'Not a request for your donation');
  return r;
}

async function loadOwnedByProvider(tx, user, id) {
  const r = await tx.request.findUnique({ where: { id }, include: { donation: true } });
  if (!r) throw new AppError(404, 'Request not found');
  if (r.donation.providerId !== user.id) throw new AppError(403, 'Not a request for your donation');
  return r;
}

// Concurrency-safe: the conditional updateMany on the donation is the lock.
// Only one transaction can flip AVAILABLE -> RESERVED, so only one request is ever accepted.
async function accept(user, id) {
  return prisma.$transaction(async (tx) => {
    const r = await loadOwnedByProvider(tx, user, id);
    if (r.status !== 'PENDING') throw new AppError(409, 'Request was already processed');
    if (r.donation.expirationDate <= new Date()) throw new AppError(409, 'Donation has expired');

    const reserved = await tx.donation.updateMany({
      where: { id: r.donationId, status: 'AVAILABLE' },
      data: { status: 'RESERVED' },
    });
    if (reserved.count === 0) throw new AppError(409, 'Donation is no longer available');

    await tx.request.update({ where: { id }, data: { status: 'ACCEPTED', reviewedBy: user.id } });
    // Competing pending requests can no longer succeed.
    await tx.request.updateMany({
      where: { donationId: r.donationId, status: 'PENDING', id: { not: id } },
      data: { status: 'REJECTED', reviewedBy: user.id },
    });
    return tx.request.findUnique({ where: { id }, include });
  });
}

async function reject(user, id) {
  return prisma.$transaction(async (tx) => {
    await loadOwnedByProvider(tx, user, id);
    const res = await tx.request.updateMany({ where: { id, status: 'PENDING' }, data: { status: 'REJECTED', reviewedBy: user.id } });
    if (res.count === 0) throw new AppError(409, 'Request was already processed');
    return tx.request.findUnique({ where: { id }, include });
  });
}

// Charity may cancel while PENDING (proposed rule, D-11.1). Also allowed after ACCEPTED so the donation is released.
async function cancel(user, id) {
  return prisma.$transaction(async (tx) => {
    const r = await tx.request.findUnique({ where: { id } });
    if (!r) throw new AppError(404, 'Request not found');
    if (r.charityId !== user.id) throw new AppError(403, 'Not your request');
    const res = await tx.request.updateMany({ where: { id, status: { in: ['PENDING', 'ACCEPTED'] } }, data: { status: 'CANCELLED' } });
    if (res.count === 0) throw new AppError(409, 'Request can no longer be cancelled');
    if (r.status === 'ACCEPTED') {
      await tx.donation.updateMany({ where: { id: r.donationId, status: 'RESERVED' }, data: { status: 'AVAILABLE' } });
    }
    return tx.request.findUnique({ where: { id }, include });
  });
}

async function complete(user, id) {
  return prisma.$transaction(async (tx) => {
    await loadOwnedByProvider(tx, user, id);
    const res = await tx.request.updateMany({ where: { id, status: 'ACCEPTED' }, data: { status: 'COMPLETED' } });
    if (res.count === 0) throw new AppError(409, 'Only ACCEPTED requests can be completed');
    const r = await tx.request.findUnique({ where: { id } });
    await tx.donation.update({ where: { id: r.donationId }, data: { status: 'COLLECTED' } });
    return tx.request.findUnique({ where: { id }, include });
  });
}

module.exports = { create, list, getVisible, accept, reject, cancel, complete };
