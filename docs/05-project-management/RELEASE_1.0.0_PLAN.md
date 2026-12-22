# TutorFinder — Release 1.0.0 Plan (`REL-001`)

**Release ID:** `REL-001`  
**Semantic Version:** `1.0.0`  
**Status:** `PLANNED` (awaiting approval)  
**Planned Dates:** TBD upon kickoff approval  
**Target Environments:** `dev` → `test` → `uat` → `release`

---

## 1. Release Objective

Deliver the first production-ready, end-to-end **TutorFinder** hyperlocal home-tutor discovery and connection marketplace covering tutor onboarding & admin verification, fee management, privacy-safe map/list discovery, parent enquiries with asynchronous notifications, and production security/observability foundations.

---

## 2. Included Scope (Sprints)

| Sprint ID | Name | Focus | Primary Features |
|---|---|---|---|
| `SPR-001` | Foundation | Repo, branches, Docker infra (MongoDB RS, Redis, RabbitMQ), Angular & NestJS skeletons, CI, logging, health checks, base auth/RBAC | `FTR-001` (Auth foundation), Platform/Infra foundation |
| `SPR-002` | Tutor Onboarding & Verification | Tutor profile lifecycle, independent fee management + history, private doc uploads, availability, admin verification console + audit logs | `FTR-002`, `FTR-003`, `FTR-004`, `FTR-007` |
| `SPR-003` | Parent Discovery & Enquiries | GeoJSON `2dsphere` nearby API, approximate location fuzzing, synchronized map/list UI + filters/ranking, enquiry lifecycle, outbox + RabbitMQ notification worker, opt-in contact | `FTR-005`, `FTR-006` |

*(Final hardening, security audit, load/resilience tests, backups/restore drill, and UAT promotion occur before tagging `v1.0.0` on `release`.)*

---

## 3. Explicitly Deferred (Candidate for `REL-002` / `v1.1.0`)

- Full favourites & richer review workflows (pending final confirmation of Gap G3).
- `bookings` collection (unless promoted into `SPR-003`).
- Masked calling & WhatsApp notifications.
- Paid featured listings & platform payments.
- Advanced service-area polygons & road-distance routing.
- Live classes, LMS, payroll (permanently out of scope).

---

## 4. Release Acceptance Criteria (Mapped to PRD §10)

1. Tutor can register, complete profile, configure fees, choose `HOME_VISIT`/`TUTOR_LOCATION`, and submit verification (`TFR-AC-001`).
2. Admin can approve/reject/request changes with append-only audit log (`TFR-AC-002`).
3. Only `APPROVED`, active, published tutors appear in public discovery (`TFR-AC-003`).
4. Parent can search by location, class, subject, and teaching arrangement (`TFR-AC-004`).
5. Map & list show consistent results with explicit **Search this area** action (`TFR-AC-005`).
6. Exact private addresses are never exposed publicly in APIs or map responses (`TFR-AC-006`).
7. Parent can send an enquiry and tutor can respond (`TFR-AC-007`).
8. Enquiry creation succeeds even if notification delivery is delayed or down (`TFR-AC-008`).
9. Auth, RBAC, ownership, DTO validation, rate limits, and pagination enforced on all endpoints (`TFR-AC-009`).
10. Logs and error tracking redact credentials and sensitive PII (`TFR-AC-010`).
11. Backups, monitoring, CI/CD, rollback, and restore procedures are documented and tested (`TFR-AC-011`).

---

## 5. Promotion & Release Notes Policy

- Same validated build artifact promoted `dev` → `test` → `uat` → `release`.
- Immutable Git tag `v1.0.0` created on `release` only after UAT sign-off.
- Release notes, DB index/migration records, test evidence, and rollback steps published before production cutover.
