# Requirement 32: registered courses

Only Requirement 32 is implemented. No schema, seed, dependency or previous feature logic changes.
The existing User, AcademicTerm, StudentSchedule and populated Course records are read; no data is written.

## API and assumptions

`GET /api/registrations/mine` accepts the existing session cookie (or development tab token).
Only active Normal and Advising Students may access it. No student ID parameter is accepted:
extra query IDs never change the session identity, and `/mine/:id` is not a route.

Successful responses contain `{ data: { term, hasSchedule, courses, totalCreditHours } }`.
Each course contains `_id`, `code`, `name`, and numeric `creditHours`. Names may be empty.
Courses are deduplicated by their database ID. Hours are summed from Course.creditHours,
not contact hours, slots, academic history or a hardcoded curriculum.

Assumption: registration means the current term's persisted student-visible schedule, matching
Requirement 31. Its existing `canViewSchedule` policy is reused: processed template schedules
for Normal Students; review-visible or processed advising schedules for Advising Students.
Hidden drafts remain inaccessible. This read-only course view does not revalidate timetable
slots; zero-course schedules are valid empty results for Requirement 32.

| Case | HTTP status / result |
|---|---|
| Valid registration | 200, courses and total |
| No current term, no schedule, or zero courses | 200, empty courses and zero total |
| Missing/invalid session, inactive/deleted login account | 401 |
| Staff role, unsupported student type, hidden schedule | 403 |
| Student disappears between authentication and lookup | 404 |
| Broken course reference or invalid credit hours | 409, useful error; no misleading partial total |
| Database unavailable | 503 via existing error handler |
| Unexpected failure | 500 via existing error handler |

## Automated verification

From the repository root in PowerShell:

```powershell
npm.cmd ci --ignore-scripts
node server/src/integration-tests/run-team-tests.js
npm.cmd run lint
npm.cmd run build
```

The existing Node test runner discovers the new HTTP suite (27 subtests) and real database test.
HTTP tests use real Express routes, signed session cookies, auth middleware and error handling,
with mocked Mongoose reads, following the team's existing route-test pattern.
Coverage includes both student types, response structure, codes/names/hours, totals, duplicates,
missing data, role/session rejection, ID manipulation, hidden drafts, invalid references,
zero/fractional hours, errors and read-only behavior.

To also run the existing and new database integration suites, supply a MongoDB replica-set URI:

```powershell
$env:SCHEDULE_TEST_MONGO_URI = 'mongodb://YOUR-TEST-REPLICA-SET/?replicaSet=rs0'
node server/src/integration-tests/run-team-tests.js --live
```

The existing helper creates and drops uniquely named test databases, never the URI's default database.
The new live test verifies real course population, totals, ownership, unchanged schedules and seat
counts, and a deleted course reference. Without the URI, database suites are explicitly skipped.
The repository has no DOM/component test framework; no new testing stack was added. Frontend
loading, success, empty and error behavior is covered by the following manual steps and build/lint.

## First-time startup, step by step

1. Open PowerShell in `SHAYLISOMA-req32` (the fresh clone created inside the original workspace).
2. Run `npm.cmd ci --ignore-scripts` if dependencies are not already installed.
3. Run `Copy-Item server/.env.example server/.env` only if `server/.env` does not already exist.
4. Open `server/.env` in your editor. Set `MONGO_URI` to your own development Atlas database,
   `JWT_SECRET` to a random string of at least 32 characters, and `SEED_PASSWORD` to a demo
   password of at least 8 characters. Leave SMTP fields empty for this feature.
5. If this is a fresh disposable development database, run `npm.cmd run seed` once.
   **This existing command wipes and rebuilds the database in MONGO_URI. Do not run it on a shared database.**
   Existing seeded databases need no migration for Requirement 32.
6. In the first PowerShell window, run `npm.cmd run dev -w server`. Leave it running.
7. Open a second PowerShell window in the same repository and run `npm.cmd run dev -w client`.
8. Open `http://localhost:5173/login` in your browser. The backend runs on port 5000.
   Alternatively, `npm.cmd run dev` starts both processes in one terminal.

## Positive UI checks

1. Log in as `normal.student.demo@student.guc.edu.eg` using your `SEED_PASSWORD`.
   The development login page's Demo accounts control can fill credentials for you.
2. Click **Registered courses** in the sidebar. On a small screen, open the navigation drawer first.
   Direct address: `http://localhost:5173/registered-courses`.
3. Check the Course code, Course name and Credit hours columns. Add the displayed hours:
   they must equal **Total registered credit hours**. If there are more than 20 courses, use
   the table pagination to inspect the remaining rows; the total includes every page.
4. Refresh. The same persisted registration should appear.
5. Open the user menu, log out, then log in as `mostafa.adel.demo@student.guc.edu.eg`.
   This seeded Advising Student has a review-ready schedule. Repeat steps 2–4.
6. For an empty schedule state, use `seif.nader.demo@student.guc.edu.eg`: the existing seed skips
   taught-course schedules for semester 8. Expect an explanatory empty state and total 0.
7. Open browser developer tools (F12), select Network, choose Slow 3G, and refresh the page.
   Observe the table skeleton while the request is pending, followed by the course list.
   Restore No throttling afterwards.

## Negative UI checks

1. Log out, then visit `/registered-courses`: you must be redirected to login.
2. Log in as `admin.demo@guc.edu.eg`: the sidebar must not offer Registered courses, and
   typing its URL must show the existing forbidden page. Repeat with Coordinator/Advisor if desired.
3. Log in as `hadeer.sameh.demo@student.guc.edu.eg` (advising draft): expect a useful
   schedule-not-ready error rather than draft courses or a total.
4. While a student's registration page is open, stop only the backend with Ctrl+C. Navigate Home
   and back to Registered courses. Expect an error with **Try again**, not a crash or a fake zero.
   Restart the backend, click Try again, and confirm recovery.

## Postman checks

Import `docs/postman/REQ-32.postman_collection.json`. Set collection variables `password` to
your SEED_PASSWORD and `email` to a seeded student's email. Keep `baseUrl` as
`http://localhost:5000/api`. Postman retains the login cookie automatically.

1. Send **Log in** (POST `/auth/login`); expect 200.
2. Send **My registered courses**; expect 200 and the data shape described above.
3. Set `otherStudentId` to another student's MongoDB `_id` from Compass. Send **Ignore injected ID**.
   It must return the same courses as step 2, not the other student's courses.
4. Send **Reject ID path**; expect 404.
5. Clear Postman's cookies for localhost and repeat **My registered courses**; expect 401.
6. Change `email` to `admin.demo@guc.edu.eg`, log in again, and GET registration; expect 403.

For corrupt-data checks, use only a disposable database copy in Compass. Save the target
StudentSchedule document first. Set `items` to `[]` to check a saved empty schedule (200/0),
then restore it. Replace one `items.course` ID with a new nonexistent ObjectId to check the
409 error and absence of a partial total, then restore it. Remove the student's schedule only
in that disposable copy to verify the missing-schedule empty state, then restore it.
These deliberate fixture edits are test preparation, not writes made by the feature.

## Verify the database was not changed by viewing registration

1. Connect Compass to the same development database as MONGO_URI.
2. In `users`, find your student by email and copy their `_id`.
3. In `studentschedules`, filter `{ student: ObjectId("PASTE_ID") }`. Export matching documents
   as Extended JSON before viewing registration. Note `items`, `version`, `processedAt`, and `updatedAt`.
4. Also export `courses`, `slots` (including `assignedCount`) and the student's `users` document.
5. Open Registered courses, refresh several times, and send repeated GET requests in Postman.
   Do not run other mutation actions during this comparison.
6. Export the same documents again. Compare their fields: course references, hours, seat counts,
   schedule version, timestamps and student profile must be unchanged. The new service only uses reads.

TA explanation: the session identifies the student, existing schedule visibility rules authorize
the current-term record, Mongoose populates its courses, and a Map counts each course once.
The server sums credit hours and the React page displays the result with shared loading/empty/error components.
