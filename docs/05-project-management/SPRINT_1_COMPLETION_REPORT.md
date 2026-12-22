# TutorFinder — Sprint 1 Progress & Foundation Report

**Sprint:** `SPR-001` (Foundation)  
**Release:** `REL-001` (`1.0.0`)  
**Branch:** `feature/FTR-000-foundation-setup` (branched from `dev`)  
**Date:** 22 December 2026  
**Overall Status:** **Foundation Verified — `PBI-005` (Auth/RBAC) & Live Docker Runtime Check Pending**

---

## 1. Completed PBIs & Tasks

| PBI / Task | Status | Evidence |
|---|---|---|
| `PBI-001` — Repo, Branching, `.gitignore`, `.env.example`, CI | `RESOLVED` (pending PR merge to `dev`) | Branches `dev`/`test`/`uat`/`release` pushed (`c857507`); `.github/workflows/ci.yml` added |
| `PBI-002` — Local Docker Compose Infra | `RESOLVED` (config ready; daemon check pending) | `docker-compose.yml` (MongoDB RS `rs0`, Redis, RabbitMQ) + Dockerfiles + `README.md` |
| `PBI-003` — NestJS API Foundation | `RESOLVED` (pending PR merge to `dev`) | `apps/api`: `/api/v1`, Helmet, exact-origin CORS, `ValidationPipe`, `GlobalExceptionFilter`, Pino with redaction, Swagger, MongoDB/Redis/RabbitMQ health probes |
| `PBI-004` — Angular Standalone App Shell | `RESOLVED` (pending PR merge to `dev`) | `apps/web`: standalone, Signals, lazy routes, design tokens, `StateBannerComponent`, `authGuard`, `errorInterceptor`, `ApiService`, Netlify envs |
| Netlify Frontend Deployment Config | `RESOLVED` (not published) | `netlify.toml`, `apps/web/public/_redirects`, `DEPLOYMENT.md`, `FREE_TIER_POLICY.md` (verified 300-credit Free plan) |

## 2. Pending Tasks (Honest Status)

- **`PBI-005` (`FTR-001` Auth & RBAC Baseline):** `TSK-013`–`TSK-016` not yet implemented (next PBI in `SPR-001`).
- **Angular browser unit test runner (`TSK-012`):** `apps/web` currently runs a placeholder test script; Karma/Vitest browser runner to be added.
- **Live Docker Compose verification:** Not executed inside this sandbox (`~/.docker/config.json` denied in sandbox); verify locally with `npm run infra:up` and probe `/api/v1/health/ready`.
- **Netlify production publishing:** Intentionally **not** published pending explicit approval.

## 3. Actual Verification Results

| Check | Command | Result |
|---|---|---|
| Shared contracts build | `npm run build:contracts` | **PASS** (exit 0) |
| API TypeScript lint | `npm run lint:api` | **PASS** (exit 0) |
| API production build | `npm run build:api` | **PASS** (exit 0) |
| API unit tests (Jest) | `npm run test:api` | **PASS** — 3 suites, **7/7 tests passed** |
| Web TypeScript lint | `npm run lint:web` | **PASS** (exit 0) |
| Web production build | `npm run build:web` | **PASS** (`263.77 kB` initial, `74.28 kB` transfer) |

### Fixes Applied During Verification
1. Updated `RabbitMqService.connection` type from `amqp.Connection` to `amqp.ChannelModel` to match `@types/amqplib`.
2. Disabled online font inlining (`optimization.fonts: false`) in `apps/web/angular.json` so production builds succeed reliably in offline/CI environments.

## 4. Netlify Free-Plan Verification Summary
- **300 credits/month** free forever (hard cap — sites pause on exhaustion, no surprise charges).
- Branch deploys (`dev`, `test`, `uat`), deploy previews, failed deploys, and rollbacks cost **0 credits**.
- Production deploys (`release`) cost **15 credits each**; bandwidth costs **20 credits/GB**.
- Backend (`apps/api`), MongoDB, Redis, and RabbitMQ are **not** deployed to Netlify.

## 5. Recommended Next Step
1. Complete **`PBI-005` (`FTR-001` Authentication & RBAC Baseline)** on `feature/FTR-001-auth-rbac` (or on this branch before PR to `dev`).
2. Verify `npm run infra:up` and `GET /api/v1/health/ready` locally outside the sandbox.
3. Review & approve PR into `dev` once `PBI-005` passes tests.
