# TutorFinder — Product Requirements Document (PRD)

## 1. Document Control & Version History

| Field | Value |
|---|---|
| **Product Name** | TutorFinder |
| **Product Type** | Hyperlocal home-tutor discovery and connection marketplace |
| **Document Status** | **Stage 1 — Ready for Review (Awaiting Approval)** |
| **Version** | 1.1 |
| **Primary Market** | India (specific pilot city/locality to be selected) |
| **Last Updated** | 22 December 2026 |
| **Author / Role** | Senior Product Manager, Business Analyst & Technical Product Owner |

### Version History
| Version | Date | Summary |
|---|---|---|
| 1.0 | 2026-12-22 | Initial baseline PRD ingested under Layer 01 governance (Git commit `c857507`). |
| 1.1 | 2026-12-22 | Comprehensive 27-section Stage 1 PRD adding Student persona, 17-step onboarding, Uber/Ola-inspired geospatial discovery requirements (radius, viewport, clustering, Geohash/H3/S2 evaluation, 0–100 ranking), child-data safeguards, `AUTH-*`/`TUT-*`/`FEE-*`/`GEO-*`/`MAP-*`/`ENQ-*`/`REV-*`/`ADM-*`/`SEC-*` IDs, and Given/When/Then acceptance criteria. |

> **Governance Note:** This is Stage 1 of the sequential lifecycle. **No application code, schemas, or map implementations** are produced in this stage. Technical architecture decisions belong to Stage 2.

---

## 2. Executive Summary

TutorFinder is a hyperlocal, in-person home-tutor discovery and connection marketplace for India. It enables parents, guardians, and students (via appropriate guardian workflows) to discover, compare, and contact verified independent tutors nearby using an interactive map and synchronized tutor listing.

Tutors operate independently — setting their own subjects, classes, education boards, teaching arrangements (`HOME_VISIT`, `TUTOR_LOCATION`, or both), service locations, radii, availability, and fees. All tutors must complete structured onboarding and administrator verification before appearing in public discovery.

---

## 3. Product Vision

Make discovering a trusted, suitable local home tutor as fast, transparent, and convenient as discovering nearby services in modern location-based applications — while protecting tutor and child location privacy, enforcing transparent fee history, and maintaining a scalable, maintainable foundation.

---

## 4. Problem Statement

Finding a reliable home tutor today relies heavily on fragmented word-of-mouth, unverified classifieds, and opaque fee negotiations. Parents struggle to:
- Verify whether a tutor actually teaches the required subject, class, and board.
- Confirm whether the tutor serves their exact locality or offers a suitable teaching location.
- Compare experience, availability, and fees upfront without repeated phone calls.
- Trust that profiles have been reviewed before inviting a tutor to their home.

Meanwhile, independent tutors lack a fair, location-aware discovery channel where they retain full control over their own fees, teaching modes, and service radius.

---

## 5. Business Objectives

1. **Trusted hyperlocal discovery:** Connect parents with verified, active, location-eligible tutors.
2. **Tutor autonomy:** Empower independent tutors to manage their own fees, availability, teaching modes, and service areas.
3. **Location-first UX:** Deliver responsive map + list discovery with viewport search, clustering, and privacy-safe pins.
4. **Operational safety & trust:** Gate public visibility behind admin verification, enforce audit trails, and protect tutor/child location privacy.
5. **Sustainable foundation:** Keep infrastructure cost-effective, modular, secure, and ready for future growth without over-engineering MVP.

---

## 6. Product Scope

In scope for TutorFinder as a product (see §19 for MVP vs. §20 for Future Roadmap):
- Role-based account management (`PARENT`, `TUTOR`, `ADMIN`; see `OQ-01` regarding `SUPER_ADMIN`).
- Structured tutor onboarding, profile picture & verification document uploads, and admin approval workflow.
- Independent tutor fee management with effective dates and history preservation.
- Two physical teaching arrangements: `HOME_VISIT` and `TUTOR_LOCATION`.
- Hyperlocal geospatial discovery engine, interactive map, clustering, filters, and weighted ranking.
- Public tutor profiles with transparent fees and clear verification badge meanings.
- Parent enquiries, tutor responses, optional opt-in direct phone contact, and async notifications.
- Favourites, eligible reviews, reporting, and moderation.
- Admin operations, taxonomy management, audit logging, and analytics.

---

## 7. Out-of-Scope Features

TutorFinder is **strictly** a physical, in-person home-tutoring discovery and connection marketplace. The following are permanently **out of scope**:
- Online teaching platforms or live video classrooms.
- Learning Management Systems (LMS), homework portals, or online courses.
- Video conferencing integrations.
- Tutor payroll, attendance, or employment management.
- Guaranteed academic outcomes or exam results.
- Continuous live GPS tracking of tutors or students.
- Public exposure of exact tutor residential addresses or children's coordinates.
- Online payment collection in the initial MVP (deferred to future roadmap).

---

## 8. Target Users & Personas

| User Group | Description | Core Needs |
|---|---|---|
| **Parents / Guardians** *(Primary Customer)* | Parents/guardians seeking local home or nearby tuition for a student. | Search by location, class, subject, board, budget, distance, arrangement, availability; compare profiles/fees; view approximate map pins; send enquiries; opt-in phone contact; favourites & eligible reviews. |
| **Students** | Learners exploring tutors for their academic needs through appropriate parent/guardian workflows. | Browse subjects, classes, boards, qualifications, experience, and fees. Child-related accounts/interactions require applicable parental consent and strict data minimization. *(See `OQ-02` for MVP account model.)* |
| **Tutors** | Independent educators offering in-person tuition (`HOME_VISIT`, `TUTOR_LOCATION`, or both). | Register independently, build rich profile + photo, set qualifications/experience/subjects/classes/boards, independently configure fees, set teaching location/radius/availability, upload verification docs, track review status, publish/pause listing, respond to enquiries. |
| **Platform Administrators** | Operations & moderation staff maintaining marketplace trust and taxonomy. | Review tutor profiles & verification documents, approve/reject/request changes/suspend, manage users, manage subjects/classes/boards, moderate reviews & reports, monitor activity & analytics, view audit history. |

---

## 9. User Journeys

### 9.1 Parent Journey
**Happy path:** Registration → Set/grant search location → Apply filters (subject, class, board, budget, arrangement, distance, availability) → Explore synchronized map & list → Compare tutors → Open profile → Send enquiry → Receive tutor response → Connect.  
**Alternate / error paths:**
- Location permission denied → Prompt manual locality/address entry; list & search remain usable.
- Zero matching tutors → Show empty state with suggestions to widen radius, relax filters, or try another arrangement.
- Map provider unavailable → Degrade gracefully to list view + manual location search.
- Notification provider down during enquiry → Enquiry still saves (`PENDING`) and confirms to parent; notification retries asynchronously.

### 9.2 Tutor Journey
**Happy path:** Registration → Personal profile & photo → Professional profile → Academic/professional qualifications → Experience → Subjects, classes & boards → Fee configuration → Teaching arrangement (`HOME_VISIT` / `TUTOR_LOCATION` / both) → Teaching location & service radius → Availability → Upload verification docs → Submit (`PENDING_VERIFICATION`) → Admin approves (`APPROVED`) → Publish listing → Receive & respond to enquiries.  
**Alternate / error paths:**
- Incomplete mandatory fields on submit → Inline validation blocks transition; draft progress preserved.
- Admin requests changes (`CHANGES_REQUESTED`) → Tutor sees remarks, updates requested fields, resubmits.
- Admin rejects (`REJECTED`) or suspends (`SUSPENDED`) → Profile excluded from public discovery; tutor cannot self-publish.
- Approved tutor pauses listing (`PAUSED`) → Temporarily hidden from discovery until reactivated.

### 9.3 Administrator Journey
**Happy path:** Login → Open verification queue → Select `PENDING_VERIFICATION` tutor → Inspect profile & private documents (signed short-lived access) → Verify completeness/qualifications → Approve / Reject / Request Changes with remarks → Decision logged in audit history → Monitor published listings & analytics.  
**Alternate / error paths:**
- Unauthorized user attempts admin route → `403 Forbidden` (server-side enforcement).
- Document missing/unreadable → Admin selects `CHANGES_REQUESTED` with clear remark.
- Report submitted against active tutor/review → Admin investigates and can suspend tutor or hide review with audit record.

---

## 10. Functional Requirements

> **Priority:** `P0` = MVP mandatory, `P1` = MVP target / fast-follow, `P2` = Post-MVP.

### 10.1 Authentication & Account Management (`AUTH-*`)

| ID | Name | Role(s) | Priority | Description & Expected Behaviour | Acceptance Criteria (Given/When/Then) | Deps / Rules |
|---|---|---|---|---|---|---|
| `AUTH-001` | Secure Registration | Parent, Tutor | P0 | Register with normalized unique email/mobile, password, and role (`PARENT` or `TUTOR`). Never store plaintext passwords or OTPs. | **Given** a valid unused email & password, **When** submitted, **Then** account is created with hashed password and duplicate email returns `409 Conflict`. | `BR-012`, `SEC-001` |
| `AUTH-002` | Login, Logout & Session Mgmt | All | P0 | Authenticate securely, issue short-lived access token + rotating refresh token/session, revoke on logout/reset/suspension. | **Given** valid credentials, **When** logging in, **Then** session tokens are issued securely. **Given** logout, **When** reusing refresh token, **Then** `401 Unauthorized` is returned. | `SEC-001` |
| `AUTH-003` | Password Recovery | All | P0 | Secure, rate-limited password recovery using expiring single-use token/OTP; invalidates prior sessions on reset. | **Given** a recovery request, **When** completed with valid token, **Then** password updates and existing refresh tokens are revoked. | `SEC-002` |
| `AUTH-004` | Role-Based Access Control | All | P0 | Enforce RBAC and resource ownership checks server-side for every protected endpoint. | **Given** a `PARENT` token, **When** calling an `ADMIN` or another tutor's endpoint, **Then** `403 Forbidden` is returned. | `BR-012`, `SEC-001` |
| `AUTH-005` | Profile & Account Status | All | P1 | Users edit own profile basics; support deactivation & deletion workflows subject to legal retention. | **Given** a deactivated account, **When** attempting login or public listing, **Then** access and discovery visibility are blocked. | `SEC-005` |

### 10.2 Tutor Onboarding & Verification (`TUT-*`)

| ID | Name | Role(s) | Priority | Description & Expected Behaviour | Acceptance Criteria (Given/When/Then) | Deps / Rules |
|---|---|---|---|---|---|---|
| `TUT-001` | 17-Step Onboarding | Tutor | P0 | Guide tutors through registration → personal profile + photo → professional profile → qualifications (academic/professional) → experience → subjects → classes → boards → fees → arrangements → location → service radius → availability → verification docs → submit. | **Given** a `DRAFT` tutor missing required fields, **When** clicking Submit, **Then** submission is rejected listing missing items and data is preserved. | `BR-003`, `FEE-001` |
| `TUT-002` | Status State Machine | Tutor, Admin | P0 | Enforce valid transitions across `DRAFT`, `PENDING_VERIFICATION`, `CHANGES_REQUESTED`, `APPROVED`, `REJECTED`, `SUSPENDED`, `PAUSED`. | **Given** a `PENDING_VERIFICATION` profile, **When** tutor tries to self-approve, **Then** server returns `403`. **Given** `APPROVED` tutor pauses, **Then** status becomes `PAUSED` and leaves discovery. | `BR-002`, `BR-015`, `BR-016` |
| `TUT-003` | Private Verification Docs | Tutor, Admin | P0 | Upload documents to private storage accessible only to the submitting tutor and authorized admins via short-lived signed access. | **Given** an unauthenticated user or another tutor, **When** requesting a doc URL, **Then** access is denied. | `BR-009`, `SEC-003` |
| `TUT-004` | Verification Remarks & Disclosure | Admin, Parent | P0 | Record admin review remarks & audit trail; show badge meaning explicitly distinguishing identity/qualification check from criminal background check or quality guarantee. | **Given** an approved tutor profile, **When** viewed publicly, **Then** verification badge includes plain-language scope notice. | `BR-012`, `BR-013`, `BR-014` |
| `TUT-005` | Profile Picture Upload | Tutor | P0 | Allow tutors to upload a profile photo with MIME, content-signature, and size validation; compress/resize safely. | **Given** an invalid file type or oversized upload, **When** submitted, **Then** server rejects it with a clear validation error. | `SEC-003` |

### 10.3 Fee Management (`FEE-*`)

| ID | Name | Role(s) | Priority | Description & Expected Behaviour | Acceptance Criteria (Given/When/Then) | Deps / Rules |
|---|---|---|---|---|---|---|
| `FEE-001` | Independent Fee Config | Tutor | P0 | Tutors set fees by subject, class, and teaching arrangement (`HOME_VISIT` / `TUTOR_LOCATION`), supporting monthly, per-session, or justified configurable billing periods. | **Given** the same subject across two classes or arrangements, **When** saved, **Then** distinct fee entries coexist and display clearly. | `BR-001`, `BR-004` |
| `FEE-002` | Fee History & Effective Dates | Tutor, Parent | P0 | Track effective dates & history; never silently alter existing agreed parent–tutor arrangements when public fees change. | **Given** an existing agreed arrangement at Fee A, **When** tutor updates public fee to Fee B, **Then** advertised listing shows Fee B while the agreed record preserves Fee A. | `BR-005`, `BR-006` |

### 10.4 Geospatial Discovery & Map (`GEO-*`, `MAP-*`)

| ID | Name | Role(s) | Priority | Description & Expected Behaviour | Acceptance Criteria (Given/When/Then) | Deps / Rules |
|---|---|---|---|---|---|---|
| `GEO-001` | Nearby Radius & Eligibility Search | Parent | P0 | Accept current (with permission) or manual coords; validate bounds; filter approved/published tutors by subject, class, board, budget, arrangement, availability, experience, and distance/service area. | **Given** a parent searching `Math`, `Class 10`, `HOME_VISIT`, **When** a closer tutor teaches only `English` or `TUTOR_LOCATION`, **Then** that tutor is excluded. | `BR-002`, `BR-004`, `BR-007` |
| `GEO-002` | Privacy-Safe Coordinates | All | P0 | Public responses, markers, logs, and analytics expose **approximate** locations only; never exact residential addresses or child coords. | **Given** a `GET` nearby response, **When** inspecting JSON payload, **Then** no exact residential address or raw home coordinate is present. | `BR-008`, `SEC-004` |
| `GEO-003` | Weighted Ranking (0–100) | Parent | P0 | Apply mandatory eligibility filters first, then compute configurable weighted score normalized to 0–100 (see §15). Do not penalize new tutors without reviews. | **Given** two eligible tutors, **When** sorted by Suitability, **Then** scores are 0–100, deterministic with tie-breaking, and new tutors without reviews receive zero penalty. | `BR-007` |
| `GEO-004` | Spatial Indexing & Pagination | System | P0 | Support efficient radius, viewport, and nearest-tutor queries with pagination and bounded result limits (see §13). | **Given** a dense search area, **When** querying with page limit, **Then** server caps page size and returns paginated metadata + stable ordering. | `NFR-003`, `NFR-006` |
| `MAP-001` | Synchronized Map & List | Parent | P0 | Desktop split-screen (list left, map right); mobile map/list toggle. Selecting a marker highlights its card and vice versa. | **Given** desktop viewport, **When** clicking a tutor card, **Then** its corresponding map marker highlights. **Given** mobile viewport, **When** tapping Map/List toggle, **Then** view switches cleanly. | `GEO-001` |
| `MAP-002` | Interactive Viewport Search | Parent | P0 | Support dynamic search on pan, zoom, location change, or filter change with debouncing, duplicate suppression, and stale-response cancellation. | **Given** rapid map pans, **When** requests overlap, **Then** only the latest viewport response renders. | `NFR-006` |
| `MAP-003` | Marker Clustering | Parent | P0 | Group nearby markers at low zoom levels with accurate filtered counts; expand on zoom in. | **Given** active subject filter, **When** zoomed out, **Then** cluster counts reflect **only** matching eligible tutors. | `GEO-001` |
| `MAP-004` | Provider Independence | System | P0 | Abstract map rendering/geocoding behind a provider adapter (e.g., Google Maps or Mappls) independent of business geospatial logic. | **Given** a map provider outage, **When** parent opens Find Tutors, **Then** list discovery and manual search remain usable. | `NFR-005` |

### 10.5 Enquiries & Contact (`ENQ-*`)

| ID | Name | Role(s) | Priority | Description & Expected Behaviour | Acceptance Criteria (Given/When/Then) | Deps / Rules |
|---|---|---|---|---|---|---|
| `ENQ-001` | Create & Track Enquiry | Parent | P0 | Parent submits enquiry (class, subject, preferred arrangement, message) and views lifecycle history (`PENDING`, `VIEWED`, `ACCEPTED`, `DECLINED`, `CANCELLED`, `EXPIRED`). | **Given** valid enquiry data, **When** submitted while notification provider is down, **Then** enquiry saves with `PENDING` status and parent receives confirmation. | `BR-010`, `SEC-002` |
| `ENQ-002` | Tutor Enquiry Response | Tutor | P0 | Tutor receives async notification and can accept, decline, or respond; ownership enforced server-side. | **Given** Tutor B attempts to read/respond to Tutor A's enquiry, **Then** `403 Forbidden` is returned. | `AUTH-004` |
| `ENQ-003` | Opt-In Direct Phone Contact | Parent, Tutor | P0 | Expose direct phone contact only when tutor opted in and platform privacy rules allow; rate-limit requests. | **Given** tutor did not opt in, **When** parent views profile, **Then** phone number is not returned in API or UI. | `SEC-002`, `SEC-004` |

### 10.6 Reviews & Favourites (`REV-*`)

| ID | Name | Role(s) | Priority | Description & Expected Behaviour | Acceptance Criteria (Given/When/Then) | Deps / Rules |
|---|---|---|---|---|---|---|
| `REV-001` | Save & View Favourites | Parent | P1 | Parents add, remove, and view saved favourite tutors. | **Given** an authenticated parent, **When** saving a tutor, **Then** it appears in saved list and can be removed idempotently. | `AUTH-004` |
| `REV-002` | Eligible Reviews & Moderation | Parent, Admin | P1 | Limit reviews to eligible interactions; prevent duplicate/abusive submissions; support reporting & moderation; never identify children. | **Given** a parent with no eligible interaction, **When** submitting a review, **Then** request is rejected (`403`/`400`). | `BR-011`, `SEC-004` |

### 10.7 Administration (`ADM-*`)

| ID | Name | Role(s) | Priority | Description & Expected Behaviour | Acceptance Criteria (Given/When/Then) | Deps / Rules |
|---|---|---|---|---|---|---|
| `ADM-001` | Verification Queue & Decisions | Admin | P0 | View pending queue, inspect profile & private docs, approve/reject/request changes/suspend with remarks and audit log. | **Given** admin approves tutor, **Then** status updates to `APPROVED` and an immutable audit entry records actor, timestamp, action, and remark. | `BR-012`, `TUT-002` |
| `ADM-002` | Taxonomy & User Management | Admin | P0 | Manage subjects, classes, education boards, and user account statuses. | **Given** admin disables a subject or suspends a user, **Then** subsequent discovery/auth respects the updated state. | `AUTH-004` |
| `ADM-003` | Moderation & Analytics | Admin | P1 | Moderate reviews, investigate reported profiles, monitor registration & enquiry analytics (without exposing precise PII locations). | **Given** admin opens analytics, **Then** aggregated counts display with no exact addresses or child coordinates. | `BR-008`, `BR-010` |

### 10.8 Security & Privacy (`SEC-*`)

| ID | Name | Priority | Description | Acceptance Criteria |
|---|---|---|---|---|
| `SEC-001` | Auth, RBAC, CORS & Session Security | P0 | Hash passwords (Argon2id/bcrypt), secure token/cookie handling, exact-origin CORS, CSRF (if cookies), security headers, HTTPS/TLS. | No plaintext secrets; unauthorized cross-origin/role requests rejected. |
| `SEC-002` | Rate Limiting & Anti-Scraping | P0 | Per-IP/account/route rate limits on login, OTP, recovery, search, enquiry, contact; bounded geo radius & pagination caps. | Burst requests above threshold return `429 Too Many Requests`. |
| `SEC-003` | Input Validation & Upload Safety | P0 | Boundary DTO validation, NoSQL operator rejection, XSS encoding, MIME/content-signature/size checks, private object storage. | Unknown fields/operators rejected; private docs never served publicly. |
| `SEC-004` | PII & Location Redaction | P0 | Never expose exact residential addresses, child coords, passwords, OTPs, or doc contents in public APIs, events, logs, or analytics. | Automated log & DTO tests confirm sensitive fields absent. |
| `SEC-005` | Retention, Deletion & Consent | P1 | Account deletion workflow, configurable data retention, consent tracking, parental consent where required under India DPDP. | User can request account deletion; legal review completed before launch. |

---

## 11. Non-Functional Requirements (`NFR-*`)

> Targets below are **initial proposed pilot targets**, not proven claims. Validate via load tests prior to production launch.

| ID | Category | Target / Requirement | Validation Method |
|---|---|---|---|
| `NFR-001` | API Latency | Standard API reads **p95 < 500 ms** | Load test (agreed pilot concurrency) |
| `NFR-002` | Cached Search Latency | Cached discovery search **p95 < 300 ms** | Load test with Redis warm cache |
| `NFR-003` | Nearby Search Latency | Geospatial nearby search **p95 < 800 ms** | Load test + MongoDB `explain()` |
| `NFR-004` | Availability | Pilot monthly target **99.5%** | External uptime probes |
| `NFR-005` | Resilience & Graceful Degradation | Map outage falls back to list/manual search; notification outage never blocks enquiry creation; RabbitMQ durable queues + retries + DLX + idempotency | Chaos / fault-injection tests |
| `NFR-006` | Scalability & Efficiency | Geo `2dsphere` index, pagination caps, Redis caching, debounced viewport queries, clustering, lazy loading, compressed assets | Load test & bundle/query audit |
| `NFR-007` | Accessibility & Responsiveness | Mobile-first + desktop split view; keyboard-usable core flows; visible focus; contrast target **WCAG 2.2 AA** | Responsive & a11y audit |
| `NFR-008` | Observability | Structured JSON logs (correlation IDs, PII redacted), health checks (`/health/live`, `/health/ready`), metrics, error tracking | Smoke & alert tests |
| `NFR-009` | CI/CD & Backups | `dev` → `test` → `uat` → `release` promotion, automated lint/type/test/build/scans, encrypted backups & tested restore drills | Pipeline & restore drill |

---

## 12. Business Rules (`BR-*`)

1. **`BR-001`** Tutors independently determine their teaching fees.
2. **`BR-002`** Only `APPROVED` and published tutors are publicly discoverable.
3. **`BR-003`** Tutor profiles must satisfy all required fields before verification submission.
4. **`BR-004`** A tutor may offer `HOME_VISIT`, `TUTOR_LOCATION`, or both (physical in-person only).
5. **`BR-005`** Fee changes must preserve historical fee records and effective dates.
6. **`BR-006`** Existing agreed tutoring arrangements must not be silently altered by public fee changes.
7. **`BR-007`** Searches must apply mandatory eligibility filters before calculating ranking scores.
8. **`BR-008`** Public location information must always be approximate; never expose exact residential addresses or child coordinates.
9. **`BR-009`** Private verification documents must never be publicly accessible.
10. **`BR-010`** Children's personal data must be strictly minimized.
11. **`BR-011`** Reviews must follow eligibility, anti-duplication, and moderation rules.
12. **`BR-012`** Privileged administrator actions must be recorded in auditable logs.
13. **`BR-013`** Verification does **not** guarantee teaching quality.
14. **`BR-014`** Verification does **not** imply criminal background clearance.
15. **`BR-015`** `SUSPENDED` and `REJECTED` tutors must never appear in public discovery.
16. **`BR-016`** Tutors control whether their `APPROVED` listing is `PAUSED` or active, subject to administrator restrictions.

---

## 13. Geospatial Discovery Requirements

- **Approach:** Inspired by proven ride-hailing spatial-indexing concepts (Uber/Ola-inspired discovery — **not** proprietary algorithms and **not** live vehicle tracking).
- **Spatial indexing evaluation (for Stage 2 ADR):**
  - **MVP default:** MongoDB GeoJSON `Point` (`[longitude, latitude]`) + **`2dsphere` index** handles radius search, nearest-tutor search, and `$geoWithin` viewport bounding-box queries cleanly at pilot scale.
  - **Cell-based partitioning (Geohash / H3 / S2):** Evaluate in Stage 2; adopt Geohash/H3 **only** where justified (e.g., Redis cache-key bucketing by geographic cell or cluster aggregation at higher scale) — do **not** add H3 unnecessarily for initial pilot traffic.
- **Distance calculations:** Clearly distinguish **straight-line distance** (Haversine / MongoDB spherical geo), **road-network distance**, and **estimated travel time** (latter two deferred to future routing integration).
- **Search workflow (14 steps):** Receive coords → validate → determine search area → query eligible tutors → exclude non-approved/unpublished → subject & class filter → board filter → fee filter → arrangement filter → availability filter → distance suitability → rank eligible tutors → return cards + privacy-safe markers → paginate.
- **Eligibility distinction:**
  - `HOME_VISIT`: parent location inside tutor's service radius.
  - `TUTOR_LOCATION`: tutor's approximate teaching location within parent's acceptable travel distance.

---

## 14. Interactive Map Requirements

- **Viewport search:** Trigger on map pan, zoom, location change, or filter change using visible bounding box (never fetch the entire tutor database).
- **Traffic control:** Debounce requests, suppress duplicates, cancel/ignore stale responses, paginate, and cache eligible results.
- **Marker clustering:** Group nearby markers at low zoom levels, show counts respecting active filters, expand on zoom in, keep interaction responsive.
- **Bidirectional sync:** Clicking a marker highlights its card; clicking a card highlights its marker.
- **Mobile UX:** Clean Map/List toggle, accessible filters, touch-friendly controls.
- **Provider independence:** Adapter interface supporting Google Maps Platform or Mappls without coupling business geo logic.

---

## 15. Search & Ranking Requirements

Mandatory eligibility filters run **before** ranking. Initial configurable weights (normalized final score **0–100**):

| Factor | Weight |
|---|---:|
| Subject & class match | 30% |
| Distance suitability | 20% |
| Teaching experience | 20% |
| Fee compatibility | 15% |
| Availability | 15% |
| **Total** | **100%** |

- **New-tutor fairness:** Do **not** penalize tutors for having zero or few reviews.
- **Documentation required in Stage 2:** exact 0–1 normalization formulas per input, missing-data neutral defaults (e.g., when parent omits budget filter), deterministic tie-breaking, ranking explainability notes, and unit test scenarios.
- **Configurable weights:** Store as configuration rather than permanently hardcoding.

---

## 16. Security & Privacy Requirements

Enforce layered controls:
- Secure authentication (Argon2id/bcrypt, short-lived tokens, rotating refresh/session revocation, MFA recommended for admins).
- Server-side RBAC + resource ownership checks.
- Input validation, NoSQL operator injection prevention, XSS output encoding, MIME/content-signature file checks.
- Exact-origin CORS, HTTPS/TLS, HSTS (once verified), CSP & security headers, CSRF protection if cookie-based auth.
- Per-IP/account/route rate limiting, request-size limits, bounded geo radius, anti-scraping controls.
- Private object storage for verification docs with short-lived signed URLs; no secrets committed or exposed client-side.
- Audit logging for sensitive admin actions; secret/PII redaction in logs, events, and analytics.
- **Legal validation required:** Compliance with India's Digital Personal Data Protection (DPDP) framework is **not** assumed merely from technical controls — obtain legal review before public production launch.

---

## 17. Child-Data Requirements

- Minimize student/child personal information to academic essentials (class, board, subjects).
- Never expose a child's name, photo, or precise geographical coordinates publicly, in APIs, events, logs, or reviews.
- Require verifiable parent/guardian consent flows for any child-related account creation or interaction as applicable under India's DPDP framework.

---

## 18. User Experience Requirements

- **Visual direction:** Clean, modern, premium local-services marketplace; light background, indigo/violet accent, white cards, subtle borders, rounded corners, consistent typography, smooth transitions, accessible contrast.
- **Discovery:** Desktop split-screen (tutor list left, interactive map right); mobile map/list toggle.
- **Tutor UX:** Simple registration, guided 17-step onboarding, clear verification progress, fee & availability tools, enquiry management, profile preview.
- **Admin UX:** Overview dashboard, verification queue, document review, search/filters, status management, moderation tools.
- **States:** Every data-driven screen handles **loading, empty, success, partial-result, offline, and error** states while preserving safe form inputs.

---

## 19. MVP Definition (Release 1.0.0)

Included in the first usable release (no AI or monetization required):
1. Authentication & roles (`AUTH-001`–`004`)
2. Tutor registration & guided onboarding (`TUT-001`, `TUT-005`)
3. Tutor profiles & qualifications
4. Subject, class & board configuration
5. Independent fee management & history (`FEE-001`–`002`)
6. Teaching location, service radius & availability
7. Private verification doc upload & admin approval (`TUT-002`–`004`, `ADM-001`–`002`)
8. Nearby tutor discovery (`GEO-001`–`004`)
9. Interactive map, clustering & map/list sync (`MAP-001`–`004`)
10. Filters & basic configurable 0–100 ranking
11. Parent enquiries, tutor response & optional opt-in phone contact (`ENQ-001`–`003`)
12. Basic asynchronous notifications

*(Favourites & basic reviews `REV-001`–`002` are targeted for `P1` — confirm inclusion in `REL-001` vs `REL-002` via `OQ-04`.)*

---

## 20. Future Roadmap (Post-MVP)

- Advanced AI recommendations
- Premium subscriptions & featured listings
- Online payments
- Advanced analytics
- Masked calling & WhatsApp notifications
- Advanced review & reputation systems
- Automated third-party verification integrations
- Road-network distance & travel-time estimation (routing provider)
- Advanced spatial cell partitioning (H3/S2) & service-area polygon intelligence

---

## 21. Success Metrics

| Category | Metric |
|---|---|
| **Product / Supply** | Registered tutors, onboarding completion %, verification approval turnaround time, approved tutors per locality |
| **Product / Demand** | Parent searches, tutor profile views, enquiry conversion rate, tutor response rate, successful parent–tutor connections, favourites usage, user-reported trust & satisfaction |
| **Technical *(distinct from product)*** | Standard API p95, cached search p95, nearby search p95, uptime %, error rate, queue depth/DLQ count |

---

## 22. Dependencies

- Map & geocoding provider (Google Maps Platform or Mappls).
- Private S3-compatible object storage (verification docs) + separate public media storage/prefix (profile pictures).
- Email & SMS/OTP providers (for verification, recovery, enquiry notifications).
- Replica-set-capable MongoDB deployment (required for transactional outbox).
- Redis (cache & rate limits) and RabbitMQ (async notifications/workers).
- Legal review of India DPDP compliance, consent text, retention schedule, and verification badge wording.

---

## 23. Assumptions

1. Primary pilot launch is in a single Indian city/locality (TBD).
2. Tutors are independent contractors, not employees of TutorFinder.
3. Initial pilot traffic does not require H3/S2 or microservices; MongoDB `2dsphere` + NestJS modular monolith are sufficient.
4. Straight-line / spherical distance is acceptable for MVP discovery; road-distance routing is deferred.
5. Frontend is hosted on Netlify Free plan (static SPA); backend, DB, Redis, and RabbitMQ are hosted separately.

---

## 24. Risks & Mitigations

| Risk | Severity | Mitigation |
|---|---|---|
| **Location privacy leak** | High | Quantitative fuzzing rule (`OQ-03`), separate private/public coords, automated DTO/log leak tests. |
| **DPDP / child-data compliance** | High | Minimize child data, guardian consent flows, legal sign-off before public launch. |
| **Verification liability** | High | Explicit badge disclaimer (`BR-013`, `BR-014`); private signed doc storage; audit logs. |
| **Provider / infra costs** | High | Evaluate free tiers (Mappls/OSM vs Google Maps, SMS quotas); `FREE_TIER_POLICY.md`. |
| **Enquiry spam / scraping** | Medium | Verification gating, rate limits, bounded geo radius, opt-in phone release. |
| **Marketplace cold-start** | Medium | Seed verified tutors in pilot locality before parent marketing launch. |
| **Geospatial scaling** | Low (MVP) | MongoDB `2dsphere` + Redis cache + `explain()` review; revisit H3/S2 when measured load warrants. |

---

## 25. Open Questions

| ID | Question | Options / Recommendation |
|---|---|---|
| `OQ-01` | Keep **`SUPER_ADMIN`** role alongside `PARENT`, `TUTOR`, `ADMIN`? | Recommended: **Keep** (already in v1.0, `TECHNICAL_STACK.md`, and `@tutorfinder/contracts`). |
| `OQ-02` | Do **Students** get separate login accounts in MVP `1.0.0`, or browse via parent-managed / public discovery? | Recommended: Public browse + parent-managed requirements in `1.0.0`; separate child accounts only after DPDP parental-consent legal design. |
| `OQ-03` | Exact location-fuzzing precision for public map pins (e.g., 200 m–500 m offset or grid rounding)? | Define numeric rule before `SPR-003` (`GEO-002`). |
| `OQ-04` | Are Favourites & basic Reviews (`REV-001`–`002`) in `REL-001` (`1.0.0`) or `REL-002` (`1.1.0`)? | Recommended: `REV-001` (favourites) in `1.0.0`; full `REV-002` (reviews) in `1.1.0`. |
| `OQ-05` | Pilot load numbers (target tutors, concurrent searches/RPS) and numeric **RPO / RTO**? | Required before Stage 2 load-test & DR sign-off. |
| `OQ-06` | Required verification document list, approved badge copy, and profile-edit fields that trigger re-review? | Lock before `SPR-002` (`TUT-001`–`004`). |
| `OQ-07` | Normalization formulas & missing-data defaults for the 5 ranking factors (0–100)? | Lock in Stage 2 architecture before `SPR-003`. |
| `OQ-08` | Map provider selection (Google Maps vs Mappls vs OSM/Leaflet) and SMS/OTP provider? | Compare pricing/free tiers before `SPR-003`. |
| `OQ-09` | Is mobile OTP mandatory in MVP, or email verification sufficient initially? | Confirm to minimize pilot SMS costs. |

---

## 26. Acceptance Criteria Summary

Release 1.0.0 is acceptable when:
1. All `P0` requirements (`AUTH-001`–`004`, `TUT-001`–`005`, `FEE-001`–`002`, `GEO-001`–`004`, `MAP-001`–`004`, `ENQ-001`–`003`, `ADM-001`–`002`, `SEC-001`–`004`) pass their Given/When/Then criteria.
2. Only `APPROVED` and published tutors appear in discovery, map markers, and cluster counts.
3. Exact residential addresses, child coordinates, and private verification docs are never exposed publicly or in logs.
4. Fee changes preserve history and never silently modify existing agreed arrangements.
5. Enquiry creation succeeds even if notification delivery is delayed/unavailable.
6. Map outage degrades gracefully to list/manual search.
7. Performance, security, backup/restore, and DPDP legal-review gates are completed or formally waived prior to public launch.

---

## 27. Glossary

| Term | Definition |
|---|---|
| **HOME_VISIT** | Physical tuition where the tutor travels to the student's home within a service radius. |
| **TUTOR_LOCATION** | Physical tuition where the student travels to the tutor's teaching location. |
| **GeoJSON Point** | Standard JSON coordinate format `[longitude, latitude]` indexed with MongoDB `2dsphere`. |
| **Geohash / H3 / S2** | Hierarchical spatial cell-indexing schemes evaluated for partitioning/caching at scale. |
| **Viewport Search** | Query restricted to the geographic bounding box currently visible on the user's map. |
| **Marker Clustering** | Grouping nearby map pins into counted clusters at lower zoom levels. |
| **DPDP** | India's Digital Personal Data Protection legal framework governing personal and child data. |
| **LMS** | Learning Management System (explicitly out of scope for TutorFinder). |
