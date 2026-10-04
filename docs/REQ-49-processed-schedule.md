# Requirement 49: print a processed schedule

Official requirement (Normal Student / Advising Student): "download or print my processed schedule".
Browser printing satisfies the stated OR, avoids dependencies, and also permits Save as PDF
where the browser provides it. No PDF-generation library or document download endpoint is added.

## Processed-state and ownership rules

`GET /api/registrations/mine/processed-schedule` uses only the authenticated student identity.
The existing middleware permits Normal and Advising Students, and the service checks roles too.
It resolves the current academic term and that student's persisted StudentSchedule.

A non-null `processedAt` is mandatory. Existing `canViewSchedule` rules also apply:

- Normal Student: source TEMPLATE and processedAt present. The assignment service sets this
  timestamp and derives SCHEDULE_ASSIGNED; Normal Students do not use the advising PROCESSED enum.
- Advising Student: source ADVISING, workflowStatus PROCESSED and processedAt present.
  DRAFT, REOPENED, review-ready, pending and other unfinished states are not printable.

No schedule/current term, absent processedAt or an ineligible workflow/source returns `{ data: null }`.
Missing student returns 404; missing login 401; unsupported roles 403. Broken course/slot references,
empty/incomplete processed records and invalid timetables return a useful 409 instead of partial output.
Existing schedule completeness validation is reused without changing it.

Successful responses contain only student full name/student ID, term season/year, processedAt,
course codes/names and assigned slot types/groups/meetings. Responses use Cache-Control: no-store.
No student ID parameter, template export or unrelated student information is accepted/returned.
All feature operations are reads; no schedule, status, seats or registration data is written.

## Frontend and print layout

My schedule has an additive **Print processed schedule** link. It opens `/processed-schedule`,
a standalone student-protected route outside the navigation shell. That page loads the real API,
handles loading/errors/no processed schedule, and enables **Print schedule** only after successful
processed-data loading. The button invokes `window.print()`.

The document shows the student's name/ID, term, Cairo timezone, and every weekly meeting sorted
by day/time/course. Columns are code, name, type, group, day, start, end and room. Optional slot
types need no placeholder rows. Missing names/rooms get readable fallback text.
Print CSS hides the Back/Print controls, uses A4 landscape with margins and compact readable
text, repeats table headers across pages and avoids splitting meeting rows. The application
sidebar is not mounted on this route. React escapes text in course/name/room cells.

## Verification

```powershell
node --test server/src/routes/processedSchedule.routes.test.js
node server/src/integration-tests/run-team-tests.js
npm.cmd run build
npm.cmd run lint
```

The new test file contains 28 HTTP/print-preparation subtests (29 Node-runner results including
the parent). It covers both roles, assigned meetings, ownership, invalid states even with a
processed timestamp, missing data, broken references, optional types, projections, cache headers,
database errors, read-only behavior and chronological print-row preparation without mutation.
No existing tests were edited and no new component/E2E testing framework was installed.
Final browser print-dialog acceptance remains for the user; automated row preparation, API tests,
build and code inspection do not replace that acceptance check.

Existing seed data is sufficient. No seed source or database records are changed for REQ-49.
Read-only checks against the personal database verify Normal and processed Advising fixtures,
review-ready/no-schedule fixtures, unchanged REQ-32/33/34 responses, schedules and seat counts.

## Manual test

1. Open `http://127.0.0.1:5173`. API: `http://localhost:5000/api`.
2. Log in as `normal.student.demo@student.guc.edu.eg` using the seed password already configured locally.
3. Open **My schedule**, then **Print processed schedule**. Direct path: `/processed-schedule`.
4. Expect your name/ID, Winter 2026/2027 and 14 meeting rows for MATH 501, DMET 501, CSEN 501,
   CSEN 503, CSEN 605 and CSEN 502. Every meeting must match your own My schedule, not a destination group.
   Example: MATH 501 lecture group 1, Saturday 08:15–09:45 in H5; tutorial group 1,
   Monday 15:45–17:15 in C3.201.
5. Click **Print schedule**. Verify the print preview contains the student/term and all table columns,
   and does not contain the application sidebar or Back/Print buttons. If browser-added URL/date
   headers are unwanted, disable Headers and footers in your browser's print settings.
6. Choose a printer or the browser's Save as PDF destination, or Cancel. Return using
   **Back to My schedule** and verify registration, totals, assigned slots and eligible groups are unchanged.
7. Repeat as processed Advising Student `mariam.tarek.demo@student.guc.edu.eg` using the locally
   configured seed password. Expect 6 rows for DMET 901, DMET 902 and DMET 904.
   Example: DMET 901 lecture group 1, Saturday 08:15–09:45 in H8; tutorial group 6,
   Thursday 08:15–09:45 in C3.102. This fixture has no labs; printing must still work.
8. Repeat as review-ready Advising Student `mostafa.adel.demo@student.guc.edu.eg`:
   expect **No processed schedule available.**, with Print disabled. A review-visible schedule
   remains viewable under the existing features but is not eligible for this print feature.
9. Repeat as `seif.nader.demo@student.guc.edu.eg` (no taught-course schedule): expect the same clean empty state.
10. Log out and navigate directly to `/processed-schedule`: expect login redirection.
    A staff account should see the existing forbidden page.

Both development servers can be started with the unchanged commands `npm.cmd run dev -w server`
and `npm.cmd run dev -w client -- --host 127.0.0.1 --strictPort` if they are no longer running.

TA explanation: the server authorizes the logged-in student, checks both the processed timestamp
and existing workflow/source rules, validates the persisted meetings, and returns a restricted
projection. The browser renders a print-only document layout without changing any stored data.
