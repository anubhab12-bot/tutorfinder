# TutorFinder — Layer 02 Technical Analysis

**Source:** [`docs/02-architecture/TECHNICAL_STACK.md`](TECHNICAL_STACK.md) (v1.0, 22 December 2026)  
**Cross-checked against:** [`docs/01-product/PRD.md`](../01-product/PRD.md)  
**Status:** Ingested & aligned with Layer 01

---

## 1. Confirmed Architecture Alignment

| Concern | Decision in `TECHNICAL_STACK.md` | PRD Alignment |
|---|---|---|
| Topology | NestJS modular monolith (`apps/api`) + separate worker processes (`notification-worker`, `verification-worker`, `analytics-worker`) | Matches PRD §6.1 |
| Frontend | Angular (standalone, TS strict, Signals, RxJS, Reactive Forms, SCSS or Tailwind with design tokens) | Matches PRD §6.7 |
| Database | MongoDB (replica set required for transactional outbox) + GeoJSON `[lng, lat]` + `2dsphere` | Matches PRD §4.4, §6.4 |
| Cache / Rate limits | Redis (public search cache, taxonomy cache, rate-limit counters) | Matches PRD §5.2 |
| Messaging | RabbitMQ topic exchanges (`tutor.events`, `parent.events`, `enquiry.events`, `booking.events`, `notification.events`, `platform.events`, `platform.dlx`) + 7 durable queues + outbox | Matches PRD §5.3, §6.6 |
| RBAC | `PARENT`, `TUTOR`, `ADMIN`, `SUPER_ADMIN` | Reconciles Gap G2 from `ARCHITECTURE_GAP_ANALYSIS.md`! |
| API Security | Global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `enableImplicitConversion: false`), exact-origin CORS, CSP, `HttpOnly`/`Secure`/`SameSite` cookies + CSRF | Matches PRD §5.1 |
| Observability | Pino structured JSON logs, Prometheus, Grafana, OpenTelemetry, Sentry | Reconciles Gap G5 |
| Testing | Jest/Vitest-compatible + Supertest + Playwright | Matches PRD §8 & Master Prompt §3 |
| Maps | `MapsProvider` adapter (Google Maps or Mappls) | Matches PRD §6.2 |
| Storage | Private S3-compatible object storage + short-lived signed URLs | Matches PRD §5.1 |

## 2. Canonical Module Layout (`apps/api/src/modules/`)

18 modules defined in `TECHNICAL_STACK.md` §4.1:
`auth`, `users`, `parents`, `tutors`, `tutor-fees`, `discovery`, `location`, `availability`, `enquiries`, `contact`, `favourites`, `reviews`, `verification`, `notifications`, `admin`, `audit`, `outbox`, `health` (note: `subjects` taxonomy can live inside `discovery` or be kept as a dedicated `subjects` module if preferred).

Each module separates: `presentation/`, `application/`, `domain/`, `infrastructure/` (interfaces at meaningful boundaries only).

## 3. Remaining Decisions Before Production Deployment

1. **Monorepo tooling:** npm workspaces vs pnpm workspaces vs Nx.
2. **Backend/DB/Cache/Queue hosting:** Cloudflare Pages hosts `apps/web` only; select managed/Docker host for `apps/api`, workers, MongoDB RS, Redis, RabbitMQ and document in `FREE_TIER_POLICY.md`.
3. **Provider selection:** Maps (Google Maps vs Mappls vs OSM/Leaflet), S3-compatible storage (Cloudflare R2 / S3 / etc.), Email, SMS/OTP.
4. **Open PRD decisions:** Q1–Q10 (`PRD_ANALYSIS.md`), especially fuzzing tolerance (Q1), verification doc policy (Q2), numeric RPO/RTO & pilot load (Q3), and SPA vs SSR (Q10).
