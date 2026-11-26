# Financial manual testing

Fixtures are scoped to the personal development database `shaylisoma_yara` and use
the REQTEST identifiers below. The setup command reuses existing fixtures and
preserves their current state after a manual test.

```powershell
node server/src/seed/setupFinancialTestData.js --database=shaylisoma_yara
npm run dev
```

Open [the login page](http://localhost:5173/login). Use the password in the local
`.env.reqtest-financial.json` manifest for every listed account. The local manifest
also lists Mongo IDs, ledger entries, course IDs and installment due dates. Both
local files use the repository's `.env.*` ignore pattern.

In Postman import the REQ-90–94, REQ-97–102 and REQ-127 collections under
`docs/postman` and select the imported `.env.reqtest-financial.postman.json` environment.
The API base is `http://localhost:5000/api`. Set the active scenario's IDs and
account aliases before each test and sign out or clear the Postman cookie when
changing roles. The REQ-102 collection is still read-only. Send the reversal POST
described below as a separate request when you want to exercise the mutation.

## Recommended order

1. Run read-only receipt, history, detail and CSV checks first so the baseline counts match.
2. Test the choice-only flows and insufficient funds, then execute wallet payment and deferral.
3. Exercise staff reversal and its negative cases.
4. Run Stripe Test Mode checkout and retry once a sandbox key is available.

## Student scenarios

Use the student's direct request link in the fixture directory.

| Requirement | Account key | Action and result | Suggested screenshot | Changes state |
|---|---|---|---|---|
| 90 A | wallet-ready | Choose **Pay Now** to save the option. Selection POST returns 200. Refresh to see Pay Now and Awaiting Payment Choice. No wallet debit or activation yet. | req90-pay-now.png | Yes |
| 90 B | defer-ready | Choose **Next Installment** to save. Selection POST returns 200 and the request stays Awaiting Payment Choice. | req90-next-installment.png | Yes |
| 91 A | wallet-ready | After saving Pay Now, click **Pay with wallet**. Payment POST succeeds and the request becomes Paid. The wallet decreases by the table amount and one debit is recorded. Requested hours and the added course activate. | req91-wallet-paid.png | Yes |
| 91 B | wallet-low | Check the 1 EGP balance and the unavailable wallet action. In Postman start with method WALLET. Expect 409 and no debit or activation. | req91-insufficient.png | API can record a failed attempt |
| 91 C | stripe-ready | Use **Pay with Stripe Test Mode**, finish checkout, return and check the existing payment if needed. The verified success becomes Paid; hours and course activate with the balance unchanged. | req91-stripe-paid.png | Yes |
| 92 A | defer-ready | After saving Next Installment, click **Confirm deferral**, check the amount and installment, and confirm again. Preview and confirmation succeed; one Outstanding charge is created and hours/courses activate while the wallet balance stays the same. | req92-confirm.png | Yes |
| 92 B | defer-missing | Open the Next Installment panel or request a preview in Postman. Expect 409 for the missing eligible installment and no charge or activation. | req92-no-installment.png | No |
| 93 | stripe-cancel-live / stripe-fail-live / stripe-pending-live | Start independent sandbox checkouts. For cancellation return or click **Cancel checkout**, then **Retry Stripe Test Mode payment** → **Retry payment**. For failure use Stripe's declined-card scenario and check whether the app has closed the attempt before retrying. While pending, the retry API returns 409; after retrying, a second retry of the original attempt returns 409. A paid synthetic Stripe receipt also returns 409 on retry. Use another student's attempt ID for the owned-record rejection (404). | req93-retry.png | Yes, for actual checkout and retry |
| 94 | wallet-receipt, stripe-receipt, defer-receipt | Open each request's document panel. Download both payment receipts and the deferred confirmation. Expect 200 and `application/pdf`; compare payment method and reference or installment, amount and confirmation date. The Stripe receipt is a synthetic record. | req94-documents.png | No |
| 94 negative | failed-history, cancelled-history, empty | In Postman request the failed or cancelled record as its owner for 409. Use the empty account for another student's document and expect 404. | req94-document-denied.png | No |
| 97 | history, empty, defer-receipt | Open [Financial history](http://localhost:5173/my-financial-history). History has 25 rows including multiple attempts on one request. Empty has zero, and defer-receipt shows its Outstanding charge. `GET /extra-hours-financial-records/mine` returns 200 and owner-scoped rows. | req97-history.png | No |

### Stripe sandbox

The local configuration was checked for presence only. It had neither a Stripe
Test Mode key nor a webhook secret during setup. Configure a sandbox key in your
local runtime and a test webhook forwarded to
`/api/payments/stripe-webhook` when testing webhook delivery. Restart the backend
after configuring it. Use a [Stripe test card](https://docs.stripe.com/testing),
such as `4242 4242 4242 4242`, a future expiry and a three-digit CVC.
The synthetic Stripe history and receipt fixtures have no provider checkout IDs.
The app checks the provider's expired, unpaid checkout before retrying. Use the
dedicated live sandbox accounts to produce such an attempt; a decline alone can
leave the checkout open.

## Staff scenarios

Sign in as the REQTEST Coordinator and open
[Financial records](http://localhost:5173/extra-hours-financial-records). Repeat
access checks as the Administrator and then as the Advisor and a Student.

| Requirement | Exact action | Expected result | Screenshot |
|---|---|---|---|
| 98 | Open the list and page through it. Try the same route and API as Coordinator, Administrator, Advisor and Student. | Staff GET returns 200 with complete list columns and pagination. Advisor and Student receive 403. | req98-global.png |
| 99 | Search `99-91009`, the history request ID below, `REQTEST-FIN-WALLET-RECEIPT-SETTLED`, and `REQTEST-FIN-DEFER-RECEIPT-SETTLED` separately. Also search `reqtest-fin-history-` and `REQTEST-ABSENT`. | First two searches match 25 attempts/settlements, each complete reference matches one row, partial lowercase matches 25, and the absent search yields zero. | req99-search.png |
| 100 | Search `reqtest-fin-history-`; set **From date** and **To date** to `2026-11-24`, then test each field alone. Clear dates and choose Paid, Failed or Cancelled individually. Search `REQTEST-FIN-` and use Next Installment with Outstanding. | The two-sided Cairo date filter gives 2 rows. From alone gives 24, and To alone gives 3. Paid gives 1, Failed 12, Cancelled 12 in history. Next Installment and Outstanding gives 2 at baseline. Add Next Installment to the history search for an empty result. | req100-cairo-filters.png |
| 101 | Open the exact payment/referral references in the directory and the two historical attempt references. | Detail GET returns 200 for staff. Check record ID, amount, date and recorded events. Deferred details include the installment; student and advisor are forbidden. | req101-details.png |
| 127 | Before mutations, click **Export** on the unfiltered list, then export by student ID `99-91009`, partial search `reqtest-fin-history-`, status, settlement option and Cairo date range. | Compare against the baseline counts below. The 25-row history export spans pages of 20 and 5. Verify the CSV quotes the comma and quote in the synthetic history student's name and prefixes the leading formula character with an apostrophe. Zero matches disable Export. Staff export uses the existing authorized list GET and creates no database records. | req127-csv.png |

## Req 102 reversal

Use an independent record from the directory and enter
`REQTEST manual cancellation` in the confirmation dialog. To test via Postman,
send `POST /api/extra-hours-financial-records/:resource/:id/reverse` with
`{"reason":"REQTEST manual cancellation"}` using the correct resource
(`payments` or `deferred-charges`). The three positive cases return 200.

| Fixture | Wallet and ledger after confirmation | Financial and academic result |
|---|---|---|
| refund-wallet | Add the listed amount to the listed opening test balance; one new CREDIT links to the original payment. | Refunded, active extra hours reduced by the listed hours, attributable additions removed, and one reversal event and request history entry. |
| refund-stripe | Add the listed amount to the listed balance; one new CREDIT links to the synthetic payment. | Same academic result as the wallet case. The refund credits the app wallet. |
| cancel-defer | Same balance and ledger. | Cancelled and the outstanding amount for this charge changes from the listed amount to zero. The original installment reference, charge and audit history remain available. |

For repeat reversal, submit the same POST again after the successful refund or
cancellation. Expect 409 and no new wallet or schedule change. Use
`refund-processed` and `refund-edited` for a 409 and verify their states remain
unchanged. Direct a reversal at a failed payment for the ineligible-state 409.
Use the Advisor or a Student for 403. The app currently supports only
Outstanding and Cancelled deferred-charge states. The filtered Refunded state
and reversed detail are available after your first successful manual reversal.
Suggested screenshots are `req102-refunded.png`, `req102-cancelled.png` and
`req102-manual-review.png`.

## Fixture directory

The student login for each account key is
`reqtest.financial.<key>@student.guc.edu.eg`; staff addresses are in the staff
table. Use the local manifest for the password. The linked request URLs can be
opened once you are signed in as the right account.


| Account key | Student ID | Approved request | Financial record | Balance / charge (EGP) |
|---|---|---|---|---|
| wallet-ready | 99-91001 | [6b072a54b9f23b1a12300113](http://localhost:5173/approved-extra-hours/6b072a54b9f23b1a12300113) | None | 10000 / 1600 |
| defer-ready | 99-91002 | [6b072a6cb9f23b1a12300118](http://localhost:5173/approved-extra-hours/6b072a6cb9f23b1a12300118) | None | 10000 / 1600 |
| wallet-low | 99-91003 | [6b072a87b9f23b1a1230011c](http://localhost:5173/approved-extra-hours/6b072a87b9f23b1a1230011c) | None | 1 / 1600 |
| stripe-ready | 99-91004 | [6b072aa6b9f23b1a12300120](http://localhost:5173/approved-extra-hours/6b072aa6b9f23b1a12300120) | None | 10000 / 1600 |
| defer-missing | 99-91005 | [6b072ac5b9f23b1a12300124](http://localhost:5173/approved-extra-hours/6b072ac5b9f23b1a12300124) | None | 10000 / 1600 |
| wallet-receipt | 99-91006 | [6b072ae6b9f23b1a12300128](http://localhost:5173/approved-extra-hours/6b072ae6b9f23b1a12300128) | REQTEST-FIN-WALLET-RECEIPT-SETTLED (6b072afab9f23b1a12300129) | 8400 / 1600 |
| stripe-receipt | 99-91007 | [6b072b0cb9f23b1a1230012e](http://localhost:5173/approved-extra-hours/6b072b0cb9f23b1a1230012e) | REQTEST-FIN-STRIPE-RECEIPT-SETTLED (6b072b1fb9f23b1a1230012f) | 10000 / 1600 |

| Staff role | Login | Mongo ID |
|---|---|---|
| advisor | reqtest.financial.advisor@guc.edu.eg | 6b072a44b9f23b1a1230010d |
| coordinator | reqtest.financial.coordinator@guc.edu.eg | 6b072a45b9f23b1a1230010e |
| admin | reqtest.financial.admin@guc.edu.eg | 6b072a46b9f23b1a1230010f |

## Setup status

The following scenario keys are pending because the database connection was interrupted. Their walkthroughs describe the intended checks. Export counts involving those fixtures are planned baselines.

- defer-receipt (MongoServerSelectionError)
- history (MongoServerSelectionError)
- empty (MongoServerSelectionError)
- refund-wallet (MongoServerSelectionError)
- refund-stripe (MongoServerSelectionError)
- cancel-defer (MongoServerSelectionError)
- refund-processed (MongoServerSelectionError)
- refund-edited (MongoServerSelectionError)
- failed-history (MongoServerSelectionError)
- cancelled-history (MongoServerSelectionError)
- stripe-cancel-live (MongoServerSelectionError)
- stripe-fail-live (MongoServerSelectionError)
- stripe-pending-live (MongoServerSelectionError)
