# Requirement 33: assigned course details

Official wording: Normal Student / Advising Student: "select a registered course and view its
assigned lecture, tutorial and lab details".
Source: `GUC_316_70_71577_2026-09-27T06_59_26.xlsx`, Functional Requirements, row 34 (requirement 33).

## API and ownership

`GET /api/registrations/mine/courses/:id` takes a course ObjectId. Identity comes from the
existing authenticated session, never a student ID in a request. Normal and Advising Students
use the existing registration visibility policy. The selected course must be in their current
registration. Only slot IDs saved under that course in their StudentSchedule are queried;
the endpoint does not list available offering slots or read someone else's schedule.

Response: `{ data: { course: { _id, code, name, creditHours }, slots: [...] } }`.
Each slot contains `_id`, `type`, `groupNumber`, and `meetings` with `day`, `startTime`, `endTime`,
and `room`. Every assigned meeting is returned. Repeated slot IDs are deduplicated.
Missing optional types are valid; a course with no assigned slots returns an empty array.
Deleted slot references and slots belonging to another course/term return 409 with a useful message.
Unregistered/missing courses or schedules return 404; malformed IDs return 400;
missing sessions return 401; disallowed roles/hidden schedules return 403.

All operations are read-only. No model, schema, seed or Requirement 32 calculation changes.
The original registered-course endpoint, its response and its tests remain unchanged.

## Automated checks

```powershell
node --test server/src/routes/registrationDetails.routes.test.js server/src/routes/registration.routes.test.js
node server/src/integration-tests/run-team-tests.js
npm.cmd run build
npm.cmd run lint
```

Requirement 33 has 26 HTTP subtests using the existing Node test runner and mocked Mongoose
reads. They exercise real authentication middleware and HTTP responses, both student types,
different assignments for the same course, all three slot types, multiple meetings, optional
types, empty assignments, ownership, invalid IDs, broken references, duplicates, output
projection, read-only behavior and database failures. Requirement 32's 27 subtests remain intact.
The existing repository has no component/DOM test framework; no new framework was installed.
Database integration suites require their separately configured test URI; do not point a
destructive test suite at shared data. No seed rerun is needed for this feature.

## Manual testing

1. Backend: `npm.cmd run dev -w server`, at `http://localhost:5000/api`.
2. Frontend: `npm.cmd run dev -w client -- --host 127.0.0.1 --strictPort`, at
   `http://127.0.0.1:5173`. If both servers are already running, leave them running.
3. Log in as `normal.student.demo@student.guc.edu.eg` with the seed password already configured
   locally. Open **Registered courses**. Check that course credit hours and the total still appear.
4. Click **View details** beside **CSEN 501 - Data Base I**.
5. Expect lecture group 1: Monday 08:15-09:45, H5; tutorial group 1: Monday 10:00-11:30,
   C3.301; lab group 1: Tuesday 10:00-11:30, C6.105. Times are Cairo time.
6. Refresh the details page. Use its Back button or Registered courses breadcrumb to return.
   Confirm that the list and total have not changed.
7. Log out and log in as `mostafa.adel.demo@student.guc.edu.eg` with the locally configured
   seed password. Open Registered courses and select **CSEN 202 - Introduction to Computer Programming**.
8. Expect lecture group 1: Wednesday 08:15-09:45, H2; tutorial group 6: Sunday 10:00-11:30,
   C3.108; lab group 6: Monday 10:00-11:30, C6.104.
9. Select other registered courses. If a type is absent, expect a clean "No lab assigned"
   (or lecture/tutorial) state. Every meeting of an assigned slot should appear.
10. Replace the course ID in the details URL with `invalid`: expect an error and a way back.
    Use a valid but nonexistent ObjectId: expect a not-found error, not another course's details.
11. Log out and visit the details URL: expect login redirection. A staff account must not access it.
12. Use Network throttling and refresh to see loading; temporarily stop the backend and retry
    to see the error/retry state. Restart it and click Try again to recover.

The values above were verified against the existing personal test data; reassignment or
editing slot meetings later can legitimately change them. No database changes were made for this feature.

TA explanation: the registration service authorizes the student and course; the details service
looks up the student's saved slot references, validates their course/term, and projects only
display fields. The page groups these assigned meetings into lecture, tutorial and lab sections.
