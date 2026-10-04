# Requirement 34: eligible destination groups

Normal Student: "view eligible destination group numbers and their complete weekly schedules
for a whole-schedule swap". The official rules require the same academic term and exactly
the same registered course-code set.

## Read-only API and eligibility

`GET /api/registrations/mine/eligible-swap-groups` uses the existing authenticated identity
and Normal Student middleware. The registration service resolves the current academic term,
student visibility and persisted course records. No caller-supplied student/term is used.

Candidate ScheduleTemplates are queried using that term's `_id` and `isPublished: true`.
The current template ID is excluded. **Assumption:** the current group is not a meaningful
destination, so it is excluded even though the wording does not explicitly settle this.
No extra major, semester, capacity or deadline restriction is imposed by this view.
Major and semester are returned to disambiguate group numbers across cohorts.

For each candidate, normalize course codes with the existing Course normalizer, build unique
Sets for student and destination, require equal sizes, and require every student code in the
destination Set. Ordering and repeated course references do not affect equality.
Repeated identical slot references are deduplicated. Distinct lecture/tutorial/lab slots still
retain every weekly meeting. Only complete, published templates with valid current references
are displayable: the existing schedule validator rejects missing components, clashes,
unpublished offerings and cross-term slots. A broken candidate is omitted; a corrupt student
registration produces the existing error, never another student's data.

Response: `{ data: { term, groups: [{ _id, groupNumber, major, semester, items }] } }`.
Items contain course code/name/ID and selected slots with type, groupNumber and all meetings.
No personal student details or offering internals are returned. Missing term/schedule/courses
or no eligible candidates returns an empty groups array. The UI supplies loading, retry/error
and empty states and reuses WeeklySchedule without modifying it.

## Demo data

The existing seed already had exact-match groups 1–3 and different-course cohorts, but lacked
dedicated missing/extra/historical examples. The additive `eligibleSwapGroupsSeeder` adds:

- CS semester 5 group 91: current term, missing MATH 501.
- Group 92: current term, same original courses plus demo elective CSEN 934.
- Group 93: current term, MATH 501 replaced by CSEN 934 (same count, different codes).
- Group 94: Winter 2024/2025, exact original course set and complete historical slots.

The source is the existing current-term CS semester 5 group 1. One deterministic demo elective
and its early-morning lecture are added; historical offerings/slots use a separate past term.
Existing student schedules and slots are not edited. All four examples pass the existing
complete-template validator. The new seeder is registered after standard templates for future
fresh seeds. During implementation, only this additive module was run against the verified
personal `shaylisoma_req32` database. No database reset or full reseed was performed.

## Verification

```powershell
node --test server/src/routes/eligibleSwapGroups.routes.test.js
node --test server/src/routes/registration.routes.test.js server/src/routes/registrationDetails.routes.test.js
node server/src/integration-tests/run-team-tests.js
npm.cmd run build
npm.cmd run lint
```

The REQ-34 file has one set-comparison test and 30 HTTP subtests (32 Node-runner results
including the parent). It covers exact/reordered/duplicate sets, missing/extra/different codes,
term boundaries, all slot types and multiple meetings, roles, ID injection, empty states,
missing records, broken references, safe projections, database errors and read-only behavior.
The existing Node tests remain unchanged. There is no component/DOM testing framework.
The separate live integration suites skip without their explicit test URI.

Read-only checks against the configured personal database verified groups 2 and 3, identical
REQ-32/33 responses before and after the new GET, unchanged student schedules, and unchanged
slot seat counts. The user's final browser acceptance test remains for the user.

## Manual test

1. Open `http://127.0.0.1:5173`. Backend: `http://localhost:5000/api`.
2. Log in as `normal.student.demo@student.guc.edu.eg`, using the seed password already configured locally.
3. Click **Eligible schedule groups**, or visit `/eligible-swap-groups`.
4. Expect **CS semester 5 groups 2 and 3**. Current group 1 and invalid examples 91–94 must not appear.
   Other course-set cohorts must not appear either.
5. Expand **Group 2**. Expect this exact code set, regardless of order:
   `{ MATH 501, DMET 501, CSEN 501, CSEN 503, CSEN 605, CSEN 502 }`.
6. Check every meeting below (Cairo time). Lectures use slot group 1; tutorials and labs use slot group 2.

| Course | Type | Day | Time | Room |
|---|---|---|---|---|
| MATH 501 | Lecture | Saturday | 08:15–09:45 | H5 |
| MATH 501 | Tutorial | Sunday | 10:00–11:30 | C3.207 |
| DMET 501 | Lecture | Sunday | 08:15–09:45 | H5 |
| DMET 501 | Tutorial | Monday | 10:00–11:30 | C3.207 |
| CSEN 501 | Lecture | Monday | 08:15–09:45 | H5 |
| CSEN 501 | Tutorial | Sunday | 11:45–13:15 | C3.107 |
| CSEN 501 | Lab | Monday | 11:45–13:15 | C6.103 |
| CSEN 503 | Lecture | Tuesday | 08:15–09:45 | H5 |
| CSEN 503 | Tutorial | Saturday | 13:45–15:15 | C3.107 |
| CSEN 605 | Lecture | Wednesday | 08:15–09:45 | H5 |
| CSEN 605 | Tutorial | Thursday | 13:45–15:15 | C3.107 |
| CSEN 502 | Lecture | Thursday | 08:15–09:45 | H5 |
| CSEN 502 | Lecture | Saturday | 10:00–11:30 | H3 |
| CSEN 502 | Tutorial | Wednesday | 15:45–17:15 | C3.201 |

7. Expand Group 3: it must have the same six codes and its own meetings. Viewing either group
   must not change My schedule, Registered courses, totals or assigned course details.
8. Refresh and repeat. Use the Home breadcrumb/Back button to leave the page.
9. Log in as Advising Student `mostafa.adel.demo@student.guc.edu.eg`: the navigation item must
   be absent, and direct navigation to `/eligible-swap-groups` must be forbidden.
10. Log out and visit the URL: expect a login redirect. Network throttling exposes the loading
    state; a stopped backend produces an error/retry state instead of fake results.

No swap request, acceptance, seat reservation or Requirement 49 functionality is implemented.
