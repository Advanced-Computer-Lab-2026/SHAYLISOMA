# REQ-71, 72, 75–82: build, review, process and reopen advising schedules (Person 8)

An Advisor or Coordinator builds an advising student's schedule one action at a time on the
advising schedule page (`/advising-schedules/:studentId`), then sends it to the student,
processes it and, if needed, reopens it.

## Endpoints

All live under `/api/advising-schedules/:studentId` (`:id` below). They are open to Advisors
(in the advising system) and Coordinators only.

Each change:
- sends the draft `version` it was built on, so an outdated change is refused with 409;
- returns the updated draft;
- is refused while the draft is locked: in review, processed, or after the advising deadline.

| REQ | Request | Notes |
|---|---|---|
| 71 | `POST /:id/courses` `{ courseId, version }` | The course must be on the REQ-70 eligible list. Mandatory courses come first, and the credit-hour limit is checked. The course is added with no groups. |
| 72 | `DELETE /:id/courses/:courseId?version=` | Releases the course's seats in the same transaction. A mandatory course is refused; it needs a mandatory-course removal request (REQ-64). |
| 75 | `GET /:id/courses/:courseId/slots` | For each component (`LECTURE`, `TUTORIAL`, `LAB`), every group with its meetings, `capacity`, `remainingCapacity`, `held`, `full` and `clashesWith`. |
| 76 / 77 | `PUT /:id/courses/:courseId/slots/:type` `{ slotId, version }` | Assigns the group, or changes it (`changed: true`). In one transaction it takes the new seat only while `assignedCount < capacity`, releases the old seat and saves the draft. Overlapping groups are refused. |
| 78 | `DELETE /:id/courses/:courseId/slots/:type?version=` | Removes the group and releases its seat. |
| 79 | `GET /:id/validation` | Returns `issues` (each with `code`, `message`, `course`) and `canMarkReady`. The codes are `EMPTY`, `MISSING_MANDATORY`, `MISSING_SLOT`, `PREREQUISITE`, `UNPUBLISHED_OFFERING`, `CLASH`, `CAPACITY`, `CREDIT_HOURS` and `BACHELOR_LIMITS`. |
| 80 | `POST /:id/ready` `{ version }` | Draft or Reopened → **Ready for Student Review**, only when there are no issues. Notifies the student (`SCHEDULE_REVIEW_READY`). |
| 81 | `POST /:id/process` `{ version }` | From Ready for Student Review, Ready to Process or Deferred to Next Installment, and only with no issues. It is refused in Change Request Pending, Pending Approval and Awaiting Payment Choice. It sets `processedAt` and the status to **Processed**, logs a `processed` activity (REQ-123) and notifies the student (`SCHEDULE_PROCESSED`). |
| 82 | `POST /:id/reopen` `{ version, reason }` | Only on a processed schedule, and the reason is required. It clears `processedAt` and sets the status to **Reopened**, an editable draft the student can't see until it is ready again. It logs a `reopened` activity with the reason and notifies the student (`SCHEDULE_REOPENED`). |

## Notes for other slices

- **P3, P6, P10:** while a slot-change request, an approval or a payment choice is open, set the matching workflow status through `workflow.service.js`. Processing checks that status. Extra database checks can go in `processingBlockers` in `advisingScheduleActions.service.js`.
- **P6:** once extra hours exist, return them from `activeExtraHours()` in `advisingSchedule.service.js`. Every limit above then uses them.
- **Reopened vs Draft:** a reopened schedule uses the `REOPENED` status, which is the team's editable draft state after processing. It counts in P9's dashboard and is hidden from the student.

## Tests

- **Integration:** `server/src/integration-tests/advising-schedule-build-and-process.test.js`, 21 checks. It covers:
  - the full lifecycle over HTTP;
  - two students racing for the last seat;
  - overlaps and outdated versions;
  - mandatory courses;
  - every status that blocks processing;
  - who may use the endpoints.

  Run it with:

  ```sh
  SCHEDULE_TEST_MONGO_URI="mongodb://127.0.0.1:27017/test?replicaSet=rs0" node --test server/src/integration-tests/advising-schedule-build-and-process.test.js
  ```

- **Postman:** `docs/postman/REQ-71-72-75-82.postman_collection.json`, 37 requests and 60 assertions. Run it right after `npm run seed`, with `seedPassword` set.
