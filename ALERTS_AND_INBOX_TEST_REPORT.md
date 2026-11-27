# Advisa alert and inbox test report

Run date: 26 November 2026, Africa/Cairo. Checkout: chore/perf-optimizations, HEAD 4ea37c7, with existing uncommitted application changes. The fetched origin/main history was already contained in HEAD (153 ahead, 0 behind), so I left the dirty checkout in place. The requirement baseline was the repository's All the requirements (md).md, entries 118, 120 and 121. Browser observations used the running localhost app in the Codex in-app browser and its existing demo accounts. This run changed demo notification read flags through the UI. It did not seed, change term dates, or submit requests on the configured remote database. Docker Desktop was briefly started while checking local test options and was stopped on request. No Docker tests ran.

## 4. Coordinator action alerts · REQ-120

The table depends on Req 5 and requires an alert when a graduation plan is submitted or when one of the four request types requires action. All five event definitions select Coordinator recipients, but a search of production code found no reference to these event keys outside the registry. The publisher consumes the keys generically. The owning workflows need a call at the successful transition for delivery to start.

| Fixture and canonical transition to exercise | Status and evidence |
| --- | --- |
| Graduation plan. Use an eligible advising student, build a fresh plan as Advisor and submit it from Graduation Plans. Confirm it appears in the Coordinator review queue. | **Blocked.** The owner exposes POST /api/graduation-plans/:id/submit. The submit path does not publish GRADUATION_PLAN_SUBMITTED. |
| Exit exam. Sign in as an eligible student, select the qualifying course in My Exit Exams and submit. Confirm the request appears under Coordinator Exit-exam decisions. | **Blocked.** The owner UI exists, but the transition does not publish EXIT_EXAM_SUBMITTED. Will require a fresh eligible fixture to verify submission and inbox behavior together. |
| Mandatory-course removal. Submit a fresh removal through the advising workflow for an applicable mandatory course. Stop at the Coordinator removal queue. | **Blocked.** The removal router is mounted, but the transition does not publish MANDATORY_REMOVAL_SUBMITTED. |
| Extra hours. As Advisor, use a fresh eligible student with a current saved advising draft and eligible course, submit a valid request, then check it is pending under Coordinator Extra Hours Review. | **Blocked for REQ-120.** Existing isolated HTTP tests passed the submission and Coordinator queue/detail cases. The live demo also showed an existing extra-hours item in Coordinator Pending work. The submit path does not publish EXTRA_HOURS_SUBMITTED. |
| Financial reversal. In an isolated test environment, start from a settled test financial record and submit a reversal for Coordinator action. | **Blocked.** Financial records are available, but no reversal submission route or FINANCIAL_REVERSAL_SUBMITTED publisher was found in production code. No payment or reversal was executed. |

For each retest, start with a separate fixture and record the student, object ID and pre-submit status. Use the owning UI to submit, verify successful API persistence and coordinator-action status, then wait for the next worker scan. In a fresh Coordinator session, open Notifications, match the title and message to that fixture, and follow any link to the intended object or queue without a role denial. Compare the same event in fresh Student, Advisor and Admin sessions and confirm zero matches in both the inbox and the authenticated list endpoint. Record the event and link alongside the workflow item ID. A seed alert or directly published event cannot establish that the owning transition fired.

Executed evidence: the event recipient unit test passed with mocked reads and writes. The live Coordinator had seven existing alerts and the unrelated normal Student had four of their own. This is a role smoke check only. Since no fresh canonical event was generated, fresh alert naming, links and the three negative recipients were **Blocked** for every case. The DB-backed recipient and delivery tests skipped because SCHEDULE_TEST_MONGO_URI was unset.

## 5. Probation email · REQ-118

**Blocked for real delivery.** The configured server environment had neither SMTP nor EMAIL_OVERRIDE_TO. No actual inbox receipt, Farida exclusion at delivery time, or post-delivery restart deduplication was observed. The server starts the worker immediately and schedules a scan every 60 seconds. Source review showed a current-term scan for active Advising Students in probation with exactly two consecutive probation semesters. Delivery rechecks eligibility and the warning explicitly mentions possible university termination if probation continues the following semester. The queue key includes the current term and is scoped to the recipient. These findings are source evidence. The retry and receipt integration checks skipped with the database suite.

1. With the database isolated, seed Noha Emad (noha.emad.demo@student.guc.edu.eg) and Farida Samir. Before boot, confirm their active state, student type, standing and counters of two and one after seeding. Record the current term ID.
2. Configure working SMTP and EMAIL_OVERRIDE_TO to a controlled inbox. Start the API and note the startup time. Allow the startup scan and the next minute scan.
3. Capture one actual received message, its received timestamp, subject, intended recipient in the override subject, and the termination warning. Check the receipt record for Noha and the same term.
4. Search the inbox and delivery records for Farida's warning and expect none. Wait through another scan, restart against the same database without reseeding, and compare receipt ID and inbox counts. Expect one completed delivery for Noha for the term. Console output confirms generation only.

## 6. Advising deadline reminders · REQ-121

**Passed at unit level, blocked end to end.** The time tests passed for both 09:00 Cairo milestones, DST, latest missed milestone and cutoff. The running demo's current term showed an advising close of 3 December at 23:59 Cairo, outside the three-day window on the test date. No isolated database and controlled worker run was established. Advisor scoping, no-draft inclusion, processed exclusion, coordinator summary, Admin exclusion and duplicate prevention were not observed end to end. Source uses the assigned active advising student workflow status and excludes PROCESSED. It does not require a saved draft. The delivery resolver rebuilds the list at send time and scopes Advisors to their own assignments. Reminders target active in-system Advisors and active Coordinators. The queue key includes term, deadline revision and milestone.

1. Prepare two active in-system Advisors, a Coordinator and an Admin in an isolated database. Assign one open student to each advisor, including a student with no draft. Also assign one processed student as a negative control. Record IDs and the current term deadline.
2. Hold the same deadline through the run. Exercise 08:59 and 09:00 Cairo three calendar days before it, then the same boundary one day before it. For service-level verification, pass controlled timestamps to queueAdvisingAlerts and drainNotificationDeliveries. Also verify the API worker entry point with a controlled test clock or adjusted isolated deadline.
3. For each milestone, log in as both Advisors and check that the reminder count and names contain only their assigned open students. Open the linked Advising Students screen.
4. Open Coordinator Notifications. Expect one reminder with both open students and a working Students link. Expect the processed student to be absent across summaries and the Admin to have no equivalent reminder.
5. Scan again within each milestone and compare IDs and counts for duplicates. Scan at the deadline and afterward and confirm no new reminder, including when an undelivered reminder exists at cutoff.

## 7. Shared inbox and schedule UI

| Step | Observed result |
| --- | --- |
| Coordinator → Notifications → All → Unread | **Passed on demo account.** All showed seven, two unread. Enter selected Unread. |
| Tab, Enter, Escape on an alert | **Passed.** Tab from the alert row moved to its named mark-read button with focus-visible. Enter on the row opened the approval alert dialog, and Escape closed it. Opening automatically marked it read. Unread fell from two to one, the opened item disappeared from Unread and returned under All with its read label. The separate single-item mark button was reached by keyboard but was not independently activated. |
| Mark all as read | **Passed.** Enter activated the bulk control. Unread reached zero, the button disabled and the caught-up message appeared. All still showed seven. |
| Inbox at 1440, 1024 and 390 px, height 800 px | **Passed for the Coordinator sample.** Summary was beside the feed at 1440 and below it at 1024 and 390. No horizontal document overflow at any width. At 390, document scroll height was 1184 px, with the summary below the initial viewport in page flow. |
| Normal Student → Notifications → My schedule | **Passed for the seeded link.** The schedule notification action opened the student's own My schedule route. This is not a REQ-120 alert link. |
| My schedule responsive header | **390 px passed for sampled schedule.** Loaded mobile capture showed Calendar, Sync and Print in view. Document scroll width was 381 px at a 390 px viewport. The previously reported page overflow was not reproduced on this schedule. At 1024 px the main element reported a 1150 px scroll width while the document remained at 1024 px. This records internal overflow only. |
| Calendar keyboard controls | **Passed for the connected dialog.** Tab moved from Calendar to Sync with focus-visible. Enter on Calendar opened the dialog, which displayed last sync and schedule-changed text. Escape closed it and restored focus to Calendar. Sync and Disconnect were not executed. |
| Advisor and Admin inbox UI | **Not run.** Coordinator and normal Student were exercised. The live views do not establish four-role inbox coverage. |

## Reproduction commands and code evidence

- node --test server/src/services/calendarAlerts.test.js server/src/integration-tests/notification-delivery-regressions.test.js — 6 passed, 1 skipped due to unset SCHEDULE_TEST_MONGO_URI.
- node --test server/src/routes/extraHours.audit.test.js — 98 passed, including the suite and its subtests. The suite uses isolated HTTP fixtures with mocked persistence.
- server/src/services/notificationEvents.js and notificationPublisher.service.js — event definitions and dispatch.
- server/src/services/advisingAlerts.service.js, alertWorker.js and notificationDelivery.service.js — eligibility, time, scan cadence and delivery handling.
- server/src/routes/notification.routes.js — authenticated list, unread count, mark one and mark all endpoints.
- client/src/features/notifications/pages/NotificationsPage.jsx — filter, detail dialog and read actions.

TA explanation: I verified the inbox separately from event creation. A working inbox and a passing recipient unit test do not show that a real submission fired; that requires a fresh workflow item and a Coordinator receipt tied to it. I checked Cairo reminder boundaries in tests, while SMTP and database-backed delivery still need an isolated run.
