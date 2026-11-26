# Sprint 2 — Requirements Ownership

**Project:** University Scheduling System  
**Source:** `Sprint2_Team_Split.pdf`, page 1  
**Original deadline:** November 21, 2026, 11:59 PM  
**Members:** 10 (P1–P10)  
**Assigned scope:** 82 unique requirement IDs, 220 marks from the ownership table.

## 1. Purpose

This file is the Sprint 2 ownership and dependency map for humans and AI coding agents working in this repository. Use it to determine which requirements belong to each member and which upstream work must be available. It is not the full functional specification or an implementation-status report.

Member identifiers are preserved from the source; no personal names, branch names, or file ownership paths were provided. All requirement IDs refer to the original project specification.

## 2. Member assignments

| Member | Functional scope | Requirement IDs | Count | Marks | Dependency |
|---|---|---|---:|---:|---|
| P1 | Notifications, reminders, calendar sync | 116, 117, 118, 119, 120, 121 | 6 | 18 | Sprint 1 only — independent |
| P2 | Whole-schedule swap workflow (normal students) | 35, 36, 37, 38, 39 | 5 | 10 | Sprint 1 only — independent |
| P3 | Slot-change requests (student + advisor) | 40, 41, 42, 43, 44, 45, 46, 47, 48 | 9 | 26 | Sprint 1 only — independent |
| P4 | Mandatory-course removal requests | 64, 65, 66, 67, 68, 69 | 6 | 12 | P7 — requirement 63 only |
| P5 | Graduation plans + exit exam | 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114, 115 | 13 | 26 | Sprint 1 only — independent |
| P6 | Extra-hours request + approval | 83, 84, 85, 86, 87, 88, 95, 96 | 8 | 17 | P8 — requirement 72 only |
| P7 | Draft schedule creation + mandatory courses | 59, 60, 62, 63, 70, 73, 74 | 7 | 21 | Sprint 1 only — prioritize early |
| P8 | Non-mandatory courses + slot assignment + validate/finalize/process/reopen | 71, 72, 75, 76, 77, 78, 79, 80, 81, 82 | 10 | 38 | P7 |
| P9 | Coordinator dashboard, activity history, offering duplication | 24, 122, 123, 124, 125, 126 | 6 | 18 | Sprint 1 only — independent |
| P10 | Extra-hours payment + financial records admin | 90, 91, 92, 93, 94, 97, 98, 99, 100, 101, 102, 127 | 12 | 34 | P6 |
| **Total** | | | **82** | **220** | |

## 3. Requirement-to-owner lookup

Use this reverse index when given a requirement ID instead of a member. Ranges are inclusive.

| Requirement ID(s) | Owner |
|---|---|
| 24 | P9 |
| 35–39 | P2 |
| 40–48 | P3 |
| 59–60 | P7 |
| 62–63 | P7 |
| 64–69 | P4 |
| 70 | P7 |
| 71–72 | P8 |
| 73–74 | P7 |
| 75–82 | P8 |
| 83–88 | P6 |
| 90–94 | P10 |
| 95–96 | P6 |
| 97–102 | P10 |
| 103–115 | P5 |
| 116–121 | P1 |
| 122–126 | P9 |
| 127 | P10 |

IDs absent from this map are **not assigned by the supplied Sprint 2 split**. Do not infer that they are missing features, Sprint 1 work, or available for reassignment without consulting the full specification.

## 4. Dependency and integration order

All members require the Sprint 1 baseline. The six members who have no Sprint 2 cross-member dependencies are P1, P2, P3, P5, P7 and P9. Prioritize P7 because it unblocks downstream work.

```mermaid
flowchart TD
    S1[Sprint 1 baseline] --> P1
    S1 --> P2
    S1 --> P3
    S1 --> P5
    S1 --> P7
    S1 --> P9
    P7 -->|Requirement 63| P4
    P7 --> P8
    P8 -->|Requirement 72| P6
    P6 --> P10
```

- P4 can integrate once P7 requirement 63 is available; it does not need all of P7 or P8 to finish.
- P8 depends on P7.
- P6 depends specifically on P8 requirement 72, not the whole P8 slice.
- P10 depends on P6. The source does not specify a narrower prerequisite.
- Main chain: P7 → P8 → P6 → P10 (three dependency hops).

## 5. Operating instructions for repository agents

These instructions are added for repository use; they are not additional graded requirements.

1. Read this map, the full project specification, and applicable repository instructions before implementation.
2. Identify the assigned member or explicit requirement IDs from the task. For a member-scoped task, restrict functional implementation to that member’s IDs. If the task explicitly requests a cross-member audit or integration, respect that scope.
3. Locate the existing implementation, interfaces, tests, database models, migrations, and UI routes relevant to the assigned requirements. Do not assume an owner based on filenames alone.
4. Verify the actual Sprint 1 baseline and upstream dependencies in the working tree. A dependency being assigned is not evidence that it is implemented, merged, or tested.
5. If an upstream dependency is missing, record the blocker and its owner. Implement independent portions where possible; do not silently implement or reassign another member’s functional scope.
6. Preserve existing contracts and behavior. Shared infrastructure changes should be minimal, justified, and called out for affected owners. Coordinate breaking API, schema, or shared-component changes before proceeding.
7. Trace each implementation and test to its exact requirement ID. Use the full specification for acceptance criteria; the slice labels in this file are not detailed acceptance criteria.
8. Run relevant tests and integration checks. Distinguish implemented, verified, blocked, not started, and unknown; do not claim passing tests without evidence.
9. Report affected files, requirement IDs, owner, dependency status, tests and any remaining work. Do not commit, merge, deploy or change ownership without authorization.

### Suggested task report

```markdown
Member: P#
Assigned requirement IDs:
Requirements addressed:
Files changed:
Upstream dependencies verified:
Tests executed and results:
Blocked requirements and reasons:
Cross-member changes requiring coordination:
Remaining work:
```

## 6. Workload and optional reassignment

The source intentionally assigns P8 a heavier slice (38 marks) to reduce dependency hops by keeping slot assignment and schedule validation/finalization/processing together. It proposes that P6 could absorb one or two lighter P8 items if P8 is overloaded, after P7 is done; requirement 79 (validation-issues view) is the example given.

**This is a proposed contingency, not an approved reassignment.** Requirement 79 remains owned by P8 unless the team explicitly approves a transfer and updates this map.

## 7. Source validation and limitations

- The source header states **82 requirements and 220 marks**. The listed assignments contain **82 unique requirement IDs** and **220 marks**. Both totals match the source header.
- No duplicate requirement ownership was found in the listed assignments.
- The source provides allocation, not evidence of completion, individual names, or full requirement text.
- The original deadline is preserved as historical metadata, not a new deadline.
