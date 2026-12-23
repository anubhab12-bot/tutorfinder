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

## 2. Verified Backend, Data & External Services (Free Tiers Checked 23 Dec 2026)

| Service | Recommended Free Tier | Verified Limit / Catch | Classification |
|---|---|---|---|
| **NestJS API (`apps/api`)** | **Railway** | 30-day trial ($5 credit, no card), then **$1/month credit**; sleeps after 5–10 min idle, wakes on request. | Limited free tier / trial |
| **MongoDB (replica set)** | **MongoDB Atlas Free (M0)** | **$0/mo forever** (no card); 512 MB storage, max 500 conns; paused after 30 days idle. | Free forever |
| **Redis** | **Upstash Redis Free** | **$0/mo forever** (no card); 250 MB data, 500,000 commands/mo, 10 GB bandwidth/mo. | Free forever |
| **RabbitMQ** | **CloudAMQP Little Lemur** | **$0/mo forever** (no card); shared multi-tenant, tight queue/conn limits (dev/pilot only). | Free forever |
| **Google Maps JS SDK** | **Google Maps Platform** | Since Mar 2025: **10,000 free Dynamic Map loads/mo** (global) / **70,000 free in India**; pay-as-you-go after cap ($7/1k global). | Limited free tier |
| **Google Sign-In (OAuth)** | **Google Cloud Console** | **$0** for standard OAuth 2.0 Web Client ID. | Free forever |
| **SMS / OTP (India)** | **Firebase Phone Auth / MSG91 / Fast2SMS** | Commercial India SMS requires **TRAI DLT registration**; SMS is generally paid per message after tiny trial/test quotas. | Trial / Paid |
| **Private Object Storage** | Cloudflare R2 / S3-compatible | Evaluate free quota before enabling live tutor doc uploads. | Pending evaluation |

---

## 3. Custom Domain & DNS Policy
- Using Netlify's provided `*.netlify.app` subdomain costs **$0** with automatic HTTPS/TLS.
- No custom domain has been purchased or configured. Domain registration/renewal costs will be presented for explicit approval before purchasing or changing DNS records.
