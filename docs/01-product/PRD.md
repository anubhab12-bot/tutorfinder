# TutorFinder — Product Requirements Document (PRD)

**Document status:** Product and engineering baseline  
**Product:** TutorFinder  
**Product type:** Hyperlocal home-tutor discovery and connection marketplace  
**Version:** 1.0  
**Primary market:** India (pilot market to be selected)  
**Last updated:** 22 December 2026

---

## 1. Product overview

TutorFinder helps parents and guardians discover, compare, and contact independent tutors near a student's location. Tutors create their own profiles, choose the subjects and class levels they teach, set their own fees, define where they teach, and manage enquiries.

TutorFinder is a discovery and connection marketplace. It is **not** an online teaching platform or learning-management system.

### 1.1 Teaching arrangements

A tutor may offer either or both arrangements:

- **HOME_VISIT:** the tutor travels to the student's home, within a tutor-defined service radius.
- **TUTOR_LOCATION:** the student visits the tutor's teaching location.

The discovery experience must filter and rank tutors according to the selected arrangement.

### 1.2 Product goals

1. Make it easy for parents to find relevant tutors in their local area.
2. Give tutors control over their profile, subjects, availability, teaching modes, and fees.
3. Make discovery location-aware through a map and list experience.
4. Provide a trustworthy process for tutor verification, enquiries, and reviews.
5. Keep the platform secure, fast, reliable, accessible, and maintainable.
6. Build a scalable foundation using asynchronous background processing.

### 1.3 Out of scope

- Live video classes, online courses, and LMS features.
- Tutor payroll or employment management.
- Guaranteed academic outcomes.
- Continuous live GPS tracking of tutors.
- Public exposure of a tutor's exact residential address.
- Automatic payment collection in the initial MVP.

---

## 2. Users and roles

### 2.1 Parent / Guardian

A parent or guardian can:
- Register and authenticate.
- Add minimal student learning requirements (class, board, subjects).
- Set a search location or use browser/device location with permission.
- Search tutors on a map and in a list.
- Filter by subject, class, board, fee, distance, teaching arrangement, rating, and availability.
- View tutor profiles and fee details.
- Save tutors to favourites.
- Send enquiries and track their status.
- Use a tutor's permitted contact options.
- Submit a review after a qualifying interaction, subject to moderation rules.
- Report a profile or review.

### 2.2 Tutor

A tutor can:
- Register and authenticate.
- Create and edit a tutor profile.
- Add qualifications, experience, subjects, class levels, boards, and languages.
- Configure fees independently.
- Select HOME_VISIT, TUTOR_LOCATION, or both.
- Set a base location and service radius for home visits.
- Set an approximate public teaching-location marker for tutor-location sessions.
- Set availability and whether they are accepting new students.
- Upload verification documents securely.
- Track verification status and respond to parent enquiries.
- Pause or publish an approved listing.

### 2.3 Admin / Moderator

An admin can:
- Review tutor profiles and submitted documents.
- Approve, reject, suspend, or request changes to tutor profiles.
- Review reports and moderate content.
- Manage taxonomy data such as subjects, classes, and boards.
- Review platform activity and operational dashboards.
- View audit history for sensitive administrative actions.

### 2.4 Super Admin

A super admin can:
- Manage admin access and roles.
- Configure platform-wide settings.
- Access high-impact operational and security controls.
- Review privileged audit events.

---

## 3. Core user journeys

### 3.1 Tutor onboarding and publishing

1. Tutor creates an account.
2. Tutor verifies their mobile number or email.
3. Tutor completes personal and professional profile information.
4. Tutor selects subjects, class levels, boards, languages, and experience.
5. Tutor configures fees by subject/class/teaching mode.
6. Tutor selects teaching arrangements and configures location/service radius.
7. Tutor adds availability and uploads required verification documents.
8. Tutor submits the profile for review.
9. Admin approves, rejects, or requests changes.
10. Only approved, active, published tutors appear in public discovery.

Tutor profile statuses:

`DRAFT`, `PENDING_VERIFICATION`, `CHANGES_REQUESTED`, `APPROVED`, `REJECTED`, `SUSPENDED`, `PAUSED`.

### 3.2 Parent tutor discovery

1. Parent opens Find Tutors.
2. Parent chooses a location or grants location permission.
3. Parent selects class, subject, and teaching arrangement.
4. The system returns matching tutors in a list and on a map.
5. Parent adjusts filters or moves the map and selects **Search this area**.
6. Parent opens a tutor profile, checks fee and verification information, and sends an enquiry or uses an available contact option.

### 3.3 Enquiry lifecycle

Suggested statuses:

`PENDING`, `VIEWED`, `ACCEPTED`, `DECLINED`, `CANCELLED`, `EXPIRED`.

A parent can create an enquiry. The tutor can view and respond. Notifications are sent asynchronously. Enquiry creation must remain successful even if a notification provider is temporarily unavailable.

---

## 4. Functional requirements

### 4.1 Authentication and account management

- Support parent, tutor, and admin account roles.
- Support secure registration, login, logout, token refresh, and account recovery.
- Verify email and/or mobile number before enabling sensitive actions.
- Prevent duplicate accounts using normalized unique email/mobile identifiers where applicable.
- Provide account deactivation and data deletion workflows subject to legal retention requirements.
- Never store plaintext passwords or OTPs.

### 4.2 Tutor profile and verification

- Tutors can create and edit their own profiles.
- Profile fields include display name, biography, qualifications, experience, subjects, class levels, boards, languages, teaching arrangements, and public service area.
- Verification documents must be private and accessible only to authorized reviewers and the submitting tutor.
- Show the exact meaning of each verification badge. Do not imply that document review proves teaching quality or guarantees a background check.
- Profile changes that materially affect verification may require re-review.

### 4.3 Fee management

Tutors set their own fees. Do not hardcode fee values.

Each fee entry should support:
- Subject and/or subject combination.
- Class level.
- Teaching arrangement.
- Amount and currency.
- Billing unit: hourly, monthly, or per session.
- Individual or group tuition, where supported.
- Active/inactive state and effective dates.

Preserve fee history. A change to a tutor's current advertised fee must not silently alter terms already agreed between a parent and tutor.

### 4.4 Location and map discovery

- Support automatic nearby discovery after explicit location permission or manual location selection.
- Support map pan/zoom and an explicit **Search this area** action.
- Debounce map search requests and cancel or ignore stale requests.
- Use MongoDB GeoJSON points and a `2dsphere` index for proximity queries.
- Support configurable search radius and tutor service radius.
- HOME_VISIT eligibility is based on the parent's selected location being within the tutor's service radius.
- TUTOR_LOCATION eligibility is based on the parent's acceptable travel distance to the tutor's teaching location.
- Use road-distance estimates only where needed for final suitability; do not assume straight-line distance equals travel time.
- Show approximate public locations only. Never expose a tutor's exact residential address or a child's precise location.
- Do not continuously track tutors. “Live map” means refreshed listings and interactive search, not moving-tutor tracking.

### 4.5 Search, filtering, and ranking

Required filters:
- Subject.
- Class level.
- Board.
- Teaching arrangement.
- Fee range.
- Distance or service area.
- Availability.
- Rating, when enough verified reviews exist.
- Language, where available.

Sort options:
- Recommended.
- Nearest.
- Lowest fee.
- Most experienced.
- Highest rated.

Initial recommendation score (weights should be configurable and validated with pilot data):

`0.30 × SubjectClassMatch + 0.20 × DistanceSuitability + 0.20 × ExperienceMatch + 0.15 × FeeCompatibility + 0.15 × AvailabilityMatch`

Each factor is normalized to 0–1 and the final score is presented as a ranking score, not a guarantee of quality. Avoid unfairly disadvantaging new tutors because they have few or no reviews.

### 4.6 Enquiries and contact

- Parents can send an enquiry with the student's class, subject, preferred arrangement, and a short message.
- Tutors can view, accept, decline, or otherwise respond to enquiries.
- Enforce ownership and role checks on every enquiry operation.
- Provide optional direct phone contact only when the tutor has opted in and the platform's privacy rules permit it.
- Consider masked calling or controlled contact release as a later enhancement.
- Rate-limit enquiry and contact-request endpoints to reduce spam and abuse.

### 4.7 Favourites and reviews

- Parents can save and remove favourite tutors.
- Reviews should be limited to eligible interactions and protected against duplicate or manipulated submissions.
- Provide report and moderation workflows.
- Do not publish reviews that expose personal data or identify children.
- Display rating aggregates only when the review count and moderation status meet configured thresholds.

### 4.8 Admin operations

- Admin dashboard for pending verification, profile moderation, user status, reports, and platform analytics.
- Record privileged actions in append-only or tamper-evident audit records.
- Require stronger authentication for privileged roles and consider MFA.

---

## 5. Non-functional requirements

### 5.1 Security and protection — layered security

Security must be implemented in layers. No single control is sufficient.

#### Layer 1 — Authentication and authorization
- Use a proven password-hashing algorithm such as Argon2id or bcrypt with appropriate parameters.
- Use short-lived access tokens and rotating refresh tokens, or secure server-side sessions.
- Store browser tokens using a deliberate threat-modelled strategy; prefer secure, `HttpOnly`, `Secure`, `SameSite` cookies where the architecture supports them.
- Enforce role-based access control (RBAC) and resource-level ownership checks.
- Apply least privilege to services, database users, storage, and admins.
- Add MFA for administrators and sensitive actions.
- Rate-limit login, OTP, password reset, and contact endpoints.
- Revoke sessions/tokens on logout, password reset, compromise, or account suspension.

#### Layer 2 — HTTPS / SSL / TLS
- Enforce HTTPS for all production traffic.
- Use valid, automatically renewed TLS certificates.
- Redirect HTTP to HTTPS at the edge.
- Enable HSTS after confirming all required domains and subdomains support HTTPS.
- Use TLS for service-to-service and database connections where supported.
- Never send credentials, OTPs, or private documents over plaintext connections.

#### Layer 3 — CORS
- Use an explicit allowlist of trusted frontend origins.
- Do not use wildcard origins with credentialed requests.
- Restrict methods and headers to what the API needs.
- Keep development origins separate from production configuration.
- Remember that CORS is a browser policy, not authentication or a substitute for authorization.

#### Layer 4 — Input validation and sanitization
- Validate all request bodies, query parameters, path parameters, and uploaded files at the API boundary.
- Use DTO validation and transformation in NestJS.
- Apply allowlists, length limits, numeric bounds, enum validation, and schema validation.
- Normalize email, phone, and search inputs consistently.
- Prevent NoSQL operator injection by rejecting unexpected object/operator structures and never passing untrusted objects directly into MongoDB filters.
- Escape or safely render user-generated text to prevent XSS.
- Sanitize rich text only if rich text is explicitly supported.
- Validate file type using content inspection, size limits, and safe storage rules; do not trust file extensions alone.
- Avoid logging secrets or raw sensitive payloads.

#### Layer 5 — DDoS protection and WAF
- Put the application behind a reputable CDN/WAF or cloud edge protection service.
- Enable managed rules for common web attacks and bot abuse.
- Apply per-IP, per-account, and per-route rate limits.
- Add request-size limits, connection/time limits, and abuse throttling.
- Protect expensive search endpoints with query limits, pagination, caching, and bounded geo radius.
- Use bot challenges only where justified to avoid harming legitimate users.
- Define an incident response and traffic-escalation procedure.

#### Additional security controls
- Store secrets in a secret manager or protected environment configuration; never commit secrets.
- Encrypt sensitive data in transit and at rest where supported.
- Use private object storage for verification documents with short-lived signed access URLs.
- Apply CSRF protection when cookie-based authentication is used.
- Add Content Security Policy and security headers.
- Use dependency scanning, static analysis, container scanning, and regular patching.
- Keep audit logs for sensitive actions while minimizing personal data.
- Perform authorization tests, abuse tests, and periodic security reviews.
- Design for India's applicable privacy and child-data requirements, including the Digital Personal Data Protection framework and rules in force at launch. Obtain appropriate legal review before production.

### 5.2 Performance and speed

#### Caching
- Use Redis for short-lived, high-read data such as taxonomy, selected search results, rate-limit counters, and non-sensitive public profile fragments.
- Define TTLs and invalidation rules.
- Do not cache private profile data or authorization decisions across users without a safe isolation strategy.
- Avoid caching stale availability or fee data longer than the product can tolerate.

#### CDN
- Serve static assets through a CDN.
- Use immutable, content-hashed asset filenames and long cache lifetimes for versioned assets.
- Use shorter cache lifetimes or revalidation for HTML and frequently changing public content.
- Keep private documents out of public CDN caches.

#### Database indexing
- Create indexes based on real query patterns and verify with MongoDB `explain()`.
- Use a `2dsphere` index for tutor geospatial search.
- Add indexes for normalized unique account identifiers, tutor publication/status filters, subject/class filters, enquiry ownership/status/date, and review lookup.
- Avoid excessive indexes that slow writes and consume memory.
- Review slow-query logs and index usage regularly.

#### Asset optimization
- Use responsive images and modern formats such as WebP/AVIF where supported.
- Resize and compress uploaded images.
- Lazy-load below-the-fold images.
- Minify and tree-shake frontend bundles.
- Use route-level lazy loading and avoid unnecessary dependencies.
- Preload only critical fonts/assets; use font subsets and appropriate caching.

#### Pagination
- Paginate all potentially large list endpoints.
- Prefer cursor-based pagination for frequently changing feeds and large datasets.
- Set server-side maximum page sizes; never trust an unlimited client-supplied limit.
- Return stable sort keys and pagination metadata.
- Use map-specific result caps or clustering for dense areas.

### 5.3 Reliability and scalability

#### Backup and disaster recovery
- Configure automated MongoDB backups with encryption and retention policies.
- Keep backups isolated from production credentials and infrastructure.
- Define recovery point objective (RPO) and recovery time objective (RTO) before launch.
- Test restore procedures regularly; a backup is not proven until restoration is tested.
- Back up configuration and infrastructure definitions without exposing secrets.
- Document incident, data recovery, and communication procedures.

#### Health checks and autoscaling
- Provide separate liveness and readiness endpoints.
- Readiness should check required dependencies without creating excessive load.
- Use container orchestration or hosting-platform health checks to restart unhealthy instances.
- Scale stateless API and worker instances horizontally based on CPU, memory, request latency, and queue depth.
- Set resource requests/limits, concurrency limits, and graceful shutdown handling.
- Use database connection pooling and protect the database from connection storms.

#### Background queues
- Use RabbitMQ for asynchronous notifications, verification tasks, analytics, and other work that should not block API responses.
- Use durable queues and persistent messages for important events.
- Use publisher confirms, manual consumer acknowledgements, retry/backoff, dead-letter queues, and idempotent consumers.
- Use an outbox pattern so a successful database transaction and its event record are committed together.
- Assume at-least-once delivery; consumers must tolerate duplicate messages.
- Monitor queue depth, oldest-message age, retry counts, and dead-letter volume.

### 5.4 Monitoring and maintenance

#### Logging and error tracking
- Use structured JSON logs with request/correlation IDs.
- Centralize logs and define retention/access policies.
- Capture exceptions and frontend errors with an error-tracking service.
- Redact passwords, tokens, OTPs, private addresses, document URLs, and sensitive child data.
- Track API latency, error rate, throughput, database performance, cache hit rate, and worker failures.

#### Uptime monitoring
- Monitor public web, API health, and critical user journeys from outside the hosting environment.
- Configure alerts for downtime, elevated 5xx rates, latency, database failures, queue backlog, and certificate expiry.
- Use alert severity levels and clear ownership/runbooks.
- Avoid relying only on an internal health endpoint for uptime measurement.

#### CI/CD pipelines
- Automate linting, formatting, type checking, unit tests, integration tests, and security/dependency scans.
- Build reproducible, versioned artifacts and container images.
- Deploy through controlled environments: `dev` → `test` → `uat` → `release` (or `main`).
- Require pull requests and reviews for protected branches.
- Run database migration/index checks and smoke tests during deployment.
- Use environment-specific secrets and configuration.
- Support rollback to a known-good artifact.
- Use progressive or canary deployment when the hosting platform supports it.
- Never deploy unreviewed changes directly to production.

### 5.5 User experience

#### SEO
- Make public tutor profiles and relevant discovery landing pages crawlable where privacy and product rules allow.
- Use server-side rendering or prerendering for public SEO pages if needed.
- Provide unique titles, meta descriptions, canonical URLs, Open Graph metadata, sitemap, and robots directives.
- Use structured data only when accurate and compliant with search-engine policies.
- Keep private dashboards, account pages, and sensitive user data out of search indexes.
- Avoid creating thin or duplicate location pages.

#### Responsive design
- Support mobile-first layouts and desktop split-view discovery (list plus map).
- Provide a mobile map/list toggle.
- Ensure accessible touch targets, readable typography, keyboard navigation, visible focus states, and sufficient contrast.
- Test on common mobile viewport sizes and slower networks.

#### Graceful error handling
- Show clear, actionable, non-technical messages.
- Preserve user-entered form data when safe.
- Provide retry actions for transient failures.
- Use loading, empty, partial-result, offline, and error states.
- Do not expose stack traces, database errors, or internal identifiers.
- Make map/provider outages degrade gracefully to a usable list or manual location search.
- Make notification-provider outages non-blocking for core enquiry creation.

---

## 6. Technical architecture

### 6.1 Architecture approach

Start with a **domain-oriented NestJS modular monolith** plus independently deployable background workers. This keeps initial operations manageable while preserving clear module boundaries. Split into microservices only when scale, team ownership, or deployment needs justify the added operational complexity.

### 6.2 High-level flow

```text
Parent / Tutor / Admin
        |
        v
Angular Web Application
        |
      HTTPS
        |
        v
CDN / WAF / Edge
        |
        v
NestJS API
  |       |        |
  v       v        v
MongoDB  Redis   Outbox Publisher
                    |
                    v
                 RabbitMQ
               /    |     \
              v     v      v
        Notification Verification Analytics
             Workers    Worker    Worker

External adapters:
- Maps provider (Google Maps or Mappls)
- Email provider
- SMS / OTP provider
- Optional WhatsApp provider
- Object storage for private documents
```

### 6.3 Core backend modules

- `AuthModule`
- `UsersModule`
- `ParentsModule`
- `TutorsModule`
- `TutorFeesModule`
- `SubjectsModule`
- `DiscoveryModule`
- `LocationModule`
- `AvailabilityModule`
- `EnquiriesModule`
- `ContactModule`
- `FavouritesModule`
- `ReviewsModule`
- `VerificationModule`
- `NotificationsModule`
- `AdminModule`
- `AuditModule`
- `HealthModule`
- `OutboxModule`

Use provider interfaces/adapters for maps, messaging, object storage, email, and SMS so providers can be replaced without rewriting domain logic.

### 6.4 Data model — initial collections

- `users`
- `parent_profiles`
- `tutor_profiles`
- `tutor_fees`
- `subjects`
- `classes`
- `boards`
- `availability`
- `service_areas`
- `verification_documents`
- `enquiries`
- `bookings` (optional for later MVP stage)
- `reviews`
- `favourites`
- `notifications`
- `audit_logs`
- `outbox_events`

Tutor base location:

```json
{
  "type": "Point",
  "coordinates": [88.36, 22.57]
}
```

Coordinates must be `[longitude, latitude]`. Use a `2dsphere` index. The example coordinates are illustrative only and must not be used as a real user's location.

### 6.5 API conventions

- Base path: `/api/v1`.
- REST/JSON.
- Validate request and response contracts.
- Use consistent error envelopes and HTTP status codes.
- Use cursor pagination for large or frequently changing collections.
- Use idempotency keys for operations where duplicate submission could create harmful side effects.
- Document endpoints with OpenAPI/Swagger.

Initial endpoint groups:

| Domain | Example endpoints |
|---|---|
| Auth | `POST /auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/verify-otp` |
| Tutor profile | `POST /tutors/profile`, `GET/PATCH /tutors/me`, `PATCH /tutors/listing-status` |
| Tutor fees | `POST/GET /tutors/fees`, `PATCH/DELETE /tutors/fees/:feeId` |
| Discovery | `GET /tutors/nearby`, `GET /tutors/:id`, `GET /subjects`, `GET /classes`, `GET /boards` |
| Availability | `POST /tutors/availability`, `PATCH /tutors/availability/:id` |
| Enquiries | `POST /enquiries`, `GET /enquiries/my`, `GET /enquiries/:id`, `PATCH /enquiries/:id/status` |
| Contact | `GET /tutors/:id/contact-options`, `POST /tutors/:id/contact-request` |
| Parent | `GET/PATCH /parents/me`, favourites and student requirement endpoints |
| Reviews | `POST /reviews`, `GET /tutors/:id/reviews`, `POST /reviews/:id/report` |
| Admin | `/admin/tutors/pending`, `/admin/tutors/:id/verify`, `/admin/reports`, `/admin/analytics` |
| Health | `GET /health/live`, `GET /health/ready` |

### 6.6 Event-driven processing

Use versioned event names, for example:

- `tutor.registered.v1`
- `tutor.verification.submitted.v1`
- `tutor.verification.approved.v1`
- `tutor.listing.published.v1`
- `enquiry.created.v1`
- `enquiry.accepted.v1`
- `booking.confirmed.v1`
- `review.created.v1`

Common event envelope:

```json
{
  "eventId": "uuid",
  "eventType": "enquiry.created.v1",
  "eventVersion": 1,
  "occurredAt": "ISO-8601 timestamp",
  "producer": "enquiries",
  "correlationId": "request-correlation-id",
  "aggregateId": "enquiry-id",
  "data": {}
}
```

Do not place passwords, OTPs, private addresses, document contents, or unnecessary personal data in events.

### 6.7 Frontend structure

Angular standalone components, TypeScript, signals, reactive forms, lazy-loaded routes, and route guards.

Suggested routes:
- `/`
- `/find-tutors`
- `/tutor/:id`
- `/login`
- `/register`
- `/tutor/onboarding`
- `/tutor/dashboard`
- `/tutor/fees`
- `/parent/dashboard`
- `/parent/enquiries`
- `/admin`

Desktop discovery: filter/search panel and tutor list beside an interactive map. Mobile: list/map toggle.

---

## 7. Quality attributes and initial service targets

These are initial engineering targets, not guarantees. Validate them with load tests and pilot traffic.

| Area | Initial target |
|---|---|
| Pilot availability | 99.5% monthly |
| API latency | p95 under 500 ms for ordinary API reads |
| Nearby search | p95 under 800 ms under agreed pilot load |
| Cached search | p95 under 300 ms where cache applies |
| Security | No known critical/high exploitable findings at release |
| Recovery | RPO/RTO explicitly approved and restore tested before production |
| Accessibility | Keyboard-usable core flows; target WCAG 2.2 AA |
| Queue processing | Alert on growing backlog and oldest-message age |

---

## 8. Testing strategy

- **Unit tests:** fee rules, eligibility, ranking, authorization, validation.
- **Integration tests:** MongoDB queries/indexes, geospatial discovery, Redis, RabbitMQ, outbox.
- **API tests:** authentication, ownership, validation, pagination, rate limits.
- **E2E tests:** tutor onboarding, admin approval, parent search, enquiry, tutor response.
- **Security tests:** IDOR, privilege escalation, injection, XSS, CSRF where applicable, upload abuse, rate-limit bypass, secret leakage.
- **Resilience tests:** queue outage, notification provider outage, duplicate events, retry exhaustion, database failover, cache outage.
- **Performance tests:** nearby search, filters, map viewport queries, concurrent enquiries.
- **Restore drills:** restore database backup into an isolated environment and verify application consistency.

---

## 9. Delivery roadmap

### Phase 1 — Foundation
- Repository and branch protections.
- Angular and NestJS applications.
- Docker development environment.
- MongoDB replica set, Redis, RabbitMQ.
- CI checks, configuration management, logging, health endpoints.

### Phase 2 — Core marketplace
- Authentication and authorization.
- Tutor profile and onboarding.
- Fee configuration.
- Verification workflow and admin console.
- Profile publication lifecycle.

### Phase 3 — Discovery
- GeoJSON and geospatial indexes.
- Nearby tutor API.
- Map/list UI and filters.
- Approximate location privacy controls.
- Pagination and query performance.

### Phase 4 — Enquiries and notifications
- Enquiry lifecycle.
- Transactional outbox and RabbitMQ.
- Notification worker and provider adapters.
- Tutor response and permitted contact options.

### Phase 5 — Production readiness
- WAF/CDN, TLS, security headers.
- Backups and restore drills.
- Monitoring, alerting, uptime checks.
- Load, security, and resilience tests.
- SEO, accessibility, responsive polish, and release runbooks.

### Later enhancements
- Favourites and richer review workflows.
- Masked calling and WhatsApp notifications.
- Paid featured listings and platform payments.
- Advanced service-area polygons and road-distance estimates.
- Recommendation improvements based on measured marketplace outcomes.

---

## 10. Acceptance criteria for the first end-to-end release

The first release is acceptable when:

1. A tutor can register, complete a profile, set fees, select teaching modes, and submit verification.
2. An admin can approve or reject the tutor with an audit record.
3. Only approved and published tutors appear in discovery.
4. A parent can search by location, class, subject, and teaching arrangement.
5. The map and list show consistent results and support a deliberate search-this-area action.
6. Exact private addresses are not exposed in public APIs or map responses.
7. A parent can send an enquiry and the tutor can respond.
8. Enquiry creation succeeds even when notification delivery is delayed or unavailable.
9. API endpoints enforce authentication, role checks, ownership, validation, rate limits, and pagination.
10. Logs and error tracking do not expose credentials or sensitive personal data.
11. Backups, monitoring, CI/CD, rollback, and restore procedures are documented and tested.

---

## 11. Definition of done

A feature is done only when:
- Acceptance criteria are met.
- Unit and relevant integration/E2E tests pass.
- Authorization and input validation are implemented.
- Loading, empty, success, and failure states are handled.
- Logs and metrics are appropriate and contain no secrets.
- API and architecture documentation are updated.
- Database indexes and migrations are reviewed.
- Accessibility and responsive behavior are checked.
- Code is reviewed and merged through the approved CI/CD process.
