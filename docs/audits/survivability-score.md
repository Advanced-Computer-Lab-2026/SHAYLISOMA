# Survivability score audit

10 December 2026 · Advisa Sprint 3 · Baseline `2a260fd` · Local feature branch

The revised feature passed the release checks below on an isolated MongoDB replica set and with Advisa’s standard seed. It is ready for team review. The revision and evidence are local.

## Product acceptance

| Contract | Expected behavior |
| --- | --- |
| REQ-22, REQ-25 and REQ-27 · Offerings | Administrators can save an incomplete draft. Completed, in-term midterm and final entries are required to publish. A published offering keeps a complete timeline when edited. |
| REQ-24 · Copy | The target contains unpublished drafts. In-range assessments shift with the target term and become tentative. The result identifies assessments omitted because their shifted dates fall outside the target. |
| REQ-58 and REQ-70 · Draft and previews | Advisors and Coordinators see the persisted draft score. What-if scores use published offerings and the same eligibility rules as the course picker. Slot selection and approval still follow the existing schedule rules. |
| REQ-31 · Schedule visibility | Normal Students see their own processed assignment. Advising Students see a complete draft once it is sent for review and can see their final schedule. Staff access follows the underlying schedule permissions. |
| Sprint 3 · Score interpretation | The score uses Cairo dates, exam overlaps, exams on the same day, consecutive exam days and workload per teaching week. It guides planning. Incomplete data suppress a definitive number, tentative dates are labelled, and known issues remain visible. |

The course requirements describe the underlying offering and scheduling workflows. The Sprint 3 scoring rules come from the branch’s existing scorer and fixtures. The numeric weights and thresholds were preserved. See [course requirements](../../All%20the%20requirements%20%28md%29.md), [score rules](../../server/src/services/survivability.js) and [timeline rules](../../server/src/services/courseTimeline.js).

## Findings and retest evidence

| Priority | Reproduction at baseline | Expected and observed impact | Fix and retest |
| --- | --- | --- | --- |
| P1 · Missing standard-seed timelines | Run `npm run seed` and query published offerings missing `MIDTERM` or `FINAL`. The result contained EVAL 951–954. | A published offering is expected to supply the assessment dates needed to score a schedule. Four evaluation offerings were inserted after the timeline seeder and could yield incomplete scores. | The evaluation installer now creates their timelines with the offerings. The live seed regression asserts zero published offerings missing either assessment type, including on a standard reseed. |
| P1 · Invalid calendar dates | Submit `2027-02-30` in a timeline update. The baseline validator accepted it. Open an unpublished Winter offering and enter a date outside the term. The draft accepted a value that would later block publication. | The timeline should reject impossible days and identify the field when a date lies outside the term. Rollover could distort which teaching week received the event. | ISO calendar validation rejects rollover. The service returns an indexed date error for out-of-term inputs. In the browser the invalid date gained focus and an inline explanation. Valid February and April dates saved and persisted after reload. |
| P1 · Lost timeline edits | Open the same offering in two editor sessions and submit different edits from the same snapshot. Both requests could replace the entire array. | The successful first edit should be preserved and the other editor should receive recovery instructions. | The editor sends the snapshot timestamp in `If-Match`. A real concurrent HTTP test saw one 200 and one 409 and confirmed the winning timeline remained in MongoDB. A separate test confirmed a published timeline cannot be emptied. |
| P1 · Score request failure disappears for students | Load a schedule and fail its score request. The student view conditionally rendered the result only after a successful fetch. | The timetable should remain available and an explicit retry should be visible. | In the browser an isolated one-shot 503 returned a labelled error with **Try again**. The timetable stayed visible and retry restored 100/100. Evidence `student-score-retry.jpg`. |
| P2 · Inaccurate what-if results | Ask for IDs outside the eligible set or maintain a course picker while the draft updates. The endpoint could score unavailable courses. The picker was keyed on candidate IDs and its GET cache, even when the saved draft changed. | Scores should describe eligible additions to the current persisted draft and should distinguish no preview from a valid preview. | The server reuses REQ-70 eligibility. Version checks hide old previews, messages cover fetch and retry states, and candidates are fetched in groups of up to 60. The browser previewed CSEN 1002 at 28/100, then saved it, reloaded, and saw the same score and both affected exams. Removing it restored 100/100. Evidence `advisor-course-previews.jpg` and `advisor-same-day-warning.jpg`. |
| P2 · Confusing partial or tentative results | Open a score with missing exam entries or shifted tentative dates. The baseline summary could say no problems when only a portion of the timeline was available, and the headline did not disclose tentative dates. | Readers need to know how much confidence to place in the number. A known clash still needs attention. | The card labels incomplete and tentative results, withholds the definitive score for incomplete data, and surfaces known reasons. Tests cover tentative inputs, missing assessments and exact course IDs in reasons. |
| P2 · Staff read-only score missing | As Administrator, open Student schedules and view an advising student’s current schedule. At baseline only the student’s own weekly page and the builder offered the score. | The score should follow the same visibility as the schedule when staff are reviewing it. | An authorized staff score endpoint and read-only schedule card use REQ-31 visibility. Verified with the Administrator and Coordinator in the browser, and with positive and negative role cases in live tests. Evidence `administrator-read-only-score.jpg` and `coordinator-score.jpg`. |
| P2 · Copied dates omitted silently | Copy Winter 2026/2027 to the short Summer term. The response contained omitted-assessment warnings, but the result UI showed room and instructor conflicts only. | Administrators need to know which offerings require replacement dates before publication. | The result lists the offerings and omitted assessments and links to the target term. On the standard seed, 80 drafts were created and 78 reported omitted assessments. The destination showed 80 unpublished and zero published. Evidence `administrator-duplication-warnings.jpg`. |
| P2 · Mobile overflow and score discovery | Build a draft at 390 px. The document measured 405 px wide because the checks’ visually hidden spans occupied a full relative width. The score sat below the checks. | The page should fit the viewport, and keyboard and mobile users should be able to reach the score and return from its details. | The advisor score has a mobile jump link and sits above the checks. Rendered width stayed within 320 and 390 px, and within 1024 px. Enter opened the dialog and Escape returned focus to **View score details**. Evidence `advisor-score-mobile.jpg` and `advisor-score-details-mobile.jpg`. |
| P3 · Offering guidance and input order | Find DMET 913 in Course offerings and inspect its timeline status. The row said “Needs · Needs a midterm and a final.” Editor rows reordered while entering dates. | Show only missing requirements and allow a predictable keyboard and editing order. | The offering list names the missing exam types once. The timeline has a direct edit button, stable row order, explicit date and 24-hour input format, and inline field errors. After saving and publishing, reload still showed both entries and **Unpublish offering**. Evidence `administrator-published.jpg`. |

## Browser run

In-app browser against the Vite client, real Express API, and an isolated standard seed. Desktop checks used 1280 × 800 CSS pixels. Responsive checks used 1024 × 800, 390 × 844 and 320 × 800. The test-only 503 applied to the score route once and left the real application path in place on retry. No real accounts or data were used.

| Actor | Journey and result |
| --- | --- |
| Administrator | Filtered for Speech Processing, corrected an invalid date, saved both required entries, published and reloaded. Copied Winter offerings to Summer and confirmed the omissions and unpublished destination. Viewed Ibrahim’s read-only score. |
| Advisor | Created Ibrahim’s empty draft, added MNGT 601, selected a lecture, previewed and added CSEN 1002, then reloaded at 28/100. Removed CSEN 1002, confirmed 100/100 and sent the schedule to Ibrahim. The builder locked for student review. |
| Coordinator | Located Ibrahim through Student schedules and opened the builder. Read-only status and 100/100 matched the advisor and student views. |
| Advising Student | Opened Ibrahim’s My schedule after hand-off. Ready for Student Review and 100/100 persisted after reload. Recovered from the score-only error using **Try again**. |
| Normal Student | Ali’s assigned timetable showed 100/100. Laila’s unassigned account showed the existing empty state with no score card. |

The evidence folder contains the browser screenshots, build and lint logs, the complete suite log, and the captioned OBS recording. The OBS recording presents evidence captured from the standard-seed browser walkthrough, including a sampled sequence of the actual score motion.

## Automated verification

Run in the linked worktree with the checkout’s lockfile and a dedicated loopback MongoDB replica set. The `SCHEDULE_TEST_MONGO_URI` replica-set name must contain only letters and digits to include the standard-seed reset test.

```powershell
$env:NODE_ENV = 'test'
$env:MONGO_URI = 'mongodb://127.0.0.1:1/unused'
$env:JWT_SECRET = 'disposable-local-verification-key-at-least-32-characters'
$env:SCHEDULE_TEST_MONGO_URI = 'mongodb://127.0.0.1:28087/?replicaSet=advisaqa'
$tests = @(git ls-files -- ':(glob)**/*.test.js' ':(glob)**/*.test.mjs' ':(glob)**/*.test.cjs')
node --test --test-concurrency=6 --test-reporter=spec $tests
npm run lint
npm run build
git diff --check
```

| Check | Result |
| --- | --- |
| Tracked Node suites, including HTTP, MongoDB transactions and the standard seed | 1,094 passed · 0 failed · 0 skipped |
| Repository ESLint | Passed |
| Production client build | Passed |
| HTTP boundaries | Missing auth, denied roles and premature student access, invalid candidate IDs, ineligible and already selected candidates, simultaneous edits, out-of-term dates, and rollback of incomplete published edits |
| Score edge cases | Overlapping sittings, two exams on one day, consecutive exam days, threshold of more than four exams’ worth in a week, empty and incomplete data, and tentative dates |

## Open verification and compatibility items

- The in-app browser exercised keyboard activation and focus return. Operating-system reduced-motion emulation, external screen readers and physical-touch input were outside the run. The counter uses the shared motion primitive that checks the user’s reduced-motion preference.
- The browser walkthrough exercised a same-day pair. Simultaneous exams, consecutive exam days and the overloaded-week threshold are covered by deterministic scorer tests. The controlled service failure was exercised on the student score, while advisor preview retry and saved-version errors were checked through the API and code paths.
- The offering PATCH still accepts older API clients that omit `If-Match`. Clients replacing assessments should use the snapshot header. Existing assessments outside the term are handled by the publish checks. Live data migration was outside this local audit.
- Scores reload when the relevant draft is saved or the view is reloaded. A page left open in another session does not poll for offering edits.
- External SMTP, Stripe and Google Calendar services were outside the feature audit. All runtime verification used local fixtures.

API requests for repeatable manual checks are included in the [survivability Postman collection](../postman/survivability-score.postman_collection.json).
