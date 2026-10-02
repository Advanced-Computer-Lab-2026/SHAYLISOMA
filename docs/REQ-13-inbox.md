# REQ-13 Advisor Inbox

The Advisor sidebar has **Inbox**, separate from REQ-5 Notifications. Coordinator add/remove
actions automatically save received emails in MongoDB. The Advisor can open each subject to
read the full text, recipient and received date. The existing SMTP utility still attempts
external delivery; no SMTP configuration or real mailbox is needed to read the Advisa copy.

## Test through the UI

1. As Coordinator, open Advisors and add an Advisor who is not currently in the advising system.
2. Confirm the response says the email was sent to the Advisor Inbox.
3. Log out and log in as that Advisor using their existing demo account.
4. Open Inbox below Home. Click the added email subject and read the body.
5. Refresh, return to Inbox, and confirm the email remains.
6. As Coordinator, remove that same Advisor from the advising system.
7. Log in as that Advisor again. Both the added and removed emails should be visible, newest first.
8. Log in as a different Advisor and confirm their Inbox does not contain these emails.
9. Check the existing Notifications page/bell separately; these messages do not appear there.

Removing membership does not deactivate an account. Deactivated accounts remain blocked by
existing authentication (REQ-10). Duplicate or rejected add/remove actions generate no email.
Emails are generated only for actions performed after installing this feature. No historical
emails are fabricated, and no seed/reset is required.

The evaluation seed also includes clearly labelled demo add/remove emails for each Advisor.
These are created only when the existing full seed is deliberately run; the seed wipes the
database, so do not run it merely to populate an existing inbox. Live add/remove actions can
populate that inbox normally. SMTP is still attempted, but its configuration details are no
longer included in the Coordinator's success message.

## API and storage

- `GET /api/advisor-emails?page=1&limit=20` returns the authenticated Advisor's received emails.
- `GET /api/advisor-emails/:id` returns only an email belonging to that Advisor.
- Other roles receive 403; another Advisor's email returns 404. Both routes validate input.
- `AdvisorEmail` stores `advisor`, `recipientEmail`, `subject`, `text`, and timestamps.
- No compose, reply, delete, folders, attachments, search or read-status behavior is added.
- Inbox storage failure leaves the REQ-11/12 membership change saved and reports the failure
  explicitly. SMTP is still attempted; SMTP failure does not remove the stored inbox copy.

This new model is outside the original data dictionary. **NEW FIELD — needs team agreement**:
the local implementation follows the requested separate inbox design. Under AGENTS.md §5.4,
the model addition must be reviewed in a separate small PR; registry additions are permitted
in the feature PR. AGENTS.md itself is unchanged.

Automated tests use in-memory storage and fake SMTP, never the live database. Run `node --test`
inside `server` for all regression tests. Postman requests are in
`docs/postman/REQ-13-Inbox.postman_collection.json`. Real Atlas persistence and the browser flow
above still need manual verification.
