# TutorFinder — Initial Feature Backlog (`REL-001` / `1.0.0`)

**Status:** Proposed — awaiting approval  
**Note:** IDs are permanent and must never be reused. Estimates are `TBD` (to be sized with the team at kickoff; no invented numbers).

---

## 1. Feature Summary Table

| Feature ID | Name | PRD Refs | Release | Sprint(s) | Priority | Status |
|---|---|---|---|---|---|---|
| `FTR-000` | Platform Foundation & Infrastructure | `TFR-035`, `TFR-NFR-013`, `TFR-NFR-015`, `TFR-NFR-017` | `REL-001` | `SPR-001` | P0 | `BACKLOG` |
| `FTR-001` | Authentication, Accounts & RBAC | `TFR-001`–`TFR-006`, `TFR-NFR-001` | `REL-001` | `SPR-001` | P0 | `BACKLOG` |
| `FTR-002` | Tutor Onboarding & Profile Lifecycle | `TFR-007`, `TFR-011`, `TFR-033` | `REL-001` | `SPR-002` | P0 | `BACKLOG` |
| `FTR-003` | Tutor Verification & Document Security | `TFR-008`–`TFR-010`, `TFR-NFR-006` | `REL-001` | `SPR-002` | P0 | `BACKLOG` |
| `FTR-004` | Tutor Fee Management & History | `TFR-012`, `TFR-013`, `TFR-BR-003`, `TFR-BR-004` | `REL-001` | `SPR-002` | P0 | `BACKLOG` |
| `FTR-005` | Geospatial Discovery, Map & Filters | `TFR-014`–`TFR-022`, `TFR-NFR-007`, `TFR-NFR-009` | `REL-001` | `SPR-003` | P0 | `BACKLOG` |
| `FTR-006` | Parent Enquiries, Contact & Async Notifications | `TFR-023`–`TFR-026`, `TFR-034`, `TFR-NFR-014` | `REL-001` | `SPR-003` | P0 | `BACKLOG` |
| `FTR-007` | Admin Operations, Taxonomy & Audit Logs | `TFR-029`–`TFR-031`, `TFR-AC-002` | `REL-001` | `SPR-002` | P0 | `BACKLOG` |
| `FTR-008` | Parent Profile, Favourites & Reviews | `TFR-027`, `TFR-028`, `TFR-032` | `REL-001` / `REL-002` *(TBD — Gap G3)* | TBD | P1 | `BACKLOG` |

---

## 2. Detailed First Business Feature — `FTR-001` Authentication, Accounts & RBAC

- **Business Objective:** Allow parents, tutors, and admins to securely create accounts, authenticate, manage sessions, and enforce server-side role/ownership boundaries.
- **PRD Refs:** `TFR-001`, `TFR-002`, `TFR-003`, `TFR-004`, `TFR-005`, `TFR-006`, `TFR-NFR-001`.
- **Dependencies:** `FTR-000` (NestJS skeleton, MongoDB replica set, Redis for rate limiting).
- **Feature Acceptance Criteria:**
  - Normalized unique email/mobile prevents duplicate accounts.
  - Passwords & OTPs are never stored in plaintext or logged.
  - Short-lived access tokens + rotating refresh tokens work end-to-end and are revoked on logout/reset/suspension.
  - All protected endpoints enforce RBAC (`PARENT`, `TUTOR`, `ADMIN`, `SUPER_ADMIN`) server-side.

### Proposed PBIs under `FTR-001`

#### `PBI-005` — User Registration, Login, Logout, Refresh & RBAC Baseline (`SPR-001`)
> **As a** parent, tutor, or admin,  
> **I want** to register, log in, refresh my session, and log out securely,  
> **So that** I can access my role-specific TutorFinder capabilities safely.

**Acceptance Criteria (Given/When/Then):**
- **Given** a new valid email/password and role (`PARENT` or `TUTOR`), **When** I call `POST /api/v1/auth/register`, **Then** a user record is created with a hashed password, no secret/hash is returned, and duplicate normalized email returns `409 Conflict`.
- **Given** valid credentials, **When** I call `POST /api/v1/auth/login`, **Then** I receive a short-lived access token and rotating refresh token (secure cookie strategy per Layer 02).
- **Given** an expired/revoked/reused refresh token, **When** I call `POST /api/v1/auth/refresh`, **Then** `401 Unauthorized` is returned and no session is issued.
- **Given** a logged-out session, **When** I reuse the revoked refresh token, **Then** access is denied.
- **Given** a `PARENT` token, **When** I call an `ADMIN` or `TUTOR`-only endpoint, **Then** `403 Forbidden` is returned.

*(Tasks `TSK-013`–`TSK-016` are defined in [`SPRINT_1_PLAN.md`](SPRINT_1_PLAN.md).)*

#### `PBI-006` — Email/Mobile Verification (OTP), Recovery & Account Deactivation (`SPR-002` candidate)
> **As a** registered user,  
> **I want** to verify my email/mobile, recover a forgotten password, and deactivate my account,  
> **So that** sensitive actions stay protected and I retain control over my account data.

*(To be decomposed into tasks once OTP/email providers and PRD Q4 are confirmed.)*
