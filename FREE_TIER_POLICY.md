# TutorFinder — Free-Tier Infrastructure Policy

**Last verified:** 22 December 2026  
**Rule:** Always verify current pricing & quotas in official provider docs before provisioning. Never assume a catalogue entry is free forever.

---

## 1. Verified Frontend Hosting — Netlify Free Plan

| Metric | Free Plan Limit / Cost | Classification |
|---|---|---|
| Monthly cost | **$0/month** (no credit card required) | Free forever (credit-capped) |
| Credit pool | **300 credits / month** | Hard cap |
| Overages / spend risk | **No overages / no auto-charge** — sites automatically pause if 300 credits are exhausted until reset | Safe against surprise bills |
| Production deploys (`release`) | **15 credits each** (build duration not separately capped) | Paid from credit pool |
| Branch deploys (`dev`/`test`/`uat`), deploy previews, failed deploys, rollbacks | **0 credits** | Free |
| Bandwidth | **20 credits / GB** (~15 GB/month if spent solely on bandwidth) | Paid from credit pool |
| Web requests | **2 credits / 10,000 requests** | Paid from credit pool |
| Compute (Serverless Functions) | **10 credits / GB-hour** *(not used — backend stays off Netlify)* | Avoided |

### Credit-Saving Strategy for TutorFinder
- Use **branch deploys** (`dev`, `test`, `uat`) inside **one** Netlify site instead of 4 separate sites so non-prod deployments cost **0 credits**.
- Promote to `release` (production) intentionally (each production deploy costs 15 credits).
- Keep static bundles small (Angular production budgets enforced in `angular.json`) and set immutable cache headers to minimize bandwidth.

---

## 2. Backend, Data & External Services (Evaluation Pending)

| Service | Requirement | Status |
|---|---|---|
| NestJS API (`apps/api`) | Always-on Node/Docker runtime | Provider to be selected & verified |
| MongoDB (replica set) | Required for GeoJSON `2dsphere` + outbox ACID transactions | Evaluate MongoDB Atlas M0 free tier vs self-hosted Docker |
| Redis | Cache + rate-limit counters | Evaluate Upstash free tier vs self-hosted Docker |
| RabbitMQ | Durable topic exchanges + DLX | Evaluate CloudAMQP Little Lemur free tier vs self-hosted Docker |
| Private Object Storage | Tutor verification documents | Evaluate Cloudflare R2 free tier vs S3 |
| Maps | `MapsProvider` adapter | Evaluate Mappls / OpenStreetMap + Leaflet vs Google Maps quotas |
| SMS / OTP & Email | Account verification & notifications | Verify free-tier trial/quotas (SMS in India usually paid per message) |

---

## 3. Custom Domain & DNS Policy
- Using Netlify's provided `*.netlify.app` subdomain costs **$0** with automatic HTTPS/TLS.
- No custom domain has been purchased or configured. Domain registration/renewal costs will be presented for explicit approval before purchasing or changing DNS records.
