# TutorFinder

Hyperlocal home-tutor discovery and connection marketplace (India pilot).  
**Not** an online teaching platform, live-video classroom, or LMS.

## Repository Structure

```text
tutorfinder/
├── apps/
│   ├── api/                 # NestJS modular monolith (/api/v1, Swagger, Pino, health)
│   └── web/                 # Angular 19 standalone SPA (Signals, lazy routes, design system)
├── packages/
│   └── contracts/           # Shared TypeScript enums, API/event envelopes, health types
├── infrastructure/
│   └── docker/              # Production Dockerfiles for API & Web
├── docs/                    # Governance, PRD, Architecture, Design, PM docs
├── .github/workflows/       # CI pipeline
├── docker-compose.yml       # Local MongoDB RS (rs0), Redis, RabbitMQ
├── netlify.toml             # Netlify frontend build & branch-context config
└── .env.example             # Environment variable template (no real secrets)
```

## Quick Start (Local Development)

### Prerequisites
- Node.js **>= 22** (LTS recommended) and npm >= 10
- Docker Desktop (for MongoDB replica set, Redis, RabbitMQ)

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment
```bash
cp .env.example .env
```

### 3. Start local infrastructure
```bash
npm run infra:up
```
- MongoDB replica set (`rs0`): `localhost:27017`
- Redis: `localhost:6379`
- RabbitMQ: `localhost:5672` (Management UI: `http://localhost:15672`)

### 4. Run API and Web
```bash
npm run build:contracts
npm run dev:api    # http://localhost:3000/api/v1 (Swagger: /api/docs)
npm run dev:web    # http://localhost:4200
```

### Health Checks
- Liveness: `GET http://localhost:3000/api/v1/health/live`
- Readiness: `GET http://localhost:3000/api/v1/health/ready`

## Commands

| Command | Action |
|---|---|
| `npm run build` | Build contracts, API, and Web |
| `npm run lint` | TypeScript strict type check (API & Web) |
| `npm run test` | Run unit tests (API & Web) |
| `npm run infra:up` / `infra:down` | Start / stop local Docker services |

## Branching Model

`feature/*` → `dev` → `test` → `uat` → `release` (PR-only promotion, no force-push).

## Key Documentation
- [AGENTS.md](AGENTS.md)
- [ARCHITECTURE.md](ARCHITECTURE.md)
- [DEPLOYMENT.md](DEPLOYMENT.md)
- [FREE_TIER_POLICY.md](FREE_TIER_POLICY.md)
- [Documentation Index](docs/00-governance/DOCUMENTATION_INDEX.md)
