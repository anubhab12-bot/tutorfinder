# TutorFinder — Layer 03 Design System & Mockup Inventory

**Source:** `docs/03-design/mockups/` (11 static HTML/CSS/MD files, extracted unmodified)  
**Status:** Ingested — reference design tokens for Angular implementation (static HTML is **not** production Angular code)

---

## 1. Visual Tokens (Extracted from `mockups/styles.css`)

| Token | Value | Role |
|---|---|---|
| `--purple` | `#5848e8` | Primary brand / CTA accent |
| `--purple2` | `#7669f1` | Secondary indigo accent |
| `--soft` | `#f0efff` | Active pill / subtle tinted surface |
| `--ink` | `#17192d` | Primary typography & footer background |
| `--muted` | `#74788d` | Secondary/muted text |
| `--bg` | `#f7f8fc` | Page background |
| `--white` | `#fff` | Card & topbar surface |
| `--line` | `#e9eaf2` | Subtle borders & dividers |
| `--green` | `#15966b` | Verified / approved status accent |
| `--amber` | `#e49b32` | Rating star / warning accent |
| `--shadow` | `0 14px 38px rgba(27,25,70,.07)` | Elevated card shadow |

- **Typography:** Headings `Plus Jakarta Sans` (500–800, tight tracking `-0.035em`); body `DM Sans` (400–700, base `14px`).
- **Layout:** Max container width `1240px`, sticky topbar `76px`, border-radius `11px`–`26px`, desktop breakpoint `850px`.

## 2. Supplied Mockup Screens Mapped to PRD Routes

| Mockup File | Target Angular Route | Role | Key PRD Refs |
|---|---|---|---|
| `index.html` | `/` | Public | `TFR-014`, `TFR-020` |
| `find-tutors.html` | `/find-tutors` | Public / Parent | `TFR-014`–`TFR-022`, `TFR-NFR-019` |
| `tutor-profile.html` | `/tutor/:id` | Public / Parent | `TFR-007`, `TFR-009`, `TFR-012`, `TFR-023`, `TFR-026` |
| `login.html` | `/login` | Public | `TFR-002` |
| `register.html` | `/register` | Public | `TFR-001`, `TFR-002`, `TFR-004` |
| `tutor-onboarding.html` | `/tutor/onboarding` | Tutor | `TFR-007`, `TFR-008`, `TFR-011`, `TFR-012`, `TFR-033` |
| `tutor-dashboard.html` | `/tutor/dashboard` | Tutor | `TFR-011`, `TFR-024`, `TFR-033` |
| `parent-dashboard.html` | `/parent/dashboard` | Parent | `TFR-023`, `TFR-027`, `TFR-032` |
| `admin-dashboard.html` | `/admin` | Admin / Super Admin | `TFR-029`, `TFR-030`, `TFR-031` |

## 3. Gaps to Build in Angular (Not Present in Static Mockups)

- Dedicated `/tutor/fees` and `/parent/enquiries` views (per PRD §6.7).
- Live map provider integration + **Search this area** control + mobile map/list toggle.
- Loading skeletons, empty states, offline/error states, and inline Reactive Form validation states.
- Explicit verification-badge meaning tooltip (`TFR-BR-005`).
- Keyboard focus indicators, ARIA labels, and WCAG 2.2 AA contrast audit (check `--muted: #74788d` on `#f7f8fc`).
