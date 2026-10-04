# Testing schedules with the other team modules

These tests sit beside `routes/`, `services/` and `validators/`. The existing test files stay
where they are. The new tests use Node's built-in test runner, the real Express app and a real
MongoDB replica set. No new npm packages are needed.

| File | What it checks | Teammates it helps |
| --- | --- | --- |
| `course-offerings-and-schedules.test.js` | Assigned offerings/slots cannot be unpublished or deleted; capacity edits cannot remove reserved seats, including simultaneous assignment; invalid meeting edits cannot expose a clashing student calendar. | Persons 6 and 7 |
| `course-catalogue-and-schedules.test.js` | Course renames appear in the calendar; referenced course deletion rolls back; schedule selections and seat counts survive catalogue changes. | Persons 5 and 7 |
| `student-accounts-and-schedules.test.js` | Deactivation rejects an existing cookie; reactivation restores access; profile/directory show derived workflow status; advisor reassignment preserves advising schedules and seats. | Persons 2, 3, 4 and 7 |
| `registration-data-from-schedules.test.js` | Persisted and populated course/slot references, components, multi-meeting lectures, rooms, capacities, reassignment and current-term selection. | Persons 7, 8 and 10 |
| `seeded-schedules-for-team-testing.test.js` | Published templates validate; ten Normal Students share courses across two groups; all seat counts reconcile; seeded visibility works; rebuilding twice produces the same scenario. | Everyone |
| [weekly-calendar.test.js](../../../client/src/features/schedules/tests/weekly-calendar.test.js) | Full calendar bounds, days off, every meeting, compact-preview fallback and today's Cairo weekday across midnight and seasonal UTC offsets. | Persons 7 and 8 |

The registration test verifies **existing schedule APIs and data**. The registered-course,
group-option, swap and download features remain their owners' work; this suite does not claim
to implement or test future endpoints.

## Run all current tests

From the repository root, without MongoDB:

```powershell
node server/src/integration-tests/run-team-tests.js
```

This runs existing server tests plus the calendar tests. Database tests explicitly skip when
`SCHEDULE_TEST_MONGO_URI` is absent. A skipped integration test is not a live database pass.

To run everything against an owned Atlas database or local replica set:

```powershell
$env:SCHEDULE_TEST_MONGO_URI = 'mongodb://127.0.0.1:27017/?replicaSet=schedule-tests'
node server/src/integration-tests/run-team-tests.js --live
```

Use your own replica set URI. `--live` fails immediately if the variable is missing, so CI
cannot silently skip database coverage. Atlas must permit the testing account to create and
drop temporary databases and use transactions. The URI is never written to a committed file.

Each new suite creates a separate `team_schedule_tests_<uuid>` database. It drops **only that
generated database** after the test, even when assertions fail. The original schedule HTTP
test similarly owns its `req28_schedule_tests_<uuid>` database. The URI's default database and
the developer's `server/.env` database are not used. The seed test invokes the seeders inside
its generated database; it does not run the destructive `npm run seed` command.

GitHub's PR checks start a disposable MongoDB 8.0 replica set and run this same `--live`
command, as well as lint and the client build.

## Run one module while developing

Set `SCHEDULE_TEST_MONGO_URI` first for a live suite, then:

```powershell
node --test server/src/integration-tests/course-offerings-and-schedules.test.js
node --test server/src/integration-tests/student-accounts-and-schedules.test.js
node --test client/src/features/schedules/tests/weekly-calendar.test.js
```

`helpers/test-environment.js` builds two published groups with the same two courses, shared
lectures, separate tutorials/labs, two Normal Students, one Advising Student, two Advisors,
a Coordinator and an Administrator. Catalogue and offerings are created through their real
HTTP APIs. `request`, `assign`, `storedSchedule`, `seatCounts` and `createAdvisingSchedule`
are reusable helpers. Cookies remain unchanged between requests so account tests really
exercise session invalidation. Passwords are hashed; SMTP is disabled.

For a new integration test, import `databaseOptions` and `startTestEnvironment` from the
helper, pass the options to `test`, and create the environment inside its callback. Keep
subtests sequential when they share the same scenario. Use an `empty` environment for a
different seeding scenario. Do not alter shared models or add guessed endpoints to make a
test pass.

## What the failures mean

- A catalogue or account failure usually means a related module has changed or deleted a
  reference that a saved schedule still needs.
- A registration failure means Person 8's reader may no longer get the persisted fields it
  expects. Inspect the actual API response before changing either module.
- A capacity failure means there may be more assigned students than seats. The race test
  pauses one capacity write and performs a real assignment before resuming it; it uses no
  timing guesses and does not mock the transaction or HTTP response.
- The meeting-edit test permits an upstream API to reject a student clash itself. If it
  accepts the edit, the student reader must deny the invalid calendar while staff can inspect
  it. The current offering API checks room conflicts; a broader meeting-edit policy belongs
  to the offering owner and team agreement.

These are automated HTTP/database and calendar-calculation tests. They complement the
Postman collection and manual browser walkthrough; they do not automate browser clicks or
test the PDF/download UI that has not been built yet.

For the TA: these tests check that teammates' modules preserve the same saved schedule and
seat reservations, using real routes and transactions rather than only mocked service calls.
