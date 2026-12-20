const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const { PutObjectCommand, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const { getSignedUrl: getCloudFrontSignedUrl } = require('@aws-sdk/cloudfront-signer');
const prisma = require('../../config/database');
const { s3, bucket, cloudfrontDomain, cloudfrontKeyPairId, cloudfrontPrivateKey } = require('../../config/aws');
const { AppError } = require('../../utils/errors');

const ALLOWED_IMAGES = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
const ITEM_CATEGORIES = ['produce', 'dairy', 'protein', 'canned', 'dry_goods', 'bakery', 'baby'];
const ITEM_STORAGES = ['chilled', 'ambient', 'frozen'];
const DONOR_TYPES = ['grocery_partner', 'food_drive', 'farm', 'manufacturer'];
const LOCAL_UPLOADS_DIR = path.resolve(__dirname, '../../../uploads');

function signLocalImage(donationId, imageKey, exp) {
  const secret = process.env.JWT_SECRET || 'local-dev-image-secret';
  return crypto.createHmac('sha256', secret).update(`${donationId}:${imageKey}:${exp}`).digest('hex');
}

function validateDonationInput(body, { partial = false } = {}) {
  const errors = [];
  const data = {};

  if (!partial || body.foodType !== undefined) {
    if (!body.foodType || typeof body.foodType !== 'string' || body.foodType.length > 100)
      errors.push({ field: 'foodType', message: 'Food type is required (max 100 chars)' });
    else data.foodType = body.foodType.trim();
  }
  if (!partial || body.quantity !== undefined) {
    const q = Number(body.quantity);
    if (!Number.isFinite(q) || q <= 0) errors.push({ field: 'quantity', message: 'Quantity must be greater than zero' });
    else data.quantity = q;
  }
  if (!partial || body.quantityUnit !== undefined) {
    if (!body.quantityUnit || typeof body.quantityUnit !== 'string' || body.quantityUnit.length > 30)
      errors.push({ field: 'quantityUnit', message: 'Quantity unit is required' });
    else data.quantityUnit = body.quantityUnit.trim();
  }
  if (!partial || body.expirationDate !== undefined) {
    const d = new Date(body.expirationDate);
    if (Number.isNaN(d.getTime())) errors.push({ field: 'expirationDate', message: 'Valid expiration date is required' });
    else if (d <= new Date()) errors.push({ field: 'expirationDate', message: 'Expiration date must be in the future' });
    else data.expirationDate = d;
  }
  if (body.itemCategory !== undefined && body.itemCategory !== '') {
    if (!ITEM_CATEGORIES.includes(body.itemCategory))
      errors.push({ field: 'itemCategory', message: `Category must be one of: ${ITEM_CATEGORIES.join(', ')}` });
    else data.itemCategory = body.itemCategory;
  }
  if (body.itemStorage !== undefined && body.itemStorage !== '') {
    if (!ITEM_STORAGES.includes(body.itemStorage))
      errors.push({ field: 'itemStorage', message: `Storage must be one of: ${ITEM_STORAGES.join(', ')}` });
    else data.itemStorage = body.itemStorage;
  }
  if (body.itemShelfLifeDays !== undefined && body.itemShelfLifeDays !== '') {
    const s = parseInt(body.itemShelfLifeDays, 10);
    if (!Number.isInteger(s) || s < 1 || s > 3650)
      errors.push({ field: 'itemShelfLifeDays', message: 'Shelf life days must be an integer between 1 and 3650' });
    else data.itemShelfLifeDays = s;
  }
  if (body.itemValuePerUnit !== undefined && body.itemValuePerUnit !== '') {
    const v = Number(body.itemValuePerUnit);
    if (!Number.isFinite(v) || v <= 0)
      errors.push({ field: 'itemValuePerUnit', message: 'Estimated value per unit must be greater than zero' });
    else data.itemValuePerUnit = v;
  }
  if (body.donorType !== undefined && body.donorType !== '') {
    if (!DONOR_TYPES.includes(body.donorType))
      errors.push({ field: 'donorType', message: `Donor type must be one of: ${DONOR_TYPES.join(', ')}` });
    else data.donorType = body.donorType;
  }

  if (errors.length) throw new AppError(400, 'Validation failed', errors);
  return data;
}

async function uploadImage(file, providerId) {
  const ext = ALLOWED_IMAGES[file.mimetype];
  if (!ext) throw new AppError(400, 'Validation failed', [{ field: 'image', message: 'Only JPEG, PNG or WebP images are allowed' }]);

  const key = `donations/${providerId}/${crypto.randomUUID()}${ext}`;

  if (!bucket) {
    // Local dev fallback when S3_BUCKET is not configured yet.
    const dest = path.resolve(LOCAL_UPLOADS_DIR, key);
    if (!dest.startsWith(LOCAL_UPLOADS_DIR + path.sep)) throw new AppError(400, 'Invalid image path');
    await fs.mkdir(path.dirname(dest), { recursive: true });
    await fs.writeFile(dest, file.buffer);
    return key;
  }

  try {
    await s3.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: file.buffer, ContentType: file.mimetype }));
  } catch (err) {
    console.error('S3 upload failed', err);
    throw new AppError(502, 'Image upload failed');
  }
  return key;
}

async function create(user, body, file) {
  const data = validateDonationInput(body);
  const imageKey = file ? await uploadImage(file, user.id) : null;
  return prisma.donation.create({ data: { ...data, imageKey, providerId: user.id, status: 'AVAILABLE' } });
}

// Expiry is evaluated at read time (open decision P2-05); no cron required for MVP.
function withEffectiveStatus(d) {
  if (d.status === 'AVAILABLE' && d.expirationDate <= new Date()) return { ...d, status: 'EXPIRED' };
  return d;
}

async function list(user, query) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(query.limit, 10) || 20));
  let where = {};

  if (user.role === 'CHARITY') {
    where = { status: 'AVAILABLE', expirationDate: { gt: new Date() } };
  } else if (user.role === 'FOOD_PROVIDER') {
    where = { providerId: user.id };
  }
  if (query.status && user.role !== 'CHARITY') where.status = query.status;

  const [items, total] = await Promise.all([
    prisma.donation.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: { provider: { select: { id: true, fullName: true } } },
    }),
    prisma.donation.count({ where }),
  ]);
  return { items: items.map(withEffectiveStatus), page, limit, total };
}

async function getById(user, id) {
  const donation = await prisma.donation.findUnique({
    where: { id },
    include: { provider: { select: { id: true, fullName: true } } },
  });
  if (!donation) throw new AppError(404, 'Donation not found');
  const d = withEffectiveStatus(donation);

  if (user.role === 'FOOD_PROVIDER' && d.providerId !== user.id) throw new AppError(403, 'Not your donation');
  if (user.role === 'CHARITY' && d.status !== 'AVAILABLE') throw new AppError(404, 'Donation not found');
  return d;
}

async function update(user, id, body) {
  const donation = await prisma.donation.findUnique({ where: { id } });
  if (!donation) throw new AppError(404, 'Donation not found');
  if (donation.providerId !== user.id) throw new AppError(403, 'Not your donation');
  if (donation.status !== 'AVAILABLE') throw new AppError(409, 'Only AVAILABLE donations can be edited');
  const data = validateDonationInput(body, { partial: true });
  return prisma.donation.update({ where: { id }, data });
}

// Providers may only cancel; RESERVED -> COLLECTED goes through /requests/:id/complete.
async function updateStatus(user, id, status) {
  if (status !== 'CANCELLED') throw new AppError(400, 'Validation failed', [{ field: 'status', message: 'Only CANCELLED is allowed here' }]);
  const donation = await prisma.donation.findUnique({ where: { id } });
  if (!donation) throw new AppError(404, 'Donation not found');
  if (donation.providerId !== user.id) throw new AppError(403, 'Not your donation');

  return prisma.$transaction(async (tx) => {
    const res = await tx.donation.updateMany({ where: { id, status: 'AVAILABLE' }, data: { status: 'CANCELLED' } });
    if (res.count === 0) throw new AppError(409, 'Only AVAILABLE donations can be cancelled');
    await tx.request.updateMany({ where: { donationId: id, status: 'PENDING' }, data: { status: 'REJECTED', reviewedBy: user.id } });
    return tx.donation.findUnique({ where: { id } });
  });
}

// Image bytes stay private in S3.
// Priority order for image delivery:
// 1. Local dev (S3_BUCKET empty): short-lived HMAC-signed local URL.
// 2. Production CloudFront + OAC + Signed URLs (NFR-05 & WAF Sec 6): when CLOUDFRONT_DOMAIN + key pair are set.
// 3. Production CloudFront + OAC (if CLOUDFRONT_DOMAIN is set without signing keys).
// 4. Fallback: S3 short-lived pre-signed URL.
function buildImageUrl(donationId, imageKey, overrides = {}) {
  const activeBucket = overrides.bucket !== undefined ? overrides.bucket : bucket;
  const cfDomain = overrides.cloudfrontDomain !== undefined ? overrides.cloudfrontDomain : cloudfrontDomain;
  const cfKeyPairId = overrides.cloudfrontKeyPairId !== undefined ? overrides.cloudfrontKeyPairId : cloudfrontKeyPairId;
  const cfPrivateKey = overrides.cloudfrontPrivateKey !== undefined ? overrides.cloudfrontPrivateKey : cloudfrontPrivateKey;

  if (!activeBucket) {
    const exp = Math.floor(Date.now() / 1000) + 300;
    const sig = signLocalImage(donationId, imageKey, exp);
    return Promise.resolve(`/api/donations/${donationId}/image-file?exp=${exp}&sig=${sig}`);
  }
  if (cfDomain) {
    const cleanHost = cfDomain.replace(/^https?:\/\//, '').replace(/\/+$/, '');
    const url = `https://${cleanHost}/${imageKey.replace(/^\/+/, '')}`;
    if (cfKeyPairId && cfPrivateKey) {
      const dateLessThan = new Date(Date.now() + 300 * 1000).toISOString();
      return Promise.resolve(
        getCloudFrontSignedUrl({ url, keyPairId: cfKeyPairId, privateKey: cfPrivateKey, dateLessThan }),
      );
    }
    return Promise.resolve(url);
  }
  return getSignedUrl(s3, new GetObjectCommand({ Bucket: activeBucket, Key: imageKey }), { expiresIn: 300 });
}

async function getImageUrl(user, id) {
  const d = await getById(user, id);
  if (!d.imageKey) throw new AppError(404, 'Donation has no image');
  return buildImageUrl(d.id, d.imageKey);
}

async function resolveLocalImageFile(id, exp, sig) {
  if (bucket) throw new AppError(404, 'Not found');
  const expNum = Number(exp);
  if (!Number.isFinite(expNum) || expNum < Math.floor(Date.now() / 1000) || typeof sig !== 'string') {
    throw new AppError(403, 'Invalid or expired image link');
  }
  const d = await prisma.donation.findUnique({ where: { id }, select: { id: true, imageKey: true } });
  if (!d || !d.imageKey) throw new AppError(404, 'Image not found');

  const expected = signLocalImage(d.id, d.imageKey, expNum);
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    throw new AppError(403, 'Invalid or expired image link');
  }

  const filePath = path.resolve(LOCAL_UPLOADS_DIR, d.imageKey);
  if (!filePath.startsWith(LOCAL_UPLOADS_DIR + path.sep)) throw new AppError(403, 'Invalid image path');
  return filePath;
}

module.exports = { create, list, getById, update, updateStatus, getImageUrl, buildImageUrl, resolveLocalImageFile, path };
