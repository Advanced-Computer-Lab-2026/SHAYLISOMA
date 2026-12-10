# Advisa PeerBridge

PeerBridge lets eligible Normal Students volunteer to tutor courses, and lets Advising Students find
available tutors, request and manage sessions, and exchange feedback. Advisors can recommend courses
and monitor their assigned Advising Students. Coordinators set eligibility criteria and review
participation reports; Admins can review the same global reports.

## Roles and pages

- **Normal Student (tutor):** My tutor eligibility, Volunteer as a tutor, Tutoring requests and
  sessions, My contributions.
- **Advising Student:** Find a tutor, My tutoring sessions.
- **Advisor:** Tutoring (recommend courses and monitor assigned Advising Students).
- **Coordinator:** Tutor eligibility, Tutoring criteria, Tutoring reports.
- **Admin:** Tutoring reports.

## API routes

- `GET /api/tutor-eligibility`, `GET /api/tutor-eligibility/me`
- `GET/PATCH /api/tutoring-settings`
- `GET/PUT/DELETE /api/tutor-profiles/me`
- `GET /api/tutoring-recommendations`, `GET /api/tutor-matches?courseId=...&duration=30|60|90`
- `GET /api/tutoring-sessions/me`, `GET /api/tutoring-sessions/tutor/me`,
  `POST /api/tutoring-sessions`, `PATCH /api/tutoring-sessions/:sessionId/reschedule`,
  `PATCH /api/tutoring-sessions/:sessionId/cancel`, `PATCH /api/tutoring-sessions/:sessionId/accept`,
  `PATCH /api/tutoring-sessions/:sessionId/decline`,
  `PATCH /api/tutoring-sessions/:sessionId/tutor-cancel`,
  `PATCH /api/tutoring-sessions/:sessionId/complete`,
  `POST /api/tutoring-sessions/:sessionId/feedback`
- `GET /api/tutoring-advising`,
  `POST /api/tutoring-advising/students/:studentId/recommendations`
- `GET /api/tutoring-reports` (Coordinator/Admin; optional `from`, `to`, `courseId`, `tutorId`),
  `GET /api/tutoring-reports/me` (Normal Student; own contribution only)

## Data and matching

Eligibility reads final `CourseResult` records and the singleton `PeerBridgeSettings`. PeerBridge-owned
collections hold tutor profiles, sessions, unique booking-slot reservations, tutor acceptance locks,
feedback, advisor recommendations, and optional demo-fixture manifests. Notifications use the shared
Notification collection. A tutor needs at least a configured grade in a course and the configured
number of completed academic periods before volunteering.

Tutor match score is out of 100: course compatibility 40, availability overlap 30, performance 20,
and workload 10. Performance is the tutor's mean rating from students, neutral at 3/5 when unrated;
workload rewards fewer active sessions. At equal scores, more completed sessions wins, then earlier
volunteering date. Current session statuses are used for acceptance/completion/cancellation rates;
acceptance counts current `ACCEPTED` and `COMPLETED` sessions divided by all requests.

## Demo fixture

Run after the project's normal seed, from the repository root, only against the intended database:

```powershell
node server/src/features/peerBridge/seedPeerBridgeDemo.js --apply --expect-db <db-name> --demo-data
```

The script is opt-in and idempotent. It creates labeled PeerBridge demo users/results/profiles,
sessions, feedback, advisor recommendations, notifications, and a cleanup manifest. It is not run by
server startup. See `PEERBRIDGE_TEST_PLAN.md` for accounts and the ordered demo.

## Known limitations

- Session rates are based on each request's current status because the session record does not keep
  a status transition history.
- A session is assigned to the academic period whose date range contains its start; sessions outside
  configured terms are grouped as “Outside academic terms.”
- CSV exports the report data currently displayed by the global reports page.
- The standalone MongoDB booking path uses PeerBridge reservation keys and short-lived tutor locks;
  cross-process guarantees depend on MongoDB enforcing the unique indexes.
- Course result before/after monitoring uses the nearest prior/later final result around the tutoring
  term; it does not claim causation.
