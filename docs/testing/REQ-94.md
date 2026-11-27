# REQ-94 ? Owned paid receipts and deferred confirmations

## Exact Excel row and dependencies

| Column | Content |
| --- | --- |
| Req. No. | 94 |
| Depends on | 90, 91 |
| Stakeholder | Advising Student |
| Action | view and download a payment receipt or deferred-payment confirmation |
| Extra comments / Advising rules you MUST follow | A paid receipt includes the payment method and transaction reference. A deferred-payment confirmation includes the related installment, amount due and confirmation date and must not be labelled as a paid receipt. |
| Sprint | 2 |
| Marks | 2 |

The workbook contains no separate Acceptance Criteria column; the action and Extra Comments
form this requirement. Persisted REQ-91 PAID records and REQ-92 confirmed outstanding deferred
charges supply authoritative data. No receipt is created for an unsuccessful or incomplete
payment. No refund, installment collection, financial-history listing or financial export is added.

## API, fields and authorization

All routes require an authenticated active owning Advising Student. Identity comes from
the server-loaded session; the body/query cannot provide amount, status or another owner.
Unknown query fields are rejected. Responses use private/no-store caching.

| Method | Path relative to /api | Result |
| --- | --- | --- |
| GET | /settlement-documents/requests/:requestId | One completed owned document DTO for the existing request page; 404 if none, 409 if conflicting completed settlement records exist. |
| GET | /settlement-documents/payments/:id | Owned PAID receipt JSON; 409 for incomplete/unsuccessful own payments. |
| GET | /settlement-documents/payments/:id/pdf | Same authorization and status checks, PDF attachment. |
| GET | /settlement-documents/deferred-charges/:id | Owned OUTSTANDING deferred confirmation JSON. |
| GET | /settlement-documents/deferred-charges/:id/pdf | Same checks, deferred-confirmation PDF attachment. |

Paid receipt: Payment receipt title, student identity, request ID, document reference,
amount paid in EGP, payment method, transaction reference and stored paidAt. Stripe uses
its stored PaymentIntent reference; wallet uses its stored unique PAY- transaction reference.
Paid status and a completed activation timestamp are required. FAILED, CANCELLED, PENDING
and PAID_ACTIVATION_PENDING return 409, never a completed paid PDF. Missing stored references,
amount or completion dates also fail safely rather than inventing financial data.

Deferred confirmation: Deferred-payment confirmation title, student identity, request ID,
DEF- reference, amount due, confirmation date, related university installment reference and
due date. It uses confirmation-time reference/date snapshots from DeferredCharge, not mutable
UniversityInstallment data. It contains no paidAt, payment method or paid transaction reference.
Its text says the amount remains due with the specified installment. It is never labelled a
payment receipt. Cancelled or incomplete deferrals cannot produce an outstanding confirmation.

Date values are displayed in Africa/Cairo. The document's financial fields come only from
stored records, even if a request's current cost/academic context changes later. Viewing and
downloading do not re-run payment, activation, current academic eligibility or installment
selection. No financial/academic writes occur. Documents are generated on demand using the
existing jsPDF and jspdf-autotable packages; no new dependency or stored file is needed.

## Later manual prerequisites and screenshot guidance

Manual tests are for the user's final testing PDF, after assigned work is complete. They are
not required now and were not performed by the agent. Use authorized isolated test records
created through REQ-91/92: a paid wallet record, a paid Stripe TEST record and an outstanding
confirmed deferral with authoritative installment snapshots. Also prepare FAILED, CANCELLED,
PENDING and PAID_ACTIVATION_PENDING payment fixtures; do not edit development records to
manufacture states. Prepared recovery fixtures or isolated automated evidence cover difficult
failure states. No seeding/provisioning/database reset is part of this feature.

For each case record the actor, request/financial-record IDs, preconditions, actions, expected
result, actual result and Pass/Fail. Screenshots should show the request page document card,
downloaded PDF with required fields, negative access/status response and correct deferred
wording. Redact credentials, bearer tokens, Stripe secrets and personal billing details.
No manual screenshot should contain actual card data.

## UI test cases

| ID | Action / prerequisite | Expected result |
| --- | --- | --- |
| UI-01 | Owner opens an approved request with a paid wallet settlement. | Payment receipt card shows Wallet, stored amount, PAY- transaction reference and payment date. |
| UI-02 | Click Download payment receipt. | PDF downloads with payment-receipt filename; heading/details match the card and stored record. |
| UI-03 | Repeat for a paid Stripe Test Mode settlement (including successful REQ-93 retry). | Method Stripe Test Mode and its stored PaymentIntent reference appear; no card information. |
| UI-04 | Owner opens a confirmed outstanding installment deferral. | Deferred-payment confirmation shows installment reference, due date, amount due and confirmation date. No paid label or payment method. |
| UI-05 | Click Download deferred confirmation. | deferred-confirmation PDF filename/title; outstanding amount/installment/date match stored snapshots. No paid-receipt wording. |
| UI-06 | Reload and repeatedly view/download either document. | Same financial content; wallet, schedule, settlement records and activation counts unchanged. |
| UI-07 | Open requests whose attempts are failed, cancelled, pending or activation-pending. | No completed receipt card. Direct JSON/PDF payment URLs return 409. |
| UI-08 | Use another student's record IDs or document URL. | 404; no document or financial disclosure. |
| UI-09 | Staff/Normal Student, inactive account or no session. | 403 or 401; no PDF. |
| UI-10 | Authorized source later corrects a UniversityInstallment reference/date on a prepared scenario. | Existing deferred confirmation preserves its stored confirmation-time snapshots. Do not alter development data to trigger this. |
| UI-11 | Current term expires or student's academic situation changes after a completed settlement. | Existing owned completed document remains readable; reading does not initiate payment or revalidate scheduling eligibility. |

## Postman procedure

Import docs/postman/REQ-94.postman_collection.json and set baseUrl (normally
http://localhost:5000/api), actor credentials and requestId. Login stores the bearer token.
Run individual scenarios; the collection includes mutually exclusive negative cases.

1. GET /settlement-documents/requests/{{requestId}} to discover the owned completed document.
   The script saves documentId, documentResource and paymentId or deferredChargeId.
2. For a paid request, GET /settlement-documents/payments/{{paymentId}}. Expect 200 and
   kind PAID_RECEIPT, status PAID, method, amount, transactionReference and paidAt.
3. Use Send and Download for /payments/{{paymentId}}/pdf. Expect application/pdf,
   attachment payment-receipt-...pdf and Cache-Control private, no-store. Open the file and
   compare required values to the JSON and original REQ-91 result.
4. On a deferred request, discover its document and GET
   /settlement-documents/deferred-charges/{{deferredChargeId}}. Expect kind
   DEFERRED_CONFIRMATION, status OUTSTANDING, amount, installment reference/dueAt and
   confirmedAt. No paidAt/transactionReference or payment method field is present.
5. Download /deferred-charges/{{deferredChargeId}}/pdf and compare its title, amount due,
   university installment and confirmation date. It must not say Payment receipt or Amount paid.

| ID | API scenario | Expected |
| --- | --- | --- |
| API-01 | View/download owned paid Wallet and Stripe records separately. | JSON/PDF 200 with authoritative method, amount, transaction reference and date. |
| API-02 | View/download owned outstanding deferred charge. | 200 with distinct confirmation wording and required installment/amount/date. |
| API-03 | Set incompletePaymentId to own FAILED, CANCELLED, PENDING or PAID_ACTIVATION_PENDING record, one at a time. | JSON/PDF 409; no completed paid receipt. Request discovery returns 404 if there is no completed settlement. |
| API-04 | Log in as another Advising Student while retaining original record IDs. | 404 on JSON, PDF and request-document lookup. |
| API-05 | Staff/Normal Student, inactive account or no session. | 403 or 401. For No Auth clear/disable session cookies too. |
| API-06 | Malformed ID, missing record, forged amount/status query. | 400, 404, or 400 respectively. |
| API-07 | Repeated GET/download and comparison of wallet/schedule before/after. | No mutation, debit, activation or new financial record. |
| API-08 | Prepared cancelled/incomplete deferral record. | 409; cannot be presented as outstanding or paid. |
| API-09 | Prepared conflicting paid+deferred records for one request. | Request discovery 409 requiring reconciliation; no arbitrary document chosen. This is safely automated, not fabricated in development data. |

## Automated verification scope and integration

settlementDocument.service.test.js uses real services, Express guards, JSON responses and
real PDF generation, with persistence reads mocked. Financial/academic write methods throw
if called. UniversityInstallment reads also throw, proving use of confirmed snapshots.
Assertions cover PDF headers/text, Cairo date formatting, authority of stored amounts,
method/reference fields, deferred terminology, ownership, denied roles/states and read-only
behavior. Live database durability, interactive browser layout and local PDF-viewer appearance
remain later manual checks. No actual Stripe API or development database is contacted.

Only a new route-registry mount and the existing approved-request page are integrated. No
shared models, authentication, wallet/scheduling logic or theme changes are required. Future
REQ-97?102/127 can reuse records independently; this API deliberately returns a single document
and does not implement financial history or exports. No additional team/schema decision is
needed for this implementation; flag the route/payment integration for normal team review.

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

## Complete batch file-change manifest

Created:

- server/src/services/settlementDocument.service.js
- server/src/services/settlementDocument.pdf.service.js
- server/src/services/settlementDocument.service.test.js
- server/src/validators/settlementDocument.validators.js
- server/src/controllers/settlementDocument.controller.js
- server/src/routes/settlementDocument.routes.js
- client/src/features/payments/retryPayment.js
- client/src/features/payments/tests/retryPayment.test.js
- client/src/features/settlementDocuments/api.js
- client/src/features/settlementDocuments/SettlementDocumentCard.jsx
- docs/testing/REQ-93.md
- docs/testing/REQ-94.md
- docs/postman/REQ-93.postman_collection.json
- docs/postman/REQ-94.postman_collection.json

Modified:

- server/src/services/payment.service.js
- server/src/controllers/payment.controller.js
- server/src/routes/payment.routes.js
- server/src/services/payment.service.test.js
- server/src/routes/index.js
- client/src/features/payments/api.js
- client/src/features/payments/PaymentAction.jsx
- client/src/features/extraHoursReview/pages/ApprovedExtraHoursDetailsPage.jsx
- README.md

Generated: client/dist/. Integration review should focus on the payment service's internal
retry reservation/RETRIED event consumption, the route mount and the existing request-page
controls. There is no new shared-model approval needed; public existing payment endpoints
keep their request bodies and normal behavior. Retry and document APIs are additive.
