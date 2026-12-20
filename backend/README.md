# FoodLoop Backend

Node.js + Express + Prisma + PostgreSQL. Structure follows Phase 2 (modular, layered).

## Run locally

```bash
cp .env.example .env          # set JWT_SECRET
docker compose up -d          # PostgreSQL
npm install
npx prisma migrate dev --name init
npm run seed                  # provider@ / charity@ / admin@foodloop.test
npm run dev                   # http://localhost:3000/health
```

## Endpoints (Phase 2 section 7)

| Area | Endpoints |
|---|---|
| Auth | `POST /api/auth/login`, `GET /api/auth/me` |
| Donations | `GET/POST /api/donations` (POST = multipart, field `image`), `GET/PATCH /api/donations/:id`, `PATCH /api/donations/:id/status`, `GET /api/donations/:id/image`, `GET /api/donations/:id/predictions` |
| Requests | `POST/GET /api/requests`, `GET /api/requests/:id`, `PATCH .../accept`, `.../reject`, `.../cancel`, `.../complete` |
| Predictions | `POST /api/predictions`, `GET /api/predictions`, `GET /api/predictions/:id` |
| Dashboard | `GET /api/dashboard/overview`, `/donations`, `/requests` |

Send `Authorization: Bearer <token>` on protected routes.

## Assumptions (Phase 2 open decisions: please confirm)

- One ACCEPTED request per donation, enforced by a conditional update inside a transaction; other PENDING requests are auto-rejected.
- Admin is monitoring-only. Admin can trigger and view predictions; providers can trigger predictions for their own donations.
- Charity can cancel PENDING (and ACCEPTED, which releases the donation).
- Expiry is computed at read time (no cron).
- Predictions are user-triggered. Lambda input `{foodType, quantity, remainingHours}`; expected output `{score: 0..1, label, modelVersion}`: confirm with ML team.
- JWT in `Authorization` header, 1h expiry, no refresh yet (P2-07 still open).
- IDs are `Int` autoincrement instead of BigInt for simpler JSON; no public registration endpoint (SRS assumes existing accounts, use seed).
