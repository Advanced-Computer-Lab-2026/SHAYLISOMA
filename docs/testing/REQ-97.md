# REQ-97 ? Student extra-hours financial history

## Exact Excel row

| Column | Exact content |
| --- | --- |
| Req. No. | 97 |
| Depends on | 90 |
| Stakeholder | Advising Student |
| Action | view my extra-hours payment and deferred-charge history including each record's settlement option and status |
| Extra comments / Advising rules you MUST follow | Blank cell |
| Sprint | 2 |
| Marks | 2 |

The workbook has no separately titled Acceptance Criteria column. The action and Extra
Comments form the specification. Runtime data comes from REQ-91 Payment, REQ-92 DeferredCharge
and preserved REQ-93 attempts. Existing REQ-94 documents remain on approved-request details.
No new financial model, duplicate ledger or financial mutation is introduced.

API: GET /api/extra-hours-financial-records/mine. Frontend: /my-financial-history, reached
through the Advising Student sidebar's Financial history item. Only authenticated active
Advising Students may access it. The server derives ownership from req.user._id and scopes
BOTH collections before any population/pagination; the client cannot select another owner.

## Shared list contract and date conventions

The two read-only APIs merge Payment and DeferredCharge directly. Every stored payment
attempt remains a separate row, even when multiple attempts share a request. All persisted
statuses are retained: PENDING, FAILED, CANCELLED, PAID_ACTIVATION_PENDING and PAID payments;
OUTSTANDING and any existing CANCELLED deferred charges. No status is converted into another.
A failed attempt's approved amount is not a completed charge; the interface shows its status.
An outstanding deferred charge remains due and is never displayed as PAID.

Rows contain original Mongo _id, source kind, student {_id, fullName, studentId}, request ID,
stored amount/currency, settlementOption, reference, recordReference, relevantAt, dateKind,
status and payment method (null for a deferred charge). Request IDs are plain text, not detail
links. The source kind plus _id uniquely identifies table rows even across both collections.

Reference: stored Stripe PaymentIntent reference when present, otherwise the stored PAY-
reference; deferred rows use their stored DEF- reference. When both Stripe and PAY- references
exist the interface shows both. It never fabricates a gateway reference for a failed attempt.
Date: stored paidAt when present, otherwise payment createdAt; deferred rows use confirmedAt.
Date labels distinguish Payment Date, Attempt Date and Confirmation Date. updatedAt is not
used because retry audit events can change it. The API transmits UTC dates and the UI uses
Africa/Cairo. Money and settlement option come from the financial record, not the current
request, mutable installment record or client parameters.

One server aggregation matches ownership before union, combines both collections, sorts by
relevantAt descending, Mongo _id descending and source kind ascending, then paginates the
merged list. Default page=1, limit=20; limit range 1?100. Response is { data, meta: { page,
limit, total } }. total counts financial records/attempts, not unique requests or total money.
A count facet uses the same combined read. Empty/out-of-range pages return data=[] with
appropriate totals. No records are created, updated, reconciled or activated by listing.

Only student name/ID and the original student Mongo ID are joined. Inactive students' records
remain visible to authorized staff. A missing student lookup does not erase the financial row;
it displays an unavailable name and the original student ID. Password/OTP/wallet fields,
checkout URLs, return URLs, event payloads and activation internals are not exposed. Responses
use Cache-Control private, no-store. No live Stripe call or wallet ledger read/write is needed.

Search, status/date/option filtering, client-controlled sort, record-detail navigation,
refund/cancellation actions and exports are deliberately absent. Unknown query fields
return 400. Pagination and refreshing are the only list controls in this batch.

## Later manual prerequisites

Manual testing is for the user's final PDF after assigned work is complete; no manual testing
is required now. Use existing authorized isolated test accounts/records from REQ-90?93.
For positive coverage prepare an owner with payment attempts in the available statuses and a
confirmed installment deferral. Preserve sourcePaymentId/retryPaymentId from REQ-93 and the
DeferredCharge ID/reference from REQ-92 for comparison. Test data provisioning, if needed,
belongs to the approved administrative process; do not seed/reset/edit development data.

A separate active Advising Student with different financial records verifies ownership. An
empty-history account verifies the designed empty state. Staff, Normal Student and inactive
accounts verify role/session denial. Do not manufacture PAID_ACTIVATION_PENDING or cancelled
deferred records in development MongoDB: use approved prepared fixtures or the automated tests.
No new Stripe credentials are needed to read existing history. No list action calls Stripe.

## UI tests and expected results

| ID | Action / prerequisite | Expected result |
| --- | --- | --- |
| UI-01 | Log in as owner and open Financial history from sidebar. | My extra-hours financial history loads real combined records, with no search/filter/export or financial-action controls. |
| UI-02 | Compare records from prior payment attempts and deferral. | Every original/retry Payment and DeferredCharge is a separate row; earlier failed/cancelled attempts are retained. |
| UI-03 | Inspect option/status/type/amount/reference/date columns. | PAY_NOW versus NEXT_INSTALLMENT, all current statuses and authoritative amounts/references are clear. OUTSTANDING deferral is not labelled PAID. |
| UI-04 | Inspect successful Stripe and wallet rows, and pending/failed gateway rows. | Paid Stripe shows its stored provider reference and PAY- reference; other rows use their actual available reference. No made-up transaction reference. |
| UI-05 | Compare displayed dates to stored REQ-91/92 results. | Cairo payment/attempt/confirmation dates are shown with the appropriate date label; audit-only updates do not move old failed attempts. |
| UI-06 | Use prepared history with more than 20 total records and switch pages. | Combined pagination gives correct total and date ordering; no separate per-source page gaps or duplicated rows. |
| UI-07 | Refresh and reload the page repeatedly. | Current statuses persist; no payment, debit, deferral or activation is created. |
| UI-08 | Log in as another Advising Student and open the same history URL. | Only that authenticated student's own history appears. There is no student-picker or owner parameter. |
| UI-09 | Use an account with no financial records. | Designed no-history state; no fake amounts or transactions. |
| UI-10 | Normal Student/staff opens history URL directly; inactive/no-session user tries API. | 403 for wrong role/type, 401 for inactive/missing session. Sidebar hides the Advising-only item. |
| UI-11 | Click a financial row or its request ID. | No detail navigation or mutation; those later requirements are not implemented. |
| UI-12 | Return through Approved extra hours and exercise existing retry/receipt controls. | Existing REQ-93 retry and REQ-94 document UI remain available on their original screen; list does not replace them. |

For each case record actor, relevant request/payment/deferred IDs, preconditions, steps,
expected/actual result, Pass/Fail and screenshot reference. Suggested screenshots: combined
history with failed/retry/deferred rows, distinct option/status labels, page controls, empty
state, wrong-role response and another student's own view. Redact credentials, bearer tokens,
Stripe secrets and private student details as needed for the testing PDF.

## Postman tests

Import docs/postman/REQ-97.postman_collection.json. Set baseUrl (normally
http://localhost:5000/api) and local scenario actor credentials. Login saves token and ownerId.
Run scenarios individually; the empty/denied actor cases intentionally require different data.
Never export a filled collection containing credentials/tokens.

1. GET /extra-hours-financial-records/mine. Expect 200, array data and pagination meta.
   Every student._id must equal ownerId. Compare stored references from prior REQ-91?93 tests.
2. GET ?page=1&limit=1 and ?page=2&limit=1. With sufficient records expect distinct rows,
   one combined total, and globally descending date order. Continue pages to inspect both types.
3. Re-login as another Advising Student without altering the endpoint; expect only that owner.
4. Re-login as an empty-history actor; expect data=[] and meta.total=0.

| ID | Negative/API action | Expected |
| --- | --- | --- |
| API-01 | Add student or studentId pointing at another account. | 400; no owner override. Direct service tests also prove unexpected owner input cannot change scope. |
| API-02 | Student requests /extra-hours-financial-records (staff endpoint). | 403. |
| API-03 | Staff/Advisor/Normal Student calls /mine. | 403. |
| API-04 | No Auth with cookies disabled/cleared, or inactive fixture. | 401. |
| API-05 | page=0, fractional/non-numeric page, limit=0 or limit=101. | 400. |
| API-06 | search, status, settlementOption, fromDate or sort query. | 400; those later features are absent. |
| API-07 | Existing owner requests a page beyond the last. | 200, empty data, correct total. |
| API-08 | Repeated reads and comparison with wallet/schedule snapshots. | No side effects or record changes. |

The endpoint lists financial records only; it does not expose events/checkout URLs or
financial detail actions. Compare original and retry references across pages rather than
expecting all statuses to fit on one page. Do not add transactions to development data just
to force pagination; use approved isolated fixtures or the automated pagination evidence.

## Verification performed ? 8 November 2026

- Focused history suite initially passed 15 tests. Two additional owner-switch and
  single-source history checks were added and passed in the final combined run.
- Final safe combined run: 396 passed, zero failed, zero skipped. This includes all
  17 financial-history checks plus the 379 existing REQ-90?94/extra-hours/advising checks.
- ESLint passed on every created/modified JavaScript/JSX file, including both client registries.
- Prettier passed for every new source file, the server registry and both Postman collections.
- Prettier also checked AppRoutes.jsx and navigation.js and reported existing formatting
  issues. Removing only this batch's additions in memory still fails formatting in both
  baselines. Existing lines were retained; only new sidebar entries were formatted. No
  broad reformat of teammates' route/navigation code was performed. Markdown is excluded
  from Prettier by the repository's existing *.md ignore rule.
- Production frontend build passed with the existing large-bundle warning. Generated
  client/dist output was refreshed; no package/dependency changes were needed.
- No Git operation, seed/reset/provisioning, database connection/data change, destructive
  database test or real Stripe call occurred. server/.env was not modified.
- Automated aggregation tests interpret the emitted pipeline over isolated memory fixtures
  and assert its structure; they do not certify live MongoDB execution/index behavior.
  Browser layout, real aggregation/pagination and UI/Postman persistence remain later
  authorized manual verification. No manual testing is required now.

Safe focused command:

    node --test server/src/services/financialRecord.service.test.js

Safe combined regression command (one line):

    node --test server/src/services/financialRecord.service.test.js server/src/services/settlementDocument.service.test.js client/src/features/payments/tests/retryPayment.test.js server/src/models/deferredCharge.models.test.js server/src/services/payment.service.test.js server/src/routes/extraHoursReview.routes.test.js server/src/services/extraHours.service.test.js server/src/routes/extraHours.routes.test.js server/src/routes/extraHours.audit.test.js client/src/features/extraHours/tests/coordinatorRequests.test.js server/src/services/advisingEligibility.service.test.js server/src/services/advisingSummary.test.js server/src/services/advisingDraft.service.test.js server/src/services/advisingSchedule.service.test.js server/src/services/advisingSchedule.repeats.test.js
