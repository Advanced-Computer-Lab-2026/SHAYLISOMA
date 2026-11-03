# Sprint 2 · Person 8: building, finalising and reopening advising schedules

**Requirements:** 71, 72, 75, 76, 77, 78, 79, 80, 81, 82 (38 marks).
**Branch:** `sprint2-p8-req71-72-75-82`, cut from `origin/sprint_2`. The PR goes **into `sprint_2`**.

**Depends on:**
- **P7**, already merged in `sprint_2`:
  - the draft model (`StudentSchedule`, source `ADVISING`, a `version` field);
  - creating a draft (REQ-62);
  - the mandatory-course rules (REQ-63);
  - the list of eligible courses (REQ-70);
  - the credit-hour summary (REQ-73);
  - saving the whole draft in one go (REQ-74).
- **P9**, already merged: `recordScheduleActivity()` logs each process and reopen in the activity history.
- **P1**, already merged: three internal notification events, `SCHEDULE_REVIEW_READY`, `SCHEDULE_PROCESSED` and `SCHEDULE_REOPENED`.

**Who depends on me:**
- **P6** (extra hours) needs REQ-72.
- **P3** (slot-change requests), **P6** and **P10** (approval and payment) each set a workflow status that REQ-81 checks.

## What already exists and what P8 adds

Sprint 1 (REQ-58) and P7 save the **whole draft at once** (`PUT /advising-schedules/:id`):
- seats are taken and released in a transaction;
- the draft carries a version number, so an out-of-date save is refused.

There is **no endpoint for a single action yet**: add a course, assign one slot, see the validation issues, mark the draft ready, process it or reopen it.

P8 adds one small endpoint per action:
- each one does exactly what its requirement says;
- each is atomic, and each is guarded by the draft's version number;
- each is easy to test and to demonstrate to the TA.

The whole-draft save stays exactly as it is.

## Server design

All the new endpoints sit under `/api/advising-schedules/:id`, where `:id` is the student. The same guards apply as now:
- signed in;
- Advisor or Coordinator;
- an advising-system member.

Every action that changes the draft:
- re-checks `editLock()`, so it is refused once the draft is no longer editable;
- requires the `version` the page loaded;
- increments `version` by one.

| REQ | Method and path | Behaviour |
|---|---|---|
| 71 | `POST /:id/courses` `{ courseId, version }` | Adds an **eligible non-mandatory** course. It uses the REQ-70 list (published offering, prerequisites met, not already completed, right major and semester). It is refused while mandatory courses are still missing (REQ-63) and when the credit-hour limit would be passed. The course is added with no slots yet. |
| 72 | `DELETE /:id/courses/:courseId?version=` | Removes a non-mandatory course and releases its seats in **one transaction**. A mandatory course is refused with a message pointing to the mandatory-course removal request (P4). |
| 75 | `GET /:id/courses/:courseId/slots` | Lists the course's lecture, tutorial and lab groups. Each group shows its meetings, capacity, remaining seats, `held` (this student already holds it), `full`, and any clash with the student's other assigned slots. |
| 76 / 77 | `PUT /:id/courses/:courseId/slots/:type` `{ slotId, version }` | Assigns (REQ-76) or changes (REQ-77) the student's lecture, tutorial or lab group. Clashes and wrong-course or unpublished slots are refused. In one transaction it: takes the new seat with `$inc` guarded by `assignedCount < capacity`, so two people can never take the last seat; releases the old seat; and saves the draft guarded by its version. |
| 78 | `DELETE /:id/courses/:courseId/slots/:type?version=` | Removes the assigned group and releases its seat in the same transaction. |
| 79 | `GET /:id/validation` | Collects **every** issue instead of stopping at the first one: missing mandatory courses, missing lecture/tutorial/lab groups, prerequisites, unpublished offerings, clashes, groups over capacity, and credit hours over the allowed or approved limit. Each issue is returned as `{ code, severity: 'blocking', message, course }`, along with `canMarkReady`. |
| 80 | `POST /:id/ready` `{ version }` | Allowed only from an editable status (Draft or Reopened) **and** when REQ-79 finds no blocking issue. It sets the status to **Ready for Student Review** (the student can then read the schedule and P3 can accept slot-change requests) and sends `SCHEDULE_REVIEW_READY`. |
| 81 | `POST /:id/process` `{ version }` | Allowed only from **Ready for Student Review** or **Ready to Process**. It is blocked by Change Request Pending, Pending Approval, Awaiting Payment Choice and Deferred to Next Installment: the statuses P3, P6 and P10 set while a request, approval or payment choice is still open. A second check, `processingBlockers()`, is where P3, P6 and P10 can add database checks. The schedule is validated again; then, in one transaction, it sets `processedAt`, sets the status to **Processed**, logs the processing with P9, and sends `SCHEDULE_PROCESSED`. The student can then see and download the final schedule (REQ-49 already works). |
| 82 | `POST /:id/reopen` `{ reason, version }` | Allowed only on a processed schedule, and a reason is required. In one transaction it clears `processedAt`, sets the status to **Reopened**, logs the reopening and its reason with P9, and sends `SCHEDULE_REOPENED`. The student no longer sees the schedule (`canViewSchedule`), and the advisor can edit again. |

**Code layout:**
- A new `services/advisingScheduleActions.service.js` holds the actions above.
- The validation checks become a function that **collects** issues, reused by REQ-79, 80 and 81.
- Small exports are added to `advisingSchedule.service.js` so P7's helpers are reused, not copied.
- The workflow changes go in `workflow.service.js`, which stays the only place that writes a workflow status (REQ-6).

**Decision: reopen sets `REOPENED`.** REQ-82 says "returns to Draft". In our status list, `REOPENED` is the editable draft state used after reprocessing is needed. P9's dashboard already counts it, and the student cannot see it, which matches "hidden until Ready for Student Review again".

## Client

These are added to P7's advising page (`AdvisingSchedulePage.jsx`) as **new components**, so there are as few merge conflicts as possible:
- **`EligibleCoursesCard`**: an "Add" button that calls REQ-71.
- **Course rows**: a "Remove" button (REQ-72).
- **Slot picker per course** (REQ-75): each group's capacity and remaining seats, with clash and full warnings. Choosing a group saves it immediately (REQ-76/77), and a clear button removes it (REQ-78).
- **`ValidationIssuesCard`** (REQ-79): the live list of issues.
- **`WorkflowActionsBar`**: "Mark Ready for Student Review" (REQ-80), "Process" (REQ-81), and "Reopen…" (REQ-82), which opens a dialog where the reason is required. Each action has a confirm dialog, a toast, and is disabled with the reason shown when it isn't allowed.

The `client/src/features/schedules/api.js` file gets the new calls.

## Tests

1. **Unit tests** (node:test with mocked models, as the existing advising tests do):
   - each validation rule produces its issue;
   - the status gates for 80, 81 and 82;
   - a reopen with no reason is refused.
2. **Integration tests** (`node server/src/integration-tests/run-team-tests.js --live` on the in-memory replica set). Full HTTP scenarios:
   - **Happy path:** create draft → add a mandatory course with its groups → add an eligible course (71) → view its slots (75) → assign (76) → change (77) → seat counts move correctly → validation is empty (79) → ready (80) → the student can read it → process (81) → the student sees the final schedule and the activity log has a row → reopen with a reason (82) → the student can't see it and the advisor can edit again.
   - **Last seat:** two `PUT .../slots/LECTURE` calls at the same time for one remaining seat. Exactly one succeeds, and `assignedCount` never goes above capacity.
   - **Overlap:** assigning a group that clashes with an assigned one is refused with the clash message.
   - **Remove (72, 78):** seats are released; a mandatory course can't be removed.
   - **Ready blocked:** with a missing tutorial or a missing mandatory course, REQ-79 lists the issue and REQ-80 is refused.
   - **Process blocked:** in Change Request Pending, Pending Approval or Awaiting Payment Choice, and when not ready.
   - **Reopen:** refused without a reason, and refused when not processed.
   - **Stale version:** an action with an old `version` is refused.
   - **Access:** a student or admin calling any action gets 403.
3. **Browser scenario** (Playwright on the local in-memory stack, demo accounts): an advisor does the whole flow in the UI; the student's view is checked at each stage; screenshots are taken.
4. All existing tests must keep passing: 312 server unit tests, plus the integration suite.

## Order of work

1. Server: the validation collector (79).
2. Server: course and slot actions (71, 72, 75–78).
3. Server: workflow actions (80–82).
4. Unit and integration tests.
5. Client components and API.
6. Browser scenario.
7. Postman collection and docs.
8. PR into `sprint_2`.

After P8 is merged, go back to the UI redesign (`ui-huly-light`) and rebase it onto `sprint_2` by merging.
