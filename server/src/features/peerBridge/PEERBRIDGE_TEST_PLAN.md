# PeerBridge manual test plan

Run these steps in order after all sprint milestones are complete. The PeerBridge demo fixture
depends on the project course catalogue, base users, and `SEED_PASSWORD` already being available.
For a fresh dedicated demo database, the repo's `npm run seed -w server` rebuilds the database;
run it only against the intended disposable/evaluation database. Then create the PeerBridge fixture:

```powershell
node server/src/features/peerBridge/seedPeerBridgeDemo.js --apply --expect-db <db-name> --demo-data
```

Use the password configured in `server/.env` as `SEED_PASSWORD`. Fixture accounts:

- Coordinator: `coordinator.demo@guc.edu.eg`
- Demo Advisor: `peerbridge.advisor.demo@guc.edu.eg`
- Tutors: `peerbridge.tutor1.demo@student.guc.edu.eg` through `peerbridge.tutor4.demo@student.guc.edu.eg`
- Non-eligible Normal Students: `peerbridge.noteligible1.demo@student.guc.edu.eg` and `peerbridge.noteligible2.demo@student.guc.edu.eg`
- Advising Students: `peerbridge.advisee1.demo@student.guc.edu.eg` through `peerbridge.advisee3.demo@student.guc.edu.eg`

The PeerBridge script is idempotent and tracks its records in `peerbridgedemomanifests`. Remove its
fixture only after the demo with:

```powershell
node server/src/features/peerBridge/seedPeerBridgeDemo.js --apply --expect-db <db-name> --remove-demo-data
```

Do not run either seed command against a database whose contents you need to preserve.

## M1 — eligibility and criteria (EF-17)

1. Sign in as `coordinator.demo@guc.edu.eg`; open **Tutor eligibility**. Expect four PeerBridge
   tutor demo students with the three qualifying course results each.
2. Open **Tutoring criteria**. Expect B / 2 periods / 3 active sessions / C. Change a value and save;
   expect a success notification and the saved value after reload.
3. Sign in as `peerbridge.tutor1.demo@student.guc.edu.eg`; open **My tutor eligibility**. Expect the
   student’s eligible courses and period count only.
4. Sign in as either `peerbridge.noteligible1...` (low grades) or `peerbridge.noteligible2...` (one
   completed period). Expect no eligible course.

Postman (send the app's bearer token for each named account):

| Method and route | Account | Body | Expected |
|---|---|---|---|
| `GET /api/tutor-eligibility` | Coordinator | — | `200`, eligible Normal Student list |
| `GET /api/tutor-eligibility/me` | Tutor 1 | — | `200`, own eligibility only |
| `GET /api/tutor-eligibility/me` | Advising Student 1 | — | `403` |
| `GET /api/tutoring-settings` | Coordinator | — | `200`, default criteria |
| `PATCH /api/tutoring-settings` | Coordinator | `{"minimumTutorGrade":"B+"}` | `200`, saved criteria |
| `PATCH /api/tutoring-settings` | Coordinator | `{"minimumCompletedPeriods":0}` | `400` |
| `PATCH /api/tutoring-settings` | Tutor 1 | `{"minimumTutorGrade":"B"}` | `403` |

## M2 — tutor volunteering (EF-18)

1. Sign in as eligible `peerbridge.tutor1.demo@student.guc.edu.eg`; open **Volunteer as a tutor**.
   Select a qualifying course and add weekly windows such as Mon 09:00–12:00 and Wed 13:00–16:00.
2. Save. Expect a volunteering status and the saved courses/windows on reload. Times must use
   30-minute increments in the project timezone, Africa/Cairo.
3. Add overlapping same-day windows and save; expect a validation error. Choose **Stop volunteering**,
   cancel once, then confirm; expect the profile to remain on cancel and be removed on confirmation.
4. Sign in as `peerbridge.noteligible1...`; expect volunteering to be blocked. Sign in as
   `peerbridge.advisee1...`; expect the Normal Student page to be inaccessible.

Postman:

| Method and route | Account | Body | Expected |
|---|---|---|---|
| `GET /api/tutor-profiles/me` | Tutor 1 | — | `200`, own profile or `data: null` |
| `PUT /api/tutor-profiles/me` | Tutor 1 | `{"preferredCourses":["<eligible-course-id>"],"availability":[{"day":"MON","startTime":"09:00","endTime":"11:00"}]}` | `201`, volunteering profile |
| `PUT /api/tutor-profiles/me` | Tutor 1 | Same day, overlapping windows | `400` |
| `PUT /api/tutor-profiles/me` | Not Eligible 1 | Valid-shaped profile body | `403` |
| `GET /api/tutor-profiles/me` | Advising Student 1 | — | `403` |
| `DELETE /api/tutor-profiles/me` | Tutor 1 | — | `200`; following GET returns `data: null` |

## M3 — recommendations, slots, and matching (EF-19, EF-21, EF-20)

1. Confirm Tutors 1–4 are volunteering for their preferred courses (M2), then sign in as
   `peerbridge.advisee1@student.guc.edu.eg` and open **Find a tutor**. Expect recommended courses
   among the tutors’ three courses, with the failed-course reason.
2. Choose a course and 30 minutes. Expect ranked currently eligible tutors, each score out of 100,
   four score components, rating context, and available upcoming slots. Change to 60 minutes and
   confirm only full-hour windows are returned.
3. Check that a tutor at the configured concurrent-session limit is omitted. Check that times
   overlapping either participant’s `StudentSchedule` slots are omitted. Existing tutoring bookings
   in M4's blocking statuses must also remove overlapping times.
4. Confirm a course with no currently volunteering eligible tutor is not recommended, and that a
   Normal Student cannot access the Advising Student recommendation/matching endpoints.

Postman:

| Method and route | Account | Body/query | Expected |
|---|---|---|---|
| `GET /api/tutoring-recommendations` | Advising Student 1 | — | `200`, courses with reason flags and eligible tutor counts |
| `GET /api/tutor-matches?courseId=<recommended-course-id>&duration=30` | Advising Student 1 | — | `200`, ranked scores, breakdowns, and conflict-free slots |
| `GET /api/tutor-matches?courseId=<recommended-course-id>&duration=60` | Advising Student 1 | — | `200`, 60-minute slots only |
| `GET /api/tutor-matches?courseId=<other-course-id>&duration=30` | Advising Student 1 | — | `404` if the course is not currently recommended |
| `GET /api/tutor-matches?courseId=<recommended-course-id>&duration=45` | Advising Student 1 | — | `400` |
| `GET /api/tutoring-recommendations` | Tutor 1 | — | `403` |

Match score checks: course compatibility 40; availability overlap 30 when at least one slot exists;
performance is average rating / 5 × 20 (neutral 3/5 = 12 with no ratings); workload is
`(1 − active sessions / configured limit) × 10`. Tutors at the limit are excluded. Ties sort by
completed sessions descending, then volunteering date ascending. Advisor course flags are deferred
to M5.

## M4 — session requests and management (EF-22, EF-23)

Seed command (run once after the existing project seed, from the repository root; replace the
placeholder with the exact target database name):

```powershell
node server/src/features/peerBridge/seedPeerBridgeDemo.js --apply --expect-db <db-name> --demo-data
```

Use `SEED_PASSWORD` from `server/.env`. Use `peerbridge.advisee1.demo@student.guc.edu.eg` to
request sessions, `peerbridge.advisee2.demo@student.guc.edu.eg` for the same-slot race, and
`peerbridge.tutor1.demo@student.guc.edu.eg` for tutor actions. First complete the M2 volunteer
steps for Tutor 1 and the M3 matching steps for the Advising Students.

Manual UI flow:

1. Sign in as Advising Student 1, open **Find a tutor**, choose a recommended course, duration,
   tutor, and free slot. Submit an ONLINE request with a valid meeting URL and note; repeat with an
   IN_PERSON request and location if another slot is available. Confirm a success message and that
   the slot disappears from matching.
2. Open **My tutoring sessions**. Confirm the request appears as PENDING, filter by status, then
   request a different available time. Confirm it returns to PENDING and the tutor is notified.
   Cancel one pending request and confirm the dialog, status, notification, and released slot.
3. Sign in as Tutor 1 and open **Tutoring requests and sessions**. Accept one request; decline
   another with a reason. Confirm the student sees the new statuses and reason. Cancel an accepted
   upcoming session with a reason, then accept a fresh request and mark it completed only after its
   end time.
4. Confirm controls are absent for terminal states. Try an Advising Student viewing another
   student's session id and a tutor acting on another tutor's id; both should receive 404.

Postman (authenticate each request as the named demo account; get IDs and slot timestamps from the
M3 `GET /api/tutor-matches` response):

| Method and route | Account | Body | Expected |
|---|---|---|---|
| `POST /api/tutoring-sessions` | Advising Student 1 | `{ "tutorId":"<tutor-id>", "courseId":"<recommended-course-id>", "startsAt":"<slot-start>", "duration":30, "mode":"ONLINE", "meetingLink":"https://meet.example.test/peerbridge", "note":"Please focus on the final topic" }` | `201`, PENDING; tutor gets `TUTORING_REQUEST_CREATED` |
| `POST /api/tutoring-sessions` | Advising Student 1 | `{ "tutorId":"<tutor-id>", "courseId":"<recommended-course-id>", "startsAt":"<another-slot-start>", "duration":30, "mode":"IN_PERSON", "location":"Campus library, room 204" }` | `201`, PENDING; in-person location is stored |
| `GET /api/tutoring-sessions/me` | Advising Student 1 | — | `200`, own sessions only |
| `GET /api/tutoring-sessions/tutor/me` | Tutor 1 | — | `200`, own requests and sessions only |
| `PATCH /api/tutoring-sessions/<id>/accept` | Tutor 1 | — | `200`, ACCEPTED; student gets accepted notification |
| `PATCH /api/tutoring-sessions/<id>/decline` | Tutor 1 | `{ "reason":"I am unavailable then" }` | `200`, DECLINED; student gets reason and notification |
| `PATCH /api/tutoring-sessions/<id>/reschedule` | Advising Student 1 | `{ "startsAt":"<another-matched-slot>", "duration":60 }` | `200`, PENDING with new time; tutor gets rescheduled notification |
| `PATCH /api/tutoring-sessions/<id>/cancel` | Advising Student 1 | `{ "reason":"Plans changed" }` | `200`, CANCELLED; tutor notified |
| `PATCH /api/tutoring-sessions/<id>/tutor-cancel` | Tutor 1 | `{ "reason":"Unexpected conflict" }` | `200`, CANCELLED; student notified |
| `PATCH /api/tutoring-sessions/<id>/tutor-cancel` without reason | Tutor 1 | `{}` | `400`, cancellation reason required |
| `PATCH /api/tutoring-sessions/<id>/complete` | Tutor 1 | — | `200` only after `endsAt`; student gets feedback prompt |
| `PATCH /api/tutoring-sessions/<id>/accept` after it is accepted | Tutor 1 | — | `409`, invalid transition |
| `PATCH /api/tutoring-sessions/<id>/complete` before `endsAt` | Tutor 1 | — | `409`, completion time check |
| `POST /api/tutoring-sessions` with a past or stale slot | Advising Student 1 | valid request body with old slot timestamp | `400` for past; `409` for stale/unavailable |
| `POST /api/tutoring-sessions` with a non-recommended course | Advising Student 1 | valid request body using another course | `400`, recommendation rule |
| `PATCH /api/tutoring-sessions/<id>/decline` after cancellation | Tutor 1 | `{}` | `409`, invalid transition |
| `PATCH /api/tutoring-sessions/<other-student-id>/cancel` | Advising Student 1 | `{}` | `404`, ownership check |

Race checks:

1. From Postman Runner or two parallel clients, submit the same tutor, course, startsAt, and
   duration at nearly the same time as Advising Student 1 and Advising Student 2. Exactly one
   request should return `201`; the other should return `409` and no duplicate notification/session.
2. Send two simultaneous `PATCH /api/tutoring-sessions/<same-pending-id>/accept` requests as
   Tutor 1. One should return `200`; the other should return `409` because the request is no longer
   PENDING. For capacity serialization, set the coordinator's session limit to 1, create two
   non-overlapping pending requests for Tutor 1, and accept them in parallel; only one can become
   ACCEPTED. Restore the default limit of 3 afterwards.

All M4 booking writes use a transaction. Unique 30-minute reservation keys enforce non-overlap for
both participants; invalid status changes return `409`. Notification type values are ordinary
strings on the existing Notification model, so no shared Notification model change is needed.

## M5 — feedback and Advisor tutoring (EF-24, EF-25)

The M5 fixture uses the same opt-in command from the repository root:

```powershell
node server/src/features/peerBridge/seedPeerBridgeDemo.js --apply --expect-db <db-name> --demo-data
```

The script now also creates one labeled completed session for Advising Student 1 and Tutor 1,
student and tutor feedback for it, a later CourseResult grade for the monitored course, an Advisor
recommendation with a note and suggested tutor, its notification, and an unassigned second Advisor
for the wrong-Advisor authorization check. Accounts are `peerbridge.advisee1.demo@student.guc.edu.eg`,
`peerbridge.tutor1.demo@student.guc.edu.eg`, `peerbridge.advisor.demo@guc.edu.eg`, and
`peerbridge.otheradvisor.demo@guc.edu.eg`; all use `SEED_PASSWORD` from `server/.env`.

Manual UI flow:

1. Sign in as Advising Student 1 and open **My tutoring sessions**. The seeded completed session
   should show the submitted feedback. Create and complete another session through the M4 flow;
   confirm **Feedback pending**, submit a rating and optional comment, then confirm it becomes
   read-only. Sign in as its tutor and submit that participant's separate feedback.
2. Open **Find a tutor** as Advising Student 1. Confirm the seeded Advisor-only course appears,
   the note is visible, and Tutor 1 is marked as suggested. Submit a new recommendation from the
   Advisor page and confirm the student receives a notification and sees the recommendation.
3. Sign in as the demo Advisor and open **Tutoring**. Confirm only their three assigned demo
   Advising Students appear. Check requests/statuses, completed and cancelled counts, student
   feedback, and the CourseResult grade before/after for the seeded tutored course.
4. Sign in as the other Advisor. Their list must not contain Advising Student 1. Try to recommend
   a course to Student 1 through Postman; expect 403. A Coordinator attempting the Advisor endpoint
   must also receive 403.
5. On a standalone local MongoDB, submit one valid booking and then race two requests for the same
   slot. One should succeed and one return 409. Try a reschedule into an occupied slot; expect 409
   and verify the original session and reservation remain. These checks exercise the standalone
   reservation fallback without running a replica set.

Postman (get the completed session ID and course/student/tutor IDs from the demo fixture and M4
session list responses):

| Method and route | Account | Body | Expected |
|---|---|---|---|
| `POST /api/tutoring-sessions/<completed-id>/feedback` | Advising Student 1 | `{ "rating":5, "comment":"Very helpful" }` | `201` once; feedback is displayed on both participant pages |
| Repeat the same feedback POST | Advising Student 1 | `{ "rating":4, "comment":"Edited" }` | `409`; feedback cannot be edited or submitted twice |
| `POST /api/tutoring-sessions/<completed-id>/feedback` | Tutor 1 | `{ "rating":4, "comment":"Prepared and engaged" }` | `201`; tutor may submit a separate entry |
| `POST /api/tutoring-sessions/<pending-or-accepted-id>/feedback` | Advising Student 1 | `{ "rating":5 }` | `409`; feedback requires COMPLETED status |
| `POST /api/tutoring-sessions/<completed-id>/feedback` | Advising Student 2 | `{ "rating":5 }` | `403`; caller is not a participant |
| `GET /api/tutoring-recommendations` | Advising Student 1 | — | `200`; includes Advisor reason, note, and suggested tutor |
| `GET /api/tutoring-advising` | Demo Advisor | — | `200`; lists only their assigned Advising Students and monitoring data |
| `POST /api/tutoring-advising/students/<advisee1-id>/recommendations` | Demo Advisor | `{ "courseId":"<tutorable-course-id>", "suggestedTutorId":"<eligible-tutor-id>", "note":"Let's review this topic together" }` | `201`; student receives `ADVISOR_TUTORING_RECOMMENDATION` |
| `POST /api/tutoring-advising/students/<advisee1-id>/recommendations` | Other Advisor | same body | `403`; student is assigned to another Advisor |
| `GET /api/tutoring-advising` | Coordinator | — | `403`; Advisor-only endpoint |
| `POST /api/tutoring-advising/students/<advisee1-id>/recommendations` | Coordinator | valid body | `403`; wrong role |

No feedback edit endpoint exists: one feedback record per participant per completed session is
enforced by a unique `(session, submittedBy)` index. Matching performance averages only feedback
with `fromRole: STUDENT`; tutor-submitted ratings do not affect the score. Standalone booking
fallback claims unique reservation keys before inserting the session, cleans partial reservations
on failure, and acquires a short PeerBridge tutor lease while checking accept capacity.
