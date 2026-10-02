# Advisa — University Schedule Management System

*Advising, simplified.* Built by team SHAYLISOMA for ACL Winter 2026 (CSEN 704 / DMET 706). MERN stack: MongoDB · Express · React · Node.js.

> The full graded README (motivation, screenshots, API references, tests …) is written in Sprint 2.
> Team rules and conventions live in [`AGENTS.md`](AGENTS.md). Read it before your first commit.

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

**`querySrv ECONNREFUSED` / `queryTxt ETIMEOUT` when connecting?** Your network blocks the DNS lookups that `mongodb+srv://` strings need. In Atlas go to **Connect → Drivers**, turn on **Legacy URI String**, and use that `mongodb://…` string in `MONGO_URI` (replace `<db_password>` and add your database name after the last `/`). The server prints these steps too.

| Role | Email |
|---|---|
| Administrator | `admin.demo@guc.edu.eg` |
| Coordinator | `coordinator.demo@guc.edu.eg` |
| Advisor | `advisor1.demo@guc.edu.eg` … `advisor5.demo@guc.edu.eg` |
| Normal Student | `normal.student.demo@student.guc.edu.eg` |
| Advising Student | `advising.student.demo@student.guc.edu.eg` |
| Deactivated (can't log in) | `inactive.student.demo@student.guc.edu.eg` |

## Email (password reset codes, advisor notifications)

With `SMTP_HOST` empty (the default), emails are **printed in the server terminal** instead of sent. That's enough to test "Forgot password?": copy the 6-digit code from the terminal.

To send real emails, use one team Gmail account:

1. Turn on 2-Step Verification for that Google account, then create an **App Password** at https://myaccount.google.com/apppasswords.
2. In `server/.env`:
   ```
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=465
   SMTP_USER=yourteam@gmail.com
   SMTP_PASS=the-16-character-app-password
   EMAIL_OVERRIDE_TO=yourteam@gmail.com
   ```
3. `EMAIL_OVERRIDE_TO` sends **every** email to that inbox (the real recipient is shown in the subject), because the seeded accounts use made-up addresses. Remove it only when accounts have real inboxes.

## Scripts (run from the repo root)

| Command | What it does |
|---|---|
| `npm run dev` | Starts the API (nodemon) and the React app (Vite) together |
| `npm run seed` | Rebuilds your database with the evaluation data |
| `npm run lint` | ESLint for server and client |
| `npm run format` | Prettier on the whole repo |
| `npm run build` | Production build of the client |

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
