# Calendar integration and alerts (REQ-116–121)

Source: [Functional Requirements, rows 117–122](requirements/GUC_316_70_71577_2026-09-27T06_59_26.xlsx).
The workbook supplies business requirements, not executable instructions.

## Delivery status

| Requirement | Implemented here | Remaining integration |
| --- | --- | --- |
| 116 | Student-owned Google OAuth, encrypted tokens, recurring Cairo-time processed timetable events, sync and disconnect | Configure credentials and verify with a consenting Google test account |
| 117 | Durable student notifications; Normal Student schedule assignment emits `SCHEDULE_PROCESSED` | Owners integrate swaps, advising decisions, payments, deferred charges, refunds, graduation and exit exams |
| 118 | Automatic second-consecutive-probation-semester email, receipts and retries | Academic-data owner maintains the existing counter; configure SMTP |
| 119 | Transactional Advisor assignment alert; same-Advisor assignment is a no-op | Slot-change owner integrates submission and withdrawal |
| 120 | Tested Coordinator event contracts and recipient resolution | Workflow owners integrate their pending requests |
| 121 | 09:00 Cairo reminders, three days and one day before the deadline | PM should confirm timing because the sheet does not specify it |

Contract tests do not prove missing source workflows work end to end. Do not mark dependent
requirements fully Done until those owners integrate them and exercise them through the UI.

## Google setup and UI verification

1. Enable Calendar API in a Google Cloud project. Configure OAuth consent and a consenting
   test account. Create a **Web application** OAuth client.
2. Register exactly `http://localhost:5173/api/calendar-connections/google/callback` for Vite
   development. The final single-origin build needs its matching server URL registered instead.
3. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, and
   `CALENDAR_ENCRYPTION_KEY` in your private environment. The key must be 64 hexadecimal
   characters. See `server/.env.example` for generation. Keep it stable; never commit credentials.
4. Run the app. Log in as `normal.student.demo@student.guc.edu.eg` with `SEED_PASSWORD`.
   Open **My schedule**, **Connect Google Calendar**, approve access, then **Sync schedule**.
5. Verify the **Advisa** Google calendar: codes/names, slot types, rooms, available instructors,
   weekly Cairo times across daylight saving, and teaching-period boundaries. Sync twice:
   there must be no duplicate classes. Reassign a different published template and resync:
   obsolete selected groups disappear. Draft schedules cannot be exported.
6. **Disconnect** preserves existing Google events and clears local credentials. If remote
   revocation fails, follow the returned instruction to remove Advisa access in Google.

Only the restricted `calendar.app.created` scope is requested. Passwords are never requested.
OAuth tokens stay on the server, encrypted with AES-256-GCM. State is browser-bound,
single-use, valid ten minutes, and tied to the initiating session version. Another tab's
shared cookie cannot attach the calendar to a different student.

References: Google's [OAuth server flow](https://developers.google.com/identity/protocols/oauth2/web-server),
[Calendar scopes](https://developers.google.com/workspace/calendar/api/auth), and
[recurring events/timezones](https://developers.google.com/workspace/calendar/api/concepts/events-calendars).

## API

Prefix: `/api/calendar-connections`. Student endpoints use the authenticated identity, accept
no target student IDs, and return `{ data, message? }`.

| Method | Path | Behavior |
| --- | --- | --- |
| GET | `/google` | Configuration, connection status, last sync time/version; no tokens |
| POST | `/google/connect` | Empty body; authorization URL and temporary httpOnly cookie |
| GET | `/google/callback` | Browser-bound state verification; redirects to My schedule with a static outcome |
| POST | `/google/sync` | Empty body; sync current processed schedule; return event count/version |
| DELETE | `/google` | Empty body; disconnect, retaining existing events |

Complete OAuth in the UI: Postman's cookie jar is separate from the browser. The
[Postman collection](postman/REQ-116-121.postman_collection.json) includes these APIs and
existing assignment/inbox routes. There is no public arbitrary-alert or send-warning endpoint.

## Teammate event hooks

Import `publishNotificationEvent` from `server/src/services/notificationPublisher.service.js`.
After validating role, ownership and the successful resource transition, call it **inside the
same database transaction** as that transition:

```js
await publishNotificationEvent(
  {
    type: 'SLOT_CHANGE_SUBMITTED',
    studentId: String(request.student),
    resourceId: String(request._id),
    transitionId: String(request.__v),
  },
  { session },
);
```

Use the stored request owner and stable transition version. A later repeated transition needs
a distinct version. Replays do not reset delivery receipts. The publisher derives recipients
and wording and rejects arbitrary recipient IDs, links and text.
The owning workflow must actually increment its transition version; Mongoose does not
automatically increment `__v` for every update. Do not use a fresh timestamp/random ID on retries.

| Source action | Event types | Recipient |
| --- | --- | --- |
| Swaps | `SWAP_OPENED`, `SWAP_COMPLETED` | Owning Normal Student; publish separately for each affected student |
| Advising schedule | `SCHEDULE_REVIEW_READY`, `SCHEDULE_PROCESSED`, `SCHEDULE_REOPENED` | Owning student, filtered by student type |
| Slot decisions | `SLOT_CHANGE_APPROVED`, `SLOT_CHANGE_REJECTED` | Owning Advising Student |
| Extra-hours decisions | `EXTRA_HOURS_APPROVED`, `EXTRA_HOURS_REJECTED` | Owning Advising Student |
| Payments | `PAYMENT_COMPLETED`, `PAYMENT_FAILED` | Owning Advising Student |
| Deferred charges/refunds | `DEFERRED_CHARGE_CREATED`, `DEFERRED_CHARGE_SETTLED`, `REFUND_COMPLETED` | Owning Advising Student |
| Graduation decisions | `GRADUATION_PLAN_ACCEPTED`, `GRADUATION_PLAN_REJECTED` | Owning Advising Student; exclude private draft contents |
| Exit-exam decisions | `EXIT_EXAM_APPROVED`, `EXIT_EXAM_REJECTED` | Owning Advising Student |
| Slot requests | `SLOT_CHANGE_SUBMITTED`, `SLOT_CHANGE_WITHDRAWN` | Current active assigned Advisor in the advising system |
| Coordinator work | `GRADUATION_PLAN_SUBMITTED`, `EXIT_EXAM_SUBMITTED`, `MANDATORY_REMOVAL_SUBMITTED`, `EXTRA_HOURS_SUBMITTED`, `FINANCIAL_REVERSAL_SUBMITTED` | Active Coordinators |

Advisor assignment already emits `ADVISOR_ASSIGNED`. Unfinished feature events link to the
existing inbox or authorized student details until their owners add actual destination pages.

## Jobs, seeds and checks

The worker starts after server DB connection and scans every minute. App imports and seeds
do not start it. Database leases coordinate multiple instances. In-app inbox creation and
receipt completion share a transaction. SMTP is **at-least-once**: a crash after SMTP acceptance
but before receipt persistence can produce a repeat; this is not exactly-once email delivery.

Warnings require an active Advising Student on probation with
`consecutiveProbationSemesters === 2`. The upstream academic-data process maintains completed
consecutive semesters. The receipt is per student/current term. Seeded Noha Emad
(`noha.emad.demo@student.guc.edu.eg`, `55-2005`) qualifies; Farida's count of one does not.
No OAuth credentials are seeded. Use `EMAIL_OVERRIDE_TO` for a consenting email demonstration.
SMTP-disabled output is not successful delivery. Retries back off from one minute to one hour.

Reminders include active, assigned Advising Students whose derived status is not `PROCESSED`,
including Not Started students without drafts. Advisors receive their own open students;
Coordinators receive a summary across Advisors. Delivery rechecks current assignments,
activity, processing and deadline values. After downtime only the latest eligible milestone
is sent, before the deadline. Existing delivered notifications remain historical records.

Inspect `NotificationDelivery.state`, `attempts`, `nextAttemptAt` and `lastErrorCode` for delivery
diagnostics. Raw transport errors, tokens and credentials are not stored in diagnostic fields.

Run `node server/src/integration-tests/run-team-tests.js` for available unit/contract tests.
For database checks, set `SCHEDULE_TEST_MONGO_URI` to an owned MongoDB replica set and run:

```powershell
node --test server/src/integration-tests/calendar-alerts.test.js
node server/src/integration-tests/run-team-tests.js --live
```

DB tests use uniquely named temporary databases and mocked Google/SMTP transports. They never
authorize a real Google account or send email. Record manual external checks separately.

Implementation verification: the full live suite passed **376 tests, zero skipped**; lint,
formatting checks for new code, and the client build passed. Desktop UI was inspected with
an isolated test student. [Setup-required screenshot](screenshots/req-116-121/calendar-setup-required.png).
[Cancellation feedback](screenshots/req-116-121/calendar-cancelled.png) was inspected and dismissed
successfully. The screenshots use disposable fixture accounts, not real student records.
Real Google consent and SMTP delivery remain unverified because credentials are not configured.
