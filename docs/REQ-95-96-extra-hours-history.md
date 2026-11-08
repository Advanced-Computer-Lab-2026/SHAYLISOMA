# REQ-95 and REQ-96

Open **Extra-hours history** in the sidebar (`/extra-hours-history`). Select a request to
view its current Coordinator decision, response, settlement status, and recorded events.
The original requesting Advisor can withdraw an eligible pending request after confirmation.

## Access and business rules

- Advising Students see only their own requests, including requests not yet approved.
- Advisors see and withdraw only requests they originally submitted. Student reassignment
  does not transfer this ownership. Active Advisors retain access to their original history.
- Coordinators see all requests. Administrators and Normal Students have no access.
- REQ-96 accepts only pending requests with no Coordinator or decision timestamp, no
  settlement option, and settlement status `NOT_APPLICABLE`. MongoDB checks these conditions
  in the same atomic update that marks the request `WITHDRAWN`, increments its version,
  and appends the withdrawal event. Repeated attempts return 409.
- REQ-87's eligibility checks and decision behavior remain in place. Its existing atomic
  update now also appends a REQ-95 history event with the same decision timestamp.
- Each new event stores action, actor, timestamp, decision, settlement status and response
  note. No client can submit history metadata. User references populate display fields only.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/extra-hours-history?page=1&limit=20` | Owned/authorized requests and matching total |
| GET | `/api/extra-hours-history/:id` | Current state and recorded history |
| POST | `/api/extra-hours-history/:id/withdraw` | Original Advisor withdrawal; body `{}` |

All endpoints require authentication. List ownership is applied before pagination and counting.
Invalid input returns 400, missing authentication 401, disallowed roles 403, inaccessible or
missing requests 404, and prohibited/concurrent withdrawals 409.

## Scope and limitations

The workbook lists dependencies 82 and 90; these were interpreted by business meaning with
the user's approval. Existing request submission and Coordinator review are reused.
No payment, deferral, cancellation, refund, workflow, seat or schedule processing was added.
The current settlement status displays Awaiting Payment Choice, Paid, Deferred to Next
Installment, Failed, Cancelled or Refunded when that value exists on the request.

Legacy events are never backfilled or inferred. Existing Coordinator metadata remains visible
as current data. The history array records future Coordinator decisions and withdrawals only.
Financial transitions require the separate financial implementation to provide history; this
change neither implements nor modifies that processing. No migration or seed is needed.

## Validation performed

```text
node --test server/src/routes/extraHoursHistory.routes.test.js
node --test server/src/routes/extraHours.routes.test.js server/src/routes/extraHoursReview.routes.test.js server/src/routes/extraHours.audit.test.js server/src/services/extraHours.service.test.js client/src/features/extraHours/tests/coordinatorRequests.test.js
npm.cmd run build
```

The new suite uses authenticated HTTP requests and in-memory model doubles. It covers access,
ownership after reassignment, validation, absent legacy history, all settlement statuses,
approval/rejection history, withdrawal restrictions and repeated/concurrent actions. Mongoose
schema validation and a serialization/reconstruction round trip run without a database.
The existing REQ-83–88 tests use their existing isolated doubles.

No actual MongoDB connection, real database mutation, or browser-driven UI test was performed.
The production build validates client imports and compilation. The Postman collection is
provided for optional manual review on a disposable test database; withdrawal changes data
and must not be run against the user's existing database as part of automated testing.

## TA explanation

History events are saved alongside the decision or withdrawal in a single atomic request
update. The server filters reads by original ownership and rejects withdrawal after a decision
or settlement; therefore hiding a button is never the only permission check.
