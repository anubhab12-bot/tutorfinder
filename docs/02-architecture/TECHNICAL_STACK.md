# TutorFinder — Technical Stack and Engineering Standards

**Document status:** Engineering baseline  
**Version:** 1.0  
**Last updated:** 22 December 2026

---

## 1. Stack overview

| Layer | Recommended technology | Responsibility |
|---|---|---|
| Web frontend | Angular, TypeScript | Responsive parent, tutor, and admin experiences |
| UI styling | SCSS or Tailwind CSS; design tokens | Consistent responsive UI |
| Client state | Angular Signals; RxJS where stream composition is needed | Local and asynchronous state |
| Forms | Angular Reactive Forms | Typed, validated forms |
| Backend | NestJS, TypeScript | REST API and domain modules |
| API contract | REST/JSON, OpenAPI/Swagger | Versioned API contract |
| Primary database | MongoDB | Accounts, profiles, fees, enquiries, reviews |
| Geospatial search | MongoDB GeoJSON + `2dsphere` | Nearby tutor discovery |
| Cache | Redis | Cache, rate-limit counters, short-lived coordination |
| Message broker | RabbitMQ | Durable asynchronous event processing |
| Background workers | NestJS worker applications | Notifications, verification tasks, analytics |
| Maps | Google Maps Platform or Mappls behind an adapter | Map display, geocoding, optional routing |
| Object storage | Private S3-compatible object storage | Tutor verification documents and media |
| Containers | Docker / Docker Compose | Repeatable local and deployment environments |
| Edge protection | CDN + WAF provider | TLS termination, caching, WAF, DDoS mitigation |
| Reverse proxy / ingress | Managed ingress or Nginx where required | Routing and edge configuration |
| Logging | Pino structured JSON logs | Application logs |
| Error tracking | Sentry or equivalent | Backend/frontend exception tracking |
| Metrics | Prometheus | Service and infrastructure metrics |
| Dashboards | Grafana | Metrics visualization and alerts |
| Tracing | OpenTelemetry | Distributed request tracing |
| Unit/integration tests | Jest or Vitest-compatible tooling | Backend and frontend automated tests |
| E2E tests | Playwright | Browser journey tests |
| CI/CD | GitHub Actions or equivalent | Quality gates, build, deploy, rollback |
| Code quality | ESLint, Prettier, TypeScript strict mode | Consistent, safer code |

Choose exact provider plans after estimating traffic, data residency, cost, and operational needs. Keep external providers behind interfaces.

---

## 2. Architecture principles

1. **Modular monolith first:** begin with a NestJS modular monolith and separate worker processes. Split services only when a clear operational or domain need appears.
2. **Domain boundaries:** keep authentication, tutors, fees, discovery, enquiries, reviews, verification, notifications, and administration isolated in modules.
3. **SOLID:** depend on abstractions for external providers and infrastructure.
4. **Secure by default:** deny access unless explicitly allowed; validate at boundaries; minimize sensitive data.
5. **Asynchronous where appropriate:** do not make user-facing requests wait for email, SMS, analytics, or other non-critical work.
6. **Idempotency:** assume messages and client requests may be delivered more than once.
7. **Observability:** propagate request/correlation IDs across API, outbox, broker, and workers.
8. **Provider independence:** maps, messaging, storage, and notification vendors must be replaceable through adapters.
9. **Privacy by design:** exact home addresses and child location data must not be publicly exposed.
10. **Measure before optimizing:** use query plans, metrics, traces, and load tests rather than guessing.

---

## 3. Suggested repository structure

```text
tutorfinder/
├── apps/
│   ├── web/                         # Angular application
│   ├── api/                         # NestJS HTTP API
│   ├── notification-worker/         # Email/SMS/WhatsApp jobs
│   ├── verification-worker/         # Async verification processing
│   └── analytics-worker/            # Event aggregation
├── packages/
│   ├── contracts/                   # Shared API/event schemas
│   ├── config/                      # Typed configuration helpers
│   ├── logger/                      # Logging conventions
│   └── test-utils/                  # Shared test utilities
├── infrastructure/
│   ├── docker/
│   ├── compose/
│   ├── monitoring/
│   └── deployment/
├── docs/
│   ├── PRD.md
│   ├── TECHNICAL_STACK.md
│   ├── SYSTEM_ARCHITECTURE.md
│   ├── SECURITY.md
│   ├── API_CONVENTIONS.md
│   ├── EVENT_CATALOG.md
│   └── RUNBOOKS/
├── .github/
│   └── workflows/
├── .env.example
├── .gitignore
└── README.md
```

The exact monorepo tooling (npm workspaces, pnpm workspaces, or Nx) should be selected once build and dependency boundaries are known. Do not duplicate shared business logic across applications.

---

## 4. Backend standards — NestJS

### 4.1 Module structure

Example:

```text
apps/api/src/
├── main.ts
├── app.module.ts
├── common/
│   ├── decorators/
│   ├── filters/
│   ├── guards/
│   ├── interceptors/
│   ├── pipes/
│   ├── policies/
│   └── utils/
├── config/
├── modules/
│   ├── auth/
│   ├── users/
│   ├── parents/
│   ├── tutors/
│   ├── tutor-fees/
│   ├── discovery/
│   ├── location/
│   ├── availability/
│   ├── enquiries/
│   ├── contact/
│   ├── favourites/
│   ├── reviews/
│   ├── verification/
│   ├── notifications/
│   ├── admin/
│   ├── audit/
│   ├── outbox/
│   └── health/
└── infrastructure/
    ├── database/
    ├── cache/
    ├── messaging/
    ├── maps/
    ├── storage/
    └── observability/
```

Within a domain module, separate:
- `presentation/`: controllers, DTOs, guards.
- `application/`: use cases and orchestration.
- `domain/`: entities/value objects/domain rules/interfaces.
- `infrastructure/`: MongoDB repositories and external adapters.

Avoid creating abstractions for every trivial class. Introduce interfaces at meaningful domain or external-system boundaries.

### 4.2 API security configuration

- Global DTO validation and transformation.
- Reject unknown properties where appropriate.
- Explicit CORS origin allowlist.
- Security headers and a deliberate Content Security Policy.
- Request body and upload limits.
- Global exception filter with safe error responses.
- Authentication guard and resource-level authorization policies.
- Rate limits for authentication, OTP, search, enquiry, and contact routes.
- Request/correlation ID middleware.
- OpenAPI documentation protected or disabled in production if it reveals internal details.

### 4.3 Example validation configuration

```typescript
app.useGlobalPipes(
  new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
    transformOptions: { enableImplicitConversion: false },
  }),
);
```

Use DTO decorators and custom validators for domain-specific rules. Do not treat DTO validation as a replacement for database query safety or output encoding.

---

## 5. Authentication and authorization

### Authentication
- Password hashing: Argon2id preferred, or bcrypt with a reviewed work factor.
- Access token: short-lived.
- Refresh token: rotation, reuse detection, and revocation.
- Verify email/mobile before sensitive account actions.
- Admin MFA strongly recommended.
- Secure password reset and OTP expiry/attempt limits.

### Authorization
- RBAC roles: `PARENT`, `TUTOR`, `ADMIN`, `SUPER_ADMIN`.
- Add resource ownership checks for parent enquiries, tutor profiles, documents, and reviews.
- Prefer policy/ability checks for complex resource rules.
- Never trust role, owner ID, fee, status, or price values supplied by the browser.
- Audit admin approvals, rejections, suspensions, role changes, and sensitive document access.

### Browser token handling
Prefer secure, `HttpOnly`, `Secure`, `SameSite` cookies when using cookie-based sessions/tokens, with CSRF protection as required. If using bearer tokens, do not persist long-lived tokens in localStorage without a documented threat analysis. Apply CSP and XSS protections.

---

## 6. HTTPS, CORS, WAF, and edge protection

### HTTPS/TLS
- HTTPS-only production.
- Automatic certificate renewal and expiry monitoring.
- HTTP-to-HTTPS redirect.
- HSTS after domain readiness is verified.
- TLS for internal connections and managed data services where supported.

### CORS
- Exact origin allowlist per environment.
- No wildcard origin with credentials.
- Restrict methods and headers.
- CORS is not an authorization mechanism.

### CDN/WAF/DDoS
- CDN for static assets and eligible public content.
- WAF managed rules for common web attacks.
- DDoS mitigation at provider edge.
- Rate limits and request-size limits at edge and API layers.
- Protect expensive geospatial search with bounded radius, capped result counts, and pagination.
- Keep private documents and personalized responses out of shared public caches.

---

## 7. Input validation, sanitization, and file security

- Validate every external input with DTO/schema validation.
- Normalize email and phone values consistently.
- Validate enum values, lengths, ranges, formats, and nested structures.
- Reject unexpected MongoDB operators and object structures.
- Build database filters from validated fields; never spread raw request objects into MongoDB queries.
- Use parameterized/structured query APIs.
- Escape user-generated content at output; sanitize only where rich text is intentionally supported.
- Validate uploads by content signature, MIME, size, and allowed purpose.
- Store verification files in private object storage, outside the public web root.
- Scan uploaded files for malware where feasible.
- Use short-lived signed URLs and authorization checks.
- Never log secrets, OTPs, access tokens, private addresses, or document contents.

---

## 8. MongoDB data and indexing

### Collections

```text
users
parent_profiles
tutor_profiles
tutor_fees
subjects
classes
boards
availability
service_areas
verification_documents
enquiries
bookings
reviews
favourites
notifications
audit_logs
outbox_events
```

### Geospatial data

```json
{
  "type": "Point",
  "coordinates": [longitude, latitude]
}
```

Create a `2dsphere` index on the field used for tutor discovery. Store public/approximate teaching location separately from private contact/address data.

### Index candidates

Index definitions must be verified against actual queries and explain plans. Candidate indexes include:

- Unique partial indexes for normalized email and phone.
- `tutor_profiles`: publication status, accepting-students flag, subjects, class levels, and teaching modes.
- `tutor_profiles.baseLocation`: `2dsphere`.
- `tutor_fees`: tutor ID, subject, class, teaching mode, active state.
- `enquiries`: parent ID/status/createdAt and tutor ID/status/createdAt.
- `availability`: tutor ID and date/day fields.
- `reviews`: tutor ID, moderation status, createdAt.
- `outbox_events`: status and createdAt.

Do not create every possible compound index pre-emptively. Use production-like query tests and `explain()`.

### Data integrity
- Use schema validation where suitable.
- Use transactions for operations that require atomic multi-document writes; MongoDB transactions require a replica-set or sharded deployment.
- Use optimistic concurrency/version fields for concurrent edits where necessary.
- Define retention, deletion, and anonymization policies.

---

## 9. Redis caching and rate limiting

Use Redis for:
- Public tutor/search cache with short TTLs.
- Subject/class/board taxonomy cache.
- Rate-limit counters.
- Short-lived OTP/session support only with secure design.
- Worker coordination where justified.

Rules:
- Define cache keys, TTL, and invalidation per domain.
- Include filter, location cell, sort, and pagination parameters in search cache keys.
- Invalidate relevant keys after tutor profile, fee, or publication changes.
- Never use a shared cache key for user-private data.
- Set memory limits and an eviction policy.
- Monitor hit rate, latency, memory, evictions, and connection errors.

---

## 10. RabbitMQ and background processing

### Responsibilities
- Notifications.
- Tutor verification task orchestration.
- Analytics aggregation.
- Non-critical audit/export tasks.

### Suggested topology

Exchanges:
- `tutor.events` — topic
- `parent.events` — topic
- `enquiry.events` — topic
- `booking.events` — topic
- `notification.events` — topic
- `platform.events` — topic
- `platform.dlx` — dead-letter exchange

Queues:
- `tutor.verification.q`
- `tutor.notification.q`
- `enquiry.notification.q`
- `parent.notification.q`
- `booking.notification.q`
- `platform.analytics.q`
- `platform.audit.q`

### Reliability rules
- Durable exchanges and queues.
- Persistent messages for important events.
- Publisher confirms.
- Manual consumer acknowledgements.
- Bounded retries with exponential backoff and jitter.
- Dead-letter queues and an operational replay procedure.
- Idempotent consumers keyed by `eventId`.
- Prefetch/concurrency limits.
- Queue-depth and oldest-message-age alerts.
- Versioned event schemas.

### Transactional outbox
Write the business change and outbox event in the same MongoDB transaction. A publisher reads pending outbox records, publishes with confirmation, and marks records as published. Design for duplicate delivery and safe retries.

---

## 11. Maps and location provider adapter

Create a domain-facing interface, for example:

```typescript
export interface MapsProvider {
  geocode(query: string): Promise<GeocodingResult[]>;
  reverseGeocode(
    latitude: number,
    longitude: number,
  ): Promise<GeocodingResult | null>;
  getRouteDistance?(
    origin: Coordinates,
    destination: Coordinates,
  ): Promise<RouteDistanceResult>;
}
```

Implement provider adapters separately (for example Google Maps or Mappls). The discovery API should primarily use MongoDB geospatial filtering; call routing services only when road-distance estimates materially improve a result or user journey.

- Restrict browser API keys by allowed origins and APIs.
- Restrict server keys by network/API where supported.
- Keep secrets server-side.
- Apply quotas, caching, and usage alerts.
- Provide manual location entry and graceful fallback when a map provider is unavailable.

---

## 12. Performance engineering

- Angular lazy routes and component-level code splitting.
- Tree-shaking and production minification.
- Responsive WebP/AVIF images.
- Lazy-load non-critical images and map modules.
- CDN for static assets.
- Redis cache for high-read public data.
- MongoDB indexes based on explain plans.
- Cursor pagination and maximum page sizes.
- Debounced map viewport search with explicit search action.
- Abort or ignore stale requests.
- Avoid N+1 query patterns and oversized response payloads.
- Add compression where appropriate.
- Load-test the geospatial search path and enquiry flow.

---

## 13. Reliability, deployment, and disaster recovery

### Health endpoints
- `/health/live`: process is alive.
- `/health/ready`: instance can safely receive traffic.
- Add dependency checks with timeouts and avoid making liveness depend on every external provider.

### Containers and scaling
- Build immutable Docker images.
- Run API and workers as separate processes.
- Keep API instances stateless.
- Scale API by request load/latency and workers by queue depth/age.
- Configure resource requests/limits and graceful shutdown.
- Use managed MongoDB, Redis, and RabbitMQ for production where operationally appropriate.

### Backups and recovery
- Automated encrypted database backups.
- Retention policy and isolated backup access.
- Define RPO/RTO with product stakeholders.
- Run scheduled restore drills.
- Document failover and recovery runbooks.
- Back up object storage or enable versioning/replication for important documents.

---

## 14. Observability and maintenance

### Logging
- Pino structured JSON logs.
- Request ID and correlation ID in every request/job.
- Centralized log storage and access control.
- Redaction of secrets and personal data.

### Metrics
Track:
- Request rate, p50/p95/p99 latency, and 4xx/5xx rates.
- Database query latency and connection pool utilization.
- Redis hit rate, memory, and evictions.
- RabbitMQ queue depth, oldest message, retries, and DLQ count.
- Worker success/failure rates.
- Map and notification provider errors and quota use.

### Tracing and error tracking
- OpenTelemetry traces across API, database calls, and workers where supported.
- Sentry or equivalent for frontend/backend exceptions.
- Sampling and PII scrubbing.

### Uptime monitoring
- External probes for web and API.
- Synthetic checks for key journeys where feasible.
- Alerts for downtime, high latency, elevated 5xx, dependency failures, queue backlog, and TLS expiry.
- Maintain runbooks and alert ownership.

---

## 15. CI/CD and Git workflow

Suggested branches:
- `dev`: integration of active development.
- `test`: QA and automated integration testing.
- `uat`: stakeholder acceptance.
- `release` or `main`: production-ready code.

Recommended controls:
1. Feature branches created from the agreed development branch.
2. Pull request required for protected branches.
3. CI runs formatting, lint, type-check, unit tests, integration tests, and security scans.
4. Build and tag immutable artifacts.
5. Promote the same artifact through test and UAT; avoid rebuilding different code for each environment.
6. Run deployment smoke tests and health checks.
7. Require approval for production promotion.
8. Support rollback to the previous known-good artifact.
9. Keep environment secrets in the CI/CD secret store.
10. Apply database/index changes using reviewed, backward-compatible deployment steps.

Example pipeline stages:

```text
Pull Request
   |
   v
Lint + Format + Type Check
   |
   v
Unit + Integration Tests
   |
   v
Dependency / Secret / Container Scans
   |
   v
Build Versioned Artifacts
   |
   v
Deploy DEV -> TEST -> UAT
   |
   v
Approval
   |
   v
Release / Production
   |
   v
Smoke Tests + Monitoring + Rollback Readiness
```

---

## 16. SEO and frontend experience

- Use SSR or prerendering for public tutor profiles and public discovery pages if SEO needs justify it.
- Unique title, description, canonical URL, Open Graph tags, sitemap, and correct robots directives.
- Do not index dashboards, account pages, private enquiry data, or sensitive profile fields.
- Use structured data only when accurate and policy-compliant.
- Ensure responsive layouts and accessible interactions.
- Provide skeleton/loading, empty, error, offline, and partial-result states.
- Preserve safe form input on transient failures.
- Never expose stack traces or internal service details to users.
- If the map provider fails, keep list discovery and manual search available.

---

## 17. Testing standards

| Test type | Required coverage |
|---|---|
| Unit | Domain rules, fee calculations, eligibility, ranking, validators |
| Integration | MongoDB, geospatial queries, Redis, RabbitMQ, outbox |
| API | Auth, RBAC, ownership, validation, rate limits, pagination |
| E2E | Tutor onboarding, admin approval, parent search, enquiry, response |
| Security | IDOR, privilege escalation, injection, XSS, CSRF, upload abuse, secret leakage |
| Resilience | Broker/provider outage, duplicate event, retry/DLQ, database failure |
| Performance | Search radius/filters, map queries, concurrency, API latency |
| Recovery | Database and object-storage restore drills |

Do not rely on code coverage alone. Prioritize tests around security boundaries and business-critical flows.

---

## 18. Environment configuration

Maintain `.env.example` with placeholder values only. Expected configuration categories:

```dotenv
NODE_ENV=development
PORT=3000
API_PREFIX=api/v1

MONGODB_URI=
REDIS_URL=
RABBITMQ_URL=

JWT_ACCESS_SECRET=
JWT_REFRESH_SECRET=

WEB_ORIGIN=
MAPS_PROVIDER=
MAPS_SERVER_API_KEY=
MAPS_BROWSER_API_KEY=

OBJECT_STORAGE_ENDPOINT=
OBJECT_STORAGE_BUCKET=
OBJECT_STORAGE_ACCESS_KEY=
OBJECT_STORAGE_SECRET_KEY=

EMAIL_PROVIDER=
EMAIL_API_KEY=
SMS_PROVIDER=
SMS_API_KEY=

SENTRY_DSN=
OTEL_EXPORTER_ENDPOINT=
```

Never commit real credentials. Validate required configuration at startup and fail fast with safe messages.

---

## 19. Production readiness checklist

### Security
- [ ] HTTPS and certificate renewal active.
- [ ] WAF and DDoS controls configured.
- [ ] CORS allowlist reviewed.
- [ ] Authentication, RBAC, ownership, and admin MFA tested.
- [ ] DTO validation, output encoding, and NoSQL injection protections tested.
- [ ] Rate limits and upload restrictions enabled.
- [ ] Secrets managed outside source control.
- [ ] Private documents protected.
- [ ] Logs redact sensitive data.

### Performance
- [ ] CDN configured for public static assets.
- [ ] Cache TTL and invalidation rules documented.
- [ ] MongoDB query plans and indexes reviewed.
- [ ] Pagination and result caps enforced.
- [ ] Images and frontend bundles optimized.
- [ ] Load tests completed for discovery and enquiries.

### Reliability
- [ ] Liveness/readiness checks implemented.
- [ ] Autoscaling and worker concurrency limits configured.
- [ ] RabbitMQ retry/DLX/idempotency tested.
- [ ] Automated backups configured.
- [ ] Restore drill completed.
- [ ] RPO/RTO approved.
- [ ] Rollback procedure tested.

### Monitoring and UX
- [ ] Structured logging and error tracking active.
- [ ] External uptime probes configured.
- [ ] Alerts and runbooks assigned.
- [ ] CI/CD gates and protected branches active.
- [ ] SEO metadata and indexing rules reviewed.
- [ ] Mobile and desktop layouts tested.
- [ ] Graceful error and provider-outage states tested.

---

## 20. Engineering decision record

The following decisions are initial defaults and should be revisited with evidence:

| Decision | Initial choice | Revisit when |
|---|---|---|
| Backend architecture | NestJS modular monolith + workers | Team/domain scale requires independent services |
| Database | MongoDB | Relational constraints/reporting needs materially change |
| Broker | RabbitMQ | Event throughput or operational needs justify another broker |
| Cache | Redis | Cache workload or cost profile changes |
| Map provider | Google Maps or Mappls adapter | Coverage, pricing, quotas, or product needs change |
| Deployment | Docker-based managed platform | Traffic/availability requirements demand orchestration |
| API | REST `/api/v1` | A clear client/use case requires another interface |

**Rule:** do not introduce Kubernetes, microservices, Kafka, or multiple databases simply for complexity or résumé value. Add infrastructure only when it solves a measured product or operational problem.
