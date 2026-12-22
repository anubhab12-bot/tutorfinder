# TutorFinder — System Architecture (Stage 2)

**Status:** **Stage 2 — Ready for Review (Awaiting Approval)**  
**Source of Truth:** Approved [`docs/01-product/PRD.md`](../01-product/PRD.md) (v1.1) & [`docs/02-architecture/TECHNICAL_STACK.md`](TECHNICAL_STACK.md) (v1.0)  
**Last Updated:** 22 December 2026

---

## 1. Architectural Overview

TutorFinder starts as a **domain-oriented NestJS modular monolith** (`apps/api`) paired with an **Angular 19 standalone SPA** (`apps/web`), shared TypeScript contracts (`packages/contracts`), and separate background worker processes when asynchronous load warrants independent scaling.

```text
Parent / Student / Tutor / Admin
             │ HTTPS
             ▼
Angular 19 SPA (Netlify Free CDN — branch deploys dev/test/uat, release prod)
             │ HTTPS + Exact-Origin CORS (credentials)
             ▼
NestJS Modular Monolith API (apps/api — /api/v1)
  ├── MongoDB (replica set rs0, GeoJSON 2dsphere index, ACID outbox txns)
  ├── Redis (taxonomy cache, public geo search cache, rate-limit counters)
  └── RabbitMQ (durable topic exchanges, DLX, retries, idempotent consumers)
             │
             ├── notification-worker   (Email / SMS / optional WhatsApp)
             ├── verification-worker   (Async verification orchestration)
             └── analytics-worker      (Privacy-safe event aggregation)

External Provider Adapters (interfaces in domain/application, impls in infrastructure):
  - MapsProvider (Google Maps or Mappls)
  - StorageProvider (Private S3-compatible bucket for docs; separate public prefix for photos)
  - NotificationProvider (Email / SMS / OTP)
```

---

## 2. Backend Module Boundaries (`apps/api/src/modules/`)

Each module follows clean inward dependency flow (`presentation` → `application` → `domain`; `infrastructure` implements ports):

| Module | Responsibility | Key PRD Refs |
|---|---|---|
| `auth` | Registration, login, logout, refresh rotation, password recovery, RBAC guards | `AUTH-001`–`004`, `SEC-001` |
| `users` | Account basics, status, deactivation/deletion workflows | `AUTH-005`, `SEC-005` |
| `parents` | Minimal student learning requirements (class, board, subjects) | §8, `BR-010` |
| `tutors` | 17-step onboarding, profile lifecycle state machine, profile photo upload | `TUT-001`, `TUT-002`, `TUT-005` |
| `tutor-fees` | Independent fee entries, effective dates, fee history preservation | `FEE-001`, `FEE-002` |
| `subjects` *(or in `discovery`)* | Subject, class, and education board taxonomy | `ADM-002` |
| `location` | Coordinate validation, approximate fuzzing, `MapsProvider` adapter | `GEO-002`, `MAP-004` |
| `discovery` | GeoJSON `2dsphere` radius/viewport search, eligibility filters, 0–100 ranking, Redis cache | `GEO-001`–`004`, `MAP-002`–`003` |
| `availability` | Tutor weekly slots & accepting-students toggle | `TUT-001`, `BR-016` |
| `verification` | Private doc uploads (signed URLs), review state transitions, remarks | `TUT-003`, `TUT-004`, `ADM-001` |
| `enquiries` | Enquiry lifecycle, agreed-fee snapshot, outbox event emission | `ENQ-001`, `ENQ-002`, `BR-006` |
| `contact` | Opt-in direct phone contact release + rate limiting | `ENQ-003`, `SEC-002` |
| `favourites` | Save/remove/list favourite tutors | `REV-001` |
| `reviews` | Eligible reviews, duplicate prevention, report & moderation | `REV-002`, `BR-011` |
| `notifications` | In-app record + RabbitMQ dispatch adapter | `ENQ-002`, `NFR-005` |
| `admin` | Verification queue, moderation, user/taxonomy ops, privacy-safe analytics | `ADM-001`–`003` |
| `audit` | Append-only audit logs for privileged admin actions | `BR-012`, `ADM-001` |
| `outbox` | Transactional outbox table & publisher to RabbitMQ | `NFR-005` |
| `health` | `/health/live` and `/health/ready` dependency probes | `NFR-008` |

---

## 3. Geospatial Engine & Ranking Design (`GEO-001`–`004`)

### 3.1 Spatial Storage & Indexing
- **MVP Engine:** MongoDB GeoJSON `Point` (`[longitude, latitude]`) with **`2dsphere` index**.
- **Public vs. Private Coordinates:** Store `privateLocation` (restricted to tutor/admin) separately from `publicApproxLocation` (fuzzed/grid-rounded coordinates returned in public discovery DTOs, map markers, and cluster counts).
- **Eligibility Before Ranking:**
  1. `status === 'APPROVED'` AND `isPublished === true` AND `isAcceptingStudents === true`
  2. Matching subject, class, board, and teaching arrangement (`HOME_VISIT` or `TUTOR_LOCATION`)
  3. Distance eligibility:
     - `HOME_VISIT`: `distance(parent, tutorBase) <= tutor.serviceRadiusKm`
     - `TUTOR_LOCATION`: `distance(parent, tutorTeachingLoc) <= parent.maxTravelKm`
  4. Optional budget/fee & availability filters.

### 3.2 Viewport Search & Clustering
- Viewport queries use `$geoWithin: { $box: [[minLng, minLat], [maxLng, maxLat]] }` bounded to a server-enforced maximum area.
- Frontend debounces pan/zoom (`~300 ms`), cancels stale requests (`AbortController` / RxJS `switchMap`), and renders filter-aware marker clusters.

### 3.3 Ranking Formula Normalization (0–100, `GEO-003`)
All factor scores are normalized to **`[0, 1]`**, then combined using configurable weights:

`Score = 100 × (0.30 × S_subj + 0.20 × S_dist + 0.20 × S_exp + 0.15 × S_fee + 0.15 × S_avail)`

| Factor | Weight | Normalization Rule (0–1) | Missing / Omitted Filter Default |
|---|---:|---|---|
| `S_subj` (Subject & class match) | 0.30 | `1.0` exact subject+class+board; `0.8` subject+class; `0.5` partial match | Never omitted (mandatory filter) |
| `S_dist` (Distance suitability) | 0.20 | `max(0, 1 - distanceKm / maxRadiusKm)` (straight-line / spherical) | `0.5` if distance unavailable |
| `S_exp` (Teaching experience) | 0.20 | `min(1, yearsExperience / 10)` | `0.0` if 0 yrs (no review penalty!) |
| `S_fee` (Fee compatibility) | 0.15 | `1.0` if `fee <= budgetMax`; else linear decay down to `0` at `1.25 × budgetMax` | `0.5` neutral when no budget filter |
| `S_avail` (Availability) | 0.15 | Fraction of requested days/slots matched (`matched / requested`) | `0.5` neutral when no slot filter |

- **Tie-breaking:** Higher `Score` → shorter `distanceKm` → higher `yearsExperience` → stable `tutorId` ascending.
- **New-tutor fairness:** Reviews are **excluded** from the base 0–100 score so new tutors are never penalized.

---

## 4. Event-Driven Messaging Topology (RabbitMQ)

- **Exchanges (durable topic):** `tutor.events`, `parent.events`, `enquiry.events`, `booking.events`, `notification.events`, `platform.events`, `platform.dlx`.
- **Transactional Outbox:** Business write + `outbox_events` document commit inside a single MongoDB ACID transaction (requires replica set `rs0`).
- **Reliability:** Publisher confirms, manual acks, bounded retry with exponential backoff + jitter, DLQ, idempotent consumers keyed by `eventId`.
- **Data Minimization:** Never place passwords, OTPs, exact residential addresses, document contents, or child PII inside event payloads.

---

## 5. Security Boundaries & Hosting Split

| Concern | Decision |
|---|---|
| **Frontend hosting** | Netlify Free plan (static Angular SPA only, 300 credits/mo cap, branch deploys 0 credits) |
| **Backend/Data hosting** | Separate Docker/managed hosting for `apps/api`, workers, MongoDB RS, Redis, RabbitMQ (to be selected & documented in `FREE_TIER_POLICY.md`) |
| **CORS** | Exact-origin allowlist via `CORS_ORIGINS`; wildcard `*` rejected in production |
| **Auth** | Argon2id/bcrypt, short-lived access + rotating refresh tokens, server-side RBAC + ownership guards |
| **Storage** | Private bucket + short-lived signed URLs for verification docs; separate public prefix for resized profile photos |
| **Logging** | Pino structured JSON with correlation IDs and strict redaction of auth headers, cookies, passwords, OTPs, and sensitive fields |

---

## 6. Pending Stage 2 Confirmations
1. Confirm exact **location-fuzzing rule** (`OQ-03`, e.g., deterministic 300 m grid rounding for `publicApproxLocation`).
2. Select **Maps provider** (Google Maps vs. Mappls vs. OSM/Leaflet) & **SMS/OTP provider** (`OQ-08`, `OQ-09`).
3. Confirm backend/DB/Redis/RabbitMQ free-tier hosting providers for staging/pilot.
