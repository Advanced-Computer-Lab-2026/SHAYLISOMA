# REQ-93 ? Retry failed/cancelled gateway payments

## Exact Excel row and dependencies

| Column | Content |
| --- | --- |
| Req. No. | 93 |
| Depends on | 90 |
| Stakeholder | Advising Student |
| Action | retry a failed or cancelled third-party gateway payment |
| Extra comments / Advising rules you MUST follow | Blank cell |
| Sprint | 2 |
| Marks | 2 |

The workbook has no separate Acceptance Criteria column. Its action and Extra Comments
are read together. Actual implementation dependencies are REQ-90 selection and REQ-91
Stripe attempts, authoritative payment verification, eligibility validation and activation.
REQ-92 deferral protections continue to apply. This batch adds no deferral/refund/history/export.

## Behavior and API

POST /api/extra-hours-payments/:paymentId/retry accepts exactly {} and requires the owning
active Advising Student. The source must be STRIPE, FAILED or CANCELLED, inactive, not
in-flight, unpaid/unactivated, have a stored checkout session, and not already be consumed
by a retry. The server retrieves the original session from Stripe Test Mode and verifies
its ID, owner-linking client reference, currency and original amount. It must be expired and
unpaid; uncertain, open or paid evidence is rejected before starting a replacement.

The existing payment flow then revalidates approval, PAY_NOW selection, Awaiting Payment
Choice status, academic eligibility, schedule version, approved server amount and cumulative
hours. Within the new reservation transaction, a conditional update appends RETRIED to the
source's events and creates a separate PENDING attempt with STARTED/RETRY_STARTED events.
Original status, amount, reference and prior events are preserved. No schema field is added.
The new payment has its own reference, ID, Stripe session and Stripe idempotency key.

A source can create one replacement only. Repeated clicks/concurrent retries fail with 409
instead of creating another active checkout. If the replacement itself fails or is cancelled,
its own ID becomes the next retry source. Old-source replay remains blocked even after the
replacement closes. The existing wallet/Stripe initiation and installment APIs are unchanged.
Successful retry uses the existing verified-success/atomic-activation path exactly once.

If gateway session creation is interrupted after reservation, the replacement stays PENDING
and reserved. Inspect latest attempt and reconcile that replacement; never replay the old
source. PAID_ACTIVATION_PENDING must also be reconciled, not retried. No real payment is made
by automated tests or by the agent. All manual Stripe scenarios use Test Mode only.

## Later manual prerequisites

Manual testing is for the user's final PDF after assigned work is complete; it is not required
now. Use authorized isolated project test records, not edits to development data or a seed/reset.
See REQ-91.md for local TEST key/webhook configuration. Prepare an active owner with an approved
PAY_NOW request, unchanged saved schedule version and valid academic eligibility. Produce a
FAILED source through a Stripe decline with the signed failure webhook, or a CANCELLED source
through existing cancellation. Both must be terminal in the latest-attempt response.

Use separate requests for independent success/failure/negative scenarios. Do not manufacture
PAID_ACTIVATION_PENDING by editing a database; use an authorized prepared fixture or cite the
safe automated recovery tests. Keep passwords, tokens, secrets and actual card data out of
screenshots. Existing source histories remain persisted; browsing all attempts is REQ-97 and
is deliberately not added here. Automated assertions verify original audit preservation.

To prepare the gateway source without database edits:

1. Save PAY_NOW through REQ-90, then start Stripe using the REQ-91 UI or POST
   /extra-hours-payments/requests/:requestId with { "method": "STRIPE" }.
2. For a FAILED case, enter Stripe decline test card 4000 0000 0000 0002 on hosted
   TEST Checkout, with a future expiry and valid test CVC. The configured signed failure
   webhook expires the session and records FAILED. Inspect latest until definitive.
3. For a CANCELLED case, use the checkout's return/cancel flow or POST
   /extra-hours-payments/:paymentId/cancel with {}. Inspect latest for CANCELLED.
4. Retry the terminal source, then use success test card 4242 4242 4242 4242 on the
   replacement's Stripe page with a future expiry and valid test CVC. Never enter real
   card details. These test values are used only on Stripe, never in an Advisa request.
5. If a source stays open or uncertain, use existing reconciliation/cancellation;
   never edit its status in MongoDB to make it retryable.

## UI tests and expected results

| ID | Action / prerequisite | Expected result |
| --- | --- | --- |
| UI-01 | Owner opens an approved PAY_NOW request with a FAILED Stripe attempt. | Retry Stripe Test Mode payment appears; wallet failure alone does not show a gateway retry. |
| UI-02 | Repeat with a CANCELLED Stripe source. | Same retry control is available. |
| UI-03 | Click retry, then cancel the confirmation dialog. | No replacement or financial change. |
| UI-04 | Confirm retry. | New Stripe Test Mode Checkout uses the current server-approved amount; prior outcome remains stored. No activation yet. |
| UI-05 | Complete replacement with a successful Stripe test card. | Verified PAID attempt, one course/extra-hours activation, no wallet deduction. Reload preserves the result. |
| UI-06 | Fail/cancel the replacement. | No activation. The latest terminal attempt can be retried; the old source cannot be replayed. |
| UI-07 | Double-click or submit the same source concurrently from two tabs. | Only one replacement checkout; other request receives 409. |
| UI-08 | Inspect PENDING, PAID_ACTIVATION_PENDING or PAID attempts. | No gateway retry control. Pending/recovery uses Check existing payment. |
| UI-09 | Use another student's source or a staff/Normal Student account. | 404 for wrong owner; 403 for disallowed roles. |
| UI-10 | Use prepared changed selection, rejected approval, probation, stale schedule or exceeded cumulative hours. | Retry rejected before new reservation/checkout; no courses or hours added. |
| UI-11 | Use an authorized prepared network-interruption scenario during replacement creation. | One reserved replacement remains. Reconcile it instead of retrying the source. Covered automatically; do not modify development data to reproduce. |

For each test capture actor/request/source ID, preconditions, actions, expected result,
actual result, Pass/Fail and screenshot references. Suggested screenshots: terminal source
and retry button; confirmation dialog; Stripe TEST amount; replacement PAID result and
schedule; duplicate/eligibility error. Redact credentials and personal information.

## Postman procedure

Import docs/postman/REQ-93.postman_collection.json. Set baseUrl (normally
http://localhost:5000/api), requestId and local actor credentials. Login stores the bearer
token. Run scenarios individually; do not run the mutually exclusive collection blindly.

1. GET /extra-hours-payments/requests/:requestId/latest; require STRIPE and FAILED/CANCELLED,
   active false and inFlight false. Save _id as sourcePaymentId (collection script does this).
2. POST /extra-hours-payments/{{sourcePaymentId}}/retry with {}. Expect 201 and a distinct
   PENDING record. The script saves retryPaymentId and checkoutUrl without overwriting source.
3. Open checkoutUrl in the browser, use Stripe test data, then reconcile retryPaymentId.
   Expect PAID after verified success, using the same activation rules as REQ-91.
4. POST the old source retry again: expect 409 while pending, after success, and even after
   the replacement fails/cancels. Do not replace sourcePaymentId when testing old-source replay.
5. If the replacement fails/cancels, explicitly use its ID to test a subsequent retry.

| ID | Negative/API scenario | Expected |
| --- | --- | --- |
| API-01 | Retry FAILED and CANCELLED sources separately. | 201 distinct replacement; no wallet changes; previous audit retained. |
| API-02 | Repeat/concurrently send {} to the same source. | One replacement only; duplicate 409. |
| API-03 | Source is PENDING, PAID_ACTIVATION_PENDING, PAID, or a WALLET attempt. | 409; no new checkout. |
| API-04 | Source belongs to another Advising Student. | 404; no data disclosure. |
| API-05 | Staff/Normal Student, inactive account, or no session. | 403, 401, or 401 respectively. For No Auth also clear/disable cookies. |
| API-06 | Malformed payment ID; body amount/method/status overrides. | 400. Source identity and all financial values are server-controlled. |
| API-07 | Changed PAY_NOW selection, academic rules, saved version, current term/deadline or amount. | 409 (404 if no longer approved); original remains unconsumed if no replacement was reserved. |
| API-08 | Prepared gateway source not definitively expired/unpaid or with mismatched stored amount. | 409; no replacement. Covered with safe mocked provider responses, not production tampering. |
| API-09 | Successful replacement; repeat reconciliation. | PAID remains stable; no second debit, course insertion or hours grant. |

## Automated safety and integration

REQ-93 assertions extend the isolated payment.service.test.js harness so the actual existing
academic and payment orchestration is exercised. Stripe and database operations are mocked;
transaction doubles serialize and roll back memory. The client retry guard has a separate
node:test file. Tests cover both terminal outcomes, replay after replacement closure, concurrent
requests, denied states/roles, stale eligibility, gateway mismatch and interrupted creation.
Real Stripe/MongoDB transaction isolation and browser interaction remain later manual checks.
No shared model, status enum, dependency, wallet code or scheduling helper was changed here.
The payment service/controller/router extension and its audit event contract need team review.

## Verification performed ? 8 November 2026

- Initial focused retry/document run: 106 tests passed, zero failures. The final regression
  run also includes an added independent reservation-state retry guard check.
- Final combined run: 379 tests passed, zero failed, zero skipped. This includes REQ-90,
  REQ-91, REQ-92, REQ-93/94 and the relevant extra-hours/advising regression suites.
- ESLint on all created/modified JavaScript/JSX: passed with no warnings.
- Prettier check on changed source and both Postman collections: passed.
- Production frontend build: passed, retaining the existing large-bundle warning.
- Database and Stripe responses were mocked; PDF generation and Express route guards
  were exercised directly. No Git commands, seed/reset/provisioning scripts, database
  connection or real Stripe API/payment was performed. server/.env was not modified.
- No new npm dependency, model, schema field, status enum or scheduling rule was introduced.
- Generated client/dist output was refreshed by the build. Live Stripe Test Mode,
  MongoDB isolation/indexes, browser behavior and downloaded PDF appearance remain for
  later authorized manual verification. No manual testing is required now.

Safe focused command:

    node --test server/src/services/payment.service.test.js server/src/services/settlementDocument.service.test.js client/src/features/payments/tests/retryPayment.test.js

Safe full regression command (one line):

    node --test server/src/services/settlementDocument.service.test.js client/src/features/payments/tests/retryPayment.test.js server/src/models/deferredCharge.models.test.js server/src/services/payment.service.test.js server/src/routes/extraHoursReview.routes.test.js server/src/services/extraHours.service.test.js server/src/routes/extraHours.routes.test.js server/src/routes/extraHours.audit.test.js client/src/features/extraHours/tests/coordinatorRequests.test.js server/src/services/advisingEligibility.service.test.js server/src/services/advisingSummary.test.js server/src/services/advisingDraft.service.test.js server/src/services/advisingSchedule.service.test.js server/src/services/advisingSchedule.repeats.test.js
