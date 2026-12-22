# TutorFinder — Deployment Guide (Netlify Frontend + Backend Targets)

**Status:** Configuration prepared — **production NOT published** (awaiting explicit approval).

---

## 1. Frontend Deployment — Netlify (Free Plan)

TutorFinder deploys **only the Angular SPA (`apps/web`)** to Netlify via [`netlify.toml`](netlify.toml).  
Do **not** deploy the NestJS backend, Redis, MongoDB, or RabbitMQ to Netlify.

### Branch-to-Environment Mapping

| Environment | Git Branch | Angular Config | Netlify Context | Credit Cost |
|---|---|---|---|---|
| **DEV** | `dev` | `dev` (`environment.dev.ts`) | Branch deploy | **0 credits** |
| **TEST** | `test` | `test` (`environment.test.ts`) | Branch deploy | **0 credits** |
| **UAT** | `uat` | `uat` (`environment.uat.ts`) | Branch deploy | **0 credits** |
| **PRODUCTION** | `release` | `production` (`environment.prod.ts`) | Production deploy | **15 credits/deploy** |

*(Deploy previews on PRs and rollbacks also cost **0 credits**.)*

### Setup Steps (Manual in Netlify UI)
1. Connect GitHub repository `https://github.com/anubhab12-bot/tutorfinder` in Netlify.
2. Set production branch to **`release`**.
3. Enable branch deploys for: `dev`, `test`, `uat`.
4. Confirm Netlify auto-reads `netlify.toml` (base `.`, publish `apps/web/dist/web/browser`, Node `22`).
5. **Do NOT enable paid add-ons or auto-recharge** while on the Free plan.
6. Update `apiBaseUrl` in `apps/web/src/environments/environment.{dev,test,uat,prod}.ts` once backend URLs are live.
7. Set exact frontend origins in backend `CORS_ORIGINS` (comma-separated, no wildcard `*`).

### SPA Routing & Headers
- `apps/web/public/_redirects` and `netlify.toml` rewrite `/*` → `/index.html` (`200`) for Angular client routing.
- Security headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`) and immutable JS/CSS cache headers are configured in `netlify.toml`.

### Rollback Procedure
- In Netlify **Deploys**, select the previous known-good production deploy and click **Publish deploy** (0 credits).

---

## 2. Backend & Infrastructure Targets (To Be Provisioned)

NestJS API (`apps/api`), workers, MongoDB replica set, Redis, and RabbitMQ require separate container/managed hosting outside Netlify (see [`FREE_TIER_POLICY.md`](FREE_TIER_POLICY.md)).

### Backend Environment Variables (Never commit real values)
- `NODE_ENV`, `PORT`, `API_PREFIX`
- `MONGODB_URI` (replica-set URI required for outbox transactions)
- `REDIS_URL`, `RABBITMQ_URL`
- `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`
- `CORS_ORIGINS` (exact allowlist of Netlify/local origins)
- `SWAGGER_ENABLED` (`false` in production unless intentionally enabled)

### Verification Checklist After Deploy
1. `GET /api/v1/health/live` returns `200 { status: "ok" }`.
2. `GET /api/v1/health/ready` reports `mongodb: up`, `redis: up`, `rabbitmq: up`.
3. Angular SPA loads over HTTPS and deep links (e.g., `/find-tutors`, `/login`) do not 404.
4. Browser requests from Netlify origin succeed with credentials and no CORS errors.
5. Requests from an unauthorized origin are rejected by CORS.
