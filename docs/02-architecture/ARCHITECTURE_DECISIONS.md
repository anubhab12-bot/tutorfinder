# TutorFinder — Architecture Decision Records (ADRs)

**Status:** Stage 2 — Awaiting Review  
**Last Updated:** 22 December 2026

---

## ADR-001 — Modular Monolith First (with Separate Workers)
- **Decision:** Build `apps/api` as a domain-oriented NestJS modular monolith with strict module boundaries; extract async workers (`notification-worker`, `verification-worker`, `analytics-worker`) as separate processes consuming RabbitMQ.
- **Why:** Keeps operations, local dev, and deployment simple for MVP while preserving clean boundaries for future extraction if scale/team ownership demands it.
- **Status:** Accepted (PRD v1.1 + `TECHNICAL_STACK.md`).

## ADR-002 — Geospatial Indexing: MongoDB `2dsphere` for MVP (Defer H3/S2)
- **Decision:** Use MongoDB GeoJSON `Point` (`[longitude, latitude]`) with a **`2dsphere` index** for MVP radius, nearest-tutor, and `$geoWithin` viewport queries. Defer H3/S2 cell indexes until measured traffic requires hierarchical spatial partitioning.
- **Trade-offs:** Geohash/H3 excels at ultra-high-density real-time vehicle matching and distributed sharding, which TutorFinder does not need at pilot scale. Simple geohash rounding **may** be used solely as a **Redis cache-key bucket** to improve cache hit rates without adding a spatial-index dependency.
- **Revisit when:** Discovery p95 exceeds 800 ms under load tests after indexing & caching optimizations.
- **Status:** Proposed for Stage 2 approval.

## ADR-003 — Frontend Hosting on Netlify Free Plan (Backend Hosted Separately)
- **Decision:** Deploy only the Angular SPA (`apps/web`) to Netlify Free plan (300 credits/month hard cap; branch deploys `dev`/`test`/`uat` cost 0 credits; `release` prod deploy costs 15 credits). Host `apps/api`, MongoDB RS, Redis, and RabbitMQ separately.
- **Why:** Eliminates surprise billing (hard cap pauses site instead of charging overages) and avoids cramming stateful/long-running NestJS + RabbitMQ workloads into serverless functions.
- **Status:** Accepted (user directive, 22 Dec 2026).

## ADR-004 — RBAC Role Enum (`PARENT`, `TUTOR`, `ADMIN`, `SUPER_ADMIN`)
- **Decision:** Retain all 4 roles in `@tutorfinder/contracts` (`PARENT`, `TUTOR`, `ADMIN`, `SUPER_ADMIN`). Do not create separate child login accounts in `1.0.0` pending DPDP parental-consent legal design.
- **Status:** Proposed (reconciles PRD v1.1 `OQ-01` & `OQ-02`).

## ADR-005 — Transactional Outbox + RabbitMQ for Async Side Effects
- **Decision:** Write domain changes and `outbox_events` in a single MongoDB ACID transaction (replica set `rs0` required). Publish confirmed events to durable RabbitMQ topic exchanges with DLX, retries, and idempotent consumers keyed by `eventId`.
- **Why:** Guarantees enquiry creation (`ENQ-001`) succeeds even when notification providers or brokers are temporarily unavailable (`NFR-005`).
- **Status:** Accepted (`TECHNICAL_STACK.md` §10).

## ADR-006 — Map & External Provider Adapters
- **Decision:** Keep maps/geocoding (`MapsProvider`), storage (`StorageProvider`), email, and SMS behind domain/application interfaces so providers (e.g., Google Maps vs. Mappls vs. OSM/Leaflet) can be swapped without changing discovery or domain logic.
- **Status:** Accepted (`MAP-004`, `TECHNICAL_STACK.md` §11).

## ADR-007 — npm Workspaces Monorepo
- **Decision:** Use native `npm workspaces` (`apps/*`, `packages/*`) with no Nx/Turborepo overhead for MVP.
- **Why:** Zero extra tooling dependencies; fast enough for 2 apps + 1 shared contracts package.
- **Status:** Accepted (implemented on `feature/FTR-000-foundation-setup`).

## ADR-008 — Reproducible Offline-Safe Angular Production Builds
- **Decision:** Set `optimization.fonts: false` in `apps/web/angular.json` production configuration so builds do not fail when external Google Fonts CDN is blocked in CI or sandboxed environments.
- **Status:** Accepted (verified `ng build --configuration production` passes cleanly).
