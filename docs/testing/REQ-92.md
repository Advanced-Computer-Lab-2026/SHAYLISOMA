# REQ-92 ? Confirm next-installment deferral

## Specification and approved boundaries

All columns were checked in the Functional Requirements sheet of the supplied Excel.
REQ-92: Advising Student; depends on 89 as written; Sprint 2; two marks.
Action: confirm that the approved extra-hours amount will be added to my next university installment.
Exact Extra Comments:

> Confirmation creates an outstanding deferred charge linked to the next installment and immediately activates the approved hours and courses. The amount must not also be charged to the wallet or gateway.

REQ-94 additionally requires the related installment, amount due and confirmation date,
and says a deferred-payment confirmation must not be labelled a paid receipt. REQ-102
requires cancellation history and revocation provenance. This implementation preserves
those fields without implementing downloads, financial-history listings, reversals or exports.

## Authoritative installment source and selection rule

UniversityInstallment records must be supplied through the approved authorized
administrative/test-data provisioning process. There is no public creation endpoint,
student-editable reference, generated billing calendar, tuition calculation or provisioning
script in REQ-92. The agent has not provisioned records or changed development data.
An installment contains student, reference, dueAt and isEligibleForDeferral; eligibility
defaults to false. No university installment amount is invented or stored by this feature.

Selection is server-side: owning student, eligibility true, dueAt strictly greater than the
current confirmation instant; choose the earliest dueAt. Two records tied at that earliest
instant are ambiguous and rejected. A record due exactly now, overdue, ineligible, or owned
by another student is excluded. Timestamps are stored/transmitted in UTC and displayed in
Africa/Cairo time. A future instant later on the same Cairo calendar day remains eligible;
there is no additional unapproved calendar-day cutoff. The administrative source must supply
an explicit authoritative due timestamp; the application does not infer one from a date or term.

No eligible record returns 409: No eligible upcoming installment is available. Contact the
Coordinator. A tied earliest date returns 409: The next installment cannot be determined
uniquely. Contact the Coordinator. This unavailable state is expected until authoritative
records are supplied; the application must not fabricate substitutes.

## API and atomic behavior

- GET /api/deferred-charges/requests/:requestId/preview returns the selected installment
  _id/reference/dueAt, approved amount, EGP currency and previewVersion.
- POST /api/deferred-charges/requests/:requestId/confirm accepts only installmentId and
  previewVersion from that preview. It returns 201 with the DeferredCharge and an explicit
  deferral message. The client cannot set amount, student, dates or settlement status.

Only the authenticated owning active Advising Student may access these endpoints. The
request must be APPROVED, NEXT_INSTALLMENT and AWAITING_PAYMENT_CHOICE. Confirmation
reselects the next installment, checks the displayed preview against current data, and
reuses REQ-91 schedule-version, eligibility, price, cumulative-hours and validation checks.
It rejects active Payment reservations, PENDING/PAID_ACTIVATION_PENDING/PAID attempts on
the request, and any in-flight Payment for the student/term. Failed/cancelled inactive attempts
remain in history and do not themselves block an otherwise valid deferral.

One transaction locks the supplied installment version, creates the outstanding charge,
sets request settlement to DEFERRED_TO_NEXT_INSTALLMENT, inserts only missing approved
courses with empty slots, increments the schedule version and updates workflow through the
existing helper. An incomplete schedule becomes DRAFT so staff can assign missing slots.
A complete valid schedule becomes DEFERRED_TO_NEXT_INSTALLMENT, which existing processing
supports. Processed, review-ready, pending approval and other incompatible locks are rejected;
no unrelated pending state is overwritten. Existing items, slots and unrelated fields remain.

The charge's unique request index and conditional request/schedule/workflow updates prevent
duplicate activation. Payment and deferral compete for the same request and student writes:
a concurrent transaction must retry/revalidate or fail. The installment lock also guards
against concurrent reference/date/eligibility changes. Any failure rolls back every deferral
write. No wallet debit, Payment record, Stripe session or paid receipt is created.

previewVersion is a server-computed staleness digest, not an authorization token. The server
always resolves ownership, eligibility, amount and installment independently. A stale preview
requires a fresh GET and explicit confirmation of the currently displayed installment.
Repeated successful POSTs return 409; they never create another charge or increment hours.

## Later manual testing prerequisites

These instructions are for the user's final testing PDF. Manual testing is not required now
and has not been performed by the agent. The operations below change authorized test data.
Use approved administrative/test fixtures; never edit development records or seed/reset the
database to manufacture these cases. If a scenario's records are missing, record it as blocked
until the authorized source supplies an appropriate isolated fixture.

Prepare separate approved requests for positive, duplicate, eligibility and conflict cases.
They need a current term with an open advising deadline and the unchanged saved schedule
version. Supply authoritative installment reference records for the owning student. Additional
prepared scenarios should cover no installment, tied earliest dueAt, overdue/ineligible entries,
a different student's installment, and an existing payment reservation. Use separate role
accounts for owner, another Advising Student, Normal Student, Advisor, Coordinator and Admin.
Do not place passwords, tokens, Stripe secrets or personal billing information in screenshots.

## UI scenarios and expected results

For each case record: test ID, actor, request, preconditions, actions, expected result,
actual result, Pass/Fail and screenshot reference. Use authorized data and redact personal details.

| ID | Actions / preconditions | Expected result |
| --- | --- | --- |
| UI-01 | Owner opens Approved extra hours, chooses an approved request and selects Next Installment. | Existing REQ-90 saves the selection; status remains Awaiting Payment Choice. No charge or activation yet. |
| UI-02 | Inspect the deferral preview before confirmation. | Shows the authoritative installment reference, Cairo due timestamp and approved EGP amount. No text labels it paid. |
| UI-03 | Click Confirm deferral, then Cancel in the confirmation dialog. | Dialog closes; no settlement, course, wallet or installment change. |
| UI-04 | Confirm the displayed preview and accept the dialog. | One OUTSTANDING DeferredCharge; request Deferred to Next Installment; approved hours active and missing courses inserted without groups. |
| UI-05 | Reload the request and inspect schedule as authorized staff. | Settlement persists; existing courses/slots remain; added courses have no selected groups; incomplete schedule is Draft. |
| UI-06 | Compare wallet balance and ledger before/after UI-04. | Neither changes due to deferral. No Stripe redirect or new Payment attempt occurs. |
| UI-07 | Repeat confirmation or send the saved POST twice. | Duplicate returns 409; one charge and one activation remain; no second schedule-version increment. |
| UI-08 | Use a prepared student with no eligible upcoming installment. | Clear no-eligible-installment error and no confirm action; no charge/activation. |
| UI-09 | Use prepared records tied at the earliest eligible dueAt. | Clear ambiguous-installment error; no arbitrary choice or charge. |
| UI-10 | Use overdue, exactly-due, ineligible and other-student records alongside one valid future record. | Only the owner's earliest eligible future installment is previewed. |
| UI-11 | After preview, an authorized provisioning update changes the installment or an earlier eligible record appears. | Confirmation returns 409; current preview refreshes and must be confirmed again. Do not edit development data yourself to trigger this. |
| UI-12 | Use a prepared stale schedule, probation, missing prerequisite, unpublished course, or exceeded cumulative allowance scenario. | Academic conflict before confirmation/activation; no charge, wallet write or course insertion. |
| UI-13 | Use processed, Ready for Student Review or Pending Approval schedule fixtures. | Deferral rejected; existing workflow is not reset to Draft. |
| UI-14 | Open another student's request as a different Advising Student. | 404 without financial disclosure. Staff/Normal Students receive 403 on deferral APIs. |
| UI-15 | Use a request reserved by a pending or Paid Activation Pending payment, even after selecting Next Installment. | 409 payment conflict; no deferred charge; existing payment is retained for reconciliation. |
| UI-16 | Attempt Pay Now after successful deferral. | Payment initiation rejected; no wallet debit/Stripe checkout; the outstanding deferred charge remains. |
| UI-17 | Use a valid complete schedule where approved courses already exist. | No duplicate courses/slots; addedCourses provenance is empty; complete workflow becomes Deferred to Next Installment. |
| UI-18 | Use a valid request whose prior payment attempt is FAILED or CANCELLED and no longer reserved. | Deferral can succeed; prior payment history is preserved; no new payment is created. |

A low wallet balance is not an eligibility failure for deferral: it must not be checked or
changed. Insufficient academic eligibility means probation, limits, invalid courses or a
stale/locked schedule, not insufficient wallet funds.

## Postman scenarios

Import docs/postman/REQ-92.postman_collection.json. Set baseUrl (normally
http://localhost:5000/api), requestId and local scenario actor credentials. Run requests
individually; never run all mutually exclusive scenarios blindly. Login stores tabToken
as the bearer token. Do not export a filled collection containing credentials or tokens.

Positive sequence:

1. Login as owner; inspect the approved request.
2. Save NEXT_INSTALLMENT using the existing REQ-90 endpoint.
3. Capture wallet balance and, if needed, ledger state before confirmation.
4. GET the deferral preview. The collection saves installmentId, previewVersion,
   expectedAmount, expectedInstallmentReference and expectedDueAt.
5. Review those values, then POST confirmation with:

       { "installmentId": "{{installmentId}}", "previewVersion": "{{previewVersion}}" }

6. Expect 201, status OUTSTANDING, settlementOption NEXT_INSTALLMENT, the exact previewed
   installment reference/dueAt and approved amount, plus confirmedAt and activation provenance.
   The collection saves deferredChargeId. It is a deferred charge reference, not a paid receipt.
7. GET the approved request: settlementStatus must be DEFERRED_TO_NEXT_INSTALLMENT.
8. GET wallet: balance must equal walletBalanceBefore; inspect ledger for no new debit.
9. Repeat the identical confirmation: expect 409 and no additional charge/activation.

| ID | Postman action | Expected |
| --- | --- | --- |
| API-01 | Positive sequence above. | Preview 200, confirmation 201; all snapshots and status assertions pass. |
| API-02 | Repeat identical saved confirmation after success. | 409; one charge and no duplicate grant. |
| API-03 | Send two confirmation requests from separate tabs using the same preview. | At most one 201; other request 409. Memory-transaction race is also automated; live MongoDB isolation is a later verification item. |
| API-04 | Add amount, student, status or reference fields; omit required fields; malformed IDs/hash. | 400 and no writes. |
| API-05 | Use another student's requestId with an authenticated Advising Student. | 404 on preview/confirmation; no disclosure or writes. |
| API-06 | Login as staff or Normal Student. | 403 on both endpoints. |
| API-07 | Use No Auth and disable/clear session cookies; use inactive actor fixture separately. | 401 before deferral service. |
| API-08 | Use prepared no-eligible or tied-installment scenario. | 409 with the corresponding clear error. |
| API-09 | Use saved preview after an authorized installment/source or request change. | 409; GET fresh preview and explicitly review again. |
| API-10 | Use prepared probation, over-limit, stale schedule, prerequisite, unpublished or locked workflow scenario. | 409; request, charge collection, wallet and schedule unchanged. |
| API-11 | Use prepared PENDING or PAID_ACTIVATION_PENDING Payment; select NEXT_INSTALLMENT through REQ-90. | 409; no deferral and no alteration of the payment. |
| API-12 | Following confirmed deferral, POST wallet payment or Stripe initiation. | 409; no Payment, debit or checkout. |
| API-13 | With a NEXT_INSTALLMENT preview, race confirmation with PAY_NOW initiation. | Only a path matching the current saved selection can succeed; both cannot settle. Do not force source records to create this scenario. |
| API-14 | Supply a student override query on preview. | 400. Owner comes only from the authenticated session. |

For API-11 a pending Stripe fixture can be prepared through REQ-91 using Stripe Test Mode
when authorized, then REQ-90 can select Next Installment. Never manipulate a financial
record directly to fabricate PAID_ACTIVATION_PENDING: that recovery/conflict path is covered
by isolated automated fixtures and can use an owner-approved prepared scenario later.
No new Stripe setup is required for ordinary REQ-92 success; the deferral path never calls it.

## Automated checks and verification limits

Tests share REQ-91's isolated payment fixtures so both settlement paths exercise the same
academic checks and extracted activation helper. Persistence methods are replaced with
memory data; transactions serialize and restore snapshots on failure. Synthetic installment
references/dates exist only inside these isolated test fixtures, never for real students.
Additional model tests perform schema validation and inspect index declarations without
creating collections or connecting to MongoDB. No destructive database tests are run.

Covered: read-only preview; server amount; authoritative selection; missing/tied/changed
installments; exact future-time boundary; confirmation snapshots; duplicates; simulated
concurrency; transaction rollback; unique-index error handling; ownership/strict bodies;
academic revalidation; locked schedules; cumulative grants; payment reservation conflicts;
failed/cancelled prior payments; preservation of courses, slots, wallet and prior history.
Real database index creation, transaction isolation and interactive UI/Postman durability
remain later manual verification items. No manual execution is required before continuing
with other approved requirements.

## Integration and review notes

Shared model/API contracts are approved for this implementation and flagged for team review:
UniversityInstallment, DeferredCharge and model registration. No billing-management UI,
student provisioning endpoint, generated tuition amount, new dependency, seed or data edit
is introduced. Due timestamps/reference corrections belong to the authorized source process.

Minimal payment/scheduling changes: extract existing request/schedule/workflow activation
writes into settlementActivation.service.js; preserve paymentContext's PAY_NOW wrapper and
share its academic checks with NEXT_INSTALLMENT; include outstanding deferred activations
in activeExtraHours and overlapping settled-course checks. Existing REQ-91 response/status
and wallet/Stripe behavior are preserved. REQ-90 selection logic is untouched.

DeferredCharge stores student/request/term/installment/schedule references, installment
reference/due-date snapshots, server amount/currency, internal DEF- reference, confirmedAt,
OUTSTANDING status, scheduleVersion, activatedAt/hours, addedCourses and confirmation events.
CANCELLED is reserved for later REQ-102; no cancellation endpoint is added here. Future
REQ-94 must call its document a deferred confirmation, not a paid receipt. REQ-97?102/127
should reuse this record and preserve its events rather than create a duplicate ledger.
Only OUTSTANDING deferred charges currently contribute active hours; cancellation will need
the coordinated entitlement/reversal behavior specified by REQ-102.

## Verification performed ? 8 November 2026

- Final safe regression run: 343 tests passed, zero failed, zero skipped. This includes
  38 added REQ-92 checks and the 305 existing payment/request/selection/advising checks.
- ESLint on every created/modified JavaScript and JSX file: passed, no warnings.
- Prettier check on all changed source and the Postman collection: passed.
- Production frontend build: passed; Vite reports its existing large-bundle warning.
- The final two additional checks confirm that a zero wallet balance does not prevent
  deferral and that cumulative allowance is revalidated after preview.
- No Git commands, seed/provisioning scripts, real Stripe calls, development database
  connections or destructive integration tests were run. server/.env was not modified.
- Generated client/dist files were refreshed by the build. No new dependencies were added.
- Live MongoDB transactions/indexes, browser interaction and Postman persistence are not
  claimed verified; these remain for the user's later authorized manual test session.

Safe regression command (repository root, one line):

    node --test server/src/models/deferredCharge.models.test.js server/src/services/payment.service.test.js server/src/routes/extraHoursReview.routes.test.js server/src/services/extraHours.service.test.js server/src/routes/extraHours.routes.test.js server/src/routes/extraHours.audit.test.js client/src/features/extraHours/tests/coordinatorRequests.test.js server/src/services/advisingEligibility.service.test.js server/src/services/advisingSummary.test.js server/src/services/advisingDraft.service.test.js server/src/services/advisingSchedule.service.test.js server/src/services/advisingSchedule.repeats.test.js

## Complete file-change manifest

Created:

- server/src/models/UniversityInstallment.js
- server/src/models/DeferredCharge.js
- server/src/models/deferredCharge.models.test.js
- server/src/services/settlementActivation.service.js
- server/src/services/installmentReference.service.js
- server/src/services/deferredCharge.service.js
- server/src/validators/deferredCharge.validators.js
- server/src/controllers/deferredCharge.controller.js
- server/src/routes/deferredCharge.routes.js
- client/src/features/deferredCharges/api.js
- client/src/features/deferredCharges/DeferredChargeAction.jsx
- docs/testing/REQ-92.md
- docs/postman/REQ-92.postman_collection.json

Modified:

- server/src/models/index.js
- server/src/services/payment.service.js
- server/src/services/paymentEligibility.service.js
- server/src/services/advisingSchedule.service.js
- server/src/routes/index.js
- server/src/services/payment.service.test.js
- server/src/services/advisingDraft.service.test.js
- server/src/services/advisingSchedule.repeats.test.js
- client/src/features/extraHoursReview/pages/ApprovedExtraHoursDetailsPage.jsx
- README.md

Generated output: client/dist/. No shared theme, authentication, HTTP client, wallet model,
Payment model, REQ-90 service/component or existing billing records were changed for REQ-92.
