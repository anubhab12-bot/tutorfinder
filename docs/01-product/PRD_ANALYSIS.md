# TutorFinder — Layer 01 PRD Analysis

**Source document:** [`docs/01-product/PRD.md`](PRD.md) (v1.0, last updated 22 December 2026, status: Product and engineering baseline)  
**Layer:** 01 — Product Requirements  
**Status:** Analysed — awaiting explicit user approval before Layer 02 ingestion  
**Note:** The original `PRD.md` has **not** been modified. No implementation or design work has been started.

---

## 1. Executive Understanding of the Product

**TutorFinder** is a **hyperlocal home-tutor discovery and connection marketplace** targeting **India** (specific pilot market/city to be selected).

- **Core value proposition:** Helps parents/guardians discover, compare, and contact independent tutors near a student's location, while giving tutors full control over their profiles, subjects, class levels, boards, languages, teaching modes, availability, fees, and enquiries.
- **What it is NOT:** Not an online teaching platform, live-video classroom, LMS, tutor payroll/employment tool, or guaranteed-outcome service.
- **Core teaching arrangements:**
  - `HOME_VISIT`: tutor travels to the student's home within a tutor-defined service radius.
  - `TUTOR_LOCATION`: student travels to the tutor's teaching location.
  - Tutors may offer either or both; discovery must filter and rank accordingly.
- **Product goals (6):**
  1. Easy local tutor discovery for parents.
  2. Tutor self-control over profile, subjects, availability, teaching modes, and fees.
  3. Location-aware discovery via synchronized map + list experience.
  4. Trustworthy verification, enquiry, and review workflows.
  5. Secure, fast, reliable, accessible, and maintainable platform.
  6. Scalable foundation using asynchronous background processing.

---

## 2. User Roles and Primary Journeys

### 2.1 Roles

| Role | Summary of Permissions |
|---|---|
| **Parent / Guardian** | Register/auth, manage minimal student learning requirements (class, board, subjects), set/grant search location, search map/list with filters, view profiles & fees, save favourites, send & track enquiries, use permitted contact options, submit eligible reviews, report profiles/reviews. |
| **Tutor** | Register/auth, create/edit profile (bio, qualifications, experience, subjects, classes, boards, languages), configure fees independently, choose `HOME_VISIT`/`TUTOR_LOCATION`/both, set base location & service radius (home visit) or approximate public teaching marker (tutor location), manage availability & accepting-students flag, upload private verification documents, track verification status, respond to enquiries, pause/publish approved listings. |
| **Admin / Moderator** | Review tutor profiles and submitted verification documents, approve/reject/suspend/request changes, review reports and moderate content, manage taxonomy (subjects, classes, boards), view activity & operational dashboards, view audit history for sensitive admin actions. |
| **Super Admin** | Manage admin access & roles, configure platform-wide settings, access high-impact operational/security controls, review privileged audit events. |

### 2.2 Primary Journeys

1. **Tutor Onboarding & Publishing (PRD §3.1):**  
   Register → verify mobile/email → complete personal/professional profile → select subjects, classes, boards, languages, experience → configure fees → select teaching arrangements & location/radius → add availability & upload verification documents → submit for review → admin approves/rejects/requests changes → only `APPROVED`, active, published tutors appear publicly.  
   **Profile statuses:** `DRAFT`, `PENDING_VERIFICATION`, `CHANGES_REQUESTED`, `APPROVED`, `REJECTED`, `SUSPENDED`, `PAUSED`.

2. **Parent Tutor Discovery (PRD §3.2):**  
   Open Find Tutors → choose location or grant browser/device permission → select class, subject, teaching arrangement → view matching tutors in list + map → adjust filters or pan/zoom and click **Search this area** → open tutor profile, check fees & verification badge meaning → send enquiry or use permitted contact option.

3. **Enquiry Lifecycle (PRD §3.3):**  
   Parent creates enquiry → tutor views & responds (`ACCEPTED` / `DECLINED` / etc.) → notifications sent asynchronously; enquiry creation **must** succeed even if notification delivery is delayed/unavailable.  
   **Suggested statuses:** `PENDING`, `VIEWED`, `ACCEPTED`, `DECLINED`, `CANCELLED`, `EXPIRED`.

---

## 3. Requirement Catalogue (Stable IDs)

> Because `PRD.md` did not assign IDs, stable `TFR-*` IDs are introduced here to enable cross-layer traceability into Layer 02–04 and implementation. All existing PRD section numbers are referenced.

### 3.1 Functional Requirements (`TFR-*`)

| ID | PRD Ref | Category | Requirement | MVP / Phase | Testability |
|---|---|---|---|---|---|
| `TFR-001` | §4.1 | Auth | Support Parent, Tutor, Admin (and Super Admin per §2.4) account roles. | MVP (Ph 2) | Objective |
| `TFR-002` | §4.1 | Auth | Secure registration, login, logout, token refresh, and account recovery. | MVP (Ph 2) | Objective |
| `TFR-003` | §4.1 | Auth | Verify email and/or mobile number before enabling sensitive actions. | MVP (Ph 2) | Partial — "sensitive actions" list not explicitly enumerated |
| `TFR-004` | §4.1 | Auth | Prevent duplicate accounts using normalized unique email/mobile identifiers. | MVP (Ph 2) | Objective |
| `TFR-005` | §4.1 | Auth | Provide account deactivation and data deletion workflows subject to legal retention. | MVP (Ph 2/5) | Partial — retention periods undefined |
| `TFR-006` | §4.1 | Auth | Never store plaintext passwords or OTPs. | MVP (Ph 2) | Objective |
| `TFR-007` | §4.2 | Tutor Profile | Tutors create/edit own profile (display name, bio, qualifications, experience, subjects, classes, boards, languages, teaching arrangements, public service area). | MVP (Ph 2) | Objective |
| `TFR-008` | §4.2 | Verification | Verification documents are private — accessible only to authorized reviewers and submitting tutor. | MVP (Ph 2) | Objective |
| `TFR-009` | §4.2 | Verification | Display exact meaning of each verification badge; never imply teaching-quality proof or guaranteed background check. | MVP (Ph 2) | Partial — badge copy/tiers not yet defined |
| `TFR-010` | §4.2 | Verification | Material profile changes affecting verification may require re-review. | MVP (Ph 2) | Ambiguous — "material changes" list undefined |
| `TFR-011` | §3.1 | Lifecycle | Support tutor profile states (`DRAFT`, `PENDING_VERIFICATION`, `CHANGES_REQUESTED`, `APPROVED`, `REJECTED`, `SUSPENDED`, `PAUSED`); only `APPROVED`, active, published tutors appear in discovery. | MVP (Ph 2) | Objective |
| `TFR-012` | §4.3 | Fees | Tutors set own fees (no hardcoded values) per subject/combination, class, teaching arrangement, amount+currency, billing unit (hourly/monthly/per session), individual/group (where supported), active/inactive & effective dates. | MVP (Ph 2) | Objective |
| `TFR-013` | §4.3 | Fees | Preserve fee history; changing current advertised fee must not silently alter previously agreed parent–tutor terms. | MVP (Ph 2) | Partial — agreed-terms storage mechanism deferred (`bookings` optional) |
| `TFR-014` | §4.4 | Discovery/Geo | Automatic nearby discovery after explicit location permission, plus manual location selection. | MVP (Ph 3) | Objective |
| `TFR-015` | §4.4 | Discovery/Geo | Map pan/zoom with explicit **Search this area** action; debounce requests and cancel/ignore stale requests. | MVP (Ph 3) | Objective |
| `TFR-016` | §4.4 | Discovery/Geo | MongoDB GeoJSON `[longitude, latitude]` points and `2dsphere` index for proximity queries; configurable search radius and tutor service radius. | MVP (Ph 3) | Objective |
| `TFR-017` | §4.4 | Discovery/Geo | `HOME_VISIT` eligibility: parent location inside tutor's service radius. `TUTOR_LOCATION` eligibility: tutor teaching location inside parent's acceptable travel distance. | MVP (Ph 3) | Objective |
| `TFR-018` | §4.4 | Privacy/Geo | Expose approximate public locations only; never expose tutor's exact residential address or child's precise location. No continuous live GPS tracking. | MVP (Ph 3) | Partial — fuzzing/rounding precision unspecified |
| `TFR-019` | §4.4 | Discovery/Geo | Road-distance estimates only where needed for final suitability (do not assume straight-line distance equals travel time). | Later (§9) | Ambiguous — MVP vs later not fully pinned |
| `TFR-020` | §4.5 | Search/Filter | Filter by subject, class level, board, teaching arrangement, fee range, distance/service area, availability, rating (when threshold met), and language (where available). | MVP (Ph 3) | Objective (rating threshold TBD) |
| `TFR-021` | §4.5 | Search/Sort | Sort by Recommended, Nearest, Lowest fee, Most experienced, Highest rated. | MVP (Ph 3) | Objective |
| `TFR-022` | §4.5 | Ranking | Configurable recommendation formula: `0.30*SubjectClassMatch + 0.20*DistanceSuitability + 0.20*ExperienceMatch + 0.15*FeeCompatibility + 0.15*AvailabilityMatch` (each 0–1); do not unfairly penalize new tutors with few/no reviews. | MVP (Ph 3) | Partial — normalization formulas for each factor unspecified |
| `TFR-023` | §4.6 | Enquiries | Parents create enquiry with student class, subject, preferred arrangement, and short message. | MVP (Ph 4) | Objective |
| `TFR-024` | §4.6 | Enquiries | Tutors view, accept, decline, or respond to enquiries; enforce role & ownership checks on every operation. | MVP (Ph 4) | Objective |
| `TFR-025` | §4.6 | Enquiries | Asynchronous notification delivery on enquiry events; enquiry creation succeeds even if notification provider is down. | MVP (Ph 4) | Objective |
| `TFR-026` | §4.6 | Contact | Optional direct phone contact only when tutor opts in and privacy rules permit; rate-limit enquiry & contact-request endpoints. | MVP (Ph 4) | Objective |
| `TFR-027` | §4.7 | Favourites | Parents can save and remove favourite tutors. | Partially later (§9 lists "richer") | Objective |
| `TFR-028` | §4.7 | Reviews | Reviews limited to eligible interactions, duplicate/manipulation protection, report & moderation workflows, no PII/child identification in published reviews, rating aggregate shown only above configured thresholds. | Partially later (§9) | Partial — "eligible interaction" & thresholds undefined |
| `TFR-029` | §4.8 | Admin | Admin dashboard for pending verification, profile moderation, user status, reports, taxonomy management, and platform analytics. | MVP (Ph 2) | Objective |
| `TFR-030` | §4.8 | Audit | Append-only or tamper-evident audit logs for privileged administrative actions; stronger auth/MFA for privileged roles. | MVP (Ph 2/5) | Objective |
| `TFR-031` | §2.4 | Super Admin | Super Admin can manage admin access/roles, configure platform-wide settings, access high-impact security controls, and review privileged audit events. | MVP / Ph 5 | Partial — exact platform settings list undefined |
| `TFR-032` | §2.1 | Parent Profile | Parents can add/edit minimal student learning requirements (class, board, subjects). | MVP (Ph 2/3) | Objective |
| `TFR-033` | §2.2 | Availability | Tutors can manage availability and whether they are accepting new students; pause/publish approved listings. | MVP (Ph 2) | Objective |
| `TFR-034` | §5.3 | Async/Events | Versioned domain events (`*.v1`) with common envelope published via transactional outbox + RabbitMQ (`tutor.registered.v1`, `tutor.verification.submitted.v1`, `tutor.verification.approved.v1`, `tutor.listing.published.v1`, `enquiry.created.v1`, `enquiry.accepted.v1`, `booking.confirmed.v1`, `review.created.v1`). No secrets/OTPs/private addresses/doc contents in events. | MVP (Ph 4) | Objective |
| `TFR-035` | §6.5 | API | REST/JSON API under `/api/v1`, consistent error envelopes, cursor pagination for large collections, idempotency keys where duplicates are harmful, OpenAPI/Swagger docs, health endpoints (`/health/live`, `/health/ready`). | MVP (Ph 1–4) | Objective |

### 3.2 Non-Functional Requirements (`TFR-NFR-*`)

| ID | PRD Ref | Area | Requirement / Target | Testability |
|---|---|---|---|---|
| `TFR-NFR-001` | §5.1 L1 | Security / Auth | Argon2id or bcrypt password hashing; short-lived access tokens + rotating refresh tokens (or server-side sessions); prefer `HttpOnly`, `Secure`, `SameSite` cookies; RBAC + resource ownership; MFA for admins; rate-limit login/OTP/reset/contact; session revocation on logout/reset/compromise/suspension. | Objective |
| `TFR-NFR-002` | §5.1 L2 | Security / TLS | HTTPS everywhere in prod, auto-renewed TLS certs, HTTP→HTTPS redirect, HSTS (after verification), TLS for service/DB connections. | Objective |
| `TFR-NFR-003` | §5.1 L3 | Security / CORS | Explicit allowlist of trusted origins; no wildcard with credentials; restrict methods/headers; separate dev vs prod origins. | Objective |
| `TFR-NFR-004` | §5.1 L4 | Security / Validation | API-boundary DTO validation (allowlists, bounds, enums), input normalization, NoSQL operator injection prevention, XSS escaping, content-inspection file validation + size limits, no secret/raw-payload logging. | Objective |
| `TFR-NFR-005` | §5.1 L5 | Security / Edge | CDN/WAF, managed attack rules, per-IP/account/route rate limits, request-size & time limits, bounded geo radius, bot challenges only where justified. | Objective |
| `TFR-NFR-006` | §5.1 | Security / Ops | Secret manager/protected env (never committed), encryption in transit & at rest, private object storage with short-lived signed URLs, CSRF protection for cookie auth, CSP + security headers, dependency/static/container scanning, India DPDP compliance + legal review before launch. | Objective (DPDP requires legal sign-off) |
| `TFR-NFR-007` | §5.2 | Performance / Caching | Redis for short-lived, high-read data (taxonomy, selected search results, rate-limit counters, non-sensitive public fragments) with TTLs and invalidation. Do not cache private data or auth decisions unsafely. | Objective |
| `TFR-NFR-008` | §5.2 | Performance / CDN | Static assets via CDN with immutable content-hashed names; shorter TTLs for HTML; private docs excluded from public CDN. | Objective |
| `TFR-NFR-009` | §5.2 | Performance / DB | Real-query indexes verified via `explain()`, `2dsphere` geo index, unique normalized account identifiers, avoid over-indexing. | Objective |
| `TFR-NFR-010` | §5.2 | Performance / Assets | Responsive WebP/AVIF images, resized/compressed uploads, lazy-loading, minified/tree-shaken bundles, route-level lazy loading, font subsetting. | Objective |
| `TFR-NFR-011` | §5.2 | Performance / Pagination | Server-side max page sizes, cursor pagination for large/changing feeds, stable sort keys, map result caps/clustering. | Objective |
| `TFR-NFR-012` | §5.3 | Reliability / DR | Encrypted automated MongoDB backups isolated from prod creds; approved RPO/RTO before launch; regular tested restore drills. | Partial — numeric RPO/RTO not yet set |
| `TFR-NFR-013` | §5.3 | Reliability / Health | Separate `/health/live` and `/health/ready`; graceful shutdown; horizontal stateless scaling; DB connection pooling. | Objective |
| `TFR-NFR-014` | §5.3 | Reliability / Queues | RabbitMQ durable queues, persistent messages, publisher confirms, manual consumer acks, retry/backoff, DLQ, idempotent consumers, transactional outbox, at-least-once tolerance, queue-depth/age/DLQ monitoring. | Objective |
| `TFR-NFR-015` | §5.4 | Observability | Structured JSON logs with correlation IDs, centralized logs with retention, frontend & backend exception tracking, strict PII/secret redaction, metrics (latency, error rate, throughput, DB, cache, worker failures). | Objective |
| `TFR-NFR-016` | §5.4 | Uptime | External uptime monitoring, alerts (downtime, 5xx, latency, DB, queue backlog, cert expiry), severity levels & runbooks. | Objective |
| `TFR-NFR-017` | §5.4 | CI/CD | Automated lint, format, type check, unit/integration tests, security/dependency scans; versioned artifacts; `dev` → `test` → `uat` → `release`; PRs + reviews; migration/index checks + smoke tests; rollback to known-good artifact. | Objective |
| `TFR-NFR-018` | §5.5 | SEO | Crawlable public tutor profiles & discovery landing pages (SSR/prerendering if needed), unique meta/canonical/OG/sitemap/robots, exclude private dashboards, avoid thin duplicate pages. | Objective |
| `TFR-NFR-019` | §5.5 | Responsive & A11y | Mobile-first + desktop split view (list + map), mobile map/list toggle, keyboard-usable core flows, visible focus, contrast, target **WCAG 2.2 AA**. | Objective |
| `TFR-NFR-020` | §5.5 | Error Handling | Actionable non-technical errors, preserve safe form data, retry transient failures, loading/empty/partial/offline/error states, no stack traces/internal IDs, graceful map & notification degradation. | Objective |
| `TFR-NFR-021` | §7 | SLAs / Latency Targets | Pilot availability **99.5% monthly**; ordinary API reads **p95 < 500 ms**; nearby search **p95 < 800 ms**; cached search **p95 < 300 ms**; **0 critical/high** exploitable security findings at release. | Partial — "agreed pilot load" RPS/concurrency undefined |

---

## 4. Business Rules & Constraints

| ID | Rule | Source |
|---|---|---|
| `TFR-BR-001` | TutorFinder is strictly a discovery and connection marketplace (no LMS, live classes, payroll, or guaranteed outcomes). | §1, §1.3 |
| `TFR-BR-002` | Only tutors with status `APPROVED`, active, and published appear in public discovery. | §3.1 |
| `TFR-BR-003` | Tutors set their own fees; no fee values may be hardcoded. | §4.3 |
| `TFR-BR-004` | Advertised fee changes must never silently alter already-agreed parent–tutor terms. | §4.3 |
| `TFR-BR-005` | Verification badge must clearly state its exact meaning and never imply teaching-quality proof or guaranteed background check. | §4.2 |
| `TFR-BR-006` | `HOME_VISIT` requires parent location within tutor service radius; `TUTOR_LOCATION` requires tutor teaching marker within parent travel distance. | §4.4 |
| `TFR-BR-007` | Exact residential address of a tutor and precise location of a child must never be exposed publicly, in APIs, map responses, events, or logs. | §1.3, §4.4, §5.4, §6.6 |
| `TFR-BR-008` | No continuous live GPS tracking of tutors. | §1.3, §4.4 |
| `TFR-BR-009` | New tutors must not be unfairly disadvantaged in ranking because they have few or no reviews. | §4.5 |
| `TFR-BR-010` | Rating aggregates are shown only when review count and moderation status meet configured thresholds. | §4.7 |
| `TFR-BR-011` | Published reviews must not expose personal data or identify children. | §4.7 |
| `TFR-BR-012` | Direct phone contact is permitted only when tutor opts in and platform privacy rules allow. | §4.6 |
| `TFR-BR-013` | Enquiry creation must succeed independently of notification provider availability. | §3.3, §5.5 |
| `TFR-BR-014` | All authorization, role, and ownership checks must be enforced server-side. | §4.6, §5.1 |

---

## 5. MVP Scope vs. Future Scope

### In Scope (First End-to-End Release / Phases 1–5)
- Foundation: Repo, branch protections, Angular + NestJS apps, Docker dev, MongoDB replica set, Redis, RabbitMQ, CI, logging, health checks.
- Core Marketplace: Auth/RBAC, tutor onboarding & profile lifecycle, fee configuration + history, private verification documents, admin verification console + audit logs.
- Discovery: GeoJSON `2dsphere` nearby API, synchronized map + list UI, mobile toggle, filters & sorting, approximate location privacy, pagination, caching.
- Enquiries & Notifications: Enquiry lifecycle, transactional outbox + RabbitMQ, notification worker & provider adapters, tutor response, opt-in contact options.
- Production Readiness: WAF/CDN, TLS, security headers, backups & restore drill, monitoring/alerts/uptime, load/security/resilience tests, SEO, WCAG 2.2 AA polish, runbooks.

### Explicitly Out of Scope (§1.3)
- Live video classes, online courses, LMS features.
- Tutor payroll or employment management.
- Guaranteed academic outcomes.
- Continuous live GPS tracking of tutors.
- Public exposure of a tutor's exact residential address.
- Automatic payment collection in initial MVP.

### Later Enhancements (§9)
- Favourites (fuller workflows) and richer review workflows.
- Masked calling and WhatsApp notifications.
- Paid featured listings and platform payments.
- Advanced service-area polygons and road-distance estimates.
- Recommendation improvements based on measured marketplace outcomes.
- Optional `bookings` collection (§6.4) for later MVP stage.

---

## 6. Acceptance Criteria Review (§10 & §11)

The PRD defines 11 release acceptance criteria (`TFR-AC-001` to `TFR-AC-011`) and 9 Definition-of-Done items.

| ID | Summary | Status |
|---|---|---|
| `TFR-AC-001` | Tutor can register, complete profile, set fees, choose teaching modes, submit verification. | Clear & testable |
| `TFR-AC-002` | Admin can approve or reject tutor with an audit record. | Clear & testable (note: also support `CHANGES_REQUESTED` / `SUSPENDED` per §2.3/§3.1) |
| `TFR-AC-003` | Only approved and published tutors appear in discovery. | Clear & testable |
| `TFR-AC-004` | Parent can search by location, class, subject, and teaching arrangement. | Clear & testable |
| `TFR-AC-005` | Map & list show consistent results and support deliberate **Search this area** action. | Clear & testable |
| `TFR-AC-006` | Exact private addresses are not exposed in public APIs or map responses. | Clear, but fuzzing tolerance must be quantified |
| `TFR-AC-007` | Parent can send enquiry and tutor can respond. | Clear & testable |
| `TFR-AC-008` | Enquiry creation succeeds even when notification delivery is delayed/unavailable. | Clear & testable |
| `TFR-AC-009` | Endpoints enforce auth, role, ownership, validation, rate limits, and pagination. | Clear & testable |
| `TFR-AC-010` | Logs & error tracking do not expose credentials or sensitive PII. | Clear & testable |
| `TFR-AC-011` | Backups, monitoring, CI/CD, rollback, and restore procedures documented & tested. | Clear & testable |

---

## 7. Explicit Technology Hints Found in PRD (Flagged for Layer 02 Validation)

`PRD.md` already names specific technologies inside product sections (§4.4, §5.1–§5.4, §6):
- **Frontend:** Angular (standalone components, TypeScript, signals, reactive forms, lazy-loaded routes).
- **Backend:** NestJS modular monolith + separate background workers; REST `/api/v1` + OpenAPI/Swagger.
- **Database:** MongoDB (replica set, GeoJSON `2dsphere` index; 17 initial collections listed).
- **Cache / Rate limiting:** Redis.
- **Messaging:** RabbitMQ + transactional outbox pattern.
- **External adapters:** Maps (Google Maps or Mappls), Email, SMS/OTP, optional WhatsApp, private object storage.

> Per governance rules, these are **recorded only** — they will be validated against `TECHNICAL_STACK.md` during **Layer 02**.

---

## 8. Assumptions & Dependencies

1. **Market & Compliance:** Primary market is India; pilot city/region not yet selected. DPDP Act/Rules compliance requires legal review before production.
2. **External Providers:** SMS/OTP, email, maps (Google Maps vs Mappls), and object storage providers are required before end-to-end flows can run in staging/production.
3. **Auth & Consent:** Email and/or mobile verification is available; browser geolocation is opt-in with manual fallback.
4. **Data Model Dependencies:** `tutor_fees` references `subjects`, `classes`, `boards`; `enquiries` references `parent_profiles`, `tutor_profiles`; `reviews` depends on eligible interactions (`enquiries` or optional `bookings`).
5. **Infrastructure Dependencies:** Transactional outbox with MongoDB requires a **MongoDB replica set** (explicitly noted in §9 Phase 1) for multi-document ACID transactions.
6. **Child Safety Dependency:** Parent/guardian registers on behalf of the student; minimal student learning info only (class, board, subjects — no child name/photo/precise home address publicly).

---

## 9. Open Questions, Ambiguities & Gaps

| # | Severity | Topic | Issue / Ambiguity | Proposed Clarification |
|---|---|---|---|---|
| Q1 | High | Location Privacy | No quantitative rule for "approximate public location" (e.g., 200 m–500 m fuzzing, geohash truncation, or centroid snapping). | Define a fixed deterministic offset/precision rule (never expose raw home coordinates in public DTOs). |
| Q2 | High | Verification Policy | Which specific documents are required for tutors? What exact badge label/tooltip copy is approved? Which profile edits trigger re-review? | Define required doc types, file-size/MIME limits, retention window, badge copy, and re-review trigger fields. |
| Q3 | High | Pilot Load & DR Targets | "Agreed pilot load" (RPS, concurrent users, tutors/parents count) and numeric **RPO / RTO** are referenced but not specified. | Set concrete pilot numbers (e.g., 1,000 tutors, 50 concurrent searches, RPO/RTO targets) before Layer 02/04. |
| Q4 | Medium | Auth / Verification | Which actions qualify as "sensitive actions" requiring verified email/mobile? Is mobile OTP mandatory in India MVP, or email-only allowed initially? | Explicitly list gated actions (e.g., tutor submit, parent enquiry, contact request) and confirm OTP channel priority. |
| Q5 | Medium | Fee History & Agreed Terms | §4.3 requires not altering agreed parent–tutor terms when fees change, while `bookings` is deferred to optional later MVP. | Confirm whether `enquiries` snapshots the quoted fee/terms at creation or acceptance time. |
| Q6 | Medium | Ranking Formula | Normalization math for `SubjectClassMatch`, `DistanceSuitability`, `ExperienceMatch`, `FeeCompatibility`, `AvailabilityMatch` is undefined, and fallback when a parent omits a fee filter is unstated. | Specify 0–1 normalization formulas and neutral default values (e.g., `0.5`) when optional filters are omitted. |
| Q7 | Medium | Reviews & Favourites Scope | Listed in §4.7 ("Favourites and reviews") but also under §9 "Later enhancements" ("Favourites and richer review workflows"). Also "eligible interaction" and minimum review threshold are undefined. | Clarify MVP vs post-MVP split (e.g., favourites in MVP; reviews unlocked only after `ACCEPTED` enquiry, aggregate shown at ≥ 3 approved reviews). |
| Q8 | Medium | Enquiry Status Transitions | Allowed state-machine transitions and expiry TTL for `PENDING` enquiries are labelled "Suggested statuses". | Confirm canonical enum, valid transitions per role, and expiry duration (e.g., 7 days). |
| Q9 | Medium | Super Admin & MFA | §2.4 defines `Super Admin`, §4.1 only mentions "parent, tutor, and admin account roles", and §4.8 says "consider MFA" while §5.1 L1 says "Add MFA for administrators". | Standardize role enum (`PARENT`, `TUTOR`, `ADMIN`, `SUPER_ADMIN`) and confirm mandatory MFA for both `ADMIN` and `SUPER_ADMIN`. |
| Q10 | Low | SEO vs SPA | §5.5 requests SSR/prerendering for public tutor profiles if needed, while §6.7 describes standard Angular SPA routes. | Confirm whether Angular SSR/prerendering is in MVP or deferred (especially given static hosting targets). |

---

## 10. Risks & Recommendations

1. **Free-tier / Cost Risk (Maps, SMS/OTP, Storage, DB, RabbitMQ):** SMS/OTP and Google Maps incur per-usage costs in India. Recommend confirming free-tier quotas and evaluating Mappls / OpenStreetMap + Leaflet vs Google Maps during Layer 02.
2. **Privacy / DPDP Compliance Risk:** Handling children's learning profiles, parent contact details, tutor ID documents, and geolocation coordinates carries legal obligations under India's DPDP framework. Keep PII strictly minimized and schedule legal review prior to public launch.
3. **Architecture Scope Risk:** For an initial MVP, running MongoDB replica set + Redis + RabbitMQ + separate worker processes adds operational overhead. Validate deployment complexity and free-tier hosting options in Layer 02.
4. **Enquiry Spam & Harassment Risk:** Without mandatory verification + rate limiting on enquiry and direct-contact endpoints, tutors could be spammed. Enforce Q4 + per-user/IP rate limits before launch.
5. **Re-review Loop Risk:** Defining "material changes" ambiguously could either let unverified edits slip live or frustrate tutors with excessive re-reviews. Lock down the trigger-field list before building `TutorsModule`.

---

## Layer 01 Gate Checklist

- [x] Complete `PRD.md` read (688 lines)
- [x] Original `PRD.md` preserved unmodified
- [x] Stable requirement IDs assigned (`TFR-001`–`TFR-035`, `TFR-NFR-001`–`TFR-NFR-021`, `TFR-BR-001`–`TFR-BR-014`, `TFR-AC-001`–`TFR-AC-011`)
- [x] Ambiguities, gaps, assumptions, dependencies, and risks documented
- [x] Documentation index initialized (`docs/00-governance/DOCUMENTATION_INDEX.md`)
- [ ] **Awaiting user approval before ingesting Layer 02 (`TECHNICAL_STACK.md`)**
