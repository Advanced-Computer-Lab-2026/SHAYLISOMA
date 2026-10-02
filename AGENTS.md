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
2. **Use the versions we actually run:** Express 5, Mongoose 9, React 19, MUI 9, React Router 7, Zod 4, `motion` (not `framer-motion`). Much online code is for older versions. In particular: no `asyncHandler`, no MUI system props (use `sx`), `returnDocument: 'after'` instead of `new: true`, and `slotProps` instead of `InputProps`/`inputProps`.
3. **No new dependencies.** Use only the packages listed in §3. If something really needs a new package, say so and tell the student to get team approval first.
4. **Use the data dictionary (§6) exactly**: same model names, field names and enum values. If a task needs a new model, field or enum value, write `⚠️ NEW FIELD — needs team agreement`, explain why, and let the student decide. Don't add it silently.
5. **Stay in scope.** Change only the files needed for the requirement being worked on. Shared files (§5.4) need a separate small PR, so flag the change instead of making it.
6. **You can't see the repo? Ask.** If you're a web chatbot, ask the student to paste the relevant existing files (model, route, page) instead of guessing what they contain.
7. **Business rules come from the requirements sheet.** Cite the requirement number (e.g. "Req 25") when you implement a rule. If a rule is unclear, say so and suggest asking our Product Manager (TA). Don't invent behaviour.
8. **Git safety.** Never run or suggest any of these:
   `git push --force` / `-f` · `git push origin main` · `git switch -C` / `git checkout -B` · `git reset --hard` on a pushed branch · `git rebase` on a pushed branch · `git clean -fd` · deleting someone else's branch · committing `.env`.
   Explain what each git command does before the student runs it. If the student is confused about repo state, ask for their `git status` output first.
9. **Explain the code you write.** End each answer with a short explanation the student could give a TA during an evaluation.
10. **Security basics, always:** hash passwords with `bcryptjs`, never return `passwordHash` or OTP fields, validate every request body, enforce roles **on the server** (hiding a button is not access control), and never log secrets.
11. **Tag requirement numbers in code.** Put a `// REQ-18` comment above the route and the page/component that implements Req 18, so anyone can find a requirement quickly during evaluation.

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
| Fonts | `@fontsource-variable/geist` + `@fontsource-variable/geist-mono` (bundled locally, so they work on the evaluation laptop even without internet) |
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
│       ├── utils/            ← AppError.js, query.js (search/paginate), token.js, email.js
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
// Express 5 catches errors thrown in async handlers by itself: no try/catch, no asyncHandler.
export async function createCourse(req, res) {
  const course = await courseService.createCourse(req.body);
  res.status(201).json({ data: course, message: 'Course created' });
}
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
- List endpoints take query params: `?search=&major=CS&page=1&limit=20&sort=-updatedAt`. Default `limit` is 20. Use the helpers in `utils/query.js`: `searchFilter(search, ['fullName', 'email'])` and `paginate(Model, filter, { query, sortable })`, which returns `{ data, meta }` ready for `res.json()`.
- Validated input: `req.body` (replaced with the parsed data) and `req.valid.query` / `req.valid.params`. **Express 5 makes `req.query` read-only**, so never assign to it.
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
  { returnDocument: 'after' }, // Mongoose 9: `new: true` is deprecated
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
- Show enum values through `constants/labels.js` (`labelFor('READY_FOR_STUDENT_REVIEW')` → "Ready for Student Review"; `optionsFor(MAJORS)` for selects). Never hard-code display strings for statuses.
- Toasts: `const toast = useToast(); toast.success('Course created'); toast.error(error);`. Show server field errors under inputs with `error.fieldErrors` (an `ApiError` from `http.js`).
- **MUI 9 has no "system props".** Styling props like `color="text.secondary"`, `mt={2}`, `alignItems="center"` on `Typography`, `Stack` or `Box` are **silently ignored or leak into the HTML**. Always use `sx`: `<Typography variant="body2" sx={{ color: 'text.secondary', mt: 1 }}>`. Component props (`variant`, `direction`, `spacing`, `noWrap`) are fine.
- Import icons by path (`import AddRounded from '@mui/icons-material/AddRounded'`), never from the package root, or the dev server gets slow.
- Look at `/design-system` (dev only, in the sidebar) before building a page. It shows every shared component with working code in `features/system/pages/DesignSystemPage.jsx`.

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

UI/UX is graded in Sprint 2 on **consistency, professional look, feedback, reversible navigation, and design for errors**. We get those marks for free if everyone uses the same shared pieces from day one. Open **`/design-system`** (dev builds, in the sidebar) to see every piece live, with its code in `client/src/features/system/pages/DesignSystemPage.jsx`. The full style guide and an interactive prototype of every screen live in the **Advisa project in Claude Design** (ask Adam for access).

**Design direction: "Liquid Glass".** Calm, glassy and quick to work through, with a light touch of colour:
- **Every surface is glass** over a softly drifting colour field (blue, violet, teal and peach blobs). Cards are frosted white; drawers, dialogs and ⌘K are denser "sheets".
- **Ink and greys carry the interface.** Primary buttons are ink-black pills.
- **Blue is the only action colour** (focus, links, unread, the current step). The **blue → violet gradient** marks progress only: bars, completed steps, the avatar ring.
- **Colour means something.** Status tones show state; subject tints are for timetable blocks only. Never colour for decoration.
- **One job per screen.** Lead with what the user must do next (the home "hero"); everything else waits a click.

### 7.1 Design tokens (`client/src/theme/`: `tokens.js` holds the values, `theme.js` builds the MUI theme)

| Token | Value | Use |
|---|---|---|
| Ink (`primary.main`, `palette.ink[900]`) | `#1D1D1F` | Text, primary buttons |
| Greys (`grey.50`…`grey.900`) | `#F5F5F7` → `#1D1D1F` | Hover fills, muted UI |
| Text | `#1D1D1F` / `#6E6E73` (secondary) / `#86868B` (labels, meta) / `#A1A1A6` (disabled) | Body / helper / captions |
| Blue (`accent.500`, `secondary.main`) | `#0A84FF`; text `#0A6FD8` / `#0058B8`; links `#0066CC` | Actions, focus ring, unread dot, active nav, current step |
| Progress (`liveGradient`, `gradient.progress`) | `#0A84FF → #7D5CF6` | Bars, pipelines, done steps, avatar ring. Never decoration |
| Page | `#ECEEF6` + 4 fixed radial washes (`gradient.page`) | `body` background; `GlassBackdrop` drifts blobs on top |
| Divider | `rgba(0,0,0,.05–.06)` | Row separators |
| Status | success `#1F7A3A` (solid `#28A745`) · error `#D70015` (border `#FF453A`) · warning `#A54D00` | Text and solids; pills use the tones in §7.4 |

**Glass recipes** (`glass.*` in `tokens.js`; MUI `Card`, `Paper`, `Dialog`, `Menu` and `Drawer` already use them):

| Recipe | Where | Look |
|---|---|---|
| `glass.card` | Cards, the side rail, page sections | white 52% → 14% → 30%, `blur(22px) saturate(240%)`, bright rim, radius 24 (rail 22, profile hero 28) |
| `glass.pill` | Search, filter selects, small floating controls | whiter, `blur(24px)`, radius 999 |
| `glass.tile` | A tile **inside** a card | `rgba(255,255,255,.55)`, no blur, radius 14–18 |
| `glass.sheet` | Drawers, ⌘K, dialogs, menus | `rgba(255,255,255,.76)`, `blur(40px)`, deep shadow, radius 20–24 |

Never nest more than **two** glass levels (a tile inside a card is fine; a card inside a card is not).

**Type**: **Geist** for everything, **Geist Mono** for IDs, emails, times and money. Weights 400 / 500 / 600 only. Both are bundled via `@fontsource-variable`, so they work offline on the evaluation laptop.

| Variant | Use |
|---|---|
| `h1` 44 | Display (design system) |
| `h3` 28 | Home hero titles |
| `h4` 26 | Page titles (`PageLayout`) |
| `h5` 20 · `h6` 15 | Drawer / dialog titles · card titles |
| `body1` 14 · `body2` 13 | Body · small body |
| `overline` 12/500 grey, sentence case | Labels and eyebrows ("Wallet balance", "Schedule status") |
| `mono` 12 | `<Typography variant="mono">49-8812 · 08:15 · EGP 1,500</Typography>` |

**Shape**: radius `999` buttons/chips/pills · `24` cards · `14` tiles/rows · `12` inputs · `10` nav items · `9` timetable blocks. Spacing on a 4-pt grid (4 · 8 · 12 · 16 · 20 · 24 · 32); shell padding 16, card gap 16, card padding 20–28. Focus ring `0 0 0 4px rgba(10,132,255,.15)` on everything focusable; never remove it.

**Never hard-code colours, fonts, shadows or radii in a component.** Use theme paths (`'grey.50'`, `'accent.600'`, `'primary.main'`), typography variants, or the exports in `tokens.js` (`glass`, `tones`, `subjectFor()`). And remember **MUI 9 has no system props**: always `sx` (§5.3).

### 7.2 Layout and shared components (built once, used everywhere)

| Component | Rule |
|---|---|
| `AppShell` | Drifting `GlassBackdrop` + a 220px **glass side rail** (brand, one row per page the role can open, the active row's white pill slides between rows, live unread badge on Notifications, the user at the bottom opening *My profile*, then *Log out*). On phones the rail is a drawer. ⌘K works everywhere. |
| `CommandPalette` | **Ctrl/⌘ + K**: a glass sheet that jumps to any page the role can open; coordinators and admins also find students (opens their drawer). |
| `PageLayout` | Every page: small breadcrumbs + round **Back** button + `h4` title, then actions and the **search pill** on the right; `subtitle` below; `maxWidth` narrows text-heavy pages (760 lists, 860 wallet). |
| `AuthLayout` | Login / forgot / reset: logo, optional headline, a glass card, `below` (demo accounts) and an optional `aside` (login's live week preview). Fits a laptop at 100% zoom. |
| Inputs | Labels sit **above** every input (theme default). Helper/error text under the field. Inputs are 42px, radius 12. |
| `DataTable` + `FilterBar` | Every list. `FilterBar`: search pill first ("/" focuses it), a filter with `segmented: true` becomes an All / A / B control, the rest are pill selects, then **Clear**; the result count sits underneath. `DataTable`: glass card, sentence-case grey headers, white hover, `selectedId` = blue wash. Put secondary info on a second line in the cell, not in its own column. |
| Side drawer | Opening a record from a list: a glass sheet sliding in from the right (see `features/students/components/StudentDrawer.jsx`): ↑/↓ steps through records, Esc closes, link to the full page for deep links. |
| `DetailsCard` | Label / value rows for details pages. |
| `StatCard` | Label + icon tile + big counting number. |
| `StatusChip` | The only way to display any status (§7.4). |
| `JourneyStepper` (`features/home/components`) | A single record's journey: done = gradient dot, current = blue ring + pulse, todo = grey ring; the track grows to the current step. |
| `Pipeline` (`features/home/components`) | A group's distribution: segmented bar that grows in by stage + one count tile per stage. |
| `WeekTimetable` | Sat–Thu × 5 slots; blocks tinted by subject (`subjectFor(code)`), prefix over number in mono, Lec / Tut / Lab. |
| `ConfirmDialog` / `FormDialog` | Required before destructive actions / short create-edit forms. Glass sheets. |
| `EmptyState` · `LoadingState` · `ErrorState` | Every page shows one of these instead of a blank area. Skeletons, never a lone spinner. |
| `BrandMark` | The logo: ink tile with a 2×2 grid. `animated` pops it in; `pulse` (a number) lights cell `pulse % 4` per keystroke; `state="busy"` turns it 45°, `"done"` 90° with every cell lit. |
| `UserAvatar` | Initials disc; `ring` adds the rotating blue → violet → teal ring (profile hero). |

### 7.3 UX rules (these map directly to the graded UX criteria)

1. **Reversible navigation:** never rely on the browser back button. Every non-top-level page has breadcrumbs and a Back button. *(Graded: 1 mark lost per non-reversible page.)*
2. **Feedback:** every button that calls the API shows a spinner and is disabled while loading. Every result shows a toast: success auto-hides after 3s, errors stay until closed.
3. **Design for errors:** validate forms inline (red helper text under the field) before submitting, and show the server's `errors[]` next to the matching fields. Error messages say what to do ("Advising deadline passed on 5 Oct. Contact the coordinator.") instead of "Error 409". Rejected forms shake.
4. **Consistency:** one ink primary action per page (or per card), top-right of the page header. In dialogs, **Cancel** is on the left and the primary action on the right. The same action gets the same wording everywhere.
5. **Wording:** use the requirement terms exactly: *Course Offering, Advisor, Coordinator, Ready for Student Review, Advising Student, Normal Student*. Buttons are sentence case verbs: *Add course*, *Save draft*, *Mark as read*.
6. **Formats:** dates `12 Oct 2026` · times `08:15` (24h) · date-time `12 Oct 2026, 14:30` (compact: `12 Oct, 14:30`) · money `EGP 1,000` · student ID `64-12345`. IDs, emails, times and money in **mono**.
7. **Keyboard first:** ⌘K jumps anywhere, `/` focuses the list search, ↑/↓ steps through records in a drawer, Esc closes.
8. **Access:** only show nav items and buttons the role can use, **and** also block them on the server. Never show a button that leads nowhere.
9. **Real data only:** no mock numbers in the app. When the data doesn't exist yet, show a designed empty state that says when it will appear.
10. Desktop first (≥ 1280px wide), nothing may break at 1024px, and the student pages must work on a phone.

### 7.4 Status colours (`StatusChip` mapping in `theme/statusTones.js`, same everywhere)

`StatusChip` is a **soft pill** (12/500): tinted background with dark text of the same hue. The label is always shown; colour is never the only signal. The colour **crossfades** when a status changes.

| Tone | bg / text | Statuses |
|---|---|---|
| Gray | `rgba(118,118,128,.13)` / `#4A4A50` | Not Started, Draft, Swap Withdrawn, Withdrawn, Expired, Cancelled, Unpublished |
| Blue | `rgba(10,132,255,.12)` / `#0058B8` | Ready for Student Review, Ready to Process, Deferred to Next Installment, Open, In Progress, Refunded |
| Orange | `rgba(255,149,0,.15)` / `#A54D00` | Change Request Pending, Pending Approval, Awaiting Payment Choice, Swap Request Open, Pending |
| Green | `rgba(52,199,89,.14)` / `#1F7A3A` | Processed, Schedule Assigned, Swap Completed, Good Standing, Active, Completed, Approved, Accepted, Paid, Passed, Published |
| Red | `rgba(255,59,48,.12)` / `#C4140B` | Reopened, Swap Expired, Probation, Rejected, Failed, Unattended, Inactive |

Pipeline stage colours (home): Not started `rgba(118,118,128,.45)` · In review `#0A84FF` · Approval & payment `#FF9F0A` · Needs rework `#FF453A` · Done `#30D158`.

Subject tints (timetable blocks only, bg / text / solid): CSEN `rgba(10,132,255,.16)` / `#0050A8` / `#0A84FF` · DMET `rgba(150,90,250,.17)` / `#5B2FB8` / `#8E5CF7` · MATH `rgba(20,190,170,.18)` / `#0B6E62` / `#14B8A6` · other `rgba(255,149,0,.16)` / `#9A4A00`. Use `subjectFor(code)`.

### 7.5 Motion design system

Motion **confirms**: it shows arrival, progress and success. Keep it under 900ms and never block input. All motion comes from `client/src/motion/` and the shared components; features never write their own `transition` numbers.

| Name | What | Timing | Use |
|---|---|---|---|
| rise | fade up 6px | 350–500ms, `ease.standard` | Rows, list items (`<Stagger>`, `<FadeIn>`) |
| word | fade up 18px out of an 8px blur | 800ms, `ease.standard` | Cards and headlines (`<FadeIn variant="word">`, `<RevealText>`) |
| pop | scale .4 → 1.15 → 1 | 500–700ms, `ease.overshoot` | Avatars, tiles, timetable blocks (`<FadeIn variant="pop">`) |
| grow | scaleX 0 → 1 from the left | 900–1200ms, `ease.grow` | Progress bars, pipelines, steppers |
| pulse | blue ring 0 → 12px, fading | 2s loop | The current step only |
| shake | ±8px x | 450ms | Rejected forms (`useShake()`) |
| drift | slow translate / scale | 24–34s loop | Backdrop blobs (`GlassBackdrop`) |

**Tokens (`motion/tokens.js`)**: `duration` fast `0.2` · base `0.3` · slow `0.45` · sheet `0.35` · pop `0.6` · word / count / hero `0.8` · draw `1.0` · `ease.standard [.2,.8,.2,1]` (arrivals) · `ease.move [.65,0,.2,1]` (moves) · `ease.grow [.6,0,.2,1]` · `ease.overshoot [.3,1.4,.5,1]` · `STAGGER` 0.06s (cards 0.1, steps 0.09). Hover lifts `-1px` (buttons) to `-3px` (cards); press is `scale(.97)`.

| Primitive | What it does |
|---|---|
| `<MotionProvider>` | `<MotionConfig reducedMotion="user">`: *reduce motion* users get instant changes |
| `<PageTransition>` | Route change: rise (in `AppShell`) |
| `<Stagger>` + `<StaggerItem>` | Children rise one after another (first 12 only) |
| `<FadeIn variant="rise" \| "word" \| "pop">` / `<ScaleIn>` | Single element entrance, optional `delay` |
| `<RevealText>` | Headline words rise out of a blur one by one (`PageLayout` titles use it) |
| `<AnimatedNumber>` | Numbers count up |
| `<HoverLift>` | Interactive card: lift, press, slight tilt, cursor light |
| `<ScrollProgress>` | 2px gradient line at the top of the window that fills as you scroll |
| `usePointer()` · `useShake()` | Cursor-follow values for parallax · shake a rejected form |
| Built into components | Rail active pill slides (`layoutId`), unread badge pops, palette rows rise, drawer slides in, steppers grow and pulse, pipeline segments grow 90ms apart, timetable blocks pop, chips crossfade, buttons lift and press, login logo turns |

**Rules**
- Animate `transform`, `opacity` and `filter` (plus colour for chips). Never width/height/top/left (the login preview's moving blocks are the one exception).
- Blur entrances must end with `filter: none` (`transitionEnd`): a leftover filter stops glass inside from blurring what's behind it. The shared variants already do this.
- Motion never delays data or blocks a click.
- No per-row animation on tables with more than 12 rows, or when filtering/sorting.
- The only infinite animations: backdrop drift, the login preview, skeleton shimmer, the loader, the avatar ring, and the current-step pulse.
- Always respect *reduce motion* (the provider and CSS media queries handle it; don't bypass them).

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

## 10. Sprint 1 scope: 46 requirements, 121 marks

This is the **team split agreed by the Scrum Master**. Each person owns one vertical slice: its DB model(s), API routes and React pages (FE + BE + DB).

| # | Slice | Requirements | Marks | Depends on | Models owned |
|---|---|---|---|---|---|
| 1 | Auth core: login, password reset, logout **+ project foundation** | 1, 2, 3 | 15 | None. Build first; everyone is blocked on this | `User` (base + auth fields), `utils/email.js`, seed runner |
| 2 | Profile, notifications, wallet | 4, 5, 89 | 12 | Person 1 | `Notification`, `WalletTransaction` |
| 3 | Student directory: list, search, filter, select | 6, 7, 8, 9 | 16 | Person 1 | `services/workflow.service.js` |
| 4 | Account & advisor admin: activate/deactivate, add/remove/assign advisor | 10, 11, 12, 13, 14, 15 | 12 | Person 3 (select-student flow) | `advisorProfile` logic (fields already in `User`) |
| 5 | Terms & course catalogue: CRUD + CSV import | 16, 17, 18, 19, 20, 21, 128 | 14 | Person 1 | `AcademicTerm`, `Course` |
| 6 | Course offerings: CRUD + publish/unpublish | 22, 23, 25, 26, 27 | 10 | Person 5 | `CourseOffering`, `Slot` |
| 7 | Schedule templates + student schedule view | 28, 29, 30, 31 | 11 | Person 6 | `ScheduleTemplate`, `StudentSchedule`, `WeeklySchedule` component |
| 8 | Registration details: registered courses, slots, group options, download | 32, 33, 34, 49 | 8 | Person 7 | none (reads `StudentSchedule`) |
| 9 | Advisor's student list: list, search, filter, select | 50, 51, 52, 53 | 8 | Person 1 | none (queries `User`) |
| 10 | Transcript & preferences | 54, 55, 56, 57, 58, 61 | 15 | Persons 9 and 7 | `CourseResult`, `SchedulingPreference` |

**Build order:** Person 1 first (days 1–2). Once login and auth middleware are on `main`, Persons 2, 3, 5 and 9 start in parallel. Then 4 after 3 · 6 after 5 · 7 after 6 · 8 after 7 · 10 after 9 and 7.

**Person 1 delivers in two PRs so others are unblocked as early as possible:**
1. `chore/project-foundation` (**target Tue 29 Sep**), which **also delivers Reqs 1 and 3 (login + logout)** because nobody can test a protected API without logging in: client + server skeleton, npm workspaces and root scripts, ESLint/Prettier/`.gitattributes`, env + DB connection, `AppError`/`errorHandler`/`validate`, `enums.js`/`rules.js`, **model files for every §6.3 model** (fields only, so everyone shares the same shapes from day 1), `requireAuth`/`requireRole`, seed runner + seeded users, and the client theme, `http.js`, `AuthContext`, `ProtectedRoute`, `AppShell`, `PageLayout`, `DataTable`, `FilterBar`, `StatusChip`, `ConfirmDialog`, toasts and the motion primitives (§7.5).
2. `feature/req-2-password-reset` (**target Wed 30 Sep**): OTP password reset (API + pages) and `utils/email.js` (Person 4 reuses it for Req 13).

**Don't wait on the chain (1 → 5 → 6 → 7 → 8 / 10).** Model shapes are fixed in §6, so downstream people build against **seed data**, not against the upstream person's screens. Upstream owners: push **seed data for your model first** (in `server/src/seed/data/<model>.js`), then build your CRUD screens. After the foundation PR, each slice owner owns their model files (validation, indexes, virtuals). Changes to someone else's model go through that owner.

- Every slice is finished end to end by its owner. There's no separate "front-end person".
- **If we must slip (max 5 requirements):** never slip Reqs 1–5 or 31 (5 marks each) or 6–9 (4 marks each). Slip the 2-mark items with the fewest dependents.
- Remember that "Depends on" numbers after Req 24 in the sheet look shifted by one (see §12).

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

All seeded accounts share the demo password from `SEED_PASSWORD` in `.env`. List the demo logins per role in the README. On the dev server (`npm run dev`) the login page's **Demo accounts** pill shows that password and fills email + password in one click; `client/vite.config.js` passes it as `VITE_DEMO_PASSWORD` for `vite serve` only, never for a build. Each developer uses **their own database** (their own `MONGO_URI`) for day-to-day work, so we never overwrite each other's data.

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
