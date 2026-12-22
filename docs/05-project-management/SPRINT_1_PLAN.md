# TutorFinder — Sprint 1 Plan (`SPR-001` — Foundation)

**Sprint ID:** `SPR-001`  
**Sprint Number:** 1  
**Release:** `REL-001` (`1.0.0`)  
**Status:** `PLANNED` (awaiting approval — **no coding started**)  
**Proposed Dates:** TBD upon approval (recommended 2-week time-box)

---

## 1. Sprint Goal

Establish a secure, reproducible, CI-verified development foundation for TutorFinder (monorepo/apps, Git branch model, local Docker infrastructure with MongoDB replica set, Redis, RabbitMQ, NestJS modular monolith skeleton, Angular standalone shell, Pino logging, health endpoints, and baseline authentication) so feature sprints can build safely without rework.

---

## 2. Assigned PBIs

| PBI ID | Feature | Title | Priority | Est. | Status |
|---|---|---|---|---|---|
| `PBI-001` | `FTR-000` (Platform) | Repository, Git Branch Model (`dev`/`test`/`uat`/`release`), `.gitignore`, `.env.example` & CI Baseline | P0 | TBD | `NEW` |
| `PBI-002` | `FTR-000` (Platform) | Local Docker Compose Infrastructure (MongoDB Replica Set, Redis, RabbitMQ) | P0 | TBD | `NEW` |
| `PBI-003` | `FTR-000` (Platform) | NestJS Modular Monolith Skeleton, Pino Logging, Validation, Error Envelope, Swagger & Health Endpoints | P0 | TBD | `NEW` |
| `PBI-004` | `FTR-000` (Platform) | Angular Standalone App Shell, Design Tokens, Routing, Loading/Error Shells | P0 | TBD | `NEW` |
| `PBI-005` | `FTR-001` (Auth) | User Registration, Login, Logout, Token Refresh & RBAC Guard Baseline | P0 | TBD | `NEW` |

---

## 3. Detailed Tasks for First Feature / Foundation PBIs

### `PBI-001` — Repo, Branching & CI Baseline
- `TSK-001` (`DevOps`): Initialize `git init -b dev`, configure remote `https://github.com/anubhab12-bot/tutorfinder.git`, create `dev`, `test`, `uat`, `release` branches, push baseline docs.
- `TSK-002` (`Infrastructure`): Add root `.gitignore`, `.env.example` (no secrets), and editor/lint/format config.
- `TSK-003` (`DevOps`): Add GitHub Actions CI workflow (lint, type check, unit tests, build check on PRs to `dev`/`test`/`uat`/`release`).

### `PBI-002` — Local Docker Compose Infrastructure
- `TSK-004` (`Infrastructure`): Create `docker-compose.yml` for MongoDB single-node **replica set** (required for transactional outbox), Redis, and RabbitMQ (with management UI).
- `TSK-005` (`Documentation`): Document local startup, health verification, and teardown in `README.md`.

### `PBI-003` — NestJS Modular Monolith Foundation
- `TSK-006` (`Backend Development`): Scaffold NestJS API with strict TypeScript, `/api/v1` prefix, DTO `ValidationPipe`, global exception filter, consistent error envelope, CORS allowlist, security headers.
- `TSK-007` (`Backend Development`): Configure Pino structured JSON logging with correlation IDs and PII/secret redaction.
- `TSK-008` (`Backend Development`): Implement `HealthModule` (`/health/live`, `/health/ready` checking MongoDB, Redis, RabbitMQ) and OpenAPI/Swagger docs.
- `TSK-009` (`Integration Testing`): Add Supertest tests for `/health/live`, `/health/ready`, error envelope, and validation failures.

### `PBI-004` — Angular Standalone App Shell
- `TSK-010` (`Frontend Development`): Scaffold Angular standalone app with TypeScript strict mode, lazy-loaded route placeholders matching PRD §6.7, Signals, and Reactive Forms ready.
- `TSK-011` (`Frontend Development`): Set up custom design-system tokens (aligned with approved Layer 03 mockups) and shared loading/empty/error state components.
- `TSK-012` (`Unit Testing`): Add baseline Angular unit tests for app shell & routing guards.

### `PBI-005` — Authentication & RBAC Baseline (`FTR-001`)
- `TSK-013` (`Database Development`): Create `users` Mongoose schema with normalized unique email/mobile indexes (`TFR-004`).
- `TSK-014` (`Backend Development`): Implement `AuthModule` register, login, logout, token refresh, Argon2id/bcrypt password hashing, short-lived access + rotating refresh tokens (`TFR-001`, `TFR-002`, `TFR-006`, `TFR-NFR-001`).
- `TSK-015` (`Security`): Implement RBAC guards (`PARENT`, `TUTOR`, `ADMIN`, `SUPER_ADMIN`) and auth endpoint rate limiting.
- `TSK-016` (`Integration Testing`): Add Jest + Supertest auth tests covering duplicate accounts, invalid credentials, token rotation, logout revocation, and unauthorized access.

---

## 4. Prerequisites / Blockers Before Kickoff

1. User approval of Layer 01 (`PRD_ANALYSIS.md`) and ingestion/approval of Layer 02 (`TECHNICAL_STACK.md`) & Layer 03 (UI/UX mockups).
2. Confirm Node.js version (`v24.19.0` installed vs pinning `22 LTS`).
3. Confirm Docker Desktop daemon is running locally for `TSK-004`.
4. Confirm estimates (story points / hours) during sprint kickoff.

## 5. Sprint Exit Criteria

- `dev`, `test`, `uat`, `release` branches exist on GitHub with CI passing on `dev`.
- Docker Compose brings up healthy MongoDB replica set, Redis, and RabbitMQ.
- NestJS `/health/live` & `/health/ready` and Swagger respond cleanly.
- Angular shell builds and routes cleanly with zero console/type errors.
- Auth register/login/refresh/logout + RBAC tests pass with zero plaintext passwords/secrets.
- Sprint review and retrospective documented.
