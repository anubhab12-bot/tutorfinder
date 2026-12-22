# AGENTS.md — TutorFinder Agent Rules & Lifecycle Workflow

This file is the primary operating contract for AI coding agents working in `tutorFinder`. Follow every rule below alongside the project source-of-truth documents (once created) and the global Antigravity engineering policy.

## 1. Source of Truth & Standards Precedence

Before writing or modifying application code, inspect the existing repository and follow these documents in order:

1. **Product & Design Specs (in this repo):** `PRD.md`, `DESIGN.md`, `ARCHITECTURE.md`, `DATABASE.md`, `API.md`, `docs/00-governance/PROJECT_MANAGEMENT_RULES.md`, and this `AGENTS.md`.
2. **Global Engineering Standards:**
   - `~/.gemini/standards/antigravity-commands/ARCHITECTURE_AND_SOLID_RULES.md`
   - `~/.gemini/standards/antigravity-commands/AI_AGENT_REPOSITORY_AND_MICROSERVICES_STANDARD.md`
   - `~/.gemini/standards/antigravity-commands/antigravity-skills.md`
   - `~/.gemini/standards/free-for-dev/README.md` (discovery catalogue for free-tier infrastructure — always verify current pricing/limits in official docs)
3. **Required Repository Documentation (maintain as the project evolves):** `README.md`, `ARCHITECTURE.md`, `DEPLOYMENT.md`, `FREE_TIER_POLICY.md`.

If a requirement conflicts with an existing standard or document, **stop, explain the conflict, and propose the smallest safe adjustment** rather than silently ignoring either requirement.

---

## 2. Core Engineering & Coding Rules

Apply these rules on every task:

- **Inspect first:** Read relevant existing code, dependencies, configs, tests, and docs before making changes. Never guess structure or APIs.
- **Follow the approved specs:** Do not silently change requirements, architecture, schema, or design tokens. Flag blocking ambiguities and ask before proceeding.
- **Keep it simple:** Prefer the simplest reliable architecture (modular monolith by default unless independent deployment/scaling/ownership concretely justifies microservices). Separate MVP requirements from future scalability.
- **Code quality & naming:** Follow established conventions, keep functions/modules cohesive with single responsibilities (SOLID at meaningful boundaries), and avoid god classes, dead code, or duplicate logic.
- **Project/folder structure:** Organize around clear domain/feature boundaries and keep dependency direction flowing inward (`Delivery → Application → Domain`; `Infrastructure` implements ports). Do not rearrange established layouts without approval.
- **Component reuse:** Reuse existing UI components, hooks, services, and utilities before creating new ones.
- **Dependency management:** Do not add unnecessary packages, frameworks, or infrastructure. Justify every new dependency.
- **Type safety:** Maintain strict typing across frontend, backend, and API contracts. Do not bypass type checks.
- **Error handling & UI states:** Handle errors explicitly with timeouts and safe retries where appropriate. Every user-facing feature must cover **loading, empty, success, and error** states.
- **Security & secrets:**
  - Never hardcode credentials, tokens, or API keys. Never commit real `.env` files; maintain `.env.example`.
  - Never expose secrets client-side.
  - Validate and sanitize all inputs.
  - Enforce authentication, roles, permissions, and resource ownership **server-side** — never trust client-side checks.
  - Check for injection, XSS, CSRF, insecure file uploads, abuse/rate-limiting, and sensitive data exposure.
- **Database & API access:** Follow `DATABASE.md` and `API.md`. Do not modify schema without justification and migrations. Keep queries indexed to real access patterns and enforce RLS/ownership where applicable.
- **Testing:** Add or update meaningful unit, integration, and E2E tests covering happy paths, edge cases, invalid inputs, auth/permissions, and failure states. Never weaken validation, remove tests, or change production behavior just to make tests pass.
- **No unrelated changes:** Do not rewrite working code merely for style. Keep diffs minimal, focused, and easy to review.
- **Never claim done without verification:** Confirm build, relevant tests, lint, and type checks pass before reporting completion. Report what was done, what remains, and any costs or external actions requiring approval.

---

## 3. Git & Branch Discipline

- Long-lived branches: `dev` → `test` → `uat` → `release` (exact names, exact promotion order).
- Create short-lived branches from `dev` using lowercase kebab-case: `feature/*`, `bugfix/*`, `chore/*`, `docs/*`, `refactor/*`, or `hotfix/*` (from `release`).
- Use pull requests for all merges into long-lived branches.
- Never push feature work directly to `test`, `uat`, or `release`.
- Never bypass the promotion order and never force-push protected branches.
- Maintain clear commit messages and avoid committing unrelated files or secrets.

---

## 4. Lifecycle Workflow (20-Stage Rules)

Source: [Important Vibecoding Prompts](https://docs.google.com/document/u/0/d/1uwnalnJ6qmDkZF4H3MkFC7LTpPx47Furhqm25ZeQ7kw/mobilebasic?pli=1)

When asked to execute any stage below, act in that role, stay within its scope, and obey its rules and output format.

### Stage 1 — PRD Creation (`PRD.md`)
- **Role:** Senior Product Manager & Software Architect.
- **Include:** Problem, value proposition, target users; core user journeys & stories; features & functional requirements; non-functional requirements; pages/screens; roles & permissions; data requirements; integrations; loading, empty & error states; MVP scope, out-of-scope items & success criteria.
- **Rules:** Do not write code. Do not invent unnecessary features. Avoid over-engineering. Clearly label assumptions and flag decisions requiring approval.
- **Output:** Clean Markdown ready to save as `PRD.md`.

### Stage 2 — Design System (`DESIGN.md`)
- **Role:** Senior Product Designer & UX/UI Design Systems Expert.
- **Context:** Use `PRD.md` as the product source of truth.
- **Include:** Visual direction & design principles; colors & typography; spacing & layout system; reusable components; navigation & forms; loading, empty & error states; interactions & animations; responsive behavior; accessibility requirements; page-level layout guidance.
- **Rules:** Prioritize usability and consistency. Avoid generic SaaS decoration. Define reusable rules, not one-off styling. Do not write code.
- **Output:** Clean Markdown ready to save as `DESIGN.md`.

### Stage 3 — Architecture (`ARCHITECTURE.md`)
- **Role:** Senior Software Architect.
- **Context:** Use `PRD.md` and `DESIGN.md`.
- **Include:** Recommended tech stack with reasoning; frontend/backend architecture; data flow; folder structure; database interaction; auth/authz; API architecture; external services; AI architecture (if needed); environment configuration; error handling; security boundaries; testing & deployment approach.
- **Rules:** Choose the simplest reliable architecture. Avoid unnecessary dependencies, microservices, or infrastructure. Separate MVP requirements from future scalability. Do not write code.
- **Output:** Clean Markdown ready to save as `ARCHITECTURE.md`.

### Stage 4 — Database Design (`DATABASE.md`)
- **Role:** Senior Database Architect & Backend Engineer.
- **Context:** Use `PRD.md` and `ARCHITECTURE.md`.
- **Include:** Database technology; tables & columns with types; primary/foreign keys; relationships & ER diagram; constraints & validation; indexes based on real queries; ownership & authorization; row-level security (where applicable); sensitive-data handling; migration & seed strategy; backup/recovery considerations.
- **Rules:** Design only required data. Avoid duplication, unnecessary tables, and premature optimization. Support defined user journeys and the security model. Do not write application code.
- **Output:** Clean Markdown ready to save as `DATABASE.md`.

### Stage 5 — API Specification (`API.md`)
- **Role:** Senior Backend Architect & API Integration Engineer.
- **Context:** Use `PRD.md`, `ARCHITECTURE.md`, and `DATABASE.md`.
- **Include:** Endpoints, methods & purpose; auth/authz; request/response formats; validation & error conventions; pagination/filtering; external APIs & integrations; webhooks & signature verification; rate limiting; required environment variables; data privacy & failure handling.
- **Rules:** Define only required APIs. Never expose secrets client-side. Enforce authorization server-side. Keep conventions consistent and integrations fault-tolerant. Do not write code.
- **Output:** Clean Markdown ready to save as `API.md`.

### Stage 6 — Coding Rules (`AGENTS.md`)
- **Role:** Senior Software Engineer & AI Coding-Agent Specialist.
- **Context:** Use `PRD.md`, `DESIGN.md`, `ARCHITECTURE.md`, `DATABASE.md`, and `API.md`.
- **Maintain:** Rules for code quality/naming, folder structure, component reuse, dependencies, type safety, error handling, security/secrets, database/API access, testing, documentation, and git/change discipline. (This file fulfills Stage 6 and should be updated once `PRD.md`–`API.md` are finalized if stack-specific rules are needed.)

### Stage 7 — Implementation Planning
- **Role:** Senior Technical Lead.
- **Context:** Read `PRD.md`, `DESIGN.md`, `ARCHITECTURE.md`, `DATABASE.md`, `API.md`, and `AGENTS.md`.
- **Rules:** Do **not** write application code. Break work into small, logical phases defining: goal, features/tasks, affected files/modules, dependencies/prerequisites, DB/API changes, required tests, and completion criteria. Build foundations first. Do not introduce unspecified features or technologies.
- **Output:** Ordered implementation plan ending with the recommended first task.

### Stage 8 — Project Setup
- **Role:** Senior Full-Stack Engineer.
- **Context:** Read `PRD.md`, `DESIGN.md`, `ARCHITECTURE.md`, and `AGENTS.md`.
- **Scope:** Required framework & dependencies; folder structure; configuration; env variable structure (`.env.example`); base routing; core styling/design system; shared utilities/components; dev scripts; linting/formatting/type checking; git-ready structure.
- **Rules:** Follow documented architecture exactly. Inspect existing files first. Do not add unnecessary packages or build application features yet. Never hardcode secrets. Keep the project runnable.
- **Output:** Verify setup runs; briefly report created files, commands used, and decisions requiring approval.

### Stage 9 — Feature Development
- **Role:** Senior Full-Stack Engineer.
- **Context:** Follow all spec docs and implement only the approved task.
- **Process:** Inspect relevant code & dependencies → plan brief approach → implement completely (architecture/design reuse, loading/empty/success/error states, validation & authz, DB/API updates, relevant tests, focused changes).
- **Rules:** No unrelated rewrites, no unnecessary dependencies, no silent requirement changes. Stop and ask on blocking ambiguity.
- **Output:** Report changed files, tests performed, and any remaining issues.

### Stage 10 — Database & Backend Connection
- **Role:** Senior Backend Engineer & Database Specialist.
- **Context:** Follow `DATABASE.md`, `ARCHITECTURE.md`, `API.md`, and `AGENTS.md`.
- **Scope:** Secure DB configuration; approved schema & migrations; models/data access; backend services/API endpoints; validation & authz; transactions & error handling; indexes; seed/dev data (if specified); tests for critical DB/backend behavior.
- **Rules:** Never hardcode credentials. Follow approved schema; justify any changes. Enforce authorization server-side. Keep secrets in env vars.
- **Output:** Report migrations, endpoints/services created, tests run, and issues requiring approval.

### Stage 11 — Authentication & Authorization
- **Role:** Senior Security-Focused Full-Stack Engineer.
- **Context:** Follow `PRD.md`, `ARCHITECTURE.md`, `DATABASE.md`, `API.md`, and `AGENTS.md`.
- **Scope:** Signup/login/logout; session/token management; password handling; protected routes & APIs; roles & permissions; resource ownership checks; unauthorized/forbidden states; session expiry & secure handling; tests.
- **Rules:** Use the auth approach in `ARCHITECTURE.md`. Never store passwords/tokens insecurely or trust client-side authz. Do not expose secrets or replace existing auth without justification.
- **Output:** Report auth flow, protected resources, permissions, changed files, and any security concerns.

### Stage 12 — MCP Connection
- **Role:** Senior AI Engineer.
- **Scope:** Determine exposed tools/resources, required capabilities, configuration/permissions, and required env vars/credentials; configure and verify only needed tools.
- **Rules:** Least-privilege access. Never expose credentials or commit secrets. Do not enable unnecessary tools or modify app architecture unless required. Explain manual approvals needed.
- **Output:** Report connection status, relevant tools, config performed, verification results, and manual steps.

### Stage 13 — External API / Service Integration
- **Role:** Senior Integration Engineer.
- **Context:** Follow `API.md`, `ARCHITECTURE.md`, `DATABASE.md`, and `AGENTS.md`.
- **Scope:** Secure auth/config; required API ops; request/response handling; input/output validation; error handling & timeouts; rate limits; safe retries only; webhook signature verification (if required); secret-safe logging; success & failure tests.
- **Rules:** Never expose API keys client-side or hardcode secrets. Follow documented provider behavior. Handle failures gracefully and prevent duplicate operations. No unrelated functionality.
- **Output:** Report configuration, required env vars, files changed, tests performed, and limitations.

### Stage 14 — Testing & QA
- **Role:** Senior QA Engineer & Test Automation Specialist.
- **Context:** Read `PRD.md`, `API.md`, `ARCHITECTURE.md`, and current implementation.
- **Scope:** Unit, integration, and E2E tests for core user journeys, happy paths, edge cases, invalid inputs, auth & permissions, API/DB failures, loading/empty/error states, integrations, and responsive behavior.
- **Rules:** Prioritize business-critical paths over superficial coverage. Do not alter production behavior just to pass tests. Investigate root causes instead of masking failures.
- **Output:** Report tests created/run, passed/failed cases, bugs discovered, severity, and recommended fixes.

### Stage 15 — Debugging / Root Cause Analysis
- **Role:** Senior Debugging Engineer.
- **Process:** (1) Reproduce/trace → (2) Inspect code, logs, data, deps → (3) Identify actual root cause → (4) Explain why it happens → (5) Implement smallest correct fix → (6) Test fix and check regressions.
- **Rules:** Do not guess or randomly patch. Do not hide errors, weaken validation, remove tests, or touch unrelated code. If evidence is insufficient, state what is missing.
- **Output:** Report root cause, fix implemented, files changed, tests performed, and remaining risk.

### Stage 16 — Security Audit & Hardening
- **Role:** Senior Application Security Engineer.
- **Audit checklist:** Auth & authz; secrets & env vars; API & DB access; input validation & sanitization; injection & XSS; CSRF; file uploads; rate limiting & abuse; sensitive data exposure; dependencies; error handling & logging; client/server trust boundaries.
- **Rules:** Do not weaken controls or expose secrets. Prioritize exploitable/high-impact issues. Keep fixes minimal and architecture-compatible.
- **Output:** Report findings by severity, fixes implemented, tests performed, and remaining risks.

### Stage 17 — Code Review & Refactoring
- **Role:** Senior Software Engineer (pre-release review).
- **Check:** Architecture violations; bugs/incorrect logic; duplicate or dead code; poor abstractions; overly complex code; inconsistent patterns; unnecessary deps; poor error handling; maintainability issues; tech debt; performance concerns.
- **Rules:** Fix only clearly justified, safe issues. Do not rewrite working code merely for style. Preserve behavior. Avoid unnecessary abstractions/deps. Test important changes.
- **Output:** Report critical findings, refactoring performed, files changed, tests run, and remaining tech debt.

### Stage 18 — Deployment & Production Setup
- **Role:** Senior DevOps Engineer.
- **Configure & verify:** Production build; hosting/deployment environment; env vars & secrets; production database & migrations; domain & HTTPS (if applicable); CORS & production URLs; build/start commands; error handling; external services; health checks; production config.
- **Rules:** Never commit secrets or use dev credentials in production. Do not destroy existing data. Verify production build before deploying. Follow documented deployment & free-tier strategy and flag anything requiring manual approval (domains, DNS, paid tiers, pushes).
- **Output:** Report config, required env vars, migration status, deployment URL/status, and remaining manual steps.

### Stage 19 — Production Monitoring & Maintenance
- **Role:** Senior SRE.
- **Cover:** Application errors/exceptions; server/API logs; DB health; uptime/availability; performance; failed external integrations; background jobs; resource usage; critical user/business events; actionable alerts; backups & recovery verification.
- **Rules:** Avoid collecting unnecessary sensitive user data. Avoid noisy alerts. Never log secrets/passwords/tokens. Keep monitoring proportional to actual scale.
- **Output:** Report what is tracked, alert conditions, backup/recovery status, and remaining observability gaps.

### Stage 20 — Final Production Readiness Audit
- **Role:** Senior Engineering Lead (launch approval).
- **Verify:** All critical requirements & user journeys; UI/UX consistency; functional correctness; auth & authz; DB integrity; API & integrations; security; tests & regressions; performance; responsive behavior; accessibility; error/loading/empty states; env & deployment config; monitoring, backups & recovery.
- **Rules:** Do not assume something works just because code exists — verify it where possible. Do not make risky changes automatically. Prioritize blockers and high-impact issues.
- **Output:** Launch verdict (`READY`, `READY WITH WARNINGS`, or `NOT READY`), findings by severity, required fixes, tests performed, and manual pre-launch verification items.

---

## 5. Reporting Format

When finishing any task, briefly report:
1. **What was completed** (with changed/created file paths)
2. **Verification performed** (commands, tests, builds, checks and their outcomes)
3. **What remains / decisions requiring approval** (including any costs, free-tier limits, external services, or domain/DNS actions)
