# SHAYLISOMA — Team Rules & AI Guide

> **University Schedule Management System** · ACL Winter 2026 (CSEN 704 / DMET 706) · 10-person Scrum team · MERN stack

This file is the **single source of truth** for how our team builds this project. Every teammate and every AI assistant follows it. If a chatbot's suggestion contradicts this file, **this file wins**.

---

## 0. How to use this file

| Tool you use | What to do |
|---|---|
| Claude Code (including `ollama launch claude`) | Nothing. It reads `CLAUDE.md`, which imports this file. Start it from the repo root. |
| Codex, Cursor, GitHub Copilot (agent mode) | Nothing. They read `AGENTS.md` from the repo root. |
| ChatGPT, Gemini, or any web chatbot | Upload or paste this file at the start of **every new chat** and write: *"Follow AGENTS.md for everything in this chat."* |

- Run `git pull origin main` before you start working so you have the latest version of this file.
- Changing this file needs its own PR, approved by the Scrum Master. Never change it inside a feature PR.
- **Save your AI chat logs.** Submitting them is part of the project grade (it's a completion check). Export or keep every chat you use for this project.

---

## 1. Instructions for AI assistants

You are helping **one member of a 10-person student team**. They will run your code, commit it under their own name, and may be **tested individually by a TA** on it. Follow these rules in every answer:

1. **This file overrides your defaults.** The stack, folder layout, naming, API format and UI theme below are already decided. Don't propose alternatives (TypeScript, Next.js, Tailwind, Redux, another UI kit, a different folder structure) unless the student explicitly asks for a comparison.
2. **No new dependencies.** Use only the packages listed in §3. If something really needs a new package, say so and tell the student to get team approval first.
3. **Use the data dictionary (§6) exactly**: same model names, field names and enum values. If a task needs a new model, field or enum value, write `⚠️ NEW FIELD — needs team agreement`, explain why, and let the student decide. Don't add it silently.
4. **Stay in scope.** Change only the files needed for the requirement being worked on. Shared files (§5.4) need a separate small PR, so flag the change instead of making it.
5. **You can't see the repo? Ask.** If you're a web chatbot, ask the student to paste the relevant existing files (model, route, page) instead of guessing what they contain.
6. **Business rules come from the requirements sheet.** Cite the requirement number (e.g. "Req 25") when you implement a rule. If a rule is unclear, say so and suggest asking our Product Manager (TA). Don't invent behaviour.
7. **Git safety.** Never run or suggest any of these:
   `git push --force` / `-f` · `git push origin main` · `git switch -C` / `git checkout -B` · `git reset --hard` on a pushed branch · `git rebase` on a pushed branch · `git clean -fd` · deleting someone else's branch · committing `.env`.
   Explain what each git command does before the student runs it. If the student is confused about repo state, ask for their `git status` output first.
8. **Explain the code you write.** End each answer with a short explanation the student could give a TA during an evaluation.
9. **Security basics, always:** hash passwords with `bcryptjs`, never return `passwordHash` or OTP fields, validate every request body, enforce roles **on the server** (hiding a button is not access control), and never log secrets.
10. **Tag requirement numbers in code.** Put a `// REQ-18` comment above the route and the page/component that implements Req 18, so anyone can find a requirement quickly during evaluation.

---

## 2. Project facts that affect how we build

**Grading rules that change engineering decisions**

- A functional requirement earns marks **only if it works end to end: front-end + back-end + database**. There is **no partial credit**.
- **Sprint 1:** UI/UX is not graded, **but the front-end must work**, because every requirement is tested through the UI. Build working screens with the shared theme and components now; polish in Sprint 2.
- **Sprint 2:** UI/UX is graded (80 marks, subjective) plus 20 marks for *"all past requirements still working"* (you lose 1 mark per broken old requirement). Don't break merged features.
- At most **5 Sprint 1 requirements** may slip to Sprint 2, and they must then be finished in Sprint 2.
- **Evaluation:** one laptop, `git pull` of **main**, and **no edits to code or database** during the evaluation. Everything must run from `main` with seeded data.
- Every member needs **≥ 3 meaningful commits per sprint**. Weekly reports list commit hashes, and TAs cross-check them against GitHub.
- The `README.md` is graded in Sprint 2 (10 marks, fixed template). Add features, API routes and code examples as you go.
- **Must use MERN.** Adding tech is allowed; replacing any part of MERN is not.

**Key dates (2026)**

| Date | What |
|---|---|
| Thu 1 Oct | Weekly report 1 (on the `REPORTS` branch) |
| Tue 6 Oct, 23:59 | Sprint 1 team-complaints deadline |
| **Wed 7 Oct, 23:59** | **Team code freeze: every Sprint 1 PR merged into `main`** |
| Thu 8 Oct | Weekly report 2 (the course PDF says "8th September", which is a typo) |
| Thu 8 – Fri 9 Oct | Full end-to-end test on a fresh clone plus a fresh seed. Bug fixes only. |
| **Sat 10 Oct, 23:59** | **Sprint 1 deadline** |
| Thu 5 Nov, Wed/Thu 11–12 Nov, Thu 19 Nov | Weekly reports 3–5 (the PDF lists "Thursday 11th"; confirm with the Scrum Master) |
| Mon 16 Nov, 23:59 | Sprint 2 team-complaints deadline |
| **Sat 21 Nov, 23:59** | **Sprint 2 deadline** |
| Thu 10 Dec | Sprint 3: 5 extra features plus the presentation |

---

## 3. Tech stack (fixed)

| Layer | Choice |
|---|---|
| Runtime | Node.js 22 LTS or newer, npm |
| Back-end | Express, **ES modules** (`"type": "module"`, `import`/`export`, never `require`) |
| Database | MongoDB Atlas with Mongoose |
| Front-end | React with Vite, **JavaScript (`.jsx`)**, React Router |
| UI kit | **MUI (`@mui/material`)** + `@mui/icons-material`, `@mui/x-date-pickers`, `notistack` for toasts |
| Motion | **`motion`** (Framer Motion; `import { motion, AnimatePresence } from 'motion/react'`), used only through `client/src/motion/` (§7.5) |
| Font | `@fontsource-variable/inter` (bundled locally, so it works on the evaluation laptop even without internet) |
| HTTP client | `axios` (one shared instance, see §5.3) |
| Auth | `jsonwebtoken` in an **httpOnly cookie**, `bcryptjs`, `cookie-parser` |
| Validation | `zod` (server request bodies/queries) |
| Email | `nodemailer` (SMTP) |
| Dates | `dayjs` (with the utc + timezone plugins), timezone **Africa/Cairo** |
| Files | `multer` + `csv-parse` (CSV import, Req 128), `jspdf` + `jspdf-autotable` (transcript PDF, Req 56) |
| Dev tools | `nodemon`, `concurrently`, ESLint, Prettier, Postman |
| Sprint 2 only | Stripe **test mode** (Req 91), `googleapis` for Google Calendar OAuth (Req 116) |

Anything not in this table needs team approval before you `npm install` it.

---

## 4. Repository layout

```
SHAYLISOMA/
├── AGENTS.md                 ← this file
├── CLAUDE.md                 ← imports AGENTS.md for Claude Code
├── README.md                 ← graded in Sprint 2, follow the course template
├── package.json              ← root scripts: dev, seed, lint (npm workspaces: client, server)
├── .gitignore  .gitattributes  .prettierrc  .editorconfig
├── docs/
│   └── postman/              ← shared Postman collection (export after adding requests)
├── server/
│   ├── .env.example          ← committed; your real .env is NOT
│   └── src/
│       ├── server.js         ← starts the app, connects DB
│       ├── app.js            ← express app, middleware, mounts routes
│       ├── config/           ← env.js, db.js
│       ├── constants/        ← enums.js, rules.js  (source of truth for enum values)
│       ├── models/           ← Mongoose models, one per file, PascalCase: Course.js
│       ├── routes/           ← course.routes.js … + index.js (mounts all routers)
│       ├── controllers/      ← course.controller.js  (HTTP in/out only)
│       ├── services/         ← course.service.js     (business rules + DB access)
│       ├── validators/       ← course.validators.js  (zod schemas)
│       ├── middleware/       ← auth.js, validate.js, errorHandler.js, upload.js
│       ├── utils/            ← AppError.js, asyncHandler.js, email.js, pagination.js
│       └── seed/             ← seed.js + data/*.js  (evaluation data, see §11)
└── client/
    └── src/
        ├── main.jsx  App.jsx
        ├── theme/            ← tokens.js + theme.js (the ONLY place colours/fonts/shadows are defined)
        ├── motion/           ← tokens.js, variants.js, MotionProvider, PageTransition, Stagger … (§7.5)
        ├── api/              ← http.js (axios instance)
        ├── context/          ← AuthContext.jsx
        ├── hooks/            ← useFetch.js, useDebounce.js
        ├── constants/        ← enums.js (mirror of server enums), labels.js, navigation.js
        ├── components/       ← shared UI: layout/, common/ (see §7)
        ├── routes/           ← AppRoutes.jsx, ProtectedRoute.jsx
        └── features/         ← one folder per module
            └── courses/
                ├── api.js            ← calls for this feature only
                ├── pages/            ← CourseCatalogPage.jsx, CourseDetailsPage.jsx
                └── components/       ← CourseForm.jsx …
```

---

## 5. Coding conventions

### 5.1 General

- **Formatting:** Prettier settles all style debates. 2 spaces, single quotes, semicolons, trailing commas, 100-character lines. Format on save.
- **Naming**

  | Thing | Style | Example |
  |---|---|---|
  | Variables, functions | camelCase | `remainingCapacity`, `getCourseByCode()` |
  | React components, Mongoose models | PascalCase | `CourseForm`, `CourseOffering` |
  | Component / model files | PascalCase | `CourseForm.jsx`, `CourseOffering.js` |
  | Other files | camelCase + role suffix | `course.service.js`, `useFetch.js` |
  | Constants, enum values, env vars | UPPER_SNAKE_CASE | `ROLES.ADMIN`, `'READY_FOR_STUDENT_REVIEW'`, `MONGO_URI` |
  | URL paths | plural kebab-case | `/api/course-offerings` |
  | Booleans | `is/has/can` prefix | `isActive`, `isPublished` |

- `async/await` only, no `.then()` chains. No `var`.
- No leftover `console.log` in PRs (server-side error logging in `errorHandler` is fine).
- Comments explain **why**, not what. Tag requirements with `// REQ-n`.

### 5.2 Back-end patterns

Request flow: **route → validate → controller → service → model**. Controllers never touch Mongoose directly, and services never touch `req`/`res`.

```js
// server/src/routes/course.routes.js
import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../constants/enums.js';
import { createCourseSchema } from '../validators/course.validators.js';
import * as courseController from '../controllers/course.controller.js';

const router = Router();

// REQ-18
router.post('/', requireAuth, requireRole(ROLES.ADMIN), validate(createCourseSchema), courseController.createCourse);
// REQ-19
router.get('/', requireAuth, requireRole(ROLES.ADMIN), courseController.listCourses);

export default router;
```

```js
// server/src/controllers/course.controller.js
export const createCourse = asyncHandler(async (req, res) => {
  const course = await courseService.createCourse(req.body);
  res.status(201).json({ data: course, message: 'Course created' });
});
```

```js
// server/src/services/course.service.js
export async function createCourse(input) {
  if (await Course.exists({ code: input.code })) {
    throw new AppError(409, `Course ${input.code} already exists`);
  }
  return Course.create(input);
}
```

**API contract (everyone uses the same one)**

- Base path `/api`. Resources are plural kebab-case: `/api/courses`, `/api/course-offerings`, `/api/academic-terms`, `/api/users`.
- CRUD maps to `GET` / `POST` / `PATCH` / `DELETE`. A **state-changing action** that isn't CRUD uses `POST /api/<resource>/:id/<verb>`, e.g. `POST /api/course-offerings/:id/publish`.
- List endpoints take query params: `?search=&major=CS&page=1&limit=20&sort=-updatedAt`. Default `limit` is 20.
- **Success:** `{ data, message? }`. Lists: `{ data: [...], meta: { page, limit, total } }`.
- **Error:** `{ message, errors?: [{ field, message }] }`, always thrown as `new AppError(status, message)` and formatted by the central `errorHandler`.
- Status codes: `200` ok · `201` created · `400` invalid input · `401` not logged in · `403` wrong role or not your data · `404` not found · `409` conflict (duplicate, capacity full, deadline passed, invalid state).
- IDs are Mongo `_id` (don't rename to `id`). Dates go over the API as ISO 8601 UTC strings and are displayed in Africa/Cairo time.
- Role checks use `requireRole(...)`. **Ownership checks** ("a student may view only their own profile") belong in the service and compare against `req.user._id`.

**Auth (Reqs 1–3)**

- `POST /api/auth/login` · `POST /api/auth/logout` · `GET /api/auth/me` · `POST /api/auth/forgot-password` · `POST /api/auth/reset-password`
- The JWT goes in the httpOnly cookie `token` (`sameSite: 'lax'`, `secure` in production), expiring after 1 day. `requireAuth` loads the user and **rejects inactive accounts** on every request, not only at login.
- Emails must match the role: staff use `@guc.edu.eg`, students use `@student.guc.edu.eg`. There is no sign-up (Req 1).
- Password-reset OTP: 6 digits, stored **hashed**, valid 10 minutes, max 5 attempts, single use.

**Email:** always send through `utils/email.js` → `sendEmail({ to, subject, html })`. If `EMAIL_OVERRIDE_TO` is set, every email goes to that inbox instead (with the real recipient in the subject). That lets us demo OTP and advisor emails live when seeded users have fake addresses.

**Atomic seat updates:** never read `assignedCount`, add 1 in JavaScript, then save. Use a conditional atomic update so two users can't take the last seat:

```js
const slot = await Slot.findOneAndUpdate(
  { _id: slotId, $expr: { $lt: ['$assignedCount', '$capacity'] } },
  { $inc: { assignedCount: 1 } },
  { new: true },
);
if (!slot) throw new AppError(409, 'This slot is full');
```

Multi-document changes (swaps and slot changes in Sprint 2) use a Mongoose transaction (`session.withTransaction`). Atlas supports them.

**Workflow status is derived, never typed in.** Only `services/workflow.service.js` → `recomputeWorkflowStatus(studentId)` writes `studentProfile.workflowStatus` and `blockingStep`. Call it after every action that changes a schedule or request. No endpoint accepts a status from the client (Reqs 6, 59, 122).

### 5.3 Front-end patterns

- All HTTP calls go through `client/src/api/http.js` (axios, `baseURL: '/api'`, `withCredentials: true`). Vite proxies `/api` to the server in dev, so there's no CORS setup. Each feature has its own `features/<name>/api.js`.
- Data loading uses the shared `useFetch` hook, so every page handles `loading` / `error` / empty the same way.
- Who is logged in comes from `AuthContext` (`user`, `login`, `logout`), loaded from `GET /api/auth/me`.
- Routes are guarded with `<ProtectedRoute roles={[ROLES.ADMIN]}>`. Each role's sidebar items live in `constants/navigation.js`.
- Show enum values through `constants/labels.js` (`'READY_FOR_STUDENT_REVIEW'` → "Ready for Student Review"). Never hard-code display strings for statuses.

```jsx
// REQ-19
export default function CourseCatalogPage() {
  const [filters, setFilters] = useState({ search: '', type: '' });
  const { data, loading, error } = useFetch(() => coursesApi.list(filters), [filters]);

  return (
    <PageLayout
      title="Course Catalogue"
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Course Catalogue' }]}
      actions={<Button variant="contained" startIcon={<AddIcon />}>Add course</Button>}
    >
      <FilterBar value={filters} onChange={setFilters} fields={courseFilterFields} />
      <DataTable rows={data} columns={courseColumns} loading={loading} error={error} />
    </PageLayout>
  );
}
```

### 5.4 Shared files: change only in a small, separate PR

These are used by everyone, so a careless edit breaks the whole team. Post in the team chat when you open a PR that touches them:

`server/src/app.js` · `server/src/models/*` · `server/src/middleware/*` · `server/src/constants/*` · `server/src/utils/*` · `client/src/theme/*` · `client/src/motion/*` · `client/src/components/*` · `client/src/api/http.js` · `client/src/context/*` · `client/src/constants/*` · any `package.json` · `AGENTS.md`

Registry files (`server/src/routes/index.js` for route mounting, `client/src/routes/AppRoutes.jsx` for page routing, `client/src/constants/navigation.js` for sidebar items) are the exception. **Add your one line** in your feature PR and don't reorder other people's lines. The **Scrum Master owns these files** and resolves any merge conflicts in them.

If you change an enum in `server/src/constants/enums.js`, change `client/src/constants/enums.js` **in the same PR**.

---

## 6. Data dictionary

Use these names exactly. Enum values are stored as UPPER_SNAKE_CASE strings, defined once as frozen objects (`export const ROLES = Object.freeze({ ADMIN: 'ADMIN', … })`), and used in schemas as `enum: Object.values(ROLES)`.

### 6.1 Enums (`constants/enums.js`)

| Enum | Values |
|---|---|
| `ROLES` | `STUDENT`, `ADVISOR`, `COORDINATOR`, `ADMIN` |
| `STUDENT_TYPES` | `NORMAL`, `ADVISING` |
| `MAJORS` | `CS`, `DMET` (faculty is always `MET`) |
| `ACADEMIC_STANDING` | `GOOD_STANDING`, `PROBATION` |
| `ADVISING_REASONS` | `PROBATION`, `MORE_THAN_TWO_FAILED`, `UNATTENDED_COURSES`, `UNDECLARED_MAJOR`, `TRANSFER` |
| `SEASONS` | `WINTER`, `SPRING`, `SUMMER` |
| `RESULT_PERIODS` | `WINTER`, `SPRING`, `SUMMER`, `FIRST_MAKEUP`, `SECOND_MAKEUP` |
| `RESULT_STATUSES` | `PASSED`, `FAILED`, `UNATTENDED`, `IN_PROGRESS` |
| `COURSE_TYPES` | `CORE`, `ELECTIVE`, `HUMA` |
| `SLOT_TYPES` | `LECTURE`, `TUTORIAL`, `LAB` |
| `DAYS` | `SAT`, `SUN`, `MON`, `TUE`, `WED`, `THU` (Friday is off) |
| `NORMAL_WORKFLOW_STATUSES` | `NOT_STARTED`, `SCHEDULE_ASSIGNED`, `SWAP_REQUEST_OPEN`, `SWAP_COMPLETED`, `SWAP_WITHDRAWN`, `SWAP_EXPIRED` |
| `ADVISING_WORKFLOW_STATUSES` | `NOT_STARTED`, `DRAFT`, `READY_FOR_STUDENT_REVIEW`, `CHANGE_REQUEST_PENDING`, `PENDING_APPROVAL`, `AWAITING_PAYMENT_CHOICE`, `DEFERRED_TO_NEXT_INSTALLMENT`, `READY_TO_PROCESS`, `PROCESSED`, `REOPENED` |
| `SCHEDULE_SOURCES` | `TEMPLATE` (normal students), `ADVISING` (advisor-built) |
| `REQUEST_STATUSES` | `PENDING`, `APPROVED`, `REJECTED`, `WITHDRAWN` (slot-change, removal, exit-exam, extra-hours decision) |
| `SWAP_STATUSES` | `OPEN`, `COMPLETED`, `WITHDRAWN`, `EXPIRED` |
| `PREFERENCE_KINDS` | `PREFERRED_DAY`, `AVOIDED_DAY`, `PREFERRED_TIME`, `AVOIDED_TIME`, `PREFERRED_GROUP`, `DAY_OFF` |
| `WALLET_TX_TYPES` | `CREDIT`, `DEBIT` |

### 6.2 Business constants (`constants/rules.js`)

```js
export const TIMEZONE = 'Africa/Cairo';
export const STUDENT_ID_REGEX = /^\d{2}-\d{4,5}$/;          // sheet says XX-XXXX but its example is 64-12345
export const STAFF_EMAIL_DOMAIN = '@guc.edu.eg';
export const STUDENT_EMAIL_DOMAIN = '@student.guc.edu.eg';
export const MAX_TOTAL_CREDIT_HOURS = 34;
export const CREDIT_HOUR_ALLOWANCE = [                       // Req 59, by current semester
  { fromSemester: 3, toSemester: 4, hours: 34 },
  { fromSemester: 5, toSemester: 6, hours: 30 },
  { fromSemester: 7, toSemester: 7, hours: 28 },
  { fromSemester: 8, toSemester: Infinity, hours: 24 },
];
export const PROBATION_GPA_THRESHOLD = 3.7;   // GUC scale: 0.7 is best, 5.0 is fail. Probation = GPA >= 3.70
export const PROBATION_HOURS_FACTOR = 0.75;   // 25% fewer hours, round UP (Math.ceil)
export const PRICE_PER_REPEATED_HOUR = 1000;  // EGP (Req 83)
export const PRICE_PER_NEW_HOUR = 800;        // EGP (Req 83)
export const BACHELOR_MIN_COMPLETED_HOURS_FOR_DEFERRAL = 157; // Req 64
// Standard GUC day slots, used by the time pickers and the weekly grid. Verify times with the team.
export const DAY_SLOTS = [
  { index: 1, startTime: '08:15', endTime: '09:45' },
  { index: 2, startTime: '10:00', endTime: '11:30' },
  { index: 3, startTime: '11:45', endTime: '13:15' },
  { index: 4, startTime: '13:45', endTime: '15:15' },
  { index: 5, startTime: '15:45', endTime: '17:15' },
];
```

> ⚠️ **GPA is on the GUC scale (lower is better).** Don't write 4.0-scale logic such as "GPA < 2.0 means probation".

### 6.3 Models (Sprint 1)

All models use `{ timestamps: true }`. `→ Model` means an `ObjectId` ref.

```text
User
  fullName            String, required
  email               String, required, unique, lowercase, trimmed (domain must match role)
  passwordHash        String, required, select: false
  role                ROLES
  isActive            Boolean, default true                 // Req 10: deactivate, never delete
  resetOtpHash, resetOtpExpiresAt, resetOtpAttempts          // select: false
  studentProfile      only when role = STUDENT
    studentId           String, unique (sparse), matches STUDENT_ID_REGEX
    studentType         STUDENT_TYPES
    major               MAJORS
    faculty             'MET'
    currentSemester     Number 1–10
    gpa                 Number (GUC scale)
    completedHours      Number
    academicStanding    ACADEMIC_STANDING
    consecutiveProbationSemesters  Number, default 0        // Req 118
    advisingReason      ADVISING_REASONS | null              // advising students only
    assignedAdvisor     → User (role ADVISOR) | null
    workflowStatus      NORMAL_ or ADVISING_WORKFLOW_STATUSES   // written ONLY by workflow.service
    blockingStep        String | null
    workflowUpdatedAt   Date
    walletBalance       Number (EGP), default 0              // Req 89
  advisorProfile      only when role = ADVISOR
    isInAdvisingSystem  Boolean, default false               // Reqs 11–12
    addedAt, removedAt  Date

Notification                                                 // Req 5, 117, 119–121
  user → User · type String · title String · message String
  link String (client route to open) · isRead Boolean, default false · readAt Date

AcademicTerm                                                 // Reqs 16–17
  season SEASONS · academicYear String "2026/2027"          // unique (season, academicYear)
  startDate · endDate · teachingStartDate · teachingEndDate
  advisingDeadline · swapDeadline                            // Dates; block actions after them
  isCurrent Boolean                                          // exactly one current term

Course                                                       // Reqs 18–21, 128
  code String, unique, format "CSEN 301" (uppercase letters, one space, digits)
  name String · creditHours Number
  lectureHours · tutorialHours · labHours  Number           // 2 hours = 1 weekly meeting
  type COURSE_TYPES · faculty 'MET' · majors [MAJORS]
  recommendedSemester Number · offeringSeasons [SEASONS]
  prerequisites [String]                                    // course CODES, e.g. ["CSEN 102", "CSEN 202"]

CourseOffering                                               // Reqs 22–27
  course → Course · term → AcademicTerm                     // unique (course, term)
  instructors [String] · eligibleGroups [{ major, semester }]
  isPublished Boolean, default false                        // only published offerings can be scheduled

Slot  (one lecture / tutorial / lab GROUP of an offering)
  offering → CourseOffering · course → Course · term → AcademicTerm   // course & term copied for fast clash queries
  type SLOT_TYPES · groupNumber Number                       // unique (offering, type, groupNumber)
  meetings [{ day DAYS, startTime "HH:mm", endTime "HH:mm", room String }]   // usually 1 meeting
  capacity Number · assignedCount Number, default 0
  remainingCapacity  → mongoose VIRTUAL (capacity − assignedCount). Never stored.

ScheduleTemplate  (standard schedule for normal students)    // Reqs 28–30
  term → AcademicTerm · major MAJORS · semester Number · groupNumber Number   // unique together
  slots [→ Slot] · isPublished Boolean

StudentSchedule  (one per student per term)                  // Reqs 30–34, 49; drafts in Sprint 2
  student → User · term → AcademicTerm                       // unique (student, term)
  source SCHEDULE_SOURCES · template → ScheduleTemplate | null
  items [{ course → Course, slots [→ Slot] }]
  version Number, default 1 · processedAt Date | null

CourseResult  (academic history / transcript)                // Reqs 54–56, 61
  student → User · course → Course
  academicYear String "2025/2026" · period RESULT_PERIODS
  grade String ("A+", "B-", "F", …) · status RESULT_STATUSES · creditHours Number
  // current courses = IN_PROGRESS; remaining = curriculum for major − PASSED (computed, not stored)

SchedulingPreference                                         // Reqs 57–58
  student → User · term → AcademicTerm                       // unique together
  items [{ kind PREFERENCE_KINDS, value String, priority Number }]   // 1 = most important
  note String

WalletTransaction                                            // Req 89
  student → User · type WALLET_TX_TYPES · amount Number (positive, EGP)
  reason String · relatedModel String | null · relatedId ObjectId | null · balanceAfter Number
```

### 6.4 Reserved model names (Sprint 2): don't reuse them for something else

`SwapRequest` · `SlotChangeRequest` · `MandatoryRemovalRequest` · `ExtraHoursRequest` · `Payment` · `DeferredCharge` · `GraduationPlan` · `ExitExamRequest` · `ScheduleActivity` (processing/reopening audit log)

---

## 7. UI theme & UX rules (one look for the whole app)

UI/UX is graded in Sprint 2 on **consistency, professional look, feedback, reversible navigation, and design for errors**. We get those marks for free if everyone uses the same shared pieces from day one.

**Design direction: calm, precise, alive.** It's a scheduling tool staff use all day, so it has to feel fast and trustworthy first. Delight comes from polish (smooth transitions, crisp typography, soft depth, tactile hover states), never from decoration that slows people down. The login page and the weekly schedule are our two "wow" screens; everything else is quietly excellent.

### 7.1 Design tokens (`client/src/theme/`: `tokens.js` holds the values, `theme.js` builds the MUI theme from them)

**Colour.** Every text/background pair below was checked against WCAG AA (≥ 4.5:1).

| Token | Value | Use |
|---|---|---|
| `primary` 50 / 100 / 200 / 500 / **700 (main)** / 800 / 900 | `#EEF3F9` / `#D6E2F0` / `#ADC4E0` / `#2F5F99` / **`#1E3A5F`** / `#162B47` / `#0E1C2F` | Brand navy. `main` for primary buttons, active nav, headings accents; `500` for links; `50`/`100` for selected rows and hover fills |
| `secondary` light / **main** / dark | `#14B8A6` / **`#0F766E`** / `#115E59` | Teal accent: selected tabs, progress, highlights. Use sparingly |
| `brandGradient` | `linear-gradient(135deg, #1E3A5F 0%, #2F5F99 55%, #0F766E 100%)` | Login hero panel and the sidebar logo mark **only** |
| `background.default` / `paper` | `#F6F8FB` / `#FFFFFF` | Page / surfaces |
| `divider` | `#E5E7EB` | Borders, table lines |
| `text.primary` / `secondary` / `disabled` | `#111827` / `#4B5563` / `#9CA3AF` | Body / helper / disabled |
| `success` / `warning` / `error` / `info` (main) | `#15803D` / `#B45309` / `#B91C1C` / `#1D4ED8` | Solid buttons and icons only; status pills use the soft pairs in §7.4 |

**Typography.** Inter Variable. Numbers in tables, IDs and credit hours use `fontVariantNumeric: 'tabular-nums'`.

| Variant | Size / line height / weight | Use |
|---|---|---|
| `h4` | 28 / 36 / 700, letter-spacing −0.02em | Login headline, dashboard greeting |
| `h5` | 22 / 30 / 600, −0.01em | Page titles (`PageLayout`) |
| `h6` | 18 / 26 / 600 | Card and section titles |
| `subtitle2` | 13 / 20 / 600, uppercase, +0.06em | Overlines, table group headers |
| `body1` / `body2` | 15 / 24 / 400 · 14 / 20 / 400 | Body text / tables and forms |
| `caption` | 12 / 16 / 500 | Meta info, timestamps |

**Shape, depth and spacing**

| Token | Value |
|---|---|
| Radius | `8` for inputs/buttons · `12` for cards/dialogs · `999` for chips/avatars |
| Shadows | `xs 0 1px 2px rgba(16,24,40,.05)` · `sm 0 1px 3px rgba(16,24,40,.08), 0 1px 2px rgba(16,24,40,.04)` · `md 0 6px 16px -4px rgba(16,24,40,.10)` · `lg 0 16px 40px -8px rgba(16,24,40,.18)` |
| Cards | `elevation={0}`, 1px `divider` border + shadow `xs`; interactive cards lift to `md` on hover |
| Focus ring | `0 0 0 3px rgba(47,95,153,.35)` on every focusable element. Never remove outlines |
| Spacing | 8px grid via `sx={{ p: 2, mb: 3 }}`. Page padding `3`, card padding `2.5`, gap between cards `2` |
| Buttons | `textTransform: 'none'`, `disableElevation`, weight 600, height 40 (medium) / 32 (small) |

Light mode only. **Never hard-code colours, fonts, shadows or pixel sizes in a component.** Use `theme.palette.*`, typography variants, `theme.shadows`/tokens and spacing units.

### 7.2 Layout and shared components (built once, used everywhere)

| Component | Rule |
|---|---|
| `AppShell` | Left sidebar (240px, role-based items from `navigation.js`) and top bar (app name, 🔔 notification bell with unread count, user menu → *My profile*, *Log out*). Every logged-in page renders inside it. |
| `PageLayout` | Every page: **title** (`h5`) + **breadcrumbs** + optional **Back** button + **actions** on the right. Content max-width 1280px. |
| `DataTable` + `FilterBar` | Every list: search box first, then filters, then **Clear filters**. 20 rows per page, sortable columns, clickable rows open details (Reqs 9, 53). |
| `DetailsCard` | Label/value grid for details pages (profile, course, offering). |
| `FormDialog` | Short create/edit forms in a dialog; long forms on their own page. |
| `ConfirmDialog` | **Required** before any destructive or irreversible action: delete, deactivate, remove advisor, unpublish, process, reopen. |
| `StatusChip` | The only way to display any status (see 7.4). |
| `WeeklySchedule` | Sat–Thu × 5 day slots grid. Lecture / tutorial / lab use different tints of primary. Empty days are labelled **Day off** (Req 31). Has a print/download button (Req 49). |
| `EmptyState`, `LoadingState`, `ErrorState` | Every page shows one of these instead of a blank area. `LoadingState` uses MUI `Skeleton` shaped like the real content (table rows, cards); spinners are only for buttons. |
| `AuthLayout` | Split screen for login / forgot / reset password: left = brand panel (`brandGradient`, slowly drifting soft shapes, a floating mini week-grid illustration, app name + one-line tagline); right = centred form card. Below 900px the brand panel collapses into a header strip. |
| `StatCard` | Icon + label + big number (`AnimatedNumber`) + optional trend/sub-label. Used on dashboards and profile (credit hours, wallet balance, pending items). |

**What makes it feel premium** (every shared component does these; features get them for free):
- Tables: sticky header, 52px rows, row hover `primary.50`, selected row with a 3px `primary.main` left bar, zebra striping **off**, and a sticky toolbar with a result count ("24 students").
- Inputs: outlined, label always visible, helper text reserves its line so the form never jumps when an error appears.
- Empty states: a small line icon, one sentence of what's missing, and the action that fixes it ("No offerings yet · **Add offering**").
- Consistent iconography: `@mui/icons-material` **Rounded** variants only (e.g. `EventNoteRounded`), 20px in tables and buttons, 24px in navigation.

### 7.3 UX rules (these map directly to the graded UX criteria)

1. **Reversible navigation:** never rely on the browser back button. Every non-top-level page has breadcrumbs and a Back button. *(Graded: 1 mark lost per non-reversible page.)*
2. **Feedback:** every button that calls the API shows a spinner and is disabled while loading. Every result shows a toast: success auto-hides after 3s, errors stay until closed.
3. **Design for errors:** validate forms inline (red helper text under the field) before submitting, and show the server's `errors[]` next to the matching fields. Error messages say what to do ("Advising deadline passed on 5 Oct. Contact the coordinator.") instead of "Error 409".
4. **Consistency:** the primary action sits top-right of the page header. In dialogs, **Cancel** is on the left and the primary action on the right. The same action gets the same wording everywhere.
5. **Wording:** use the requirement terms exactly: *Course Offering, Advisor, Coordinator, Ready for Student Review, Advising Student, Normal Student*. Buttons are sentence case verbs: *Add course*, *Save draft*, *Mark as read*.
6. **Formats:** dates `12 Oct 2026` · times `08:15` (24h) · date-time `12 Oct 2026, 14:30` · money `EGP 1,000` · student ID `64-12345`.
7. **Access:** only show nav items and buttons the role can use, **and** also block them on the server.
8. Desktop first (≥ 1280px wide), and nothing may break at 1024px.

### 7.4 Status colours (`StatusChip` mapping, same everywhere)

`StatusChip` is a **soft pill**: tinted background, dark text of the same hue, and a 6px dot before the label. Colour is never the only signal; the label is always there.

| Tone | Background / text | Statuses |
|---|---|---|
| Neutral | `#F3F4F6` / `#374151` | Not Started, Draft, Withdrawn, Expired, Cancelled, Unpublished |
| Info | `#DBEAFE` / `#1E40AF` | Ready for Student Review, Swap Request Open, Open |
| Warning | `#FEF3C7` / `#92400E` | Pending, Change Request Pending, Pending Approval, Awaiting Payment Choice, Deferred to Next Installment |
| Success | `#DCFCE7` / `#166534` | Schedule Assigned, Ready to Process, Processed, Swap Completed, Completed, Approved, Accepted, Paid, Published, Active, Good Standing |
| Error | `#FEE2E2` / `#991B1B` | Rejected, Failed, Inactive, Probation |
| Special | `#EDE9FE` / `#5B21B6` | Reopened, Refunded |

Weekly schedule blocks use the same idea: Lecture = primary soft (`#D6E2F0` / `#162B47`), Tutorial = teal soft (`#CCFBF1` / `#115E59`), Lab = special soft (`#EDE9FE` / `#5B21B6`), each with a 3px left border in the strong colour.

### 7.5 Motion design system

Motion explains what happened: where something came from, what changed, what's clickable. It is **fast, subtle and never in the way**. All motion comes from `client/src/motion/`; features never write their own `transition` numbers.

**Tokens (`motion/tokens.js`)**

```js
export const duration = { fast: 0.15, base: 0.22, slow: 0.32, hero: 0.6 };        // seconds
export const ease = {
  standard: [0.2, 0, 0, 1],   // most UI: quick start, soft landing
  exit: [0.4, 0, 1, 1],       // leaving the screen
};
export const spring = {
  snappy: { type: 'spring', stiffness: 520, damping: 38 },   // indicators, toggles, badges (no visible bounce)
  soft: { type: 'spring', stiffness: 260, damping: 30 },     // cards, larger surfaces
};
```

The MUI theme uses the same numbers (`transitions.duration.shorter = 150`, `standard = 220`, `easing.easeOut = 'cubic-bezier(0.2, 0, 0, 1)'`), so MUI's own menus, dialogs and tooltips feel identical to our motion.

**Primitives (use these, not raw `motion.div` in features)**

| Primitive | What it does |
|---|---|
| `<MotionProvider>` | Wraps the app in `<MotionConfig reducedMotion="user">`. Users with *reduce motion* enabled get instant changes |
| `<PageTransition>` | Route change: content fades in and rises 8px (`base`); old page fades out (`fast`). Wired once in `AppShell` with `AnimatePresence mode="wait"` keyed on the path |
| `<Stagger>` + `<StaggerItem>` | Children fade-up one after another (0.04s apart, first 12 items only). For card grids and first table load |
| `<FadeIn>` / `<ScaleIn>` | Single element entrance (`base`) |
| `<AnimatedNumber value>` | Counts up to a number on mount / change (`slow`). For `StatCard`, credit hours, wallet balance |
| `<HoverLift>` | Interactive cards: `y: -2` + shadow `md` on hover, `scale: 0.98` on press (`snappy`) |
| `shake` variant | Horizontal shake (x: 0 → −8 → 8 → −4 → 4 → 0, 0.35s) for a rejected form: wrong password, invalid OTP |

**Signature moments (where the "wow" lives)**

1. **Login:** the brand panel's soft shapes drift slowly (CSS, 20–30s loops), the mini week-grid's blocks settle in one by one, and the form card fades up. Wrong password → the card shakes and the error slides in under the field. Success → the button shows a check, then a page transition into the app.
2. **App shell:** the active-nav pill **slides** between items (`layoutId="nav-pill"`, `snappy`). The notification badge pops when the count rises, and the bell wiggles once. Tabs share a sliding underline the same way.
3. **Weekly schedule:** day columns stagger in, course blocks scale in from 0.96, hovering a block lifts it and shows room/instructor, and switching week/list view crossfades.
4. **Status changes:** when an action changes a status, the `StatusChip` crossfades to the new colour and a success toast confirms it.
5. **Dashboards and profile:** `StatCard` numbers count up; cards stagger in on first load.

**Rules**
- Animate only `transform` and `opacity` (plus colour for chips). Never animate width/height/top/left.
- UI motion ≤ 320ms. Only the login hero may use `hero` (0.6s).
- Motion never delays data or blocks a click. Nothing waits for an animation to finish.
- No per-row animation on tables with more than 12 rows, or when filtering/sorting (animate the first load only).
- The only infinite animations allowed: loading skeleton shimmer, the login background, and a subtle float on empty-state icons.
- Always respect *reduce motion* (handled by `MotionProvider`; don't bypass it).

---

## 8. Git & GitHub workflow

These are the course's rules plus ours. The course explicitly says: **use regular merge PRs, don't rebase, never force push.**

### 8.1 Branches

- **`main` must always run.** Nobody pushes to `main` directly; everything arrives through a Pull Request. *(Scrum Master: enable branch protection: require a PR, 1 approval, block force pushes and deletion.)*
- **`REPORTS`** holds the weekly reports and belongs to the Scrum Master only. **Never merge it into `main`, never delete it.**
- **One branch per feature, not per person:**

  | Prefix | Use | Example |
  |---|---|---|
  | `feature/` | new requirement(s) | `feature/req-18-21-course-catalogue` |
  | `fix/` | bug fix | `fix/login-inactive-user` |
  | `chore/` | setup, config, deps | `chore/eslint-prettier` |
  | `docs/` | docs / README | `docs/readme-api-section` |

  Lowercase, kebab-case, include the requirement numbers.

### 8.2 Daily flow

```bash
git switch main
git pull origin main                          # always start from the latest main
git switch -c feature/req-18-course-create    # lowercase -c ONLY, never -C

# ...work, then check what changed:
git status
git diff

git add server/src/models/Course.js server/src/services/course.service.js   # add specific files
git commit -m "feat(courses): add create course endpoint (REQ-18)"
git push -u origin feature/req-18-course-create
# → open a Pull Request on GitHub: base = main
```

Bring new `main` changes into your branch by **merging, not rebasing**:

```bash
git switch main
git pull origin main
git switch feature/req-18-course-create
git merge main          # fix any conflicts, test, commit, push
```

> Windows PowerShell 5 doesn't support `&&`. Run the commands one per line as shown.

### 8.3 Commits

- Format: `type(scope): short imperative summary (REQ-n)`
  Types: `feat`, `fix`, `refactor`, `docs`, `test`, `chore`, `style`. Example: `fix(auth): block login for deactivated accounts (REQ-1)`
- **Meaningful commits:** one logical change per commit, ≥ 3 per member per sprint. The course says these do **not** count: one-line changes, adding or removing a comma or semicolon, copy-pasting a page. Don't pad your count, and don't dump a whole feature into one giant commit either.
- **Commit under your own GitHub account.** Your contribution is graded from GitHub history.

### 8.4 Pull Requests

- Title uses the commit format. Description has four parts: **What** · **Requirements (REQ-n)** · **How to test** (steps + seeded login to use) · **Screenshots** (for UI).
- Keep PRs small (ideally under ~400 changed lines). One feature per PR.
- **At least 1 approval from a teammate who isn't the author.** The author merges after approval.
- Merge using **"Create a merge commit"**. Do **not** use *Squash and merge* or *Rebase and merge*, because both replace the commit hashes our weekly reports cite and hide individual contributions.
- Resolve conflicts on your branch (merge `main` in), re-test, then push. If a conflict touches someone else's code, **ask them** instead of picking a side blindly.
- **Never commit:** `.env`, `node_modules/`, `dist/`, database dumps, personal files.

**Reviewer checklist:** runs locally ✅ · follows this file ✅ · server-side role/ownership checks ✅ · validation + clear error messages ✅ · uses shared UI components and theme ✅ · `// REQ-n` tags ✅ · no secrets, no stray `console.log` ✅ · didn't break other pages ✅

---

## 9. Definition of Done (per requirement)

A requirement is **Done** only when all of these are true:

1. API endpoint(s) exist, with validation, role checks and ownership checks.
2. A front-end screen/action calls the **real API** (no mock data) and uses the shared components.
3. The change is **saved in MongoDB** and still shows after a page reload.
4. It works with the **seed data** (update the seed if the requirement needs new data).
5. Error cases are handled with a visible message: wrong role, invalid input, not found, deadline passed.
6. The Postman request is added to `docs/postman/` (the README needs ≥ 5 tests and ≥ 5 routes).
7. The PR is approved and merged into `main`, and `main` still runs.
8. The ticket is moved to Done on the board, and the feature/route is noted for the README.

---

## 10. Sprint 1 plan: 46 requirements, 121 marks, 12 days

### 10.1 Balanced split

Each person owns one vertical slice (model(s) + API + React pages + seed data) and finishes it end to end. Slices are balanced by **effort points** (1 = an hour or two, 5 = two days), not by marks: the grade is shared, but the workload must be fair. Every slice lands at **13–15 points**, and every person has real work on day 1 without waiting for anyone.

| # | Slice | Requirements | Effort | Marks | Owns | Day-1 task (no blockers) |
|---|---|---|---|---|---|---|
| 1 | **Platform & sign-in**: server foundation, login, logout | 1, 3 | 14 | 10 | Server skeleton, `User` model, all §6.3 model files, auth middleware, seed runner + admin/coordinator seed | Server foundation PR |
| 2 | **Account recovery & student self-service**: OTP reset, notifications, preferences, wallet | 2, 5, 57, 58, 89 | 14 | 16 | `utils/email.js`, `Notification`, `SchedulingPreference`, `WalletTransaction` | Email util + OTP/email HTML templates; notification & wallet seed |
| 3 | **Student directory & workflow** (Coordinator/Admin) | 6, 7, 8, 9, 10 | 13 | 18 | `services/workflow.service.js`, student seed | Seed 10 advising + ≥10 normal students (§11); list/filter query builder |
| 4 | **Advisor workspace**: manage advisors + advisor's student list | 11, 12, 13, 14, 50, 51, 52, 53 | 13 | 16 | `advisorProfile` logic, advisor seed | Seed 5 advisors + assignments; add/remove email templates |
| 5 | **Terms & course catalogue** + CSV import | 16, 17, 18, 19, 20, 21, 128 | 15 | 14 | `AcademicTerm`, `Course`, CSV import service | Turn the curriculum tab into `courses.csv` + CSV validator; the seed reuses the import |
| 6 | **Course offerings & slots** | 22, 23, 25, 26 | 14 | 8 | `CourseOffering`, `Slot` | Seed Winter 2026/2027 offerings + slots using the real day-slot times |
| 7 | **Publishing & standard schedule groups** | 27, 28, 29, 30 | 13 | 8 | `ScheduleTemplate`, `StudentSchedule` | Seed templates (≥ 2 groups with identical course sets per major/semester); group-assignment logic |
| 8 | **Student schedule views** | 31, 32, 33, 34, 49 | 13 | 13 | `WeeklySchedule` component, schedule read APIs | Build `WeeklySchedule` from mock data; exact course-set matching for Req 34 |
| 9 | **Design system, app shell & profile** | 4, 15 | 14 | 7 | `client/` foundation: theme, motion, `AppShell`, `AuthLayout`, shared components | Client foundation PR |
| 10 | **Academic history & transcript** | 54, 55, 56, 61 | 14 | 11 | `CourseResult`, result seed | Seed course results (passed/failed/unattended/in-progress); remaining-courses calculation |

> **Scrum Master:** give slice 9 to the teammate with the strongest front-end eye. It sets the look of the whole app and is what the Sprint 2 UI/UX marks depend on.

### 10.2 Why this split works

- **Two foundations in parallel, not one bottleneck.** Person 1 builds `server/` while Person 9 builds `client/`. They touch different folders, so there are no conflicts, and both are ready by Wed 30 Sep.
- **The dependency chain is cut.** All model files ship in Person 1's foundation PR, and each owner seeds their data first, so every slice builds against seed data instead of waiting for someone else's screens.
- **Same feature, same person.** Coordinator and advisor student lists are nearly identical (Reqs 6–9 vs 50–53), so they share one `students` API: Person 3 builds it, Person 4 adds the advisor scope. The profile page (Req 4) and "view my advisor" (Req 15) sit with the design-system owner because the profile is the showcase page for `DetailsCard` and `StatCard`.
- **Related rules stay together.** Unpublishing (Req 27) is blocked when it would break a schedule, so it lives with the person who owns schedules.

### 10.3 Timeline

| When | Milestone |
|---|---|
| **Tue 29 Sep** | Day 1. P1 opens the server-foundation PR, P9 opens the client-foundation PR, everyone else does their day-1 task on their own branch. Everyone sets up Node + their own Atlas database |
| **Wed 30 Sep** | Both foundations merged. P9's shared components (`DataTable`, `FilterBar`, `StatusChip`, `ConfirmDialog`, motion primitives) follow by Thu |
| Thu 1 Oct | Weekly report 1. P1's login/logout merged. Everyone building their slice's **API first** |
| **Sat 3 Oct** | Checkpoint: every slice's API merged and tested in Postman |
| Sun 4 – Tue 6 Oct | Front-end pages for every slice. Tue 6 = complaints deadline, so the Scrum Master checks progress daily |
| **Wed 7 Oct, 23:59** | **Code freeze**: every Sprint 1 PR merged |
| Thu 8 Oct | Weekly report 2. **Cross-testing**: each person tests their buddy's slice on a fresh clone + fresh seed and files bugs |
| Fri 9 Oct | Fixes only. Final seed check, README notes (features, routes) |
| Sat 10 Oct | Buffer. Nothing merges after 20:00. Deadline 23:59 |

**Buddies** (review each other's PRs and cross-test each other's slices): 1 ↔ 2 · 3 ↔ 4 · 5 ↔ 6 · 7 ↔ 8 · 9 ↔ 10. Shared-file PRs are also reviewed by the Scrum Master.

### 10.4 Rules for the plan

- After the foundation PR, each slice owner owns their model files (validation, indexes, virtuals). Changes to someone else's model go through that owner.
- Upstream owners push **seed data for their model first** (`server/src/seed/data/<model>.js`), then build their screens.
- Blocked for more than half a day? Say so in the team chat immediately. Don't wait for the next meeting.
- **If we must slip (max 5 requirements):** never slip Reqs 1–5 or 31 (5 marks each) or 6–9 (4 marks each). Slip 2-mark items with the fewest dependents.
- "Depends on" numbers after Req 24 in the sheet look shifted by one (see §12).

---

## 11. Seed data (the evaluation database)

`npm run seed` **wipes and rebuilds** your database so everyone and the evaluation laptop have identical data. It must be idempotent: running it twice gives the same result.

It must contain at least what the sheet's *Evaluation DB* tab requires, plus what our demos need:

- 1 Administrator, 1 Coordinator, 5 Advisors (some already in the advising system)
- **10 Advising Students**: student ID, full name, GPA, faculty MET, major CS/DMET, a mix of *Probation* and *Good Standing*, semesters 3–10, active and inactive, assigned advisors, `CourseResult` history including failed and unattended courses
- **≥ 10 Normal Students** across at least 2 schedule groups **with identical course sets**, so swap eligibility (Req 34) can be demoed
- **All CS and DMET courses** from the *MET and DMET Curriculum* tab + **10 electives** + English and German courses
- The current term (**Winter 2026/2027**) with published offerings, slots and schedule templates
- Notifications and wallet transactions for at least one student

All seeded accounts share the demo password from `SEED_PASSWORD` in `.env`. List the demo logins per role in the README. Each developer uses **their own database** (their own `MONGO_URI`) for day-to-day work, so we never overwrite each other's data.

**`server/.env.example`**

```dotenv
PORT=5000
MONGO_URI=
JWT_SECRET=
CLIENT_URL=http://localhost:5173
SEED_PASSWORD=
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
EMAIL_FROM=
EMAIL_OVERRIDE_TO=
```

**Running the project (once the foundation is merged)**

```bash
git clone https://github.com/Advanced-Computer-Lab-2026/SHAYLISOMA.git
cd SHAYLISOMA
npm install                      # installs root, server and client (npm workspaces)
# copy server/.env.example to server/.env and fill it in (ask the team for shared values)
npm run seed
npm run dev                      # server on :5000, client on :5173
```

---

## 12. Known quirks in the requirements sheet

| Where | Issue | What we do |
|---|---|---|
| Req 13 "Depends on" | Shows `2026-11-12` because Excel turned "11, 12" into a date | Treat it as depending on Reqs 11 and 12 |
| "Depends on" after Req 24 | Many look shifted by one (e.g. Req 44 search depends on "42", but the list is Req 43) | Use common sense; ask the PM if it's blocking |
| Req 50/51 student ID | Format says `XX-XXXX` but the example is `64-12345` | Accept `^\d{2}-\d{4,5}$` |
| Curriculum, DMET 502 (5th sem) | Total hours shows 0; it shows 6 elsewhere | Use 6 |
| Req 59 GPA | "Probation is GPA 3.70 or above" | Correct on the GUC scale (lower is better) |
| Course PDF, Report 2 | Dated "8th September" | It's 8 October |

When anything in the requirements is ambiguous, write the question down and the Scrum Master asks the Product Manager. Don't guess in code.
