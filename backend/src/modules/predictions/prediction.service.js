const { InvokeCommand } = require('@aws-sdk/client-lambda');
const prisma = require('../../config/database');
const { lambda, predictionFunction, localMlUrl } = require('../../config/aws');
const { AppError } = require('../../utils/errors');

const TIMEOUT_MS = 10_000;
const MODEL_VERSION = process.env.ML_MODEL_VERSION || 'foodloop-rf-v1';

async function assertAccess(user, donationId) {
  const donation = await prisma.donation.findUnique({ where: { id: donationId } });
  if (!donation) throw new AppError(404, 'Donation not found');
  // Proposed: admins and the owning provider (matrix leaves provider/charity visibility open).
  if (user.role === 'CHARITY') throw new AppError(403, 'Not allowed');
  if (user.role === 'FOOD_PROVIDER' && donation.providerId !== user.id) throw new AppError(403, 'Not your donation');
  return donation;
}

// Build the exact 8-feature payload expected by ml/code/inference.py (SageMaker SKLearn model).
function buildModelPayload(donation) {
  const remainingDaysRaw = (donation.expirationDate.getTime() - Date.now()) / 86_400_000;
  const daysToExpiry = Math.max(0, Math.round(remainingDaysRaw));
  const shelfLifeDays = Math.max(1, Number(donation.itemShelfLifeDays) || Math.max(1, daysToExpiry));
  const freshnessShare = Number(Math.min(1, Math.max(0, daysToExpiry / shelfLifeDays)).toFixed(4));

  return {
    quantity: Number(donation.quantity),
    freshness_share: freshnessShare,
    days_to_expiry: daysToExpiry,
    item_shelf_life_days: shelfLifeDays,
    item_value_per_unit: Number(donation.itemValuePerUnit) || 2.5,
    item_category: donation.itemCategory || 'produce',
    item_storage: donation.itemStorage || 'ambient',
    donor_donor_type: donation.donorType || 'grocery_partner',
  };
}

async function invokeModel(payload) {
  // Production AWS path: Backend -> AWS Lambda -> SageMaker Endpoint
  if (predictionFunction) {
    const out = await lambda.send(
      new InvokeCommand({ FunctionName: predictionFunction, Payload: Buffer.from(JSON.stringify(payload)) }),
      { abortSignal: AbortSignal.timeout(TIMEOUT_MS) },
    );
    if (out.FunctionError) throw new Error(`Lambda error: ${out.FunctionError}`);
    let result = JSON.parse(Buffer.from(out.Payload).toString('utf8'));
    if (result.body && typeof result.body === 'string') result = JSON.parse(result.body);
    return result;
  }

  // Local testing path: runs the exact same ml/code/inference.py + foodloop_model.joblib locally
  if (localMlUrl) {
    const res = await fetch(`${localMlUrl.replace(/\/$/, '')}/invocations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Local ML server error (${res.status}): ${text}`);
    }
    return res.json();
  }

  throw new AppError(503, 'Prediction service is not configured');
}

// Expected ML model output: { predicted_distribution_pct: number 0..100, priority: "urgent" | "normal" }
async function create(user, donationId) {
  if (!Number.isInteger(donationId)) throw new AppError(400, 'Validation failed', [{ field: 'donationId', message: 'donationId is required' }]);
  const donation = await assertAccess(user, donationId);
  if (!predictionFunction && !localMlUrl) throw new AppError(503, 'Prediction service is not configured');

  const payload = buildModelPayload(donation);

  let result;
  try {
    result = await invokeModel(payload);
  } catch (err) {
    if (err instanceof AppError) throw err;
    console.error('Prediction failed', err);
    throw new AppError(502, 'Prediction service unavailable');
  }

  const pct = Number(result?.predicted_distribution_pct);
  const priority = result?.priority;
  if (!Number.isFinite(pct) || pct < 0 || pct > 100 || !['urgent', 'normal'].includes(priority)) {
    throw new AppError(502, 'Invalid response from prediction service');
  }

  // Store normalized 0..1 score in DECIMAL(6,5), and full percentage + priority in JSONB.
  const normalizedScore = Number((pct / 100).toFixed(5));

  // Failure above never touches donation/request state.
  return prisma.predictionResult.create({
    data: {
      donationId,
      predictionType: 'DISTRIBUTION_PCT',
      predictionScore: normalizedScore,
      predictionOutput: {
        predicted_distribution_pct: pct,
        priority,
        label: priority === 'urgent' ? 'Urgent priority (<20%)' : 'Normal priority',
        features: payload,
      },
      modelVersion: result.modelVersion || MODEL_VERSION,
    },
  });
}

async function getById(user, id) {
  const p = await prisma.predictionResult.findUnique({ where: { id } });
  if (!p) throw new AppError(404, 'Prediction not found');
  await assertAccess(user, p.donationId);
  return p;
}

async function history(user, donationId) {
  await assertAccess(user, donationId);
  return prisma.predictionResult.findMany({ where: { donationId }, orderBy: { createdAt: 'desc' }, take: 50 });
}

async function listAll() {
  return prisma.predictionResult.findMany({
    orderBy: { createdAt: 'desc' },
    take: 100,
    include: { donation: { select: { id: true, foodType: true } } },
  });
}

module.exports = { create, getById, history, listAll, buildModelPayload };
