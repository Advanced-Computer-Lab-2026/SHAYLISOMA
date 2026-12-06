# Sprint 2 evaluation seed

Run npm ci from the repository root. Follow the README setup with a disposable MongoDB
replica-set database in MONGO_URI and a SEED_PASSWORD of at least eight characters.
Keep these settings in server/.env and leave SMTP_HOST empty for the team baseline.

```cmd
npm run seed
```

`npm run seed` **wipes the database in MONGO_URI** and rebuilds everything: every seeder in
`server/src/seed/seeders.js` (Sprint 1 and 2 accounts, catalogue, offerings, schedules,
transcripts, requests, payments, graduation plans, exit exams, Lena, Adam and the
Evaluation Demo Advisor), then the Sprint 2 evaluation students below in the original
12-student layout. Run it again at any time to reset every scenario to its starting state.
It reports any failed evaluation readiness checks. Exit code 2 means a readiness check failed or a
fixture was skipped. Check the warning output for details.

The seed never sends email and never contacts Stripe or Google. It never creates email
delivery receipts, Google Calendar connections, password-reset codes or Stripe references:
those only come from using the running app.

**Protection:** the seed refuses to wipe a database that holds records it cannot recreate,
which are Google Calendar connections (REQ-116) or emails delivered to an inbox listed in
`EMAIL_REAL_RECIPIENTS` (for example a REQ-118 receipt). Back such a database up first. Then
either point MONGO_URI at another database, or confirm for one run with the exact name:

```powershell
$env:SEED_CONFIRM_RESET = 'your_database_name'; npm run seed
```

Clear the confirmation after that run with Remove-Item Env:SEED_CONFIRM_RESET.

The reset refuses to run with NODE_ENV=production. Its database check covers Calendar
connection documents and delivered email records linked to accounts whose current emails
appear in EMAIL_REAL_RECIPIENTS. It can miss past deliveries if the account or allowlist
changed, and it cannot identify other valuable data or confirm the deployment from the
database name. The confirmation matches only the database name. The check and drop are
separate operations, and failure after the drop can leave a partially rebuilt database.
Use a disposable database for seeding.

The standalone installEvaluationFixtures function in server/src/seed/evaluationFixtures.js
adds the 12-student batch to a compatible existing baseline in one MongoDB transaction.
It requires a replica set, one current term, the existing active demo staff, and the same
SEED_PASSWORD used for the baseline. It is an exported function, with no npm script of
its own. A dry run reports planned inserts. Repeating a complete install inserts zero
records. A collision or partial batch needs inspection, since the installer preserves
existing records. The synthetic advisor is created by the full seed registry.

| Login email                               | Scenario                                                                    |
| ----------------------------------------- | --------------------------------------------------------------------------- |
| admin.demo@guc.edu.eg                     | Administrator and catalog operations                                        |
| coordinator.demo@guc.edu.eg               | Coordinator request reviews                                                 |
| advisor1.demo@guc.edu.eg                  | Mona Hassan, assigned advising cases                                        |
| advisor2.demo@guc.edu.eg                  | Omar Fathy, second Advisor and history filters                              |
| advisor3.demo@guc.edu.eg                  | Salma Adel, mostly finished advising cases                                  |
| advisor4.demo@guc.edu.eg                  | Youssef Ibrahim, existing advisor shortcut                                  |
| advisor.evaluation.demo@guc.edu.eg        | Evaluation Demo Advisor, active advising member with zero assigned students |
| normal.student.demo@student.guc.edu.eg    | Normal schedule and matching swaps                                          |
| schedule.student1.demo@student.guc.edu.eg | Open swap                                                                   |
| schedule.student9.demo@student.guc.edu.eg | Eligible swap counterpart                                                   |
| schedule.student4.demo@student.guc.edu.eg | Completed swap                                                              |
| schedule.student2.demo@student.guc.edu.eg | Withdrawn swap                                                              |
| advising.student.demo@student.guc.edu.eg  | Probation and review-ready advising                                         |
| lavie.mohamed.demo@student.guc.edu.eg     | Mandatory courses                                                           |
| ibrahim.ramy.demo@student.guc.edu.eg      | Bachelor project eligibility                                                |
| reem.sami.demo@student.guc.edu.eg         | Extra-hours eligibility                                                     |
| p5.fixture.9202@student.guc.edu.eg        | Draft graduation plan                                                       |
| p5.fixture.9206@student.guc.edu.eg        | Exit-exam eligibility                                                       |
| p5.fixture.9207@student.guc.edu.eg        | Submitted plan                                                              |
| p5.fixture.9208@student.guc.edu.eg        | Accepted plan                                                               |
| p10.fixture.94002@student.guc.edu.eg      | Exact wallet funds                                                          |
| p10.fixture.94003@student.guc.edu.eg      | Insufficient funds                                                          |
| p10.fixture.94004@student.guc.edu.eg      | Stripe sandbox starting point                                               |
| p10.fixture.94005@student.guc.edu.eg      | Eligible installment                                                        |
| p10.fixture.94008@student.guc.edu.eg      | Failed gateway attempt                                                      |
| p10.fixture.94009@student.guc.edu.eg      | Paid history and receipt                                                    |
| p10.fixture.94010@student.guc.edu.eg      | Deferred confirmation                                                       |
| p10.fixture.94011@student.guc.edu.eg      | Financial reports                                                           |
| lena.fixture.98119@student.guc.edu.eg     | Synthetic Lena on a compatible empty target with SMTP disabled              |
| adam.elebiary@student.guc.edu.eg          | Existing Adam seed scenario. Do not initiate delivery without consent.      |

`npm run seed` installs the original 12-student layout (67 records): the eleven advising students and the non-matching DMET swap student listed below.
The DMET case uses EVAL 954 and its DMET semester 5 template.
Their full names start with "Evaluation" (for example "Evaluation Incomplete Draft"); the
login selector shows the descriptive names below.

### Advising Student evaluation accounts

| Name and condition                                 | ID       | Login email                                        | Advisor | Check                                                                                                    |
| -------------------------------------------------- | -------- | -------------------------------------------------- | ------- | -------------------------------------------------------------------------------------------------------- |
| Salma Ahmed (Incomplete Schedule)                  | 99-95001 | sprint2.incomplete.demo@student.guc.edu.eg         | Mona    | Builder shows missing groups and permits an incomplete draft (REQ-74, 79)                                |
| Mariam Khaled (Complete Schedule, Timetable Clash) | 99-95002 | sprint2.complete.demo@student.guc.edu.eg           | Omar    | Builder shows both placed courses. EVAL 951 tutorial 93 is full and 94 clashes with EVAL 952 (REQ-75-79) |
| Evaluation Full Slot Occupant (Full Tutorial)      | 99-95003 | sprint2.full.demo@student.guc.edu.eg               | Mona    | Occupies the only seat in EVAL 951 tutorial 93                                                           |
| Nour Hassan (Mandatory Removal Pending)            | 99-95004 | sprint2.removal-pending.demo@student.guc.edu.eg    | Omar    | Coordinator can find the pending decision (REQ-64-69)                                                    |
| Hana Mahmoud (Mandatory Removal Approved)          | 99-95005 | sprint2.removal-approved.demo@student.guc.edu.eg   | Mona    | Approved exception is honored in the builder (REQ-69)                                                    |
| Yara Mostafa (Mandatory Removal Rejected)          | 99-95006 | sprint2.removal-rejected.demo@student.guc.edu.eg   | Omar    | Rejected course remains mandatory (REQ-69)                                                               |
| Farah Adel (Approved Slot Change)                  | 99-95007 | sprint2.slot-approved.demo@student.guc.edu.eg      | Mona    | Slot-change history shows approval and the move to tutorial 92 (REQ-41, 43-48)                           |
| Evaluation Slot Change Rejected                    | 99-95008 | sprint2.slot-rejected.demo@student.guc.edu.eg      | Omar    | Slot-change history shows the separate rejected request                                                  |
| Omar Khaled (Wallet Reversal Pending)              | 99-95010 | sprint2.reversal-pending.demo@student.guc.edu.eg   | Omar    | Coordinator can review the pending wallet reversal (REQ-102)                                             |
| Mariam Nader (Wallet Reversal Completed)           | 99-95011 | sprint2.reversal-completed.demo@student.guc.edu.eg | Mona    | Financial detail shows refund and wallet credit (REQ-89, 97, 102)                                        |
| Ahmed Samir (Wallet Reversal Declined)             | 99-95012 | sprint2.reversal-declined.demo@student.guc.edu.eg  | Omar    | Financial detail shows declined reversal, payment still paid (REQ-97, 102)                               |

Advisors open **Advising Students** by ID and select **Build schedule** or the
request list. The Coordinator uses **Mandatory-course removal requests**,
**Slot-change requests**, and **Extra-hours financial records**. Students
inspect their own request and wallet history. The dev login menu includes all twelve evaluation students and the synthetic advisor.
Set SEED_PASSWORD locally for the dev shortcuts and manual logins.

### Normal Students

| Name and condition                  | ID       | Login email                               | Check                                                                     |
| ----------------------------------- | -------- | ----------------------------------------- | ------------------------------------------------------------------------- |
| Ali Hamdy (Assigned Schedule)       | 58-1001  | normal.student.demo@student.guc.edu.eg    | My Schedule and Registered Courses (REQ-31-33)                            |
| Laila Mostafa (No Schedule)         | 58-1006  | laila.mostafa.demo@student.guc.edu.eg     | Empty schedule                                                            |
| Rana Hassan (Open Swap)             | 65-5101  | schedule.student1.demo@student.guc.edu.eg | Schedule Swaps shows own open request (REQ-35, 38-39)                     |
| Yara Khaled (Matching Swap)         | 65-5109  | schedule.student9.demo@student.guc.edu.eg | Schedule Swaps shows eligible counterpart (REQ-34, 36-37)                 |
| Nourhan Khaled (Non-matching Swap)  | 58-1002  | nourhan.khaled.demo@student.guc.edu.eg    | Rana's request is unavailable because the course sets differ (REQ-34, 36) |
| Evaluation Nonmatching Swap Student | 99-95009 | sprint2.nonmatch.demo@student.guc.edu.eg  | Assigned to the separate DMET cohort                                      |
| Nada Adel (Completed Swap)          | 65-5104  | schedule.student4.demo@student.guc.edu.eg | Schedule Swaps history (REQ-38)                                           |
| Mostafa Kamal (Withdrawn Swap)      | 65-5102  | schedule.student2.demo@student.guc.edu.eg | Schedule Swaps history (REQ-38-39)                                        |
| Tarek Nabil (Deactivated)           | 56-3001  | inactive.student.demo@student.guc.edu.eg  | Login is rejected (REQ-10)                                                |

These Normal Students have no assigned Advisor. Live swap actions need an open
swap window. Staff use the existing Admin, Coordinator and Advisor shortcuts
shown above. Existing Person 5, 6 and 10 identities, roles and credentials are
unchanged. Their menu labels identify the individual scenarios. See the
[Lena and Adam guide](LENA-ADAM-TEST-STUDENTS.md) for the owner-only email setup
and the academic demos. The opt-in Lena address is read from local configuration.

For a previous-term duplication, use EVAL 953 from the historical term. On the
existing term, EVAL 951 tutorial 93 is full. Tutorial 94 clashes with the EVAL 952
seminar in the complete-draft fixture. Run `npm run seed` again to repeat one-way
transitions. Live swap actions still need an open window; term dates follow the day you seed.

## Integration boundaries

Keep SMTP off for a new baseline. The seed never starts a worker or sends mail.
Do not enable real outbound delivery for a generic fixture examination. Use a
local capture inbox, Stripe sandbox, and a consenting Google OAuth account only
in separate tests. Delivered email receipts and calendar connections are never
reseeded; the protection above stops a reset that would lose them.

## Existing Advising Student shortcuts by scenario

The Lena entry below is the team synthetic default. The inbox owner uses the existing local login override. No real Lena address is included in this guide.

### Existing Advising Students

Advisor: Advising Students > student details or Build schedule. Student: My Schedule, Transcript, or Scheduling Preferences. REQ-4, 15, 31, 50-82.

| Name (condition)                                                                  | Student ID | Login email                              | Advisor     | Expected starting point                                     |
| --------------------------------------------------------------------------------- | ---------- | ---------------------------------------- | ----------- | ----------------------------------------------------------- |
| Farida Samir (Review Ready, Withdrawn Slot Change)                                | 55-2001    | advising.student.demo@student.guc.edu.eg | Mona Hassan | On probation · schedule ready for her review                |
| Lena El Otefy (Probation, Email Testing, Graduation Planning, Exit Exam)          | 99-8119    | lena.fixture.98119@student.guc.edu.eg    | Mona Hassan | Probation · semester 10 · graduation plan and exit exam     |
| Adam Elebiary (Good Standing, Mandatory Courses, Negative Graduation Eligibility) | 55-2012    | adam.elebiary@student.guc.edu.eg         | Mona Hassan | Good standing · extra hours, wallet and installments        |
| Lavie Mohamed (30 Mandatory Credits)                                              | 55-2014    | lavie.mohamed.demo@student.guc.edu.eg    | Mona Hassan | REQ-63: mandatory courses use all 30 allowed hours          |
| Yassin Nassar (Probation Threshold)                                               | 55-2015    | yassin.nassar.demo@student.guc.edu.eg    | Mona Hassan | REQ-59: GPA 3.70, semester 5, 23 allowed hours              |
| Ibrahim Ramy (Bachelor Project, Humanities Limit)                                 | 55-2016    | ibrahim.ramy.demo@student.guc.edu.eg     | Mona Hassan | REQ-60: bachelor project humanities limit                   |
| Hadeer Sameh (Existing Draft)                                                     | 55-2002    | hadeer.sameh.demo@student.guc.edu.eg     | Omar Fathy  | Advisor is still drafting                                   |
| Reem Sami (Review Ready, Pending Slot Change, Extra Hours)                        | 55-2011    | reem.sami.demo@student.guc.edu.eg        | Mona Hassan | Asked for a class change · extra hours waiting for approval |
| Mariam Tarek (Wallet Paid, Reopened Schedule)                                     | 55-2009    | mariam.tarek.demo@student.guc.edu.eg     | Salma Adel  | Paid extra hours from the wallet                            |
| Dina Ashraf (Deferred Extra Hours)                                                | 55-2007    | dina.ashraf.demo@student.guc.edu.eg      | Salma Adel  | Extra hours deferred to the next installment                |
| Amr Wael (Probation, Extra Hours Blocked)                                         | 55-2006    | amr.wael.demo@student.guc.edu.eg         | Mona Hassan | On probation: fewer hours, cannot get extra hours           |
| Seif Nader (Processed Schedule)                                                   | 55-2008    | seif.nader.demo@student.guc.edu.eg       | Omar Fathy  | Schedule processed                                          |

### Person 5 - Graduation Plans

Advisor: Graduation Plans. Coordinator: submitted plans or Exit exams. Student: My Graduation Plans or My Exit Exams. REQ-103-115.

| Name (condition)                 | Student ID | Login email                        | Advisor     | Expected starting point |
| -------------------------------- | ---------- | ---------------------------------- | ----------- | ----------------------- |
| Omar Hassan [Create Plan]        | 99-9201    | p5.fixture.9201@student.guc.edu.eg | Mona Hassan | 99-9201 · REQ-103       |
| Mariam Adel [Edit Draft]         | 99-9202    | p5.fixture.9202@student.guc.edu.eg | Mona Hassan | 99-9202 · REQ-104       |
| Youssef Ahmed [Delete Draft]     | 99-9203    | p5.fixture.9203@student.guc.edu.eg | Mona Hassan | 99-9203 · REQ-105       |
| Salma Mostafa [Incomplete Draft] | 99-9204    | p5.fixture.9204@student.guc.edu.eg | Mona Hassan | 99-9204 · REQ-106       |
| Ahmed Tarek [Ready to Submit]    | 99-9205    | p5.fixture.9205@student.guc.edu.eg | Mona Hassan | 99-9205 · REQ-107       |
| Nour Khaled [Exit Exam Eligible] | 99-9206    | p5.fixture.9206@student.guc.edu.eg | Mona Hassan | 99-9206 · REQ-108–109   |
| Farah Nabil [Coordinator Review] | 99-9207    | p5.fixture.9207@student.guc.edu.eg | Mona Hassan | 99-9207 · REQ-110–113   |
| Hana Mohamed [Accepted Plan]     | 99-9208    | p5.fixture.9208@student.guc.edu.eg | Mona Hassan | 99-9208 · REQ-114       |
| Karim Ali [Exit Exam Decision]   | 99-9209    | p5.fixture.9209@student.guc.edu.eg | Mona Hassan | 99-9209 · REQ-115       |

### Person 6 - Extra Hours

Advisor: Request extra hours or Extra-hours history. Coordinator: Extra-hours requests. Student: Approved Extra Hours or Financial History. REQ-83-88, 95-96.

| Name (condition)                                                     | Student ID | Login email                             | Advisor     | Expected starting point                                                        |
| -------------------------------------------------------------------- | ---------- | --------------------------------------- | ----------- | ------------------------------------------------------------------------------ |
| Mariam Ahmed (Pending request with repeated and new courses)         | 55-2091    | mariam.ahmed.demo@student.guc.edu.eg    | Mona Hassan | 55-2091 · REQ-83–87 · Pending request with repeated and new courses            |
| Salma Hassan (Pending request for Coordinator review and filters)    | 55-2092    | salma.hassan.demo@student.guc.edu.eg    | Omar Fathy  | 55-2092 · REQ-84–87 · Pending request for Coordinator review and filters       |
| Menna Mohamed (Draft graduation plan)                                | 55-2093    | menna.mohamed.demo@student.guc.edu.eg   | Mona Hassan | 55-2093 · REQ-83 · Draft graduation plan                                       |
| Nour Khaled (Submitted graduation plan)                              | 55-2094    | nour.khaled.demo@student.guc.edu.eg     | Omar Fathy  | 55-2094 · REQ-83 · Submitted graduation plan                                   |
| Omar Mahmoud (Accepted graduation plan)                              | 55-2095    | omar.mahmoud.demo@student.guc.edu.eg    | Mona Hassan | 55-2095 · REQ-83 · Accepted graduation plan                                    |
| Hager Ibrahim (Failed, cancelled, refunded and rejected history)     | 55-2096    | hager.ibrahim.demo@student.guc.edu.eg   | Omar Fathy  | 55-2096 · REQ-88, 95 · Failed, cancelled, refunded and rejected history        |
| Yara Adel (Pending requests from two advisors for withdrawal checks) | 55-2097    | yara.adel.demo@student.guc.edu.eg       | Mona Hassan | 55-2097 · REQ-95–96 · Pending requests from two advisors for withdrawal checks |
| Nada Ibrahim (Withdrawn request in history)                          | 55-2098    | nada.ibrahim.demo@student.guc.edu.eg    | Mona Hassan | 55-2098 · REQ-95–96 · Withdrawn request in history                             |
| Amira Nabil (Approved and awaiting payment choice)                   | 55-2101    | amira.nabil.demo@student.guc.edu.eg     | Mona Hassan | 55-2101 · REQ-88, 95–96 · Approved and awaiting payment choice                 |
| Youssef Khaled (Rejected request cannot be withdrawn)                | 55-2102    | youssef.khaled.demo@student.guc.edu.eg  | Mona Hassan | 55-2102 · REQ-95–96 · Rejected request cannot be withdrawn                     |
| Karim Adel (Paid request cannot be withdrawn)                        | 55-2103    | karim.adel.demo@student.guc.edu.eg      | Mona Hassan | 55-2103 · REQ-88, 95–96 · Paid request cannot be withdrawn                     |
| Nourhan Fathy (Deferred request cannot be withdrawn)                 | 55-2104    | nourhan.fathy.demo@student.guc.edu.eg   | Mona Hassan | 55-2104 · REQ-88, 95–96 · Deferred request cannot be withdrawn                 |
| Nabila Ahmed (Probation blocks extra-hours requests)                 | 55-2105    | req83.probation.demo@student.guc.edu.eg | Mona Hassan | 55-2105 · REQ-83 · Probation blocks extra-hours requests                       |

### Person 10 - Financial Cases

Student: Approved Extra Hours, Wallet, or Financial History. Coordinator: Extra-hours financial records. REQ-89-102, 127.

| Name (condition)                             | Student ID | Login email                          | Advisor     | Expected starting point        |
| -------------------------------------------- | ---------- | ------------------------------------ | ----------- | ------------------------------ |
| Ahmed Tarek [Payment Choice]                 | 99-94001   | p10.fixture.94001@student.guc.edu.eg | Mona Hassan | 99-94001 · REQ-90              |
| Mariam Hassan [Exact Wallet Balance]         | 99-94002   | p10.fixture.94002@student.guc.edu.eg | Mona Hassan | 99-94002 · REQ-91              |
| Nour Mohamed [Insufficient Wallet Balance]   | 99-94003   | p10.fixture.94003@student.guc.edu.eg | Mona Hassan | 99-94003 · REQ-91              |
| Omar Samir [Stripe Test Payment]             | 99-94004   | p10.fixture.94004@student.guc.edu.eg | Mona Hassan | 99-94004 · REQ-91              |
| Jana Adel [Eligible Installment]             | 99-94005   | p10.fixture.94005@student.guc.edu.eg | Mona Hassan | 99-94005 · REQ-92              |
| Habiba Fathy [Missing Installment]           | 99-94006   | p10.fixture.94006@student.guc.edu.eg | Mona Hassan | 99-94006 · REQ-92              |
| Seif Nabil [Cancel and Retry]                | 99-94007   | p10.fixture.94007@student.guc.edu.eg | Mona Hassan | 99-94007 · REQ-93              |
| Malak Sherif [Decline and Retry]             | 99-94008   | p10.fixture.94008@student.guc.edu.eg | Mona Hassan | 99-94008 · REQ-93              |
| Nour Abdelaziz [Wallet Receipt]              | 99-94009   | p10.fixture.94009@student.guc.edu.eg | Mona Hassan | 99-94009 · REQ-94              |
| Yasmin Mostafa [Deferred Confirmation]       | 99-94010   | p10.fixture.94010@student.guc.edu.eg | Mona Hassan | 99-94010 · REQ-94              |
| Farida Hossam [Financial History and Export] | 99-94011   | p10.fixture.94011@student.guc.edu.eg | Mona Hassan | 99-94011 · REQ-94, 97–101, 127 |
| Layla Mahmoud [Empty History]                | 99-94012   | p10.fixture.94012@student.guc.edu.eg | Mona Hassan | 99-94012 · REQ-97              |
| Karim Anwar [Ready for Refund]               | 99-94013   | p10.fixture.94013@student.guc.edu.eg | Mona Hassan | 99-94013 · REQ-102             |
| Hana Nasser [Ready for Cancellation]         | 99-94014   | p10.fixture.94014@student.guc.edu.eg | Mona Hassan | 99-94014 · REQ-102             |
| Amina Fouad [Already Refunded]               | 99-94015   | p10.fixture.94015@student.guc.edu.eg | Mona Hassan | 99-94015 · REQ-97, 102         |
| Youssef Galal [Manual Review Required]       | 99-94016   | p10.fixture.94016@student.guc.edu.eg | Mona Hassan | 99-94016 · REQ-102             |
| Dina Khaled [Failed Payment, No Receipt]     | 99-94017   | p10.fixture.94017@student.guc.edu.eg | Mona Hassan | 99-94017 · REQ-94              |
