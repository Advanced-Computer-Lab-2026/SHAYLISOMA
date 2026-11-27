# REQ-99 - Staff financial-record search

## Exact Excel row (all columns)

Source: GUC_316_70_71577_2026-10-05T10_27_22.xlsx.

| Column | Exact content |
| --- | --- |
| Req. No. | 99 |
| Depends on | 97 |
| Stakeholder | Coordinator / Administrator |
| Action | search extra-hours financial records using a student ID, request ID, transaction reference or deferred-charge reference |
| Extra comments / Advising rules you MUST follow | (blank cell; no additional text) |
| Sprint | 2 |
| Marks | 4 |

There is no separate Acceptance Criteria column in this workbook. The complete action and
existing REQ-97/98 financial-list conventions define this scope. No new schema is required.

## UI test cases

For each positive case: (1) log in as the named staff role, (2) open Financial records,
(3) clear prior criteria, (4) enter the identifier, (5) wait for the shared 300ms debounce,
(6) compare every returned row and total to the prepared matches. Repeat as Administrator.

| ID | Input / steps | Expected |
| --- | --- | --- |
| 99-UI-01 | Enter Student A's university student ID, then a unique partial ID. | All matching students' payment attempts and deferrals; no unrelated IDs. |
| 99-UI-02 | Paste a request Mongo ID; repeat with its uppercase/partial text. | All attempts for matching requests remain separate; no lost retry history. |
| 99-UI-03 | Enter an existing Stripe transaction reference, then its PAY- record reference. | Correct stored payment row matches either visible reference. |
| 99-UI-04 | Enter an existing DEF- charge reference. | Deferred row, NEXT_INSTALLMENT, true stored status; not labelled paid. |
| 99-UI-05 | Change capitalization, add surrounding spaces. | Same case-insensitive trimmed matches. |
| 99-UI-06 | Enter a guaranteed absent identifier, then literal .* or [x]. | No broad regex match; empty state/count 0 unless a reference contains that literal. |
| 99-UI-07 | Enter a name/email not also part of an identifier. | No match; search covers the four specified identifiers only. |
| 99-UI-08 | On page 2, change search; then page through more than 20 matches. | Resets to page 1; pages contain only matches and stable combined totals. |
| 99-UI-09 | Combine identifier with REQ-100 status/option/date criteria. | All criteria applied together; contradictory criteria show zero. |
| 99-UI-10 | Clear; enter only spaces; refresh. | Original staff list restored; Clear resets every criterion and page. |
| 99-UI-11 | Navigate as Advisor/Student directly to staff page. | Forbidden; Student's own history has no staff search controls. |
| 99-UI-12 | Type over 100 characters; then correct/clear it. | Validation error, no unfiltered successful response; valid search recovers. |

An unavailable prepared reference, historical attempt or >20-result fixture blocks only
that case; do not manufacture transactions or development records.

## Postman cases

Set studentId, requestId, transactionReference (Stripe or PAY-), deferredChargeReference,
partialSearch and absentSearch. All valid cases expect 200, data array and filtered meta.total.

| ID | Collection request / action | Expected |
| --- | --- | --- |
| 99-API-01 | Search student ID. | Each row belongs to a matching ID; both kinds retained when fixtures exist. |
| 99-API-02 | Search request ID. | Each row's request contains the text; previous attempts preserved. |
| 99-API-03 | Search transaction reference; repeat with PAY- reference. | reference or recordReference contains input. |
| 99-API-04 | Search deferred reference. | Correct DEF- records; stored amount/status unchanged. |
| 99-API-05 | Partial mixed-case identifier; set expectedTotal if known. | Literal substring results; total reflects all matches. |
| 99-API-06 | Literal metacharacters / absentSearch. | No regex expansion; known absent identifier total 0. |
| 99-API-07 | Blank search and page 1, then limit=2 page 1/2 for a many-match search. | Blank equals baseline; matching total remains same across pages. |
| 99-API-08 | Overlength search, unknown owner, typed search[$ne] or invalid page. | 400; no owner override, operator injection or ignored invalid criteria. |
| 99-API-09 | Staff search as Advisor/Student/Normal; No Auth/inactive. | 403 for wrong roles, 401 for missing/inactive session. |
| 99-API-10 | Student /mine baseline, then /mine?search=... | Own records only; injected search 400. |
| 99-API-11 | Repeat reads and compare counts/references/audit data. | No new attempt, charge, debit, activation or status transition. |

## Prerequisites for later manual testing

Manual testing is deferred until the final PDF; it is not required now. Use authorized
existing/isolated fixtures only. Do not seed, edit development records, pay, reconcile,
cancel, or provision billing data to prepare these read-only tests.

Accounts: active Coordinator and Administrator for positive cases; Advisor, Advising
Student A, Normal Student and inactive staff for denials. Student B records verify global
staff visibility and unchanged student ownership. Keep credentials/tokens local and redact
screenshots. Missing accounts/fixtures block only the corresponding manual scenario;
record it as Blocked, not Pass, and request authorized fixtures from the team.

Fixtures: multiple payments (including earlier failed/cancelled retries, PENDING,
PAID_ACTIVATION_PENDING and PAID Wallet/Stripe) plus OUTSTANDING and existing CANCELLED
deferred charges, at least two students, and more than 20 combined rows for pagination.
Capture actual student IDs, request Mongo IDs, PAY-/Stripe transaction references,
DEF- references, dates and expected counts before testing. Synthetic fixture dates in
automated tests are not university billing data.

## Shared API contract and read-only effects

Staff UI: /extra-hours-financial-records (Financial records sidebar).
Staff API: GET /api/extra-hours-financial-records. Only Coordinator/Administrator.
Student UI/API remain pagination-only: /my-financial-history and GET
/api/extra-hours-financial-records/mine; authenticated Advising Student sees only own rows.

Supported staff parameters: page (default 1), limit (default 20, range 1-100), search,
settlementOption, status, fromDate, toDate. All are optional. Blank strings are ignored.
Search is trimmed literal case-insensitive substring matching, maximum 100 characters,
across student ID, request ID, transaction reference (including stored PAY- reference)
and deferred-charge reference. It does not search names, emails or installment references.
Search alternatives are OR; search, dates, settlement option and status combine with AND.

Settlement options: PAY_NOW, NEXT_INSTALLMENT. Stored statuses: PENDING,
PAID_ACTIVATION_PENDING, PAID, FAILED, CANCELLED, OUTSTANDING. CANCELLED can match both
record kinds; OUTSTANDING is never represented as PAID. No status is derived from request
workflow state. Contradictory valid criteria return an empty list, not an error.

Dates use YYYY-MM-DD, inclusive Africa/Cairo calendar days. From-only and to-only ranges
are supported; inverted/impossible dates are rejected. Filter the existing relevantAt:
payment paidAt when present, otherwise payment createdAt; deferred confirmedAt. Never
updatedAt. End date is exclusive midnight of the following Cairo calendar day, including
23/25-hour DST days. Records without a stored date are excluded only when dates are used.

200 response: {data: [...], meta: {page, limit, total}}. Existing row fields remain _id,
kind, student {_id, fullName, studentId}, request, amount, currency, settlementOption,
status, method, reference, recordReference, relevantAt, dateKind. Total and pagination apply
after matching BOTH source collections, ordered by relevantAt descending, _id descending,
kind ascending. No-match/out-of-range returns data=[] and the correct total. Private gateway,
OTP/password, wallet and activation payloads are not exposed. Cache-Control is private,
no-store. No financial records, attempts, audit events, statuses, schedules or balances are
written. These GET requests do not contact Stripe or perform reconciliation.

Unknown/typed parameters and invalid input: 400 with message and optional field errors.
Wrong role: 403. No valid session/inactive user: 401. No financial detail route exists (404).
Search/filter parameters on /mine remain 400 and cannot broaden ownership.

## Postman setup and execution

Import the matching docs/postman collection. Set baseUrl=http://localhost:5000/api,
actorEmail/actorPassword locally; run Login to store token from data.tabToken. For positive
scenarios run separately as Coordinator and Administrator. Set variables using authoritative
existing fixture values, not the synthetic in-memory unit test values. Set expectedTotal
only after counting the intended unchanged fixture matches; optional count checks skip when
it is blank. Requests perform reads only apart from authentication. Do not export secrets.

Run individual requests with the actor specified in their names. Before denial tests log
in as that actor, retaining original fixture IDs. No Auth tests override collection bearer
auth, but also disable/clear session cookies or a valid cookie can still authenticate you.
Run Student baseline as Advising Student A and compare all returned owners to A. Run the
student injection case with search/filter: 400. Student B must never appear in A's baseline.
A staff token cannot use /mine (403). Valid student/advisor/normal tokens cannot use staff
search or filters (403). Inactive/expired sessions must return 401.

## Evidence for final PDF

For each UI/API test record case ID, actor/role, fixture references, preconditions, numbered
actions, expected versus actual result, Pass/Fail/Blocked and screenshot IDs. Capture the
filters/search, result total, relevant columns, pagination and negative response bodies.
Include both staff roles and denied student/Advisor screenshots. Redact tokens, passwords,
personal information and secrets. A blank result is evidence only when the prepared fixture
expectation is known. Verify no write by comparing original financial/request/schedule/wallet
values through existing authorized read-only screens before/after; never edit database data.

## Scope, integration review and limits

Only the existing staff financial list is extended. No models, enums, shared registries,
authentication, payment/deferral/retry/document/activation workflows or dependencies change.
Staff query support is additive; the student query contract and financial DTO are unchanged.
REQ-101 detail navigation, REQ-102 reversal actions and REQ-127 export remain out of scope.
The new read-only helper resolves student IDs then filters the combined aggregation before
sorting/faceting. Team review should cover matching semantics/date convention and performance
with large datasets (literal substring queries and the student-ID lookup are not guaranteed
to use indexes). No index/schema change is proposed in this batch.

Automated tests use isolated synthetic fixtures with Mongo operations mocked; they check the
emitted aggregation, validation, HTTP auth/roles, counts and ownership, not the real MongoDB
engine, browser rendering or production query plans. Later authorized UI/Postman checks must
verify live aggregation, layout, date display and dataset-size performance. No manual test is
required now. Existing retry and receipt actions remain on their original screens.

## Automated verification performed - 8 November 2026

- Focused financial-record/client tests: 46 passed, 0 failed, 0 cancelled, 0 skipped.
  Includes retained REQ-97/98 checks plus REQ-99/100 search/filter coverage.
- Combined safe regression run: 425 passed, 0 failed, 0 cancelled, 0 skipped.
  Includes the focused suite and REQ-90-94, extra-hours and advising regressions.
- ESLint passed for all 11 created/modified JavaScript/JSX files.
- Prettier passed on all changed source/JSON files. Markdown is ignored by the existing
  repository *.md rule and was reviewed as text; unrelated formatting was not changed.
- Production frontend build passed; Vite reported its existing >500 kB bundle warning.
- No database connection/data modification, seeding, destructive database test, Stripe
  call, Git operation, dependency installation or .env modification was performed.
- Automated fixtures/persistence are isolated in memory. Live MongoDB query plans,
  browser interaction/responsiveness and authorized UI/Postman cases remain manual checks.

Focused command:

    node --test --test-reporter=spec server/src/services/financialRecord.service.test.js client/src/features/financialRecords/tests/staffQuery.test.js

Combined regression command:

    node --test --test-reporter=spec server/src/services/financialRecord.service.test.js client/src/features/financialRecords/tests/staffQuery.test.js server/src/services/settlementDocument.service.test.js client/src/features/payments/tests/retryPayment.test.js server/src/models/deferredCharge.models.test.js server/src/services/payment.service.test.js server/src/routes/extraHoursReview.routes.test.js server/src/services/extraHours.service.test.js server/src/routes/extraHours.routes.test.js server/src/routes/extraHours.audit.test.js client/src/features/extraHours/tests/coordinatorRequests.test.js server/src/services/advisingEligibility.service.test.js server/src/services/advisingSummary.test.js server/src/services/advisingDraft.service.test.js server/src/services/advisingSchedule.service.test.js server/src/services/advisingSchedule.repeats.test.js

## Complete REQ-99/100 batch file manifest

Created:

- server/src/services/financialRecordCriteria.service.js
- client/src/features/financialRecords/staffQuery.js
- client/src/features/financialRecords/components/FinancialRecordFilters.jsx
- client/src/features/financialRecords/tests/staffQuery.test.js
- docs/testing/REQ-99.md
- docs/testing/REQ-100.md
- docs/postman/REQ-99.postman_collection.json
- docs/postman/REQ-100.postman_collection.json

Modified:

- server/src/validators/financialRecord.validators.js
- server/src/services/financialRecord.service.js
- server/src/services/financialRecord.service.test.js
- server/src/routes/financialRecord.routes.js
- client/src/features/financialRecords/api.js
- client/src/features/financialRecords/components/FinancialRecordsList.jsx
- client/src/features/financialRecords/pages/FinancialRecordsPage.jsx
- docs/testing/REQ-98.md (superseded staff query examples only)
- docs/postman/REQ-98.postman_collection.json (unsupported-query negatives updated)
- README.md

Generated: client/dist/ refreshed by Vite build. No model/shared registry changes.

TA explanation: Staff search matches the four required identifiers across existing payment
and deferred-charge records. Filters intersect the search with stored option/status and
Cairo calendar dates before the combined count and pagination. Server roles guard access;
student ownership and every original financial record remain unchanged.
