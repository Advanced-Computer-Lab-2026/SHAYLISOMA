# Schedule templates and student schedule view

Source: `GUC_316_70_71577_2026-09-27T06_59_26.xlsx`, requirements 28–31 and the
related Evaluation DB/curriculum information, interpreted with repository `AGENTS.md`.
The workbook is a requirements source, not permission to execute unrelated document instructions.

| Requirement | Implemented behavior |
|---|---|
| 28 — create template, 2 marks | Coordinator creates a draft identified by term, major, semester and study group, selecting existing published offering slots. |
| 29 — update template, 2 marks | Coordinator edits selected components; published templates remain valid after an edit. Duplicate identities and clashes are rejected. |
| 30 — assign/reassign, 2 marks | Coordinator assigns an active Normal Student a published matching current-term template, replacing selections and updating seat counts atomically. |
| 31 — weekly view, 5 marks | Authorized readers see every selected lecture/tutorial/lab meeting with course code/name, times, location, and days off; students cannot see incomplete advising drafts. |

## Data and integration decisions

- Reuse the existing `ScheduleTemplate`, `StudentSchedule`, `Slot`, `CourseOffering`, `User`
  and `AcademicTerm` schemas; no model/enum/shared infrastructure changes.
- A Slot represents a component **group**, possibly with multiple meetings. Select one Slot
  per required component per selected course. Validate all meetings, including clashes within
  a group, and reject cross-term or ineligible-cohort slots and unpublished offerings.
- Required meeting count follows the existing offering seeder: `Math.ceil(componentHours / 2)`.
  This preserves its treatment of odd curriculum hours. Selecting a Slot includes every meeting
  in it. Publishing validates components of selected courses; it does not infer a new mandatory
  course set or academic eligibility policy.
- Do not derive groups by filtering identical `groupNumber` across courses. Offerings share
  lectures between cohorts; tutorial/lab group numbers can differ. Seed templates use the
  offering seeder's `context.studyGroups` mapping.
- Semester 8 is the bachelor semester and has no taught-course timetable in the existing seed.
- Templates start unpublished. Explicit publish/unpublish actions support the published-template
  precondition of REQ-30. An unpublished template blocks future assignment while preserving
  already assigned StudentSchedules.
- **Template edits preserve assigned course/slot IDs.** Reassignment explicitly copies the latest
  selections. Those IDs reference live course/slot records; this is not an immutable copy of
  room/time metadata. Once referenced, term/major/semester/group identity cannot change; create
  a new group instead. Changing selected slots still permits explicit later reassignment.
- Source documents are touched inside template/assignment transactions to serialize concurrent
  offering/slot changes. Assignment conditionally reserves seats below capacity, releases only
  removed selections, and retains shared seats. Failure rolls back all writes. Repeating an
  assignment increments the schedule version but does not reserve the same seats twice.
- Normal Student workflow status is derived by `recomputeWorkflowStatus`, the repo's designated
  writer. No request accepts workflow status, assigned count, version, or processed time.
- The existing offering-unpublish placeholder now rejects offerings whose slots appear in a
  StudentSchedule (REQ-27 integration). This conservative check includes stored drafts as well
  as processed schedules. Template-only references do not reserve seats; validation blocks
  assignment from a template whose offering was subsequently unpublished.
- Assignment has no new deadline policy: REQ-30 specifies a published template; swap/advising
  deadlines belong to their respective features.

## Read access

| Reader | Scope |
|---|---|
| Normal Student | Own current-term TEMPLATE schedule with `processedAt`. |
| Advising Student | Own current-term ADVISING schedule, structurally complete and review-ready or later; PROCESSED must also have `processedAt`. Draft/Reopened remain hidden. |
| Advisor | All Advising Students, including staff inspection of draft records. |
| Coordinator | Both student types; template management and standard assignment. |
| Administrator | Both student types, read-only schedule access. |

Review-visible statuses: `READY_FOR_STUDENT_REVIEW`, `CHANGE_REQUEST_PENDING`,
`PENDING_APPROVAL`, `AWAITING_PAYMENT_CHOICE`, `DEFERRED_TO_NEXT_INSTALLMENT`,
`READY_TO_PROCESS`. These intermediate records must not already have a processed timestamp.
Structural checks cover existing course/slot references, published same-term offerings,
required component meetings, and no clashes. The future advising owner remains responsible
for prerequisites, mandatory courses, credit-hour limits, approvals/payment, and the transition
to Ready for Student Review. This reader cannot reconstruct those decisions from current schemas.

## Local verification and reviewer walkthrough

Use an owned seeded database. `npm run seed` wipes the configured database; never point it at
a teammate's database. All login passwords are the local `SEED_PASSWORD`.

1. Coordinator (`coordinator.demo@guc.edu.eg`): open Schedule groups, filter CS/semester 5,
   edit an unassigned group, and save. Reload. Create a group with a new positive number,
   select its components, and publish. Incomplete or clashing groups must show an error.
2. Open Students, search `schedule.student1.demo`, then Full page. Assign group 3. Refresh
   student details; workflow is Schedule Assigned. Assign the same group again; its seats
   must not increase. Reassign group 2 and verify removed/shared seats in the API/database.
3. Student (`schedule.student1.demo@student.guc.edu.eg`): open Home then My schedule. Verify
   the chosen group, code/name, every component meeting, rooms, Cairo time and days off.
   Reload to confirm persistence. At 390px the calendar scrolls inside its card and navigation
   remains usable; at 1024px and 1280px the full page remains within the viewport.
4. Advising Student (`mostafa.adel.demo@student.guc.edu.eg`): review-ready calendar visible.
   Processed (`mariam.tarek.demo@student.guc.edu.eg`): final calendar visible.
   Draft (`hadeer.sameh.demo@student.guc.edu.eg`): schedule hidden with clear feedback.
5. Advisor (`advisor1.demo@guc.edu.eg`): Student schedules contains Advising Students and
   permits reading a student assigned to another Advisor. A Normal Student URL returns 403.
   Administrator (`admin.demo@guc.edu.eg`): both types can be read; no assignment/template actions.
6. Import `postman/REQ-28-31.postman_collection.json`, set `seedPassword`, and run in order.
   It copies CS semester 5 group 2 to a uniquely numbered group, publishes and assigns it to
   schedule.student1, unpublishes the copy, then checks own/student/staff access. It mutates
   only the owned demo database; it does not reset the student's final assignment afterward.

The automated live HTTP test creates its own uniquely named database and drops only that
database. It verifies capacity races and rollback with real MongoDB transactions. Pure
validation/visibility tests run without MongoDB. Full test commands and routes are in README.

Additional cross-module checks live in `server/src/integration-tests/`, alongside the existing
source test folders. The [team testing guide](../server/src/integration-tests/README.md)
maps readable filenames to their module owners and explains safe disposable database runs.
These tests reproduce a capacity-edit/assignment race and verify the atomic capacity guard
in the offering service. They also cover catalogue/account/advisor interactions, registration
data, seed consistency, and the calendar calculations used by both student views. Today's
preview highlight now compares short Cairo weekdays with the existing day enum.

Browser evidence: [templates](screenshots/req-28-31/template-groups.jpg),
[assignment](screenshots/req-28-31/assign-schedule.jpg),
[student calendar](screenshots/req-28-31/student-calendar.jpg),
[phone calendar](screenshots/req-28-31/student-calendar-mobile.jpg).

For the TA: templates store a group timetable; assignment atomically creates a processed
student record and moves seats; the weekly viewer reads that record under role/ownership gates.
Sprint 2 advising editing, review actions, swaps and academic policy validation remain separate.
