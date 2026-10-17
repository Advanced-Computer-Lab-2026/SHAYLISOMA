# Calendar and alert storage prerequisite (REQ-116–121)

This small prerequisite PR proposes two new models under AGENTS.md §5.4. The feature PR
depends on it. The relevant model owners should review these additions before merging.

⚠️ NEW FIELD — needs team agreement: `CalendarConnection` stores a student's encrypted OAuth
token bundle, Google-created calendar ID, expiring single-use authorization state, session
version, synchronization metadata, and a synchronization lease. It never stores a Google
password. Tokens and state hashes are excluded from ordinary queries and serialization.

⚠️ NEW FIELD — needs team agreement: `NotificationDelivery` stores the event key, recipient,
channel, event type, internal payload, delivery state, attempts, next attempt, lease and receipt.
Its unique `(eventKey, recipient, channel)` index prevents the same event being queued twice.
In-app delivery and receipt completion will share a database transaction. SMTP delivery can
only provide at-least-once delivery: a crash after SMTP accepts mail but before MongoDB records
the receipt may cause a repeat. This is not an exactly-once email guarantee.

`googleapis` is already approved in AGENTS.md §3 for REQ-116. Configuration is optional so
existing features continue to boot without Google credentials. The feature reports setup as
unavailable until all four calendar configuration values are set. No real credentials belong
in this PR or in seeds. No existing `User`, `StudentSchedule`, or `Notification` fields change.
