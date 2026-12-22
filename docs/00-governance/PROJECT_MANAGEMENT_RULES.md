# TutorFinder — Agile Project Management & Work Tracking Rules

**Status:** Active Governance Policy  
**Effective:** 22 December 2026  
**Scope:** Applies to all TutorFinder planning, backlog creation, sprint execution, implementation, testing, PRs, and releases.

---

## 1. Hierarchy (Single Source of Truth)

Every development activity must be traceable from the product roadmap down to an individual engineering task without duplicating records:

```text
PRODUCT
  └── RELEASE (REL-xxx)
        └── SPRINT (SPR-xxx)
              └── FEATURE (FTR-xxx)
                    └── PRODUCT BACKLOG ITEM / PBI (PBI-xxx)
                          └── TASK (TSK-xxx)
```

---

## 2. Entity Definitions & Required Fields

### 2.1 Release (`REL-xxx`)
- Unique Release ID (e.g., `REL-001`)
- Semantic version (e.g., `1.0.0`)
- Release objective
- Scope
- Planned start and end dates
- Associated sprints
- Release acceptance criteria
- Deployment status
- Release notes

A release may contain multiple sprints.

### 2.2 Sprint (`SPR-xxx`)
- Unique Sprint ID (e.g., `SPR-001 — Foundation`, `SPR-002 — Tutor Marketplace`, `SPR-003 — Parent Discovery`)
- Sprint number
- Release reference
- Sprint objective (clearly defined goal)
- Start date and end date
- Sprint backlog & assigned PBIs
- Dependencies
- Sprint review
- Sprint retrospective

**Rule:** Never automatically move incomplete PBIs into another sprint without updating their assignment and recording the reason.

### 2.3 Feature (`FTR-xxx`)
Represents a meaningful business capability (e.g., `FTR-001 Authentication`, `FTR-002 Tutor Onboarding`, `FTR-003 Tutor Verification`, `FTR-004 Tutor Fee Management`, `FTR-005 Geospatial Discovery`, `FTR-006 Parent Enquiries`). Features may span multiple sprints.

Required fields:
- Feature ID & Feature name
- Business objective & description
- Product requirement references (`TFR-*`)
- Release & sprint associations
- Priority & dependencies
- Acceptance criteria
- Associated PBIs
- Progress status

### 2.4 Product Backlog Item / PBI (`PBI-xxx`)
Every feature must contain one or more PBIs.

Required fields:
- Unique PBI ID & parent Feature ID
- Title & user story:
  ```text
  As a [user role],
  I want [capability],
  So that [business value].
  ```
- Business value & priority
- Acceptance criteria (measurable, testable; prefer Given/When/Then scenarios)
- Dependencies & estimate
- Sprint assignment
- Status & associated tasks

**Rule:** A PBI must be sufficiently understood and have acceptance criteria before development begins.

### 2.5 Task (`TSK-xxx`)
Every PBI must contain one or more small, independently estimable, assignable, implementable, and verifiable engineering tasks.

**Allowed categories:**
`Backend Development`, `Frontend Development`, `Database Development`, `API Integration`, `Infrastructure`, `DevOps`, `Security`, `Unit Testing`, `Integration Testing`, `E2E Testing`, `Documentation`, `Code Review`.

Required fields:
- Unique Task ID & parent PBI ID
- Task title & technical description
- Category
- Assigned owner or role
- Estimate
- Dependencies
- Status
- Completion criteria
- Related code branch or pull request (when available)

**Rule:** Do not create meaningless tasks merely to increase task counts.

---

## 3. ID Convention & Registry

| Entity | Prefix / Example |
|---|---|
| Release | `REL-001` |
| Sprint | `SPR-001` |
| Feature | `FTR-001` |
| Product Backlog Item | `PBI-001` |
| Task | `TSK-001` |
| Test Case | `TC-001` |

- IDs must be **stable and unique**.
- **Never reuse** deleted or retired IDs.
- Maintain a central ID registry as the single project management source of truth (created during Initial Setup before implementation begins).

---

## 4. Statuses & Transition Rules

| Entity | Allowed Statuses |
|---|---|
| **Release** | `PLANNED`, `ACTIVE`, `UAT`, `RELEASED`, `CANCELLED` |
| **Sprint** | `PLANNED`, `ACTIVE`, `REVIEW`, `COMPLETED` |
| **Feature** | `BACKLOG`, `READY`, `IN_PROGRESS`, `TESTING`, `DONE`, `BLOCKED` |
| **PBI** | `NEW`, `APPROVED`, `ACTIVE`, `RESOLVED`, `CLOSED`, `BLOCKED` |
| **Task** | `TODO`, `IN_PROGRESS`, `CODE_REVIEW`, `TESTING`, `DONE`, `BLOCKED` |

- Any item marked **`BLOCKED`** must record a **reason** and, where possible, a **dependency reference**.
- **Never** automatically mark a parent entity complete while required child items remain incomplete.

---

## 5. Completion Rules (Definition of Done)

- **Task (`DONE`):** Implementation/activity complete, relevant checks passed, required evidence recorded.
- **PBI (`CLOSED`):** All required tasks completed, acceptance criteria pass, relevant tests pass, code review approved, docs updated where necessary.
- **Feature (`DONE`):** All required PBIs closed, feature-level acceptance criteria pass, integration verified.
- **Sprint (`COMPLETED`):** Sprint goal reviewed, completed and incomplete PBIs recorded, carryover items explicitly reassigned with reasons, sprint review and retrospective documented.
- **Release (`RELEASED`):** Required features complete or formally deferred, regression tests pass, UAT approved, production deployment verified, release notes published.

---

## 6. End-to-End Traceability Chain

```text
PRD Requirement (TFR-*) → Feature (FTR-*) → PBI (PBI-*) → Task (TSK-*) → Test Case (TC-*) → Pull Request → Build → Environment → Release (REL-*)
```

- Every PBI references relevant `TFR-*` requirement IDs.
- Every implementation task references its parent `PBI-*`.
- Every test case (`TC-*`) references the requirement or PBI it validates.
- Every pull request references the relevant `TSK-*` or `PBI-*`.

---

## 7. Sprint Reporting

Every sprint report must include:
- Sprint objective
- Planned PBIs, completed PBIs, incomplete PBIs
- Completed tasks & blocked tasks
- Planned vs. completed estimates (**no invented or unverified percentages**)
- Defects & risks
- Carryover work (with reassignment reasons)
- Sprint goal achievement

---

## 8. Engineering Agent Execution Rules

Before starting **any** implementation work:
1. Identify the **Release** (`REL-*`).
2. Identify the active **Sprint** (`SPR-*`).
3. Identify the **Feature** (`FTR-*`).
4. Identify the **PBI** (`PBI-*`).
5. Identify the relevant **Task** (`TSK-*`).
6. Read its acceptance criteria.
7. Check dependencies.
8. Implement **only** the authorized scope.
9. Execute relevant tests.
10. Update task status with actual evidence.

Hard constraints:
- Do not implement untracked features without first creating the required project management records.
- Do not modify sprint scope silently.
- Do not close a task without validation.
- Do not mark parent PBIs or features complete while required child items remain incomplete.

---

## 9. Initial Setup Gate (Before Implementation Begins)

Once all four documentation layers (PRD, Technical Stack, UI/UX Design, Development & Release Workflow) are approved, create and present for approval:
- Project management structure
- `REL-001` (Release `1.0.0`)
- Initial sprint plan
- Feature backlog (`FTR-*`)
- PBI backlog (`PBI-*`)
- Task templates
- Central ID registry
- Sprint reporting template
- Complete traceability matrix

**Do not begin implementation until the initial sprint backlog is explicitly approved.**
