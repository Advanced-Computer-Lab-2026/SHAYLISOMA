# Advisa notification mitigation — before and after report

**26 November 2026 · Africa/Cairo**

## What was wrong

The main defect was the missing connection between successful business actions and notification creation. The app had an inbox, a worker, recipient rules, and names for the required events. Several workflow services saved their changes without publishing those events. A successful swap or financial decision could therefore leave the student's inbox unchanged.

Two other problems affected the journey. Exit-exam decision alerts pointed back to Notifications, and the dashboard offered an **Accept** link that only opened a read-only schedule. Financial reversal also lacked the pending Advisor submission that would give Coordinators something to review under REQ-120.

## Evidence and comparison method

The **before** screenshots are fresh reproductions from commit `ff57f51`, exported into a temporary directory. The **after** screenshots use the current mitigation worktree, based on `23deed7` plus its uncommitted changes. They were captured from the actual React UI at 1280 × 720.

Each version ran against its own disposable MongoDB database on a local replica set. The swap comparison used the same sequence of authenticated API actions in both versions, followed by a real worker drain and a browser login. Schedule assignment alerts were cleared before the swap so the inbox difference could be attributed to that swap. No alerts were inserted directly for this comparison.

The reversal comparison uses a prepared paid-request fixture to show availability of the new form. Its screenshot does not establish that a gateway payment was performed. The earlier mitigation verification separately exercised submission, decline, resubmission, refund, and the student's Wallet through the browser.

These images reproduce the baseline today. They are not historical captures from the first investigation. Visual evidence is supplied for three representative changes. The remaining changes are supported by source inspection and the test evidence identified below.

## 1. Swap alerts were never generated — REQs 35, 37, 117

**Before.** Posting a request created the swap record, and completion exchanged the schedules. Neither operation called the notification publisher. In the isolated investigation, posting returned HTTP 201 and completion returned HTTP 200, while both participants had zero new swap alerts and the outbox had zero swap deliveries.

**Fix.** Request creation now queues `SWAP_OPENED` for the requester inside the creation transaction. Completion queues `SWAP_COMPLETED` for each participant inside the transaction that exchanges schedules. The event key combines the event, request, transition, recipient, and channel through the existing outbox uniqueness rules. The notification text identifies only its recipient and keeps the classmate anonymous.

**After.** The requester's inbox contains the opening and completion alerts with links to Schedule swaps. The completing student receives a completion alert. The unrelated student receives neither. The race test confirms one completion succeeds and the competing attempt receives HTTP 409.

| Before — successful swap, empty inbox | After — two required alerts |
| --- | --- |
| ![Before swap inbox](../screenshots/notification-mitigation/swap-before.jpg) | ![After swap inbox](../screenshots/notification-mitigation/swap-after.jpg) |

The before inbox shows **All 0 / Unread 0**. The after inbox shows **All 2 / Unread 2**, **Schedule swap open**, and **Schedule swap completed**. Opening alerts to eligible classmates was excluded by the chosen interpretation of “own requests” in REQ-117. Eligible classmates continue to discover requests through the REQ-36 list.

Relevant implementation is in `server/src/services/swap.service.js`, at request creation and completion.

## 2. The dashboard advertised an acceptance action it did not perform — REQs 40, 80–82

**Before.** An Advising Student saw **Accept** and **Request a change**. Both links opened My schedule. The schedule page provided read-only review. There was no separate acceptance mutation behind the Accept link.

**Fix.** The primary link now says **Review schedule**. **Request a change** opens the slot-change request workflow. Staff can process a review-ready schedule after validation and outstanding approvals or payment choices clear, matching the requirement table.

**After.** The main action describes its actual destination, and the change action leads to the appropriate feature.

| Before — Accept | After — Review schedule |
| --- | --- |
| ![Before review action](../screenshots/notification-mitigation/review-before.jpg) | ![After review action](../screenshots/notification-mitigation/review-after.jpg) |

**Remaining copy issue visible in the image.** Supporting dashboard text still says “accept it or request a change” and “Accept or request a change.” The primary link has been corrected, but that supporting copy still needs alignment. This is a remaining UI wording issue, not a separate completed acceptance flow.

## 3. Financial reversal had no pending review workflow — REQs 102, 117, 120

**Before.** Coordinators and Administrators could execute a refund or deferred-charge cancellation directly. An Advisor could view extra-hours history but could not submit a reversal for Coordinator action. The registered `FINANCIAL_REVERSAL_SUBMITTED` event had no originating action.

**Fix.** The currently assigned Advisor can request a reversal for an eligible paid or deferred charge and supply a reason. The server verifies the Advisor's role, advising membership, current assignment, charge state, current term, and schedule eligibility. Submission changes no balance or schedule. It creates a pending request and queues the Coordinator alert in one transaction.

The finance page now shows pending requests. The alert opens the financial record. Staff can decline with a reason or execute the existing reversal. Resolution records the actor, time, and reason. A stale request ID is rejected after decline or resubmission. Refund completion credits the wallet once, resolves the pending request, and queues the student's refund alert in the same transaction. Cancelling an outstanding deferral queues a cancellation alert and creates no wallet credit.

| Before — history only | After — Advisor request form |
| --- | --- |
| ![Before reversal entry](../screenshots/notification-mitigation/reversal-before.jpg) | ![After reversal entry](../screenshots/notification-mitigation/reversal-after.jpg) |

**Browser verification from the implementation run.** Advisor submission showed **Awaiting staff review**. The Coordinator received one unread alert and followed it to the correct record. Decline preserved the paid state. A second request was completed in the disposable fixture. The student followed **Refund completed** to My wallet, where one EGP 800 credit appeared.

**Data contract.** An optional `ExtraHoursRequest.reversalRequest` stores the record reference, Advisor, reason, submission time, status, and resolution metadata. Existing records can continue through the direct authorized staff action. This shared model addition requires the separate team review specified by AGENTS.md. The assigned Advisor as initiator was the chosen interpretation because REQ-120 specifies the recipient and action-needed event but leaves the initiating role unspecified.

**Remaining UI detail visible in the image.** The new form's summary contains replacement glyphs between the student, amount, and state. The form's function was verified, but its separator rendering needs correction before presentation.

## 4. Other missing or misleading notifications

| Case | What was wrong | Implemented correction | Evidence and limit |
| --- | --- | --- | --- |
| Extra-hours submission, REQ-120 | A pending request could reach the Coordinator queue without an alert. | Queue the submission alert atomically with creation. Link to the specific review page. | Production hook and regression suite. Fresh two-role screenshot sequence was not captured. |
| Extra-hours approval/rejection, REQ-117 | The decision saved without notifying the student. | Queue the corresponding student event in the decision transaction. Approval links to the approved request and rejection to history. | Regression suite covers decision contracts. |
| Successful payment, REQ-117 | Settlement activated the request without an alert. | Queue `PAYMENT_COMPLETED` after the successful paid transition inside its transaction. | Payment tests assert a single event, including reconciliation of an already paid attempt. |
| Failed payment, REQ-117 | Terminal failure saved without an alert. | Queue `PAYMENT_FAILED` for a failed attempt. A retryable gateway failure remains open until authoritative reconciliation resolves it. Preserve evidence of gateway failure when the checkout later expires. | Insufficient-wallet and gateway contract tests. Hosted Stripe checkout was not performed. |
| Confirmed deferral, REQs 92 and 117 | The outstanding charge existed without an alert. | Queue `DEFERRED_CHARGE_CREATED` in the deferral transaction and link to Financial history. | Contract test asserts the event and outstanding state. |
| Refund/cancelled deferral, REQs 102 and 117 | Staff reversal completed without notifying the student. | Publish refund or deferred-charge cancellation after the transaction's successful financial changes. | Real HTTP refund test and browser Wallet check. |
| Graduation-plan decisions, REQs 113 and 117 | Decisions notified the Advisor only. | Add a student decision event. Accepted plans link to their student detail page. Rejection gives an inbox summary while the editable draft stays private. | Existing decision/privacy integration suite and added publication call. Fresh student browser decision screenshots were not captured. |
| Exit-exam decisions, REQs 109, 115 and 117 | Student delivery already existed, but its self-link was removed by the client. | Point new decision alerts to `/my-exit-exams/:id`. Add readable labels for notification detail links. | Source and route verification. Historical alerts retain their stored destinations. |
| Mandatory-removal submission, REQ-120 | A successful submission created no Coordinator alert. | Publish the submission inside the creation transaction and open the removal review queue. | Route contract regression tests and source verification. |

The schedule assignment, advising review/processing/reopening, and slot-change hooks already existed at the baseline used for this comparison. They were preserved and exercised in regression testing. Graduation-plan and exit-exam submissions already wrote Coordinator notifications directly. The initial report's inference that those submissions lacked notifications was corrected during investigation.

## 5. Delivery, ownership, and retry behavior

The existing outbox worker checks recipients again at delivery time. Removed Advisors, inactive recipients, and students whose type no longer matches can be excluded. Ownership on the notification endpoints is enforced by the authenticated user ID. A second student cannot mark someone else's alert as read.

New events are written with the business transaction. A rollback therefore removes the pending event alongside the failed action. Duplicate event publication uses the existing unique delivery key, and an already completed financial transition is rejected or reconciled without repeating its alert.

The running app scans every 60 seconds. A short delay after an action can be expected. The comparison fixtures drained the worker explicitly to make the screenshot result deterministic.

## 6. Verification completed

| Check | Recorded result |
| --- | --- |
| Full suite with disposable MongoDB replica set | **983 passed, zero failed or skipped** |
| Focused rerun after additional event and role assertions | **90 passed, zero failed or skipped** |
| Client production build | Passed |
| ESLint on changed files | Passed with zero warnings |
| Git whitespace check | Passed |
| Reversal UI | Advisor submission, Coordinator alert/link, decline, resubmission, refund, student alert and Wallet credit observed |
| REQ-118 | Actual Nodemailer SMTP delivery to a controlled local inbox. One two-semester warning, one delivered receipt, and no duplicate after restarting the worker. One-semester control excluded. |
| REQ-121 | Both 09:00 Cairo milestones exercised with 08:59 negative boundaries. Advisors saw only their assigned open student, Coordinator saw both, processed student excluded, Administrator had zero reminders. Browser destinations opened the expected student pages. |

The test suite's pass count covers its assertions. It does not establish that every required event has been exercised in a fresh browser session.

## 7. Remaining work and delivery state

- Hosted Stripe test checkout success and failure still need the provider/browser walkthrough.
- Several triggers in the table above still need fresh initiating-role-to-recipient browser runs.
- The screenshots capture the original follow-up issues. Integration into `chore/perf-optimizations` updates the supporting text to describe review and replaces the malformed summary separators.
- The shared reversal field is already present on `chore/perf-optimizations`. Its separate team model review remains open.
- REQ-92 defines adding an outstanding charge to the next installment. The selected implementation treats that confirmation as the deferral notification trigger. A later university installment payment action was not introduced.
- The singular reversal request field stores the current submission and resolution. Resubmission replaces that field. A full append-only reversal-request history would need a further data-contract change if the team requires it.

## TA explanation

A notification needs a real workflow trigger. The repair connects successful transitions to the outbox within their database transactions, then lets the worker deliver to the current authorized recipient. Swap completion queues one alert per participant. Financial review records who requested and resolved the reversal, and the refund transaction produces one wallet credit and one student alert. The before-and-after inbox images demonstrate the original missing trigger and the resulting delivery.
