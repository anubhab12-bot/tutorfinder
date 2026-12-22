# TutorFinder — Stage 1 PRD (Review Draft / Delta vs. v1.0 Baseline)

**Document status:** Draft for review — **does not overwrite** approved [`docs/01-product/PRD.md`](PRD.md)  
**Product:** TutorFinder (Hyperlocal home-tutor discovery and connection marketplace)  
**Note:** Source prompt ended mid-line at §8.2 item 5 (`5. Map viewport`). Sections beyond that point are marked pending your remaining input. No code was written or modified during this stage.

---

## 1. Product Overview & Boundary

- **Vision:** Trusted, scalable, user-friendly platform connecting parents/guardians and students with independent local tutors — as convenient as modern location-based discovery apps.
- **Tutor independence:** Tutors independently define fees, subjects, classes, education boards, teaching arrangements, service locations, service radius, and availability.
- **Strict boundary (in-person only):** TutorFinder is **NOT** an online teaching platform, LMS, video-conferencing tool, virtual classroom, or online course marketplace.

---

## 2. Target Users (Delta vs. v1.0)

| Role | Capabilities | Delta vs. `PRD.md` v1.0 |
|---|---|---|
| **Parent / Guardian** | Discover nearby tutors, search/filter (class, subject, board, budget, distance, arrangement, availability), compare qualifications/experience, view approximate map locations & fees, send enquiries, opt-in direct phone contact, save favourites, review eligible experiences. | Aligned |
| **Student** | Explore tutors for their academic requirements (qualifications, experience, subjects, classes, boards, fees) via appropriate parent/guardian workflows. Child-related accounts/interactions must obey consent & privacy rules. | **NEW distinct persona** (v1.0 only modeled minimal student requirements under Parent) |
| **Tutor** | Register, create professional profile, **upload profile picture**, add academic/professional qualifications & experience, set subjects/classes/boards, configure fees per subject/class/arrangement, set location & radius, availability, upload verification docs, receive review decisions, publish/pause/reactivate, manage enquiries. | **Added:** explicit profile picture upload & academic vs. professional qualification distinction |
| **Admin** | Review registrations, qualifications & docs; approve/reject/request changes/suspend; manage user accounts, subjects, classes, boards; moderate reviews; investigate reports; monitor activity; view registration & enquiry analytics. | Aligned (note: `SUPER_ADMIN` omitted in Stage 1 prompt — see Conflict C1) |

---

## 3. Authentication & Account Management

- Roles stated in Stage 1 prompt: `PARENT`, `TUTOR`, `ADMIN` *(see Conflict C1 regarding `SUPER_ADMIN`)*.
- Requirements: secure registration, login, logout, password recovery, session management, RBAC, profile management, account status management, auth/authz protections, strict role/resource boundaries.

---

## 4. Tutor Onboarding & Verification

### 4.1 17-Step Onboarding Sequence
1. Account registration → 2. Personal profile → 3. Professional profile → 4. Qualifications → 5. Teaching experience → 6. Subjects → 7. Classes → 8. Education boards → 9. Fee configuration → 10. Teaching arrangement selection → 11. Teaching location → 12. Service radius → 13. Availability → 14. Verification document submission → 15. Administrator review → 16. Approval or change request → 17. Public listing.

### 4.2 Statuses & Discovery Visibility
- Exact statuses (aligned with v1.0): `DRAFT`, `PENDING_VERIFICATION`, `CHANGES_REQUESTED`, `APPROVED`, `REJECTED`, `SUSPENDED`, `PAUSED`.
- Only **`APPROVED` and published** tutors appear in public discovery.
- Verification state transitions must define authorized roles per transition (matrix to be approved).
- Must clearly distinguish **identity/qualification verification** from a **criminal background check** or **teaching-quality guarantee**.
- Maintain verification remarks & full audit history.

---

## 5. Tutor Fee Management

- Tutors independently set fees by **subject**, **class**, and **teaching arrangement** (monthly, per-session, or other justified configurable periods).
- Fee update history + effective dates required.
- Never silently alter agreed tutoring arrangements when public fees change; clearly distinguish **currently advertised fee** vs. **existing agreed fee**.

---

## 6. Teaching Arrangements

Strictly two physical arrangements (tutors may offer either or both):
- **`HOME_VISIT`:** tutor visits student's home.
- **`TUTOR_LOCATION`:** student visits tutor's teaching location.

Must govern search, fee compatibility, distance suitability, service-area eligibility, and profile display.

---

## 7. Nearby Tutor Discovery

- Search inputs: current location (with permission) or manual location, subject, class, education board, budget, distance, teaching arrangement, availability, teaching experience.
- Views: map view, list view, combined map + list view.
- Controls: sort by distance / suitability, filter, paginate; only eligible approved tutors shown.

---

## 8. Advanced Geospatial Engine (Uber/Ola-Inspired Approach)

- **Objective:** Fast, scalable nearby tutor discovery inspired by ride-hailing spatial indexing — **NOT** claiming proprietary Uber/Ola algorithms, and **NOT** real-time vehicle tracking.
- **Capabilities specified so far:**
  1. Radius-based geographical search.
  2. Nearest eligible tutor search.
  3. Geographic cell-based indexing.
  4. **Geohash, H3, or S2** evaluated as spatial partitioning approaches (for Layer 02 ADR).
  5. **Map viewport** *(prompt truncated here — remaining items pending)*.

---

## 9. Conflicts & Decisions Requiring Approval

| ID | Topic | Stage 1 Prompt | Existing Approved `PRD.md` v1.0 | Recommended Action |
|---|---|---|---|---|
| C1 | `SUPER_ADMIN` role | Lists only `PARENT`, `TUTOR`, `ADMIN` | Includes `SUPER_ADMIN` (§2.4) & `TECHNICAL_STACK.md` §5 | Keep `SUPER_ADMIN` in enum (already in `@tutorfinder/contracts`) unless you explicitly want to remove it. |
| C2 | Student persona | Adds `Students` as a distinct user group (§2.2) | Models student info under Parent only | Clarify whether students get **separate login accounts** (requiring verifiable parental consent under India DPDP) or remain **read-only discovery / parent-managed profiles** in `1.0.0`. |
| C3 | Geospatial indexing | Explicitly calls out Geohash / H3 / S2 cell indexing | Uses MongoDB GeoJSON + `2dsphere` index | Keep MongoDB `2dsphere` for MVP `1.0.0`; record H3/Geohash cell partitioning as an ADR option for Redis cache-key bucketing & future scale (`1.1+`). |
| C4 | Profile picture upload | Explicitly required in Tutor onboarding | Only mentions verification docs & compressed images | Add profile-photo upload rules (MIME/size limits, public vs private bucket separation) to Layer 02/Sprint 2. |
| C5 | Truncated prompt | Stopped at `§8.2 item 5. Map viewport` | Full v1.0 already covers §8–§11 | Please paste the remaining text (from `5. Map viewport` onward) if you want those sections captured before approving. |

---

## 10. Next Step

No code was changed. Please reply with:
1. Any remaining text from **§8.2 item 5 onward** (if truncated).
2. Your decisions on **C1–C4** above.
3. Whether to **merge approved deltas into `PRD.md` as v1.1** or keep `PRD.md` v1.0 unchanged.
