# TutorFinder — Architecture Gap Analysis (PRD vs. Master Prompt)

**Date:** 22 December 2026  
**Scope:** Cross-check between approved baseline [`docs/01-product/PRD.md`](../01-product/PRD.md) (Layer 01) and the architectural directives in the Master Prompt.  
**Note:** The uploaded `TECHNICAL_STACK.md` (Layer 02) and UI/UX Mockups (Layer 03) have **not** been ingested yet pending sequential approval. Re-run this check once Layer 02 is ingested.

---

## 1. Consistent / Aligned Decisions

| Area | PRD.md | Master Prompt | Status |
|---|---|---|---|
| Product type | Hyperlocal home-tutor marketplace; NO LMS/video/payroll | Same — explicitly prohibits online classes, LMS, virtual classrooms | Aligned |
| Teaching modes | `HOME_VISIT` and `TUTOR_LOCATION` | Same | Aligned |
| Backend architecture | Domain-oriented NestJS modular monolith + workers | NestJS modular monolith (no premature microservices) | Aligned |
| Frontend | Angular standalone, TS, signals, reactive forms, lazy routes | Same | Aligned |
| Database | MongoDB + GeoJSON `[lng, lat]` + `2dsphere` index | MongoDB + Mongoose + GeoJSON + `2dsphere` | Aligned |
| Async messaging | RabbitMQ + transactional outbox + DLQ + retries + idempotency | Same | Aligned |
| Caching | Redis for short-lived high-read data & rate limits | Redis for frequently accessed discovery results | Aligned |
| Privacy | Approximate public locations only; no exact address/child GPS; DPDP | Same | Aligned |
| Branching | `dev` → `test` → `uat` → `release` | Same (`dev`, `test`, `uat`, `release`) | Aligned |

---

## 2. Differences & Gaps Requiring Reconciliation

| # | Severity | Topic | PRD.md | Master Prompt | Recommended Resolution |
|---|---|---|---|---|---|
| G1 | Medium | Module names | 19 modules: `Auth`, `Users`, `Parents`, `Tutors`, `TutorFees`, `Subjects`, `Discovery`, `Location`, `Availability`, `Enquiries`, `Contact`, `Favourites`, `Reviews`, `Verification`, `Notifications`, `Admin`, `Audit`, `Health`, `Outbox` | 17 modules: uses `FeesModule`, `GeolocationModule`, adds `AnalyticsModule`, omits `ContactModule`, `HealthModule`, `OutboxModule` | Standardize a single canonical list in Layer 02 (`FeesModule` vs `TutorFeesModule`, keep `ContactModule`, `HealthModule`, `OutboxModule`, and add `AnalyticsModule` if needed). |
| G2 | Medium | Roles & Super Admin | Defines `SUPER_ADMIN` (§2.4) separately from `ADMIN` (§2.3) | Mentions RBAC generally without naming `SUPER_ADMIN` | Adopt 4-role enum: `PARENT`, `TUTOR`, `ADMIN`, `SUPER_ADMIN`. |
| G3 | Medium | Favourites & Reviews in MVP | Listed in §4.7 but also listed under §9 "Later enhancements" | §2 lists reviews, favourites, notifications as core functionality | Explicitly confirm in Release 1.0.0 scope whether `Favourites` and basic `Reviews` are MVP or `REL-002` (`1.1.0`). |
| G4 | Medium | `bookings` collection | Marked "(optional for later MVP stage)" | Included in initial MongoDB collection list | Keep `bookings` deferred to `1.1.0` unless Sprint 3 requires it; snapshot agreed fee terms inside `enquiries`. |
| G5 | Low | Observability stack | Structured JSON logs, error tracking, metrics, uptime | Specifies **Pino** + **OpenTelemetry-compatible** instrumentation | Confirm Pino + OTel-compatible SDK in Layer 02. |
| G6 | Low | UI library | Not specified in PRD | Angular Material only where appropriate; custom design system, Lucide icons, Plus Jakarta Sans / Inter, light/indigo-violet theme | Validate against Layer 03 HTML/CSS mockups once ingested. |
| G7 | High | Free-tier / Cloudflare Pages hosting | Not specified in PRD | Proposes `tutorfinder-{dev,test,uat}.pages.dev` & `tutorfinder.pages.dev` (frontend) | Verify subdomain availability and **backend/DB/Redis/RabbitMQ hosting** strategy (Pages hosts frontend only; API + workers + MongoDB replica set + Redis + RabbitMQ need separate free/low-cost targets). |
| G8 | High | Missing Layer 01 decisions | Q1–Q10 open in `PRD_ANALYSIS.md` (fuzzing precision, verification docs/badge copy, pilot load, RPO/RTO, OTP mandatory vs email, ranking math, enquiry transitions, SSR vs SPA) | Requires decisions before implementation | Resolve high-priority Q1–Q3 before Sprint 2/3; confirm Q10 (SPA vs SSR) before Sprint 1 Angular setup. |
| G9 | Medium | Testing & CI tools | Lists unit/integration/API/E2E/security/resilience/perf | Specifies **Jest**, **Supertest**, Angular unit testing, **Playwright** | Lock test runner choices in Layer 02 (note: Node 24 vs Node 22 LTS compatibility). |

---

## 3. Dependency Gaps

1. **External providers unselected:** Maps (Google Maps vs Mappls vs OSM/Leaflet), SMS/OTP provider, Email provider, private object storage (S3/R2/etc.).
2. **Backend deployment target unspecified:** MongoDB replica set (needed for transactional outbox), Redis, RabbitMQ, NestJS API, and workers need documented hosting and free-tier limits (`FREE_TIER_POLICY.md`).
3. **Node.js runtime version:** Local machine has `v24.19.0`; pin `.nvmrc` / `engines` after confirming Angular + NestJS version compatibility.
