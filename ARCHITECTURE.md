# TutorFinder — Architecture Overview

Full architectural specifications live in:
- [`docs/02-architecture/TECHNICAL_STACK.md`](docs/02-architecture/TECHNICAL_STACK.md)
- [`docs/02-architecture/TECHNICAL_ANALYSIS.md`](docs/02-architecture/TECHNICAL_ANALYSIS.md)
- [`docs/02-architecture/ARCHITECTURE_GAP_ANALYSIS.md`](docs/02-architecture/ARCHITECTURE_GAP_ANALYSIS.md)

## High-Level Topology

```text
Parent / Tutor / Admin
        │ HTTPS
        ▼
Angular 19 SPA (Netlify CDN)
        │ HTTPS + Exact-Origin CORS
        ▼
NestJS Modular Monolith (apps/api — /api/v1)
  ├── MongoDB (replica set rs0, GeoJSON 2dsphere)
  ├── Redis (cache & rate-limit counters)
  └── RabbitMQ (durable topic exchanges, DLX, outbox)
```

## Core Decisions
- **Modular monolith first:** Do not split into microservices prematurely.
- **Shared contracts:** `@tutorfinder/contracts` holds enums, API envelopes, and event envelope types used by both `apps/api` and `apps/web`.
- **Frontend hosting:** Netlify (static Angular SPA only — **not** the NestJS API).
- **Observability:** Pino structured JSON logs with request correlation IDs and strict secret/PII redaction.
- **Security:** Helmet headers, exact-origin CORS (wildcard rejected in production), strict `ValidationPipe`, fail-fast env validation, and zero secrets in frontend code.
