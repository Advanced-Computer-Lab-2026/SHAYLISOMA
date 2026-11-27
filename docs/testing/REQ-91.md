# REQ-91 ? Wallet and Stripe Test Mode payment

## Specification and scope

Excel action: choose wallet or a third-party payment gateway and pay the approved extra-hours amount now.
Exact Extra Comments:

> Wallet payment requires a sufficient balance; split payments are not required. The gateway is a sandbox, and the platform must not store card numbers, CVVs or gateway passwords. Apply the approved hours and courses only after successful payment.

Approved decisions: Stripe Test Mode; unsuccessful gateway attempts leave the request
AWAITING_PAYMENT_CHOICE; successful payment inserts only missing approved courses with
empty slots; incomplete schedules return to DRAFT only from a permitted payment/draft
state. Existing slots and unrelated data are preserved. No deferral, receipt, refund,
financial-history listing or financial export requirement is implemented here.

## Prerequisites for manual testing

The automated tests use memory fixtures and mocked Stripe; they need no keys or database.
The manual actions below persist payment, wallet and schedule changes. Use only a database
and requests explicitly authorized for these scenarios. No seeding or database editing is
required or performed by this implementation. Do not run the whole Postman collection blindly.

Use existing active Advising Students, their approved requests, an open current advising
term, and the schedule version stored on each request. The workflow must be DRAFT,
REOPENED, or AWAITING_PAYMENT_CHOICE, with no pending slot-change or extra-hours approval.
Processed schedules and review/approval locks are rejected before payment. Eligibility,
prices, mandatory-course ordering, bachelor restrictions, prerequisites, published offerings,
and cumulative extra-hour limits must remain valid. Prepare separate eligible requests for
wallet success, wallet insufficiency, Stripe success, Stripe decline and Stripe cancellation.
If these records are unavailable, ask the appropriate owner to provide authorized test
fixtures; do not alter existing data to manufacture a scenario.

Stripe configuration (not configured or contacted by the agent):

1. In your Stripe TEST environment obtain a test secret key. Configure STRIPE_SECRET_KEY
   locally. Only sk_test_ keys are accepted. Keep CLIENT_URL set to the frontend origin,
   normally http://localhost:5173. No publishable key or Stripe SDK is required: Checkout
   is hosted by Stripe and the server uses Stripe's HTTPS API with built-in fetch.
2. Configure a webhook for checkout.session.completed, checkout.session.expired and
   payment_intent.payment_failed. Its endpoint is
   http://localhost:5000/api/extra-hours-payments/stripe-webhook for local forwarding.
3. With an already available Stripe CLI, local forwarding can use:

       stripe listen --events checkout.session.completed,checkout.session.expired,payment_intent.payment_failed --forward-to localhost:5000/api/extra-hours-payments/stripe-webhook

4. Set STRIPE_WEBHOOK_SECRET to the signing secret for that endpoint/CLI listener and
   restart the server. Never put secret keys, signing secrets, passwords or bearer tokens
   in screenshots or the testing PDF. Do not enter real card details.
5. Start the application using the existing npm run dev workflow. This is a user-run
   manual test step; the agent has not started the app against development MongoDB.

## UI test cases for the testing PDF

For every case record the test ID, actor, request ID, preconditions, action, expected result,
actual result and Pass/Fail. Capture the before and after screens with secrets redacted.

| ID | Actions | Expected result |
| --- | --- | --- |
| UI-01 | Owner opens Approved extra hours, selects request, saves Pay Now. | Existing REQ-90 behavior: selection persists and status remains Awaiting Payment Choice. Payment methods appear. |
| UI-02 | With sufficient funds, note wallet balance and total, choose Pay with wallet. | Payment PAID; one wallet debit for exactly the approved cost; balance decreases by that amount; hours activate once; only missing courses are added. |
| UI-03 | Reload request, wallet and advising schedule after UI-02. | Payment and debit persist; original courses and assigned slots remain; newly inserted courses have no assigned groups. Missing groups keep the draft incomplete. |
| UI-04 | Double-click wallet payment or send simultaneous requests. | At most one successful payment, debit, course insertion and entitlement. Duplicate is rejected or returns the existing completed state through reconciliation. |
| UI-05 | Student with insufficient balance chooses wallet. | FAILED attempt with insufficient-balance audit event; no debit or partial payment; request remains Awaiting Payment Choice; no extra hours/courses activate. |
| UI-06 | Choose Pay with Stripe Test Mode on a separate request. | Redirect to Stripe-hosted TEST Checkout for the exact approved EGP amount. Advisa contains no card input fields. No wallet debit/activation yet. |
| UI-07 | On Stripe use test card 4242 4242 4242 4242, a future expiry and any valid test CVC. Complete payment. | Return to request; webhook or return reconciliation verifies server-side success and activates once. PAID and a PAY- reference appear. Wallet remains unchanged. |
| UI-08 | On a separate checkout use decline test card 4000 0000 0000 0002. | Stripe declines. Signed failure webhook expires that checkout and records FAILED with a failure event. Request stays Awaiting Payment Choice; no activation or wallet deduction. Return to Advisa and reload/check latest status to observe failure. |
| UI-09 | On a separate checkout use Stripe's back/cancel navigation to Advisa. | Advisa expires the pending session and verifies its current state; attempt CANCELLED, request Awaiting Payment Choice, no wallet debit or activation. |
| UI-10 | Start checkout, then close/leave the Stripe tab; return to Advisa and use Check existing payment or Cancel checkout. | Same reserved attempt is resumed or cancelled. No second attempt starts while it is unresolved. |
| UI-11 | After successful payment, reload and Check existing payment repeatedly. | PAID remains stable; no second debit, course insertion, version increase or active-hour grant. |
| UI-12 | Open another student's request/payment URL using a different Advising Student account. | 404 without revealing that student's financial record. Staff/Normal Students receive 403 on payment endpoints. |
| UI-13 | Use a stale, processed, pending-review/approval or expired-deadline request. | 409 before payment initiation; workflow and academic data remain unchanged. |
| UI-14 | Verify incomplete schedule after payment with Advisor/Coordinator. | DRAFT with original slots preserved. Assign missing slots using existing staff controls; normal validation/review/processing rules still apply. |
| UI-15 | On a valid request with all approved courses and required slots already present, pay. | No duplicate courses or slot changes. A fully valid schedule moves to READY_TO_PROCESS. |
| UI-16 | Next Installment is selected instead of Pay Now. | Existing REQ-90 selection remains; no payment start is permitted. No deferred charge is created by REQ-91. |

Do not deliberately alter a development schedule to simulate post-capture failure. The
paid-but-activation-pending and rollback cases are covered by isolated automated tests.
If a real test payment is verified but activation cannot commit, the durable payment remains
PAID_ACTIVATION_PENDING and reserves the request. Check existing payment retries activation
only; it never charges again. If the schedule/eligibility has genuinely changed, reconciliation
stays blocked and requires owner coordination. There is no automatic refund or force-Draft
fallback; those would exceed this requirement or bypass academic rules.

## Postman procedure and expected API results

Import docs/postman/REQ-91.postman_collection.json. Set baseUrl to
http://localhost:5000/api and fill local actor credentials and requestId for the scenario.
Run login; it saves the session's tabToken as the collection bearer token. Do not export
filled credentials/tokens. Select PAY_NOW using the existing REQ-90 request.

| Method | Path (relative to /api) | Body | Expected |
| --- | --- | --- | --- |
| POST | /extra-hours-payments/requests/:requestId | {"method":"WALLET"} | 201 with Payment: PAID on success, FAILED on insufficient balance. |
| POST | /extra-hours-payments/requests/:requestId | {"method":"STRIPE"} | 201 PENDING with checkoutUrl and payment _id; open that URL in the browser. |
| GET | /extra-hours-payments/requests/:requestId/latest | ? | 200 with latest owned attempt, or null if none. Saves paymentId in the collection. |
| POST | /extra-hours-payments/:id/reconcile | {} | 200 with authoritative current status; verifies Stripe before activation. 409 if academic activation cannot safely proceed. |
| POST | /extra-hours-payments/:id/cancel | {} | 200 CANCELLED after confirmed expiration, or PAID if success won the race. It cannot undo a paid charge. |
| POST | /extra-hours-payments/stripe-webhook | Stripe signed event | 200 when handled/ignored; 400 on invalid/missing signature; requires original bytes. No user session required. |

Wallet success: inspect GET /wallet and GET /wallet/transactions before/after the wallet
request. The debit links to the Payment _id and stores the resulting balance. Use the same
paymentId for repeated reconciliation; use the same requestId for the duplicate POST check
(expected 409). Do not use a second valid request to test duplicate protection.

Stripe success: start checkout, open checkoutUrl, complete the Stripe test card payment,
then reconcile the saved paymentId. Stripe failure: use the decline card with forwarding
active, then fetch latest; expect FAILED after the failure webhook has expired the session.
Cancellation: start a separate checkout, call cancel with its paymentId, then latest; expect
CANCELLED. A success cannot be simulated by adding status/amount fields to the API body.

Negative cases supplied in the collection: forged amount/status, unsupported method and
malformed IDs (400); duplicate or stale/locked requests (409); another owner (404); unsigned
webhook (400). Also test an unauthenticated request using No Auth with cookies cleared (401),
an inactive account (401), and staff/Normal Student sessions (403). Each scenario must assert
that no unauthorized debit, course addition or activation occurred.

## Automated checks and their limits

The REQ-91 suite exercises real payment orchestration, real eligibility calculations and
Express authentication/validation with database methods replaced by memory fixtures.
The transaction double serializes operations and restores memory on failure. It validates
intended atomic behavior but does not prove MongoDB transaction isolation or index creation.
Stripe HTTPS responses and signatures are mocked/test fixtures; no external payment is made.
Live gateway and MongoDB persistence require the manual tests above on authorized data.

Includes wallet success/failure/rollback, duplicate requests, Stripe success/failure/cancel,
success racing cancellation, external success followed by activation failure and recovery,
locked/stale/processed schedules, ownership, strict bodies, probation, cumulative limits,
unpublished offerings, prerequisites, overlapping paid courses, signature replay window,
idempotency keys, and raw-body signature verification.

## Shared contracts and future requirements

NEW FIELD ? needs team agreement: the reserved Payment model now defines the fields required
by the approved payment-record scope. Keep shared changes isolated for team review per
AGENTS.md 5.4; this task performs no Git/PR operations.

Payment stores student/request/term/schedule IDs, saved scheduleVersion, originalWorkflow,
server amount/currency, method, PAY_NOW option, unique PAY- reference, Stripe session/intent
references, paidAt, activatedAt, activatedHours, addedCourses and append-only event entries.
Payment statuses are PENDING, PAID_ACTIVATION_PENDING, PAID, FAILED and CANCELLED. These
are payment-attempt statuses, not new request settlement statuses. REQ-90 is unchanged.

The active reservation stays true for pending, captured and paid attempts. Unique indexes
permit one active attempt per request and one in-flight attempt per student/term. Stripe
session creation uses the payment _id as its stable idempotency key. Interrupted creation
older than 23 hours is blocked instead of recreating a possibly charged Stripe object after
Stripe's idempotency retention window. Such a record needs provider/owner reconciliation.

REQ-92 must atomically require NEXT_INSTALLMENT and Awaiting Payment Choice and reject any
active/in-flight Payment before creating a deferred charge; selection alone does not cancel
a pending gateway checkout. REQ-93 can reuse references and terminal attempt records;
REQ-94 can use method/reference/paidAt; REQ-97?101/127 can query the same records instead of
creating another financial ledger. REQ-102 must preserve events, revoke activatedHours and
use addedCourses provenance; it must coordinate any future REFUNDED status/schema extension.
No deferral or financial-reversal operation is added in this implementation.

Stripe references: https://docs.stripe.com/api/checkout/sessions/create,
https://docs.stripe.com/api/checkout/sessions/retrieve,
https://docs.stripe.com/api/checkout/sessions/expire,
https://docs.stripe.com/api/idempotent_requests and https://docs.stripe.com/testing.

## Verification performed (8 November 2026)

- 305 tests passed; 0 failed and 0 skipped. The payment suite contributes 35 tests
  including its parent test; unchanged request/approval/REQ-90 and advising regression
  suites are included. All persistence and Stripe operations in these tests are mocked.
- ESLint on every changed/new JavaScript/JSX file: passed with no warnings.
- Prettier check on changed/new source, collection and documentation: passed.
- npm run build: passed; Vite reports the existing large-bundle warning. Generated
  client/dist output was refreshed. No dependency installation was required.
- No Git commands, database connections, seed scripts, destructive integration tests,
  real Stripe calls or development-data modifications were performed. The real server/.env
  file was neither displayed nor modified. Configuration changes affect .env.example only.
- Interactive browser, live Stripe test checkout/webhook and live MongoDB durability
  remain manual verification items; no end-to-end claim is made for those environments.

To rerun the same safe automated suite from the repository root (one line):

    node --test server/src/services/payment.service.test.js server/src/routes/extraHoursReview.routes.test.js server/src/services/extraHours.service.test.js server/src/routes/extraHours.routes.test.js server/src/routes/extraHours.audit.test.js client/src/features/extraHours/tests/coordinatorRequests.test.js server/src/services/advisingEligibility.service.test.js server/src/services/advisingSummary.test.js server/src/services/advisingDraft.service.test.js server/src/services/advisingSchedule.service.test.js server/src/services/advisingSchedule.repeats.test.js

Shared changes to isolate for team review: Payment.js, models/index.js registration,
app.js's narrowly scoped raw webhook-body capture, and the optional Stripe config fields.
Scheduling-owner integration changes are the paid-hours lookup and explicit allowance
input to existing validation. Public staff authorization and REQ-90 selection are preserved.
