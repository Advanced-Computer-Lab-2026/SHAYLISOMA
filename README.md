# Advisa — University Schedule Management System

*Advising, simplified.* Built by team SHAYLISOMA for ACL Winter 2026 (CSEN 704 / DMET 706). MERN stack: MongoDB · Express · React · Node.js.

> The full graded README (motivation, screenshots, API references, tests …) is written in Sprint 2.
> Team rules and conventions live in [`AGENTS.md`](AGENTS.md). Read it before your first commit.

## Calendar integration and alerts (REQ-116–121)

Students can connect Google Calendar from **My schedule** and synchronize their processed
schedule as recurring Cairo-time classes. Advisor assignment and schedule assignment queue
notifications; a durable worker also sends second-semester probation emails and advising
deadline reminders. Google credentials and SMTP must be configured for real provider delivery.

See the [setup, APIs, seeded scenarios and integration guide](docs/REQ-116-121-calendar-alerts.md)
and [Postman checks](docs/postman/REQ-116-121.postman_collection.json). Notification hooks for
unfinished Sprint 2 workflows are implemented and tested; their end-to-end integration remains
with those workflow owners. Storage, `googleapis`, and feature changes are delivered together.
See the [testing report and reproduction steps](docs/testing/REQ-116-121.md).

## Survivability score (Sprint 3)

Administrators maintain course assessment timelines in Course offerings. Advisors and Coordinators can preview the score impact of eligible courses in the schedule builder. The score follows the current schedule’s visibility for students and staff, and includes a term timeline with the reasons behind it.

Use the [survivability QA audit](docs/audits/survivability-score.md) for verification steps and the [Postman collection](docs/postman/survivability-score.postman_collection.json) for the score and timeline API requests.

## Registered courses (REQ-32)

Normal and Advising Students can open **Registered courses** (`/registered-courses`) to view
their current schedule's course codes, names, credit hours, and total credit hours.
`GET /api/registrations/mine` uses the authenticated student identity and existing schedule
visibility rules. See [setup, API contract, automated tests and manual checks](docs/REQ-32-registration.md).

## Getting started

**Requirements:** Node.js 22.12+ and your own MongoDB Atlas database.

```bash
git clone https://github.com/Advanced-Computer-Lab-2026/SHAYLISOMA.git
cd SHAYLISOMA
npm install                 # installs root, server and client (npm workspaces)
```

Create `server/.env` from the example and fill in the three required values:

```bash
cp server/.env.example server/.env          # Windows PowerShell: Copy-Item server/.env.example server/.env
```

| Variable | What to put |
|---|---|
| `MONGO_URI` | Your **own** Atlas database, e.g. `mongodb+srv://…/shaylisoma_yourname` |
| `JWT_SECRET` | Any random string of 32+ characters |
| `SEED_PASSWORD` | The password every seeded account will use (8+ characters) |

```bash
npm run seed                # ⚠️ wipes YOUR database and loads the demo data
npm run dev                 # API on http://localhost:5000, app on http://localhost:5173
```

Open http://localhost:5173. In development the login page lists the demo accounts; the password is your `SEED_PASSWORD`.

After pulling updates, start the app with `npm run dev` as usual. On an already seeded development database, startup installs missing Person 5 and 10 fixtures and syncs their demo passwords to your `SEED_PASSWORD`. Existing drafts and fixture progress are preserved. The first startup may take longer while it loads the fixtures.

**`querySrv ECONNREFUSED` / `queryTxt ETIMEOUT` when connecting?** Your network blocks the DNS lookups that `mongodb+srv://` strings need. In Atlas go to **Connect → Drivers**, turn on **Legacy URI String**, and use that `mongodb://…` string in `MONGO_URI` (replace `<db_password>` and add your database name after the last `/`). The server prints these steps too.

| Role | Email |
|---|---|
| Administrator | `admin.demo@guc.edu.eg` |
| Coordinator | `coordinator.demo@guc.edu.eg` |
| Advisor | `advisor1.demo@guc.edu.eg` … `advisor5.demo@guc.edu.eg` |
| Normal Student | `normal.student.demo@student.guc.edu.eg` |
| Advising Student | `advising.student.demo@student.guc.edu.eg` |
| Advising Student (REQ-63) | `lavie.mohamed.demo@student.guc.edu.eg` |
| Advising Student (REQ-59) | `yassin.nassar.demo@student.guc.edu.eg` |
| Advising Student (REQ-60) | `ibrahim.ramy.demo@student.guc.edu.eg` |
| Deactivated (can't log in) | `inactive.student.demo@student.guc.edu.eg` |

### Final build (evaluation)

```bash
npm install
npm run seed                # ⚠️ wipes the database in MONGO_URI and loads the demo data
npm start                   # builds the React app, then serves everything on http://localhost:5000
```

Open **http://localhost:5000** (one address: the server hands out the built app and the API).
`npm start` runs in production mode, so the developer helpers are off: no Demo accounts menu on
the login page (use the emails above with your `SEED_PASSWORD`), no `/design-system` page, and
server errors show a plain message. Each tab keeps its own login, so a student and an advisor can
be open side by side; a new tab starts logged out. If port 5000 is taken (macOS AirPlay), set `PORT=5050` in `server/.env`.

**Term dates follow the day you seed** (`server/src/seed/data/calendar.js`): the Winter term
starts on the next Saturday, week 1 is lectures only with the advising deadline on its
Thursday, tutorials start in week 2 and the swap window closes that Thursday. So run
`npm run seed` within a few days before a demo, and advising is still open during it.

## Demand Analytics demo data

Demand Analytics examples are installed during normal development startup on an existing seeded demo database with `SEED_PASSWORD` configured. Fresh full seeds include the same examples. Teammates on the branch can sign in as the demo Administrator or Coordinator, open **Demand Analytics**, and pick a course below. Startup adds missing records and upgrades known demo group sizes in place when their capacity and reservations still match earlier fixtures. Production startup does not install demo data.


| Demo course | What to show |
|---|---|
| **CSEN 9801 · Applied Machine Learning** | High priority. In the current term, two 24-seat labs are full with 12 more students waiting. In the future term, 54 students in accepted plans need 48 planned lab seats. Preview increasing future lab capacity by six seats or compare a merge to see why capacity blocks it. |
| **CSEN 9802 · Cloud Computing Foundations** | Full lecture with zero verified unmet demand and no shortage. |
| **CSEN 9803 · Data Structures Workshop** | Medium priority. Same-time tutorials with 11 of 20 and 36 of 54 seats reserved, plus six students waiting (71.6% demand pressure). Merging Group 1 into Group 2 leaves seven free seats, enough for all six. |
| **CSEN 9804 · Embedded Systems Laboratory** | Low priority. Two 24-seat labs with three and four reservations, plus two students waiting. Review utilization and try a consolidation to see why it is blocked. |
| **CSEN 9805 · Applied Data Engineering** | High pressure with capacity still available. |
| **CSEN 9806 · Computer Vision Laboratory** | Full 24-seat lab with one additional student waiting. |
| **CSEN 9807 · Distributed Systems Design** | Accepted-plan demand within planned capacity in the future term. |
| **CSEN 9808 · Software Architecture** | A synthetic overbooked lecture. Use **Teaching times → Scheduled utilization** with the course filter to see Thursday at 112.5% (27 reservations for 24 seats). |

Capacity recommendations use demand pressure bands: Low below 70%, Medium from 70% to 100%, High above 100%, and Unavailable when the metric cannot be calculated. Merge feasibility is shown separately. Teaching Times colors each window by peak group occupancy and shows overall occupancy alongside it.

To compare Recommendations, Course heatmap, and **Scheduled utilization** in Teaching Times, use the same term, course, and component filters. All three read the same offerings and groups. Future-capacity recommendations use accepted graduation plans for the term shown on the card.

For the preference heatmap, select **Teaching times → Student preferences** with **CS**, **Semester 5**. The fixtures include overlapping preferences and students with day-only and time-only preferences. Other synthetic preferences in the database may also appear because preferences are general. Under **Detailed report**, filter to a demo course, sort, and compare the table with **Export CSV**. The observations, forecasts, and reservations are synthetic demonstration data.
## Schedule templates and student schedule view (REQ-28–31)

Coordinators open **Schedule groups** to create or edit templates by academic term,
major, semester and study group. Select groups from published Course Offerings, then
publish the template. A selected lecture/tutorial/lab group includes **all its meetings**;
shared lectures do not need the same group number as tutorials. Publication checks the
required components and weekly meeting count of each selected course, and rejects clashes.

Open **Students**, search `schedule.student1.demo`, open **Full page**, and choose
**Assign / reassign schedule**. Only active Normal Students can receive a published,
matching template for the current term. Assignment creates a processed StudentSchedule.
Reassignment replaces its course/slot selections and moves seats in one MongoDB transaction;
a full group leaves the previous schedule and all seat counts intact. Use Atlas or a local
replica set: standalone MongoDB does not support these transactions.

Students open **My schedule** or **Open weekly schedule** on Home. The Saturday–Thursday
calendar shows every meeting's course code/name, component, group, start/end time and room,
plus days off (including Friday). It uses actual meeting times and scrolls horizontally on
phones. Home's compact preview uses the same authorized data; nonstandard meeting times
link to the full calendar instead of being placed in an incorrect time cell.

Normal Students see their own processed assignment. Advising Students see their own complete
schedule from **Ready for Student Review** through processing; incomplete, Draft and Reopened
records remain hidden. Advisors can read any Advising Student's schedule; Coordinators and
Administrators can read both types through **Student schedules**. This feature does not add
the Sprint 2 advising editor, approval/payment actions, swaps, or academic eligibility rules.

| Method | Route | Access |
|---|---|---|
| GET | `/api/schedule-templates?term=&major=&semester=&page=1&limit=20` | Coordinator |
| GET | `/api/schedule-templates/options?term=&major=&semester=` | Coordinator |
| GET | `/api/schedule-templates/:id` | Coordinator |
| POST | `/api/schedule-templates` | Coordinator |
| PATCH | `/api/schedule-templates/:id` | Coordinator |
| POST | `/api/schedule-templates/:id/publish` or `/:id/unpublish` | Coordinator |
| POST | `/api/schedules/assign` | Coordinator |
| GET | `/api/schedules/mine` | Student, own record |
| GET | `/api/schedules/students?search=&studentType=&major=&page=1&limit=20` | Advisor / Coordinator / Administrator |
| GET | `/api/schedules/students/:id` | Same staff roles, or the owning Student |

Create body: `{ "term": "<termId>", "major": "CS", "semester": 5,
"groupNumber": 4, "slots": ["<slotId>"] }`. PATCH accepts these fields partially.
Publication actions accept `{}`; assignment accepts
`{ "studentId": "<userId>", "templateId": "<templateId>" }`.
Responses use `{ data, message? }`, with `meta` for paginated lists. Extra fields are rejected.
See [implementation decisions and checks](docs/REQ-28-31-schedules.md) and the
[Postman collection](docs/postman/REQ-28-31.postman_collection.json).

The seed adds 54 published templates and ten CS semester 5 Normal Students with identical
courses across groups 1 and 2: `schedule.student1.demo@student.guc.edu.eg` through
`schedule.student10.demo@student.guc.edu.eg`. Password: your `SEED_PASSWORD`.
`mostafa.adel.demo@student.guc.edu.eg` demonstrates an Advising Student's review-ready view;
`mariam.tarek.demo@student.guc.edu.eg` demonstrates a processed advising schedule;
`hadeer.sameh.demo@student.guc.edu.eg` demonstrates a hidden Draft. Semester 8 has no taught
course template. Seed fixtures demonstrate view states and do not perform advising approvals.

## Mandatory-course removal requests (REQ-64)

An Advisor opens **Advising students**, selects a student, then submits a removal request from
that student's details page. `POST /api/mandatory-course-removal-requests` accepts
`{ "studentId": "<id>", "courseId": "<id>", "reason": "..." }`; it returns a persisted
`PENDING` request. The server verifies the student is an Advising Student and the course is a
current transcript-derived mandatory candidate. It does not change the transcript or draft.
See [REQ-64 API and eligibility notes](docs/REQ-64-mandatory-removal.md) and the
[Postman request](docs/postman/REQ-64.postman_collection.json).

Tests (PowerShell, from the root):

```powershell
# Validation, visibility, and the existing server suite; the live test skips without a URI.
$testFiles = rg --files server/src -g '*.test.js'
node --test @testFiles

# Enable real transactions against an owned replica set or Atlas cluster.
# Tests create and drop only their uniquely named req28_schedule_tests_<uuid> database.
$env:SCHEDULE_TEST_MONGO_URI = '<your replica-set or Atlas URI>'
node --test @testFiles
npm run lint
npm run build
```

Automated checks include strict inputs and roles, duplicate groups, incomplete publication,
same-template seat reuse, shared lectures during reassignment, simultaneous final-seat requests,
failed reassignment rollback, template edits preserving saved selections, hidden advising drafts,
inactive sessions, and blocked Course Offering unpublication while schedules reference its slots.

For the whole server suite, the calendar tests, and module integration checks, run
`node server/src/integration-tests/run-team-tests.js`. Add `--live` after setting
`SCHEDULE_TEST_MONGO_URI` to run real MongoDB transactions. The new tests are in
`server/src/integration-tests/`, beside the existing routes/services tests, with clear names
such as `course-offerings-and-schedules.test.js`. See the
[team testing guide](server/src/integration-tests/README.md) for each file's purpose,
disposable database setup and reusable fixtures. PR checks run the complete live suite.

## Email (password reset codes, advisor notifications)

With `SMTP_HOST` empty (the default), emails are **printed in the server terminal** instead of sent. That's enough to test "Forgot password?": copy the 6-digit code from the terminal.

To send real emails, use one team Gmail account:

1. Turn on **2-Step Verification** for that Google account (https://myaccount.google.com/security), then create an **App Password** at https://myaccount.google.com/apppasswords (name it "Advisa"). Copy the 16 letters; spaces don't matter.
2. In `server/.env` (never commit this file, and never paste the App Password into a chat):
   ```
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=465
   SMTP_USER=yourteam@gmail.com
   SMTP_PASS=the-16-character-app-password
   EMAIL_OVERRIDE_TO=yourteam@gmail.com
   ```
3. `EMAIL_OVERRIDE_TO` sends **every** email to that inbox (the real recipient is shown in the subject), because the seeded accounts use made-up addresses. Remove it only when accounts have real inboxes.
   One seeded student has a real GUC Outlook address: **Adam Elebiary** (`adam.elebiary@student.guc.edu.eg`, Advising, CS 6). Add `EMAIL_REAL_RECIPIENTS=adam.elebiary@student.guc.edu.eg` and his emails (e.g. **Forgot password?** codes) go straight to that Outlook inbox; everyone else's still go to `EMAIL_OVERRIDE_TO`.
4. Check it: `npm run email:test -- yourteam@gmail.com` sends a sample code email. When the server starts it also prints whether email is working (`📧 Email: sending through smtp.gmail.com …`).

| Message | Fix |
|---|---|
| `refused the login` | `SMTP_PASS` must be the App Password, not the Gmail password; 2-Step Verification must be on |
| `Can't reach smtp.gmail.com:465` | Your network blocks mail ports (common on university Wi-Fi): try a phone hotspot |
| Email never arrives | Look in Spam once and mark it "Not spam" |

## Scripts (run from the repo root)

| Command | What it does |
|---|---|
| `npm run dev` | Starts the API (nodemon) and the React app (Vite) together |
| `npm run seed` | Rebuilds your database with the evaluation data |
| `npm run email:test -- you@x.com` | Sends a sample password-reset email to check the email setup |
| `npm run lint` | ESLint for server and client |
| `npm run format` | Prettier on the whole repo |
| `npm run build` | Production build of the client |
| `npm start` | Final build: builds the client and serves the whole app on http://localhost:5000 |
| `node server/src/seed/studentFixtures.js` | Lena and Adam test students: dry-run report and rule checks (writes nothing without `--apply`). See [docs/testing/LENA-ADAM-TEST-STUDENTS.md](docs/testing/LENA-ADAM-TEST-STUDENTS.md) |

## Account activation (REQ-10)

Log in as `admin.demo@guc.edu.eg`, open **Users**, and select an account. Confirm
**Activate account** or **Deactivate account**, then reload to verify its saved status.
Users includes every role, with search by name, email or student ID and role/status filters.
The same control appears on `/students/:id` for Administrators; Coordinators retain their
existing read-only student details. `/api/users/me` remains available to every logged-in role.

| Method | Route | Access | Result |
|---|---|---|---|
| GET | `/api/users?search=&role=&accountStatus=&page=1&limit=20` | Administrator | `{ data, meta }` |
| GET | `/api/users/:id` | Administrator | `{ data }` |
| POST | `/api/users/:id/activate` | Administrator | `{ data, message }` |
| POST | `/api/users/:id/deactivate` | Administrator | `{ data, message }` |

Both actions accept an empty JSON body `{}`. They update only `User.isActive`, preserving
credentials, profile fields, academic records, schedules, and existing history. Deactivated
accounts cannot log in; an existing session is rejected on its next protected API request.
Self-deactivation is permitted and signs the Administrator out after confirmation.

Manual checks: deactivate the seeded inactive student's account after first activating it;
confirm login fails while inactive and succeeds after reactivation. With two browser sessions,
deactivate a logged-in student and verify their next protected request signs them out. Check
that non-Administrator requests return 403, logged-out requests return 401, malformed IDs or
extra body fields return 400, and missing accounts return 404. Check profile, directory,
notifications, wallet, and course/term pages still work with active accounts. The Postman
**Account activation (REQ-10)** folder changes the seeded inactive student, then returns it
to inactive; run it against your own evaluation/demo database.

Run the isolated tests with
`node --test server/src/validators/user.validators.test.js server/src/services/user.service.test.js server/src/routes/user.routes.test.js`.
The HTTP tests use in-memory accounts and mock Mongoose operations; they never connect to MongoDB.

## Add advisor (REQ-11)

Log in as `coordinator.demo@guc.edu.eg`, open **Advisors**, and choose **Add advisor**.
Enter `advisor4.demo@guc.edu.eg` and select **Find advisor**. The dialog displays
**Youssef Ibrahim**, the name on the existing account. Select **Add advisor** to confirm,
then reload the page to verify membership persists. `advisor5.demo@guc.edu.eg` is another
seeded advisor initially outside the system. An already-added advisor is shown with an
informational message and cannot be added again.

| Method | Route | Access | Result |
|---|---|---|---|
| GET | `/api/advisors?page=1&limit=20` | Coordinator | `{ data, meta }` |
| GET | `/api/advisors/lookup?email=advisor4.demo%40guc.edu.eg` | Coordinator | `{ data }` |
| POST | `/api/advisors/:id/add` | Coordinator | `{ data, message }` |

The add action accepts `{}` and changes only `advisorProfile.isInAdvisingSystem` and
`advisorProfile.addedAt`. It uses an existing Advisor account, preserves previous removal
dates and credentials, and does not change `isActive`. Account activation remains REQ-10.
Advisor membership changes now trigger the REQ-13 notification email.

Manual checks: try a malformed or student email (400), an unknown email or an existing
non-Advisor staff account (404), an already-added advisor (409), and an Administrator or
Student session (403). Lookup alone must not change membership. The Postman **Add advisor
(REQ-11)** folder adds advisor4 on its first run; later runs may report existing membership.
Do not reseed to undo this unless you intend to rebuild your demo database.

Run the isolated tests with
`node --test server/src/validators/advisor.validators.test.js server/src/services/advisor.service.test.js server/src/routes/advisor.routes.test.js`.
These tests use mocked Mongoose operations and do not connect to MongoDB or send email.

## Remove advisor (REQ-12)

Log in as `coordinator.demo@guc.edu.eg`, open **Advisors**, and choose **Remove advisor**.
Enter an advisor's GUC email, select **Find advisor**, verify the full name, then choose
**Remove advisor** and confirm. Canceling the confirmation makes no database change.
Reload the list to verify the advisor is no longer in the advising system. You can still
look up the same email, and REQ-11 can add the existing account back.

`POST /api/advisors/:id/remove` is Coordinator-only, accepts `{}`, and returns
`{ data, message }`. It updates only `advisorProfile.isInAdvisingSystem` to `false` and
`advisorProfile.removedAt`. It preserves `addedAt`, account activation, credentials,
existing student assignments, and previous records. It does not delete or rewrite schedule
activity history. The actual `ScheduleActivity` model remains separate Sprint 2 work.
Membership removal now triggers the REQ-13 notification email.

Manual checks: cancel removal, remove an enrolled advisor, refresh, repeat the lookup,
attempt repeat removal (409), try invalid IDs or extra body fields (400), missing or
non-Advisor accounts (404), and a non-Coordinator session (403). Compare the advisor's
account and assigned students before/after: only membership and removal time should change.
The **Remove advisor (REQ-12)** Postman folder uses advisor4 and adds it back at the end;
membership dates change when running this folder against your own demo database.

Run removal HTTP tests with
`node --test server/src/routes/advisor.remove.routes.test.js`; the existing advisor service
and validator test files cover removal as well as addition. These tests use in-memory
accounts with mocked database operations and never connect to MongoDB or send email.

## Advisor membership emails (REQ-13)

Adding or removing an advisor sends the corresponding email to the advisor's existing
GUC address through the shared `sendEmail` utility. The email includes their full name,
the membership change, and advice to contact the Coordinator with questions. It contains
no passwords, OTPs, or student records. Rejected or duplicate membership actions send no email.

The add/remove API responses keep `{ data: advisor, message }`. The message reports both
the saved membership change and the email outcome. The Coordinator sees it in a toast and
a dismissible notice on the Advisors page. If SMTP is unavailable or sending fails, membership
remains saved and the message explicitly states that the email was not sent. Sending an email
and updating MongoDB are separate operations; this feature has no persistent retry queue.

To test actual receipt, configure the existing SMTP settings and `EMAIL_OVERRIDE_TO` in
your local environment, then restart the server. Log in as the Coordinator, add advisor4
(or remove and add back if already enrolled), and inspect the override inbox. The subject
contains the intended GUC recipient. Remove the same advisor and verify the second email
describes removal. With no SMTP configured, the shared utility prints a development preview
and the page says the email was not sent; that preview does not prove inbox delivery.

Run isolated email tests with
`node --test server/src/emails/advisorMembershipEmail.test.js server/src/services/advisorMembership.service.test.js server/src/services/advisorEmailDelivery.test.js`.
They cover both changes, escaped names, delivery success/failure, duplicate suppression,
and override routing using a fake transport. They never contact SMTP or MongoDB.
The **Advisor membership emails (REQ-13)** Postman folder triggers real add/remove actions
and may send emails when your local SMTP is configured. Verify receipt separately in the inbox.

## Academic terms (REQ-16, REQ-17)

Log in as `admin.demo@guc.edu.eg`, open **Academic terms**, and select **Create term**.
Enter a season, academic year, and all six dates in Cairo time. The API stores UTC instants.
The screen lists saved terms with pagination and displays validation errors inline.
Select **Edit** beside a term to update its season, academic year, or dates. The form
loads existing values in Cairo time and sends only changed fields.

| Method | Route | Access | Result |
|---|---|---|---|
| GET | `/api/academic-terms?page=1&limit=20` | Administrator | `{ data, meta }` |
| POST | `/api/academic-terms` | Administrator | `201 { data, message }` |
| PATCH | `/api/academic-terms/:id` | Administrator | `200 { data, message }` |

Manual checks: create a term and reload; repeat its season/year (409); omit a date (400);
reverse the term or teaching interval (400); try the API as a student (403), or logged out
(401). The Postman collection includes these requests. Run validator tests with
`node --test server/src/validators/academicTerm.validators.test.js`.
For editing, change one deadline and reload; check that other dates remain unchanged.
Try reversing an interval, updating to another term's season/year, and updating a missing
term. Partial edits are validated against stored dates, and concurrent writes during
validation return 409. Run service tests with
`node --test server/src/services/academicTerm.service.test.js`.

The seed includes a current Winter 2026/2027 term with demonstration dates. New terms
default to `isCurrent: false`; creating or editing dates does not switch the current term.
Enforcing deadlines in future scheduling actions remains separate integration work.
Seeding wipes the configured database, so do not run it against data you need to preserve.

## Seeded courses and offerings

`npm run seed` also loads the whole catalogue from the requirements sheet's *MET and DMET
Curriculum* tab: 76 courses, including our own 10 electives, the Seminar (`SEM 1001`, since the
sheet gives it no code) and the English and German courses.
It loads them through the REQ-128 CSV import (`server/src/seed/data/courses.js`).
Credit hours are the sheet's "Total Hours".

It then creates the Winter 2026/2027 offerings (`server/src/seed/data/offerings.js`):

- One offering per course: 76 in all, 74 published. DMET 911 and DMET 913 stay drafts so REQ-27 can be demonstrated.
- Each major and semester has 3 study groups of 25 students.
- The study groups of a course share one lecture; each group has its own tutorial and lab.
- 2 curriculum hours make 1 weekly meeting of 1.5 hours.
- No room is booked twice, and every study group has a week without clashes.
- Semester 8 has no courses, because it is the bachelor project.

To check these rules, run `node --test server/src/seed/data/offerings.test.js`.

## Course creation (REQ-18)

Log in as `admin.demo@guc.edu.eg`, open **Course catalogue**, and choose **Create course** (`/courses/new`).
Enter its code, name, credit and component hours, type, majors, recommended semester,
offering seasons, and comma-separated prerequisite codes. Faculty is MET. Leave
prerequisites blank when none apply. Core, elective, and HUMA courses use the same form.
After saving, the app opens the saved course's details page and fetches its record from the API.

`POST /api/courses` requires an Administrator session and returns `201 { data, message }`.
Course codes are normalized (for example, `csen301` becomes `CSEN 301`). Duplicate codes
return 409 with a code-field error. Invalid inputs return 400, logged-out requests return
401, and other roles receive 403. The database model and dependencies are unchanged.

Example JSON body:

```json
{
  "code": "CSEN 301",
  "name": "Data Structures and Algorithms",
  "creditHours": 6,
  "lectureHours": 2,
  "tutorialHours": 2,
  "labHours": 2,
  "type": "CORE",
  "faculty": "MET",
  "majors": ["CS", "DMET"],
  "recommendedSemester": 3,
  "offeringSeasons": ["WINTER"],
  "prerequisites": ["CSEN 102", "CSEN 202"]
}
```

Check creation, duplicate-code errors, blank names, negative hours, empty majors/seasons,
and role restrictions using the UI and the **Courses (REQ-18?21)** Postman folder. Automated
validation and mocked service tests run with:

```bash
node --test server/src/validators/course.validators.test.js server/src/services/course.service.test.js
```

Creation accepts prerequisite codes without requiring those courses
to have been entered first.

## Course catalogue and details (REQ-19)

Administrators open **Course catalogue** (`/courses`) to view courses ordered by code,
20 per page. Select a row to open `/courses/:id`, including prerequisites, component
hours, type, faculty, majors, recommended semester, and offering seasons. The page has
a Back button to the catalogue and handles loading, errors, and missing records.

| Method | Route | Access | Result |
|---|---|---|---|
| GET | `/api/courses?page=1&limit=20` | Administrator | `{ data, meta: { page, limit, total } }` |
| GET | `/api/courses/:id` | Administrator | `{ data }` |

Check an empty catalogue, create and select a course, reload its details, and return to
the catalogue. With more than 20 courses, check the next page. A malformed ID returns
400; a valid but missing ID returns 404. Other roles receive 403, and anonymous requests
receive 401. The Courses Postman folder includes these checks; pagination and details
service tests use mocked database calls and do not replace live database verification.

## Course editing (REQ-20)

Open a course from the catalogue and choose **Edit course**. The prefilled form at
`/courses/:id/edit` sends changed fields through `PATCH /api/courses/:id`, then returns
to the details page. Cancel returns without saving. Only Administrators may update courses.

The API validates partial updates, rejects empty updates and invalid IDs (400), missing
courses (404), and duplicate codes (409). Omitted fields retain their values; an empty
prerequisites array clears prerequisites. Code renames also update prerequisite references
in other catalogue courses within the same MongoDB transaction (Atlas supports this).

Manual checks: edit a name and reload; verify other fields remain unchanged; clear
prerequisites; submit invalid hours; try another course's code; rename a prerequisite
course and verify its referencing course shows the new code. The Postman folder includes
partial-update and permission checks. The service tests mock transactions, so live Atlas
verification is still required to check persistence and rollback.

## Course deletion (REQ-21)

Open course details and choose **Delete course**. The confirmation names the course;
Cancel makes no request. Confirming calls Administrator-only `DELETE /api/courses/:id`
and returns to the catalogue on success (`200 { data: { _id }, message }`).

The user-approved policy blocks deletion with 409 while offerings, slots, student
schedules, academic results, or another course's prerequisites reference the course.
The message identifies the blocking reference. No related records are deleted.
Deletion and checks run in an Atlas transaction, which rolls back on rejection or error.
Malformed IDs return 400; missing or already deleted courses return 404.

Check Cancel, successful deletion, page reload, repeated deletion, wrong-role access,
and each reference category. The Postman folder deletes only its demonstration course.
Run `node --test server/src/services/course.delete.test.js` for mocked service checks;
live Atlas rollback verification remains necessary. Future services that create course
references must coordinate concurrent writes with deletion; a transaction snapshot alone
cannot prevent a different transaction from inserting a new reference concurrently.

## CSV course import (REQ-128)

Administrators open **Course catalogue > Import CSV**, download the template, and select
one UTF-8 CSV file (maximum 2 MB). Import creates new codes and updates existing codes;
these updates replace the required catalogue fields, including prerequisite lists.
Success shows the created and updated counts and reloads the catalogue.

`POST /api/courses/import` accepts multipart form data with one file field named `file`.
The required, case-sensitive columns are:
`code,name,creditHours,type,faculty,majors,recommendedSemester,offeringSeasons,prerequisites`.
Optional columns: `lectureHours,tutorialHours,labHours`. Omitted optional columns preserve
existing values; new courses receive the model defaults. Included numeric cells must not
be blank. Use the existing enum values (`CORE`, `ELECTIVE`, `HUMA`; `CS`, `DMET`;
`WINTER`, `SPRING`, `SUMMER`) and faculty `MET`.

Use semicolons inside list cells (`CS;DMET`, `CSEN 102;CSEN 202`); an empty prerequisite
cell means no prerequisites. Quote names containing commas. Codes are normalized before
matching. Duplicate normalized codes within one file are reported as errors rather than
choosing one row. Error labels use the physical line on which the CSV record ends, so
quoted multiline cells may span more than one line.

Every row is checked before writing. Missing columns, malformed rows, and invalid values
return 400 with row/field errors and import nothing. Database writes use an Atlas
transaction; a failure rolls back the whole batch. Success returns
`{ data: { total, created, updated }, message }`; updated counts matched existing codes,
including unchanged records. Other roles receive 403; logged-out requests receive 401.

Verification: import a new code; change its name and reimport (same record, no duplicate);
then combine a valid change with one invalid row and confirm the catalogue is unchanged.
Correct the row and retry. Also try missing columns, duplicate codes, an empty file,
a file larger than 2 MB, and non-Administrator access. Postman includes multipart examples.
Run `node --test server/src/services/courseImport.service.test.js` for parser and mocked
transaction tests. Live Atlas persistence/rollback and browser checks remain necessary.

## Project layout

```
server/src   config · constants · models · routes → controllers → services · middleware · seed
client/src   theme · motion · components (layout, common) · features/<slice> · routes · hooks
```

In development, the **Design system** page (`/design-system`, in the sidebar) shows every shared component with copy-paste examples.

## Advisor assignment — REQ-14 and REQ-15

REQ-13 also provides an independent [Advisor email Inbox](docs/REQ-13-inbox.md): automatic
received emails for Coordinator add/remove actions, stored in MongoDB and accessible through
the Advisor sidebar. Existing SMTP and REQ-5 Notifications remain separate.

The Coordinator can open **Students**, select an Advising Student, and choose **Assign Advisor**
or **Reassign Advisor**. The dialog lists existing Advisors in the advising system with their
names and GUC emails. `POST /api/students/:id/assign-advisor` accepts only `{ "advisorId": "..." }`.
Only Coordinators can perform this action; Normal Students and Advisors outside the advising
system are rejected. Assignment changes only `studentProfile.assignedAdvisor`, preserving
existing schedules, requests, plans, academic records and previous activity records.

For REQ-15, log in as that Advising Student and open **My Profile** from the avatar menu.
The existing own-profile page and `GET /api/users/me` show the assigned Advisor's full name
and GUC email. Reassign as Coordinator, then reload the student's profile to verify the change.
Normal Students' profile behavior is unchanged. No new model, field, dependency or seed is needed.
This feature does not create a new historical assignment timeline; existing activity records
remain untouched.

Automated checks: `node --test server/src/routes/advisorAssignment.routes.test.js` tests role
restrictions, input validation, assignment eligibility, reassignment, preservation of other
stored user fields, and the student's own-profile response without a live database or SMTP.
Postman requests are in `docs/postman/REQ-14-15.postman_collection.json`.

## Graduation-plan review (REQ-110–113)

Advisors use `/graduation-plans` and `/graduation-plans/:id` for their own plans and private
drafts. Coordinators use the same pages to review submitted and accepted plans, filter by
status, creating Advisor and Cairo submission dates, and search by student ID or Advisor name/email.
Rejection records the response against the submitted snapshot and returns the plan to its
creating Advisor as a private editable draft. Resubmission appends another snapshot.
Acceptance rechecks the academic plan and confirms completion within one year.

- `GET /api/graduation-plans`: `page`, `limit`; Coordinator filters `status=SUBMITTED|ACCEPTED`,
  `advisor=<Mongo ID>`, `submittedFrom=YYYY-MM-DD`, `submittedTo=YYYY-MM-DD`, `search=<text>`.
- `GET /api/graduation-plans/advisors`: Coordinator filter options from visible plans only.
- `GET /api/graduation-plans/:id`: creator or Coordinator; Coordinators cannot read drafts.
- `POST /api/graduation-plans/:id/decide`: Coordinator only; body
  `{ "version": 2, "decision": "APPROVED", "responseNote": "Confirmed within one year" }`.
  Use `REJECTED` to return a private draft. Both decisions require a nonblank response note.
  `APPROVED` in review history produces plan status `ACCEPTED`.

Run isolated regression tests with `node server/src/integration-tests/run-graduation-tests.js`
when `mongod` is on PATH, or set `GRADUATION_TEST_MONGOD` to its executable path first.
This runner creates a disposable local replica set on a random port and stops its own child
process afterward. It does not use the application database or modify manual test records.
It runs model, academic, review and authenticated HTTP tests for Batches 1–3, plus student
route-guard, navigation and read-only rendering checks.

### Advising Student graduation and exit-exam views (REQ-114–115)

**REQ-114:** Advising Students open **My graduation plans** at `/my-graduation-plans`, then
`/my-graduation-plans/:id`, to view their own accepted plans, planned courses/terms and acceptance
response. `GET /api/graduation-plans` and `GET /api/graduation-plans/:id` enforce ownership and
`ACCEPTED` status on the server. Drafts, pending submissions and other students' plans are hidden
from reads and counts. Earlier rejected submission snapshots remain staff-only; their stored
history is preserved.

**REQ-115:** Advising Students open **My exit-exam requests** at `/my-exit-exams`, then
`/my-exit-exams/:id`, to view their own `PENDING`, `APPROVED` and `REJECTED` requests. The APIs are
`GET /api/graduation-plans/exit-exams?page=1&limit=20` and
`GET /api/graduation-plans/exit-exams/:id`. Details include course, planning terms, status and
Coordinator response/date when available. Pending requests show that a response is awaited.

Both features are read-only. Normal Students cannot access them. Hidden or other-student IDs
return 404; student attempts to create, edit, delete, submit or decide return 403.
Separate HTTP tests are in `graduation-student-plans.test.js` and
`graduation-student-exits.test.js` under `server/src/integration-tests/`. The isolated test runner
above includes both. No seed or existing manual-test records need to be reset.

### P6: extra-hours submission and Coordinator review (REQ-83–85)

Advisors can open **Request extra hours** to submit eligible courses and requested hours. The form
shows a read-only graduation status based on the most recently accepted graduation plan. The server
enforces probation, allowance and 34-hour limits and calculates repeated/new course prices. Coordinators can open **Extra-hours
requests**, search by student ID, and inspect eligibility and itemized costs. Existing schedules,
seats, wallets and workflow remain unchanged; approval and settlement actions are outside this slice.

Routes: `POST /api/extra-hours-requests`, `GET /api/extra-hours-requests/options?studentId=...`,
`GET /api/extra-hours-requests?search=...`, and `GET /api/extra-hours-requests/:id`.
See [rules, examples and test results](docs/testing/REQ-83-85.md) and the
[Postman collection](docs/postman/REQ-83-85.postman_collection.json).

### REQ-90: select an extra-hours settlement option

An Advising Student opens **Approved extra hours**, selects their approved request,
and chooses **Pay Now** or **Next Installment**. The saved option survives reload.
Selection remains AWAITING_PAYMENT_CHOICE and does not charge, defer, or activate hours.
The option can be changed while the request is approved and awaiting payment choice.

API: POST /api/extra-hours-review/mine/:id/select-settlement-option
with JSON { "settlementOption": "PAY_NOW" } or { "settlementOption": "NEXT_INSTALLMENT" }.
Use the owning student's authenticated session. See docs/postman/REQ-90.postman_collection.json.

Manual checks: save each option and reload; repeat the same selection; try another student's
request (404); try a staff/Normal Student session (403); send an invalid option or extra
status/amount fields (400); try an already settled request (409).
These actions write the choice: run manual checks only on an authorized development database.

REQ-91/92 integration: reuse ExtraHoursRequest.settlementOption; verify APPROVED,
AWAITING_PAYMENT_CHOICE, ownership, and the selected option within the atomic financial
transaction. Increment __v when changing settlement and revalidate schedule state.
PAY_NOW selects REQ-91; NEXT_INSTALLMENT selects REQ-92. Selection is not confirmation.
No new schema fields, statuses, models, or dependencies are introduced by REQ-90.

### REQ-91: pay approved extra hours

Owning Advising Students select Pay Now through REQ-90, then pay using their wallet or
Stripe-hosted Test Mode Checkout. Server-side academic and price checks run before payment
and before activation. Wallet debit, ledger, request settlement and activation commit together.
Verified Stripe success is retained before transactional activation; unresolved activation
blocks another payment. Failed/cancelled attempts grant no hours and leave the request
Awaiting Payment Choice. Only missing approved courses are inserted, without slots.

API base: /api/extra-hours-payments; POST /requests/:requestId starts payment, GET
/requests/:requestId/latest inspects the current attempt, POST /:id/reconcile checks an
existing payment, POST /:id/cancel expires an unpaid checkout, and POST /stripe-webhook
accepts signed Stripe test events. No real payment credentials are collected by Advisa.

Configuration and complete UI/Postman testing instructions: [REQ-91 testing guide](docs/testing/REQ-91.md).
Postman: docs/postman/REQ-91.postman_collection.json. No seed or development-data changes
were executed. Payment model and the raw-webhook parser are shared changes to isolate
for team review; no new npm dependency was added.

### REQ-92: confirm installment deferral

After selecting Next Installment in REQ-90, the owning Advising Student sees the
authoritative next eligible installment reference, Cairo due timestamp and approved amount.
Confirmation creates one outstanding DeferredCharge and activates approved hours/courses
in the same transaction, preserving existing slots and refusing payment reservations.
No wallet debit or Stripe payment is made. Missing or ambiguous supplied installments
produce a clear conflict; this feature never creates university billing records.

GET /api/deferred-charges/requests/:requestId/preview;
POST /api/deferred-charges/requests/:requestId/confirm with installmentId and previewVersion.
Authoritative UniversityInstallment records come only from the approved administrative/test-data
process; none were provisioned. Shared models and extracted settlement helpers need team review.

Full later UI/Postman tests: [REQ-92 testing guide](docs/testing/REQ-92.md).
Collection: docs/postman/REQ-92.postman_collection.json.

### REQ-93 and REQ-94: gateway retries and settlement documents

Owners may retry definitively failed/cancelled Stripe TEST attempts through POST
/api/extra-hours-payments/:id/retry with {}. The old outcome/history remains and a single-use
audit marker plus existing transaction/reservation guards prevent duplicate replacements.
The existing academic and successful-payment activation checks are reused.

Owned completed documents are available under /api/settlement-documents: GET
/requests/:requestId discovers one completed document; GET /payments/:id and
/payments/:id/pdf show/download a paid receipt; GET /deferred-charges/:id and
/deferred-charges/:id/pdf show/download an outstanding deferred confirmation.
Failed/pending/activation-pending payments cannot produce a paid receipt.

Later manual UI/Postman cases: [REQ-93](docs/testing/REQ-93.md) and
[REQ-94](docs/testing/REQ-94.md). Collections live in docs/postman/REQ-93.postman_collection.json
and docs/postman/REQ-94.postman_collection.json. No development data or Git state was changed.

### REQ-97/98: extra-hours financial history and staff records

Advising Students open Financial history at /my-financial-history to view all their own
payment attempts and deferred charges. Coordinators/Administrators open Financial records
at /extra-hours-financial-records for the global read-only list. Advisors are not authorized.
Both source types are merged, globally sorted and paginated without creating another ledger.

GET /api/extra-hours-financial-records/mine (own Advising Student history);
GET /api/extra-hours-financial-records (Coordinator/Admin). Only page and limit are accepted.
Rows show student, request, amount/currency, option, reference, relevant date and current status.
Staff searching and date/option/status filtering are now supplied by REQ-99/100 below.
Student history stays pagination-only; detail navigation, reversals and exports are not added.

Later UI/Postman tests: [REQ-97](docs/testing/REQ-97.md) and [REQ-98](docs/testing/REQ-98.md).
Collections: docs/postman/REQ-97.postman_collection.json and REQ-98.postman_collection.json.

### REQ-99/100: staff financial-record search and filters

Coordinator/Administrator can search the existing Financial records screen by student ID,
request ID, transaction/PAY- reference or DEF- reference, and combine date, settlement-option
and stored-status filters. Search is trimmed literal case-insensitive substring matching.
Dates are inclusive Cairo calendar days on the existing relevant date (paidAt, otherwise
payment createdAt; deferred confirmedAt). Clearing criteria restores the original list.

GET /api/extra-hours-financial-records accepts page, limit, search, settlementOption, status,
fromDate and toDate. Example: ?status=PAID&settlementOption=PAY_NOW&fromDate=2026-11-01&toDate=2026-11-08.
Matching occurs before combined pagination/counting. Only staff have this expanded query
contract; /mine remains strictly owner-scoped and pagination-only. No financial writes,
provider calls, detail navigation, reversals or exports are added. No schema changes.

Later testing: [REQ-99](docs/testing/REQ-99.md), [REQ-100](docs/testing/REQ-100.md).
Collections: docs/postman/REQ-99.postman_collection.json and REQ-100.postman_collection.json.

### REQ-101: staff financial-record details

Coordinator/Administrator can select a search/filter result to open a read-only details
page and return to the saved list criteria/page. GET /api/extra-hours-financial-records/payments/:id
and GET /api/extra-hours-financial-records/deferred-charges/:id return source-specific stored
financial fields, safe type/date events and deferral installment snapshots. Server role checks
protect deep links; student history/ownership and existing list responses remain unchanged.

Testing: [REQ-101](docs/testing/REQ-101.md); collection docs/postman/REQ-101.postman_collection.json.
REQ-102 is blocked pending cancellation eligibility, reversal-contract and unapplied-course
rules: [dependency analysis](docs/testing/REQ-102.md). No refund/cancellation flow is implemented.

### REQ-127: export filtered financial records

Coordinator/Administrator can use Export CSV on Financial records to download all matches
across pages using the selected identifier search and date/option/status filters. The existing
server-authorized staff list supplies the original financial values; CSV includes the displayed
columns, Cairo dates, prior attempts and distinct payment/deferred statuses. A later-page error
or detected result change aborts the download. No new endpoint, schema or financial writes.

Follows the existing schedule-history client CSV pattern, with quoting, UTF-8 BOM and formula
protection. Student history has no export action. REQ-102 remains postponed and unchanged.
Testing: [REQ-127](docs/testing/REQ-127.md); collection docs/postman/REQ-127.postman_collection.json
tests the existing JSON source API; actual CSV download is verified through the UI later.
