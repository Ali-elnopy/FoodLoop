const prisma = require('../../config/database');
const { asyncHandler, ok } = require('../../utils/errors');

// Admin sees platform-wide numbers; providers/charities see only their own scope.
const donationScope = (u) => (u.role === 'FOOD_PROVIDER' ? { providerId: u.id } : {});
const requestScope = (u) =>
  u.role === 'FOOD_PROVIDER' ? { donation: { providerId: u.id } } : u.role === 'CHARITY' ? { charityId: u.id } : {};

const toMap = (rows, key) => Object.fromEntries(rows.map((r) => [r[key], r._count._all]));

async function donationStats(user) {
  const where = donationScope(user);
  const [total, byStatus] = await Promise.all([
    prisma.donation.count({ where }),
    prisma.donation.groupBy({ by: ['status'], where, _count: { _all: true } }),
  ]);
  return { totalDonations: total, donationsByStatus: toMap(byStatus, 'status') };
}

async function requestStats(user) {
  const where = requestScope(user);
  const [total, byStatus] = await Promise.all([
    prisma.request.count({ where }),
    prisma.request.groupBy({ by: ['status'], where, _count: { _all: true } }),
  ]);
  return { totalRequests: total, requestsByStatus: toMap(byStatus, 'status') };
}

exports.donations = asyncHandler(async (req, res) => ok(res, await donationStats(req.user)));
exports.requests = asyncHandler(async (req, res) => ok(res, await requestStats(req.user)));

exports.overview = asyncHandler(async (req, res) => {
  const [d, r] = await Promise.all([donationStats(req.user), requestStats(req.user)]);
  const data = { ...d, ...r };
  if (req.user.role === 'ADMIN') {
    data.recentPredictions = await prisma.predictionResult.findMany({
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: {
        id: true,
        donationId: true,
        predictionType: true,
        predictionScore: true,
        predictionOutput: true,
        createdAt: true,
        donation: { select: { id: true, foodType: true } },
      },
    });
  }
  ok(res, data);
});
