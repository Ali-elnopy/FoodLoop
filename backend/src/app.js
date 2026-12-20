const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { errorHandler, notFound } = require('./middleware/error.middleware');

const app = express();

app.set('trust proxy', Number(process.env.TRUST_PROXY || 2)); // CloudFront + ALB
app.use(helmet());
app.use(cors({ origin: (process.env.CORS_ORIGINS || 'http://localhost:5173').split(',') }));
app.use(express.json({ limit: '1mb' }));
app.use(rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: true, legacyHeaders: false }));

// ALB / ECS health check (NFR-11)
app.get('/health', (_req, res) => res.json({ status: 'ok' }));

app.use('/api/auth', require('./modules/auth/auth.routes'));
app.use('/api/donations', require('./modules/donations/donation.routes'));
app.use('/api/requests', require('./modules/requests/request.routes'));
app.use('/api/predictions', require('./modules/predictions/prediction.routes'));
app.use('/api/dashboard', require('./modules/dashboard/dashboard.routes'));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
