# Lena and Adam: permanent test students

Two Advising Students carry most of the advising, graduation and financial requirements, so a
TA can test them end to end without switching accounts or rebuilding data:

| | **Lena El Otefy** · 99-8119 | **Adam Elebiary** · 55-2012 |
|---|---|---|
| Role in testing | Probation, negative eligibility, full schedule journey, graduation plan, exit exam | Good standing, extra hours, wallet, installments, refunds and cancellations |
| Academic data | **Synthetic** transcript built by `server/src/seed/data/studentFixtures.js` | His existing seeded transcript, unchanged |
| Advisor | Mona Hassan | Mona Hassan |

> **Synthetic data.** Every grade, GPA, wallet credit and installment on these accounts is
> development test data, not a university record. Wallet credits say so in their reason, and the
> installment reference starts with `FIX-`.

## 1. Academic profiles

### Lena El Otefy (Probation)

| | |
|---|---|
| Profile | Advising Student · CS · MET · **semester 10** (Winter 2026/2027) · advising reason Probation |
| Transcript | 55 results, semesters 1–9 (Spring 2021/2022 → Spring 2025/2026), every CS curriculum course in its term |
| GPA / standing | **3.74 · Probation**. GPA stays at 3.69 through semester 7, then 3.71 after semester 8 and 3.74 after semester 9, so she has **2 consecutive probation semesters**, matching REQ-118 |
| Completed hours | 225 |
| Makeup example (REQ-55) | CSEN 605: F in Spring 2023/2024 → D+ in First makeup 2023/2024 |
| Unattended then passed | CSEN 403: Unattended in Winter 2023/2024 → passed in Spring 2023/2024 |
| **Mandatory courses (REQ-61)** | **CSEN 703** (Unattended, offered this Winter) and **DMET 913** (Failed, never published) |
| Allowance (REQ-59) | 24 h standard → **18 h on probation**; extra hours impossible; bachelor project eligible |
| Draft that fits | CSEN 703 + CSEN 1001 + CSEN 1002 + CSEN 1003 + SEM 1001 = **18 of 18 h** |
| Graduation plan (REQ-103) | Winter: CSEN 703, CSEN 1001, CSEN 1002, CSEN 1003, HUMA 1001, SEM 1001, CSEN 907. DMET 913 is covered by an **exit exam** (REQ-108) because it has no published repeat |
| Preferences | Avoid Thursday; prefer 10:00–15:15; avoid 08:15–09:45; note about commuting |
| Wallet | EGP 500 synthetic credit |

### Adam Elebiary (Good standing), unchanged except the wallet

| | |
|---|---|
| Profile | Advising Student · CS · semester 6 · reason More than two failed |
| Transcript | 37 seeded results: SM 101 F then C in First makeup; **CSEN 501, CSEN 503, CSEN 502 F** |
| GPA / standing | 2.20 · Good standing · 145 completed hours |
| Allowance | 30 h; up to **+3** extra hours (not graduating within one year). Repeated hours EGP 1,000, new EGP 800 |
| Draft that fits | CSEN 501, CSEN 503, CSEN 502 (mandatory first) + CSEN 601, CSEN 602, CSEN 603 = 30 h |
| Extra hours example | MNGT 601, 2 h, new course → **EGP 1,600** |
| Negative checks | Graduation plan impossible (26 courses left), exit exam refused (3 failed courses), bachelor project not eligible |
| Wallet / installment | EGP 2,000 synthetic credit and installment `FIX-ADAM-INSTALLMENT-01` (due 31 Jan 2027, deferral allowed), **added only after Adam authorizes it** (`ADAM_FINANCIAL_FIXTURE_AUTHORIZED`) |

`node server/src/seed/studentFixtures.js` prints all of this from your own database and runs every
eligibility rule above through the real services (16 checks).

## 2. Setting it up

### Teammates and the TA: automatic

Lena is added in two places, so she exists however the app is started:

- **`npm run seed`** creates her at the end of the seed (line `✓ Lena and Adam test students`),
  so `npm run seed` followed by `npm start` or `npm run dev` needs no manual step.
- **`npm run dev`** adds her to an existing database where she is missing (the demo-login sync).

She gets the synthetic address `lena.fixture.98119@student.guc.edu.eg` and `SEED_PASSWORD`.
Neither path ever changes an existing account, password or email.

**Email safety:** Lena is on probation, so the server emails her the REQ-118 warning once per term.
She is only created when that email cannot reach a real inbox: `SMTP_HOST` is empty, or
`EMAIL_OVERRIDE_TO` is set (and her address is not in `EMAIL_REAL_RECIPIENTS`). Otherwise the
seed or server prints `Lena not created: …` and carries on.

Adam is created by the seed with his own transcript. His only fixture additions (wallet credit,
installment) wait for his authorization.

### The inbox owner after a reseed

On the owner's machine, `LENA_LOGIN_EMAIL` (her own address, also used by the login tile) makes
the seed or sync recreate Lena with that address instead of the synthetic one. When the same
address is also listed in her `EMAIL_REAL_RECIPIENTS`, that counts as her consent to real
delivery. The server then sends **one real REQ-118 warning to her inbox** for the new term, as
REQ-118 requires. To avoid that, remove the address from `EMAIL_REAL_RECIPIENTS` before
starting: the warning then goes to `EMAIL_OVERRIDE_TO`. A reseed always deletes the previous
delivery record, because `npm run seed` wipes the database.

**Teammate steps:**

1. `git pull`, then `npm install` if packages changed.
2. In your own `server/.env`, either leave `SMTP_HOST` empty or set `EMAIL_OVERRIDE_TO` to your
   own inbox. Do **not** add the fixture address to `EMAIL_REAL_RECIPIENTS`. Leave
   `LENA_LOGIN_EMAIL` empty.
3. `npm run dev` (or `npm run seed` first). The log shows `Lena El Otefy (99-8119) test student added.` the first
   time and `Test students: nothing to add.` afterwards.
4. Check it any time (read only): `node server/src/seed/studentFixtures.js`, where every line
   should say PASS.

You do not need `npm run seed` for this: the sync adds Lena to your existing data. If you do reseed, she is recreated automatically.

### Account owner: the authorized local database

The real Lena account already exists there with its real address and the delivered REQ-118
receipt, so the sync leaves it alone. Enrich it once, after reading the dry run:

```bash
node server/src/seed/studentFixtures.js                      # dry run (default): nothing is written
node server/src/seed/studentFixtures.js --apply --expect-db <your database name> \
  --reset-lena-password --deactivate-duplicate-adam
```

| Flag | Effect |
|---|---|
| *(none)* | Report, planned changes and rule checks (plus stored-record checks once installed). Read only |
| `--apply` | Write the planned changes (refused if anything is BLOCKED or a check fails) |
| `--expect-db <name>` | Required with `--apply`: nothing is done unless the connected database has this name |
| `--reset-lena-password` | Once: set Lena's password to `SEED_PASSWORD` and end older sessions |
| `--deactivate-duplicate-adam` | Deactivate the local copy *Adam Elebiary (Demo)* 99-8118 through the REQ-10 service. Its records are kept |
| `--allow-real-email` | The inbox owner agrees to a real REQ-118 email (never needed while the term's receipt exists) |
| `--env <file>` | Use another env file (e.g. from a separate worktree) |

To point the login tile at the real address on your machine only, add
`LENA_LOGIN_EMAIL=<your address>` to `server/.env` (never committed).

## 3. Logins

All use `SEED_PASSWORD`. The **Demo accounts** menu on the login page fills them in.

| Who | Email |
|---|---|
| Lena El Otefy (student) | `lena.fixture.98119@student.guc.edu.eg` (owner's database: her real address) |
| Adam Elebiary (student) | `adam.elebiary@student.guc.edu.eg` |
| Mona Hassan (Advisor) | `advisor1.demo@guc.edu.eg` |
| Omar Fathy (second Advisor) | `advisor2.demo@guc.edu.eg` |
| Karim Mansour (Coordinator) | `coordinator.demo@guc.edu.eg` |
| Nadia El-Sayed (Administrator) | `admin.demo@guc.edu.eg` |

## 4. Before the evaluation

1. `node server/src/seed/studentFixtures.js`: every check says PASS.
2. **Advising deadline: 3 Dec 2026, 23:59 Cairo.** Slot-change requests (REQ-40–42) and
   preference updates (REQ-57) only work before it. Deadlines are not changed for testing.
3. REQ-121 reminders only list students whose current-term advising schedule exists and is not
   processed, so they include Lena and Adam once Mona has saved their drafts (milestones: 3 days and
   1 day before the deadline, 09:00 Cairo).
4. Run the scripts in order. Processing, plan acceptance and payments are one-way; there is no
   automatic reset yet, so plan a repeat run with the team first.

## 5. Script A: Lena's schedule journey and probation (about 15 min)

| # | Login | Steps | Requirements |
|---|---|---|---|
| 1 | Lena | **Home** and the profile: Probation, Mona Hassan, schedule status | 1, 4, 15 |
| 2 | Lena | **Transcript**: pick 2023/2024 (CSEN 605 makeup visible), then download the PDF | 54, 55, 56 |
| 3 | Lena | **Scheduling Preferences**: change one item, save | 57 |
| 4 | Lena | **Wallet** (EGP 500 synthetic credit); **My schedule** says it is not ready yet | 89, 31 |
| 5 | Karim | **Students**: search `99-8119`; filter Probation, Advisor Mona; open her | 6, 7, 8, 9 |
| 6 | Karim | **Pending work** shows her waiting on the Advisor draft | 122 |
| 7 | Karim | **Students → Lena**: reassign to Omar Fathy. Omar's **Notifications** shows it. Reassign back to Mona | 14, 119 |
| 8 | Mona | **Advising students**: Advisor filter *Mona Hassan* (My assigned), search `99-8119`, open | 50, 51, 52, 53 |
| 9 | Mona | Lena's details: reason Probation, 18 h allowance, bachelor eligible; mandatory CSEN 703 and DMET 913 | 59, 61 |
| 10 | Mona | **Request extra hours** for Lena: refused, *Probation students cannot receive extra credit hours* | 83 (negative) |
| 11 | Mona | Create her draft: preferences shown; add **CSEN 703 first**, then CSEN 1001, 1002, 1003, SEM 1001; DMET 913 shows no published group | 58, 62, 63, 70, 71 |
| 12 | Mona | Pick slots, change one, remove one, re-add; hours read 18 of 18; check validation; **save draft** | 72–79 |
| 13 | Mona | Mark it **Ready for Student Review** | 80 |
| 14 | Lena | **My schedule** shows the week; **Notifications** has the review notice | 31, 117, 5 |
| 15 | Lena | **Slot-change requests**: request a tutorial change with a note, withdraw it, request again | 40, 41, 42 |
| 16 | Mona | **Slot-change requests**: search `99-8119`, filter Pending, open, compare seats and clashes, approve with a note | 43–48, 119 |
| 17 | Mona | **Process** the schedule | 81 |
| 18 | Lena | **My schedule**: download or print; **Registered courses**: open one course | 49, 32, 33 |
| 19 | Lena (optional) | Connect Google Calendar from **My schedule** (needs internet and a Google account) | 116 |
| 20 | Karim | **Student schedules → Lena → Reopen** with a reason | 82, 117 |
| 21 | Karim | **Schedule history**: filter by action and date, search `99-8119`, export | 123–126 |

## 6. Script B: Lena's graduation and exit exam (about 10 min)

| # | Login | Steps | Requirements |
|---|---|---|---|
| 1 | Mona | **Advising students → Lena**: create a graduation plan; put the 7 remaining courses in Winter; save | 103, 106 |
| 2 | Omar | **Graduation plans**: Mona's draft is not visible | 106 |
| 3 | Mona | Move one course, save again; try to submit: blocked while DMET 913 is unplaced | 104, 107 |
| 4 | Mona | **Request exit exam** for DMET 913 with the reason *no published repeat before graduation* | 108, 120 |
| 5 | Karim | **Exit-exam decisions**: open it, approve with a note | 109 |
| 6 | Lena | **My exit-exam requests**: status and response | 115 |
| 7 | Mona | Submit the plan (now read-only) | 107, 120 |
| 8 | Karim | **Graduation plans**: filter by status and Advisor, search `99-8119`, accept with a note | 110–113, 117 |
| 9 | Lena | **My graduation plans** shows the accepted plan | 114 |
| 10 | Mona, Karim (optional) | Request removal of CSEN 703 with a reason, then **Removal requests**: search, filter, open, reject (rejecting keeps the data reusable) | 64–69 |

## 7. Script C: Adam's extra hours and payments (about 15 min)

| # | Login | Steps | Requirements |
|---|---|---|---|
| 1 | Mona | **Advising students → Adam**: Good standing, 30 h, bachelor not eligible | 59 |
| 2 | Mona | Graduation plan and exit exam for Adam are refused with reasons | 103, 108 (negative) |
| 3 | Mona | Build his draft: CSEN 501, 503, 502 first, then CSEN 601, 602, 603; save | 62–79 |
| 4 | Mona | **Request extra hours**: 4 h is refused (*at most 3*); MNGT 601 for 2 h → EGP 1,600 | 83 |
| 5 | Karim | **Extra-hours requests**: search `55-2012`, filter, open, approve with a note | 84, 85, 86, 87, 120 |
| 6 | Adam | **Approved extra hours**: courses, hours, price per hour, total | 88, 117 |
| 7 | Adam | Choose **pay now → wallet**: EGP 2,000 → 400; download the receipt | 90, 91, 94 |
| 8 | Adam | **Financial history**, **Extra-hours history**, **Wallet** | 95, 97, 89 |
| 9 | Mona, Adam | A second request (e.g. 1 h). Adam tries the wallet: too little left, then adds it to the **next installment** and downloads the confirmation | 91, 92, 94 |
| 10 | Mona | A third request, withdrawn while still pending | 96 |
| 11 | Karim | **Financial records**: search `55-2012` or a reference, filter by option and status, open, export | 98–101, 127 |
| 12 | Mona, Karim | Request a reversal of the paid charge, then refund it (wallet back to EGP 2,000); cancel the deferred charge | 102 |
| 13 | Adam (optional) | Gateway payment and retry (Stripe test mode and internet) | 91, 93 |
| 14 | Nadia | **Users → Adam**: deactivate, log in as Adam (refused), reactivate. Do this last | 10 |

## 8. Script D: real email (owner's machine only, with the inbox owner's consent)

* REQ-2: **Forgot password?** for Lena or Adam, with their address in `EMAIL_REAL_RECIPIENTS`.
* REQ-118: the delivered warning for Lena is already recorded for Winter 2026/2027 and is never
  sent twice for the same term.

## 9. Coverage summary

| Student | Requirements |
|---|---|
| Lena | 4, 5, 14, 15, 31–33, 40–59, 61–82, 83 (negative), 103–117, 118, 119–126 |
| Adam | 2, 10, 59, 61–79, 83–102, 127, plus negative 103, 108 and bachelor checks |
| Use other fixtures | 30, 34–39 (Normal Students), 60 (bachelor fixture), REQ-83's 34-hour "graduating within one year" branch (Youssef Adel) |
| Not student-specific | 11–13, 16–29, 128 |
