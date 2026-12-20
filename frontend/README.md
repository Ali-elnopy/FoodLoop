# FoodLoop Frontend

React 18 + Vite + React Router. Talks to the FoodLoop backend REST API.

## Run locally

```bash
# 1) backend must be running on :3000 (see backend README)
npm install
npm run dev        # http://localhost:5173  (Vite proxies /api -> http://localhost:3000)
```

Demo accounts (from the backend seed, password = `SEED_PASSWORD`, default `ChangeMe123!`):

| Role | Email |
|---|---|
| Food provider | provider@foodloop.test |
| Charity | charity@foodloop.test |
| Admin | admin@foodloop.test |

## Screens by role

| Screen | Provider | Charity | Admin |
|---|---|---|---|
| Dashboard | own stats | own stats | platform stats + latest predictions |
| Food listings | own donations (status filter) | available only | all (status filter) |
| Donation detail | cancel, run prediction | request collection | run prediction |
| Add donation | yes | - | - |
| Requests | accept / reject / mark collected | cancel | read only |
| AI predictions | pick own donation | - | all predictions |

Route guards only improve UX; the backend enforces every permission.

## Production build

```bash
VITE_API_URL=https://<alb-or-api-domain> npm run build   # output in dist/
```
Upload `dist/` to the S3 bucket behind CloudFront (SPA fallback: 403/404 -> /index.html with status 200)
and add the CloudFront domain to the backend `CORS_ORIGINS`.

## Notes
- Session (JWT) is kept in `sessionStorage`; any 401 signs the user out. Token strategy is still an open Phase 2 decision (D-04).
- Donation images come from a short-lived signed URL (`GET /api/donations/:id/image`), so the S3 bucket stays private.
