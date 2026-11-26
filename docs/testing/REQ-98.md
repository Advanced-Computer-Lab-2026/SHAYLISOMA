# REQ-98 ? Extra-hours financial records for staff

## Exact Excel row

| Column | Exact content |
| --- | --- |
| Req. No. | 98 |
| Depends on | 90, 91 |
| Stakeholder | Coordinator / Administrator |
| Action | view a list of extra-hours financial records |
| Extra comments / Advising rules you MUST follow | Each record shows the student, request, amount, settlement option, transaction or deferred-charge reference, relevant date and status. |
| Sprint | 2 |
| Marks | 2 |

The workbook has no separately titled Acceptance Criteria column; the action and Extra
Comments are both enforced. Coordinator and Administrator have list access. Advisor does
not. REQ-97 separately grants Advising Students their own history, not the global staff list.
The stored records come from REQ-91 payments, REQ-92 deferrals and REQ-93 attempt preservation.

API: GET /api/extra-hours-financial-records. Frontend: /extra-hours-financial-records, via
the Coordinator/Administrator Financial records sidebar item. Both server and route guards
enforce roles; hiding sidebar items alone is not authorization.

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

REQ-99/100 now extend this staff list with identifier search and date/option/status filters;
see their dedicated guides for the additive query contract. Student /mine stays pagination-only.
Client-controlled sort, record-detail navigation, refund/cancellation actions and exports remain
absent. Unknown query fields return 400.

## Later manual prerequisites

Manual tests are for the final testing PDF after all assigned work; none are required now.
Use active Coordinator and Administrator accounts and existing authorized financial fixtures
for at least two students, including previous gateway attempts and an outstanding deferral.
An inactive student's preserved record is useful for audit visibility. Do not deactivate or
edit development records merely to manufacture a case; obtain authorized isolated fixtures.
Advising Student, Normal Student, Advisor and inactive staff accounts support negative tests.
No new Stripe calls, seed, billing provisioning or new financial writes are needed to list data.

## UI tests and expected results

| ID | Action / prerequisite | Expected result |
| --- | --- | --- |
| UI-01 | Log in as Coordinator and open Financial records. | Real combined global list is visible with every required information group. |
| UI-02 | Log in as Administrator and open the same page. | Same role-authorized global dataset and pagination behavior. |
| UI-03 | Compare at least two students and prior attempts. | Full name/student ID, request ID, amount/currency, settlement option, actual reference, relevant Cairo date and current status are shown per record. |
| UI-04 | Compare PAID payments, failed/pending attempts and OUTSTANDING deferrals. | Types/options/statuses remain distinct; no outstanding amount is misrepresented as paid and no attempt is dropped. |
| UI-05 | Inspect available inactive-student record. | Financial audit row remains visible; account deactivation does not remove it. |
| UI-06 | Use a prepared dataset over 20 rows and page forward/back. | Pagination is global across both source types, with correct totals and deterministic date ordering. |
| UI-07 | Refresh/reload or leave via Back to Home. | Navigation works; no financial or academic state changes. |
| UI-08 | Log in as Advisor/Student and type the staff URL directly. | Forbidden; no sidebar access or global financial data. |
| UI-09 | Inspect list controls and click a row/request ID. | REQ-99/100 staff search and filters are present; no record-detail navigation, refund/cancel or export control. |
| UI-10 | Use an authorized empty test dataset. | Designed no-financial-records state. If unavailable, cite isolated automated empty-state data coverage; do not wipe development data. |

For every case record actor, relevant references, preconditions, steps, expected/actual result,
Pass/Fail and screenshot identifiers. Capture both authorized roles, all required columns,
clearly different paid/deferred statuses, pagination and a denied Advisor/Student response.
Redact tokens, credentials, secrets and personal information for the final testing PDF.

## Postman tests

Import docs/postman/REQ-98.postman_collection.json. Configure baseUrl (normally
http://localhost:5000/api), local staff credentials and run login. Positive scenarios must
be run separately as Coordinator and Administrator. Denial scenarios require re-login as
that actor; keep them separate from the successful list sequence. Do not export filled secrets.

1. GET /extra-hours-financial-records: expect 200, data and meta. Compare student/request,
   authoritative amount/currency, option, reference, date and status to original settlement results.
2. GET ?page=1&limit=2 and ?page=2&limit=2: expect shared total and correctly ordered combined
   rows. No duplicate financial records should be created by viewing the list.
3. Repeat as Administrator. With unchanged fixtures, the accessible records match Coordinator.
4. Verify no secret profile fields, event payloads, checkout URLs or activation internals appear.

| ID | Negative/API scenario | Expected |
| --- | --- | --- |
| API-01 | Advisor, Advising Student or Normal Student requests staff list. | 403; no global records. |
| API-02 | Coordinator/Admin requests student /mine endpoint. | 403; no impersonation. |
| API-03 | Missing/expired session or inactive staff account. | 401. For No Auth also disable/clear cookies. |
| API-04 | Invalid page/limit values or limit above 100. | 400. |
| API-05 | student, method or sort query. | 400; these fields remain unsupported. |
| API-06 | GET /extra-hours-financial-records/:recordId. | 404; no detail endpoint/navigation yet. |
| API-07 | Repeated reads with wallet/schedule/payment counts compared. | No debit, settlement, activation, reconciliation or duplication. |
| API-08 | Prepared empty dataset or out-of-range page. | 200 with empty data and appropriate total. No database reset is needed. |

## Integration and automated verification scope

financialRecord.service.test.js exercises service guards and real Express authentication,
validation and response contracts. Its aggregate stub interprets the emitted read-only MongoDB
pipeline subset over isolated fixtures and separately asserts ownership on BOTH sources,
public field projections and union/sort/facet order. It checks every status, preserved attempts,
merged pagination, reference/date selection, equal-ID ties, privacy, inactive/missing student
lookups, empty pages and query/role denials. Financial write methods throw if called.
No MongoDB connection, provider call, seed or real financial record is used.

This mock validates the application pipeline contract, not execution inside the real MongoDB
aggregation engine. Live aggregate/pagination behavior, browser layout at target widths and
persistence should be checked later against authorized data. Existing REQ-90?94 and advising
regressions are run separately; retry/document services are unchanged by this batch.

Shared-file changes are limited to additive server/client route mounts and one sidebar entry
per allowed role. No model, theme/status-tone map, wallet, payment/deferral workflow or
scheduling logic is changed. The existing StatusChip labels PAID and OUTSTANDING distinctly;
unknown tone mappings use its existing neutral fallback. No new schema approval is required;
registry entries should receive normal Scrum Master/team review.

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

## Complete batch file-change manifest

Created:

- server/src/validators/financialRecord.validators.js
- server/src/services/financialRecord.service.js
- server/src/services/financialRecord.service.test.js
- server/src/controllers/financialRecord.controller.js
- server/src/routes/financialRecord.routes.js
- client/src/features/financialRecords/api.js
- client/src/features/financialRecords/components/FinancialRecordsList.jsx
- client/src/features/financialRecords/pages/MyFinancialHistoryPage.jsx
- client/src/features/financialRecords/pages/FinancialRecordsPage.jsx
- docs/testing/REQ-97.md
- docs/testing/REQ-98.md
- docs/postman/REQ-97.postman_collection.json
- docs/postman/REQ-98.postman_collection.json

Modified:

- server/src/routes/index.js
- client/src/routes/AppRoutes.jsx
- client/src/constants/navigation.js
- README.md

Generated: client/dist/. Existing Payment, DeferredCharge, retry, document, wallet,
academic eligibility and activation files were not changed. REQ-99/100/101/102/127 remain
unimplemented in this batch. Registry additions are flagged for normal team review;
pre-existing registry formatting should be handled separately if the team chooses.
