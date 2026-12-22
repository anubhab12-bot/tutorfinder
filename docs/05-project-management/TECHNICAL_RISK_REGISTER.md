# TutorFinder — Technical Risk Register

**Date:** 22 December 2026  
**Status:** Active — reviewed at each sprint gate

| Risk ID | Severity | Area | Risk Description | Impact | Mitigation / Action | Owner / Gate |
|---|---|---|---|---|---|---|
| `RSK-001` | High | Privacy / Location | Insufficient fuzzing of tutor home coordinates or student location leaks exact addresses (`TFR-BR-007`). | Legal/safety breach, user distrust. | Define quantitative offset/precision rule (PRD Q1); never include raw home coords in public DTOs, events, or logs; add automated leak tests. | Layer 02 / `SPR-003` |
| `RSK-002` | High | Compliance / Child Safety | India DPDP compliance for parent/child data, consent, and tutor ID documents. | Legal exposure before public launch. | Minimize child data; enforce private signed URLs for ID docs; complete legal review prior to production release. | Pre-`REL-001` |
| `RSK-003` | High | Cost / External Providers | Maps (Google Maps), SMS/OTP, private storage, and always-on infra (MongoDB RS, Redis, RabbitMQ) can incur recurring costs. | Budget overrun; blocked free-tier deployment. | Verify official free tiers before selecting providers; evaluate Mappls / OSM+Leaflet; create `FREE_TIER_POLICY.md` in Layer 02/04. | Layer 02 & 04 |
| `RSK-004` | High | Hosting Split | Cloudflare Pages hosts only static/frontend assets (`tutorfinder*.pages.dev`), **not** NestJS API, MongoDB RS, Redis, or RabbitMQ. | Incomplete deployment plan. | Explicitly document backend, worker, DB, cache, and queue hosting targets + CORS/TLS in Layer 02/04. | Layer 02 & 04 |
| `RSK-005` | Medium | Infrastructure Complexity | MongoDB **replica set** is required for multi-document ACID transactions (transactional outbox). | Outbox pattern breaks on standalone MongoDB. | Configure replica set in `docker-compose.yml` (Sprint 1) and use replica-set-capable managed MongoDB (e.g., Atlas) in prod. | `SPR-001` |
| `RSK-006` | Medium | Runtime Compatibility | Local Node.js is `v24.19.0`; some Angular/NestJS/native packages may expect Node 22 LTS. | Build/dependency issues. | Verify compatibility before scaffolding; pin `.nvmrc` and `package.json#engines`. | `SPR-001` |
| `RSK-007` | Medium | Scope Ambiguity | Favourites/Reviews appear in both MVP (§4.7) and Later (§9); `bookings` optional; OTP/email gating & ranking math unspecified. | Rework or scope creep. | Lock PRD Q2–Q9 decisions before starting `SPR-002` / `SPR-003`. | Pre-`SPR-002` |
| `RSK-008` | Medium | Abuse / Spam | Public enquiry & direct-contact endpoints could be abused without verification and rate limits. | Tutor churn, spam complaints. | Enforce verified contact gating, Redis rate limits, and optional opt-in phone release. | `SPR-003` |
| `RSK-009` | Low | External Tracking | `gh` CLI not installed; GitHub Projects sync is manual right now. | Drift between local register and GitHub board. | Maintain local Markdown register in `docs/05-project-management/`; install/auth `gh` when ready to sync. | `SPR-001` |
| `RSK-010` | Low | SEO vs SPA | Pure SPA on Cloudflare Pages may not fully satisfy crawlable SEO goals (`TFR-NFR-018`). | Lower organic discovery. | Confirm SPA vs Angular prerender/SSR (PRD Q10) before finalizing frontend build config. | Layer 02 / `SPR-001` |
