# Advisa PeerBridge end-to-end test plan

Run this walkthrough in order after M1–M6 are installed. The fixture depends on the project's course
catalogue, base accounts, and `SEED_PASSWORD`. For a fresh disposable database, first run the normal
project seed. Then, from the repository root, create the PeerBridge fixture (the script prints a dry
run unless both `--apply` and `--demo-data` are provided):

```powershell
node server/src/features/peerBridge/seedPeerBridgeDemo.js --apply --expect-db <db-name> --demo-data
```

Sign-in password for seeded accounts is the `SEED_PASSWORD` configured in `server/.env`.

Demo accounts:

- Admin: `admin.demo@guc.edu.eg`
- Coordinator: `coordinator.demo@guc.edu.eg`
- Advisor assigned to the demo Advising Students: `peerbridge.advisor.demo@guc.edu.eg`
- Other Advisor for the forbidden-access check: `peerbridge.otheradvisor.demo@guc.edu.eg`
- Tutors: `peerbridge.tutor1.demo@student.guc.edu.eg` through `peerbridge.tutor4.demo@student.guc.edu.eg`
- Non-eligible Normal Students: `peerbridge.noteligible1.demo@student.guc.edu.eg` and
  `peerbridge.noteligible2.demo@student.guc.edu.eg`
- Advising Students: `peerbridge.advisee1.demo@student.guc.edu.eg` through
  `peerbridge.advisee3.demo@student.guc.edu.eg`

The fixture manifest labels inserted records in `peerbridgedemomanifests`. To remove it after the
demo, use the same database name:

```powershell
node server/src/features/peerBridge/seedPeerBridgeDemo.js --apply --expect-db <db-name> --remove-demo-data
```

## Ordered manual walkthrough

### 1. Coordinator: criteria and eligibility (EF-17)

1. Sign in as the Coordinator. Open **Tutor eligibility** and confirm four eligible Tutor accounts
   and three qualifying courses per tutor. Open **Tutoring criteria**; defaults should be minimum B,
   two completed periods, maximum three active sessions, and challenging grade C.
2. Save a valid change and reload to confirm persistence. Try minimum periods `0`; expect validation
   error. Sign in as Not Eligible 1 and Not Eligible 2 to confirm low grades / insufficient periods
   keep volunteering unavailable.

Postman: `GET /api/tutor-eligibility`; `GET /api/tutoring-settings`; valid and invalid
`PATCH /api/tutoring-settings`; `GET /api/tutor-eligibility/me` as Tutor 1 and as Advising Student 1
(latter `403`). Restore the default settings before booking checks.

### 2. Normal Student tutor: volunteer and profile (EF-18)

1. Sign in as Tutor 1, open **Volunteer as a tutor**, choose one eligible course, and add weekly
   windows, for example Mon 09:00–12:00 and Wed 13:00–16:00. Save and reload; profile and windows
   should persist. Stop volunteering and confirm the profile is removed; volunteer again for the
   demo course.
2. Try overlapping windows; expect a validation error. Confirm Not Eligible 1 cannot volunteer and
   an Advising Student cannot open tutor profile management.

Postman: `GET/PUT/DELETE /api/tutor-profiles/me` as Tutor 1; overlapping `PUT` -> `400`; `PUT` as
Not Eligible 1 -> `403`; `GET` as Advising Student 1 -> `403`.

### 3. Advising Student: find, rank, and book (EF-19, EF-20, EF-21, EF-22)

1. Sign in as Advising Student 1 and open **Find a tutor**. Confirm failed/repeated/C-or-lower
   courses appear only when a current eligible volunteer can teach them. Check Advisor recommendation
   note and suggested tutor from the seeded recommendation.
2. Select a recommended course and 30-minute duration. Confirm ranked tutors show score and four
   components; slots respect weekly windows, both academic timetables, current bookings, eligibility,
   and capacity. Try 60- and 90-minute sessions and confirm each returned slot has the chosen
   duration. A non-recommended course should not match.
3. Request a free ONLINE slot with a meeting URL and note. Make another request IN_PERSON with a
   location. Confirm both appear on **My tutoring sessions** as PENDING and the slots are no longer
   offered. Reschedule one request to a different valid slot; it returns to PENDING. Cancel the other
   pending request after confirmation; its slot becomes available again.

Postman: `GET /api/tutoring-recommendations`; `GET /api/tutor-matches?courseId=<recommended-course-id>&duration=30`
and duration `60`; duration `45` -> `400`; non-recommended course -> `404`. `POST /api/tutoring-sessions`
with a slot response -> `201`; `GET /api/tutoring-sessions/me`; `PATCH
/api/tutoring-sessions/<id>/reschedule`; `PATCH /api/tutoring-sessions/<id>/cancel`.

Race check: send two simultaneous create requests for the same tutor and slot as Advising Students 1
and 2; exactly one returns `201`, the other `409`. Use two overlapping pending requests and accept
them concurrently in Step 4; capacity/overlap must permit at most one.

### 4. Tutor: requests and session completion (EF-23)

1. Sign in as Tutor 1 and open **Tutoring requests and sessions**. Accept the request to complete;
   decline another with a reason and cancel an accepted future session with a reason. Check student
   statuses and notifications. Accept a fresh request, wait until its scheduled end time, then mark it
   completed.
2. Invalid status transitions return clear `4xx` errors. A tutor cannot act on another tutor's
   session. A tutor at the concurrent accepted-session limit cannot accept another request.

Postman: `GET /api/tutoring-sessions/tutor/me`; `PATCH /api/tutoring-sessions/<id>/accept`,
`/decline`, `/tutor-cancel`, and `/complete`. Re-accept or decline a terminal session -> `409`;
complete before end time -> `409`; wrong tutor -> `404`; over-capacity accept -> `409`.

### 5. Advising Student and tutor: feedback (EF-24)

1. On both session pages, check the completed session has a **Feedback pending** prompt. Submit a
   student rating/comment, then sign in as Tutor 1 and submit a separate rating/comment. Both entries
   should display read-only on the participant pages. Tutor matching performance uses only feedback
   received from students; absent ratings are neutral 3/5.
2. Submit a second rating from either participant; expect `409`. Attempt feedback before a session is
   completed; expect `409`. Attempt as a nonparticipant; expect `403`.

Postman: `POST /api/tutoring-sessions/<completed-id>/feedback` as Advising Student 1 and Tutor 1
(each `201` once); duplicate same participant -> `409`; use a pending session -> `409`; Advising
Student 2 on another student's session -> `403`.

### 6. Advisor: recommendation and assigned-student monitoring (EF-25)

1. Sign in as the demo Advisor and open **Tutoring**. Confirm only the three assigned demo Advising
   Students appear, with recommendations, requests, completed/cancelled totals, feedback given, and
   tutoring course grades before/after.
2. Recommend an eligible tutorable course, optionally with a tutor/note. Advising Student 1 should
   receive a notification and see the course/note on **Find a tutor**. Sign in as the other Advisor;
   they must not see Student 1. Their recommendation request to Student 1 must be forbidden.

Postman: `GET /api/tutoring-advising`; `POST /api/tutoring-advising/students/<advisee1-id>/recommendations`
as the demo Advisor -> `201`; same POST as Other Advisor -> `403`; `GET /api/tutoring-advising` as
Coordinator -> `403`.

### 7. Coordinator and Admin: reports (EF-26)

1. Sign in as Coordinator, then Admin. Open **Tutoring reports**. Confirm counts by status, course,
   and academic period; requests, acceptance/completion/cancellation rates; average student rating;
   and tutor contributions (completed sessions, hours, average rating, distinct students helped).
2. Filter by date range, course, and tutor; verify every section reflects the filters. Export CSV and
   confirm it contains the displayed report. Choose a date range with no sessions and confirm the
   empty state and disabled export. An invalid date range and malformed course/tutor ID return `400`.
3. Sign in as Tutor 1. **My contributions** shows Tutor 1's own numbers only; attempting the global
   report route returns `403`. Confirm a tutor cannot add `tutorId` to obtain another tutor's report.

Postman: `GET /api/tutoring-reports`; filtered `GET /api/tutoring-reports?from=2026-01-01&to=2026-12-31&courseId=<course-id>&tutorId=<tutor-id>`;
invalid `to < from` and malformed IDs -> `400`; global route as tutor -> `403`; `GET
/api/tutoring-reports/me` as Tutor 1 -> own summary; same as Advising Student -> `403`.

## Known limitations

- Acceptance and completion/cancellation rates use current session statuses; status-transition history
  is not stored. Acceptance rate is current ACCEPTED plus COMPLETED divided by all requests.
- Academic period is the configured term containing session start; sessions outside terms are grouped
  separately. Grades before/after a tutored course do not imply tutoring caused the change.
- Matching and slot generation are derived at read time. Notification delivery is an in-app record.
- The demo fixture needs the base seed and must be run manually against the intended database.

## EF-17–EF-26 traceability

| Requirement | Implementation files and API routes | Walkthrough proof |
|---|---|---|
| EF-17 Eligibility and settings | `peerBridge.service.js`, `PeerBridgeSettings.js`, `peerBridge.routes.js`; `/api/tutor-eligibility`, `/api/tutor-eligibility/me`, `/api/tutoring-settings` | Step 1 |
| EF-18 Volunteering | `peerBridge.service.js`, `PeerBridgeTutorProfile.js`, `VolunteerAsTutorPage.jsx`; `/api/tutor-profiles/me` | Step 2 |
| EF-19 Recommended courses | `peerBridge.recommendation.service.js`; `/api/tutoring-recommendations` | Step 3 |
| EF-20 Tutor match ranking | `peerBridge.recommendation.service.js`, `FindTutorPage.jsx`; `/api/tutor-matches` | Step 3 |
| EF-21 Mutual availability | `peerBridge.recommendation.service.js`, `peerBridge.session.domain.js`; `/api/tutor-matches` | Step 3 |
| EF-22 Student booking and management | `peerBridge.session.service.js`, `PeerBridgeSession.js`, `FindTutorPage.jsx`, `MyTutoringSessionsPage.jsx`; `/api/tutoring-sessions` | Step 3 |
| EF-23 Tutor request/session management | `peerBridge.session.service.js`, `TutorSessionsPage.jsx`; `/api/tutoring-sessions/tutor/me` and session action routes | Step 4 |
| EF-24 Feedback | `peerBridge.session.service.js`, `PeerBridgeFeedback.js`, `SessionFeedback.jsx`; `/api/tutoring-sessions/:sessionId/feedback` | Step 5 |
| EF-25 Advisor recommendations and monitoring | `peerBridge.advisor.service.js`, `PeerBridgeAdvisorRecommendation.js`, `AdvisorTutoringPage.jsx`; `/api/tutoring-advising` | Step 6 |
| EF-26 Reports | `peerBridge.report.service.js`, `peerBridge.report.validators.js`, `TutoringReportsPage.jsx`, `MyContributionsPage.jsx`; `/api/tutoring-reports`, `/api/tutoring-reports/me` | Step 7 |
