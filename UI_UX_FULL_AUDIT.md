# Advisa (SHAYLISOMA) — Full Senior UI/UX Audit & Checkpoint Review

> **Status:** `NEEDS REVISION` (Release Gate: Blocked)  
> **Scope:** All **62 page modules** (`client/src/features/**`), shared layout/theme/component infrastructure (`client/src/theme/**`, `client/src/components/**`, `client/src/routes/**`), and all **19 visually inspected screenshots** in [docs/ui-standard/evidence/](file:///d:/01_Dev/Projects/Advisa/docs/ui-standard/evidence) and [docs/screenshots/req-116-121/calendar-synced-desktop.png](file:///d:/01_Dev/Projects/Advisa/docs/screenshots/req-116-121/calendar-synced-desktop.png).  
> **Standards:** Personal UI/UX Review, [MASTER_UI_REVISION_CHECKPOINT.md](file:///d:/01_Dev/Projects/Advisa/MASTER_UI_REVISION_CHECKPOINT.md), [UI-REVIEW.md](file:///d:/01_Dev/Projects/Advisa/docs/ui-standard/UI-REVIEW.md), [AGENTS.md](file:///d:/01_Dev/Projects/Advisa/AGENTS.md) (§5.4 & §7), and Web Interface Guidelines.

---

## Executive Summary & Runtime Verification Disclosure

### 1. Live Browser Limitation (Zero-Guessing Compliance)
In accordance with Section 0 and Section 8 of [MASTER_UI_REVISION_CHECKPOINT.md](file:///d:/01_Dev/Projects/Advisa/MASTER_UI_REVISION_CHECKPOINT.md):
- Attempting to drive the live running app via the Chrome DevTools browser subagent failed because Chrome remote debugging was unavailable (`DevToolsActivePort` missing in the local environment).
- **What IS verified visually & at source level:** Every one of the **62 `*Page.jsx` modules** and their primary child components were read directly in source, and **19 existing rendered screenshots** (desktop 1440px, 1024px, mobile 390px) were inspected visually. Note that `31-pending-work.jpg` captures an earlier grouped-list version of Pending Work prior to the horizontal Kanban refactor in [WorkflowDashboardPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/workflowDashboard/pages/WorkflowDashboardPage.jsx), and `calendar-synced-desktop.png` captures the older blue/violet Liquid Glass palette.
- **What is marked `NOT VERIFIED`:** Live multi-role runtime workflows, keyboard-only Tab/Escape/Enter focus traversal, live error banners after form submission, 200% browser zoom reflow, and real 400%/async transitions are explicitly marked `NOT VERIFIED` where runtime verification could not be executed.

### 2. Checkpoint Domain Scorecard

| Domain | Status | Primary Failure Pattern |
|---|---|---|
| **UX — Architecture & User Experience** | `FAIL` | Forced viewport locking hides primary workspaces below folded preambles; static `to={back}` breaks navigation context; swap window trapped in a 380px column / dual-panel box instead of a dedicated full-page experience. |
| **VH — Visual Hierarchy & Restraint** | `FAIL` | Stacked decorative backing cards (`TodoCard`), nested `Field` boxes inside `Panel`, filler `"All your students"` tile, meaningless status squares (`TranscriptView`), and small cramped login form card create visual clutter and unnecessary gaps. |
| **DS — Design System & Tokens** | `FAIL` | Crimson red (`#E2001A`) drives everything from lectures to info alerts; `tones.blue` literally resolves to `#E2001A` (`DS-05` violation), making normal statuses ("In Progress", "Ready for Review") read as errors; muted/disabled greys fail WCAG AA (`#8A8A8A` = 3.45:1, `#A6A6A6` = 2.43:1). |
| **US — Usability & Accessibility** | `FAIL` | Interactive keyboard focus rings, skip links, and disabled button contrast fail (`20-timetable-mobile.jpg` disabled button shows white text on faint grey); mouse-only clickable table rows lack clear link affordances; hover-only landing previews hide content. |
| **RB — Robustness & Edge States** | `PARTIAL / NOT VERIFIED` | Code supports empty/loading states cleanly via `useFetch`, but overflow issues (`clamp` frames, `.page-fill` clipping, 2-row wrapped filter bars, N+1 offering slot fetches) degrade usability under stress; live mutation/API errors `NOT VERIFIED`. |
| **AI — Anti-AI-Slop & Product Rigor** | `FAIL` | WebGL "fire laser trail" shader + cursor smoke on landing page, confetti-beam blur on Auth, redundant summary KPI strips (`FinancialRecordsList`, `AcademicTermsPage`), and fake `"Coming soon"` video chrome (`CampusTour`). |

---

## Part 1 — System-Wide Audit & 13 Decision Records (`D-01` .. `D-13`)

Every user-mandated requirement and systemic finding is formalized below with exact file/line citations, checkpoint mapping, two concrete mitigation options (including an explicitly rejected AI/naive approach per `AI-06`), and preserved functional requirements (`UX-09`).

---

### `D-01` · Color Theme & Semantic Palette Collision *(User Feedback #1)*
- **Current Evidence:** [tokens.js](file:///d:/01_Dev/Projects/Advisa/client/src/theme/tokens.js#L26-L100), [statusTones.js](file:///d:/01_Dev/Projects/Advisa/client/src/theme/statusTones.js#L1-L48), [theme.js](file:///d:/01_Dev/Projects/Advisa/client/src/theme/theme.js), `01-landing-hero.jpg`, `02-landing-features.jpg`, `04-student-home.jpg`, `22-admin-home.jpg`, `30-coordinator-home.jpg`.
- **What's Wrong:**
  1. Warm crimson/gold/peach gradients saturate the background of every shell, landing section, and auth screen.
  2. `tokens.js` sets `tones.blue` to `{ bg: 'rgba(226,0,26,.12)', fg: '#B8001A', solid: '#E2001A' }` (`DS-05` FAIL). Consequently, normal non-error statuses (`READY_FOR_STUDENT_REVIEW`, `IN_PROGRESS`, `Student review`, `Approval & payment`, and MUI `Alert severity="info"`) render in error red alongside `Probation` and `Failed`.
  3. Text tokens `#8A8A8A` (`text.muted`, ~3.45:1 on white) and `#A6A6A6` (`text.disabled`, ~2.43:1 on white) fail WCAG AA 4.5:1 contrast, and disabled buttons in `20-timetable-mobile.jpg` show white text on `#F0F0F0`.
- **Checkpoint Violated:** `DS-02`, `DS-03`, `DS-05` (`P0`).
- **Mitigation Options:**
  - **Option A (Recommended — Architectural Graphite + Cobalt-Indigo System aligned with [AGENTS.md](file:///d:/01_Dev/Projects/Advisa/AGENTS.md) §7.1):** Neutral warm-stone canvas (`#F7F8FA`) with crisp white surfaces (`#FFFFFF`), deep slate primary ink (`#0F172A`), Cobalt Blue primary accent (`#2563EB` / `#0A84FF` per AGENTS §7.1), Indigo/Violet for in-progress/advising states (`#6366F1` / `#7D5CF6`), Emerald (`#15803D`) for success/passed, Amber (`#B45309`) for pending/warning, and reserve Crimson (`#DC2626`) *exclusively* for destructive/error/probation states. Bump muted text to `#52525B` (≥ 7:1) and secondary captions to `#64748B` (≥ 4.7:1).
  - **Option B (Deep University Navy & Teal Slate):** Deep Oxford Navy primary (`#1E3A5F`), Teal secondary (`#0D9488`) for lectures/academic flow, slate-grey surfaces, preserving strict separation between academic slate/teal and danger red.
  - **Rejected Option (`AI-06`):** Applying neon cyberpunk gradients or monochrome glassmorphism with low-contrast translucent greys — destroys readability of dense academic timetables and probation warnings.
- **Preserved Functionality (`UX-09`):** All semantic tone keys (`green`, `amber`, `blue`, `violet`, `red`, `neutral`) and `statusTones.js` exports remain identical in API signature.

---

### `D-02` · Remove Fire Trail / Beam Shader & Cursor Ripple *(User Feedback #2)*
- **Current Evidence:** [HeroBeam.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/welcome/components/HeroBeam.jsx#L17-L33), [useLandingFx.js](file:///d:/01_Dev/Projects/Advisa/client/src/features/welcome/useLandingFx.js#L25-L66), [AuthScene.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/components/layout/AuthScene.jsx#L39-L41), `01-landing-hero.jpg`, `03-login.jpg`.
- **What's Wrong:** `HeroBeam.jsx` renders a full-screen WebGL fire-laser shader + mouse-following smoke plume (`exp(-length(p-M)/220.)`), while `useLandingFx.js` injects red `.landing-ripple` spans on pointer click and CSS radial spotlights (`--mx`/`--my`). `AuthScene.jsx` uses floating blurred confetti blocks and a rotated red-to-gold blurred beam. This visually reads as a gaming/AI hype template rather than a trustworthy university academic portal (`AI-01`, `AI-02`, `VH-05`), hurts GPU battery, and distracts from the CTA.
- **Checkpoint Violated:** `AI-01`, `AI-02`, `VH-05`, `RB-22` (`P1`).
- **Mitigation Options:**
  - **Option A (Recommended — Subtle Static Mesh / Architectural Grid SVG):** Replace `HeroBeam.jsx` and `AuthScene.jsx` shaders with a calm, stationary CSS subtle mesh background (≤ 6% opacity structural grid lines + soft neutral surface elevation) and remove `.landing-ripple` / mouse spotlight tracking from `useLandingFx.js`. Retain lightweight `prefers-reduced-motion` compliant entrance transitions only.
  - **Option B (Clean High-Contrast Two-Tone Canvas):** Flat editorial light-canvas header with zero WebGL `<canvas>`, subtle 1px hairline dividers, and a sharp static product frame.
  - **Rejected Option (`AI-06`):** Swapping the red fire beam for a blue/purple WebGL aurora/particle field — changing color alone leaves the AI-slop decorative shader intact.
- **Preserved Functionality (`UX-09`):** Zero impact on routing, auth buttons, or section scroll navigation.

---

### `D-03` · Change Landing Page Vertical Layout & Scroll Animation *(User Feedback #3)*
- **Current Evidence:** [WelcomePage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/welcome/pages/WelcomePage.jsx), [LandingHero.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/welcome/components/LandingHero.jsx#L194-L349), [ScrollStatement.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/welcome/components/ScrollStatement.jsx#L30-L51), [FeatureMosaic.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/welcome/components/FeatureMosaic.jsx#L91), [HowItWorks.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/welcome/components/HowItWorks.jsx#L277), [CampusTour.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/welcome/components/CampusTour.jsx#L121-L174).
- **What's Wrong:** The vertical flow forces users through ~700vh of theatrical scroll choreography: `110px–140px` section padding gaps, a 3D `rotateX(24deg)` tilted dashboard teaser, a 250vh scroll-locked `HowItWorks` pin track, per-word scroll-scrubbed opacity text (`ScrollStatement`), hover-only animated demos (`FeatureMosaic` requires mouse hover `data-play`), and a `minHeight: 640` `CampusTour` holding a non-functional `"Coming soon"` fake video player with dead play/fullscreen buttons (`AI-08` anti-pattern!).
- **Checkpoint Violated:** `AI-01`, `AI-08`, `UX-05`, `US-16`, `RB-22` (`P1`).
- **Mitigation Options:**
  - **Option A (Recommended — Compact Interactive Vertical Story, ≤ 3.5 Screens):** Use an above-the-fold split hero (Value prop + `"Log in with GUC email"` CTA on left, flat interactive schedule preview on right — no `rotateX` tilt), compact 64px vertical spacing, click-to-tab `HowItWorks` stepper (instead of 250vh scroll-hijacking), always-legible/clickable feature cards (no hover dependency), and remove the fake `"Coming soon"` player in `CampusTour` in favor of concise GUC building/slot quick-facts or a real linkable campus map.
  - **Option B (Focused Portal Gateway Layout):** Minimal 2-section university landing page: Hero + Direct Role Portal Cards (Student / Advisor / Coordinator workflows), cutting all scroll-driven scrubbed animations entirely.
  - **Rejected Option (`AI-06`):** Replacing vertical scroll-jacking with horizontal scroll-jacking — still hijacks native scrollbar and fails touch/keyboard ergonomics.
- **Preserved Functionality (`UX-09`):** Anchors (`What you can do`, `How it works`, `For staff`), active-term announcement pill, and `"Log in"` / `"Log in with GUC email"` routing remain intact.

---

### `D-04` · Make Login Page Pop-Up / Form Card Bigger *(User Feedback #4)*
- **Current Evidence:** [AuthLayout.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/components/layout/AuthLayout.jsx#L130-L177), [LoginPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/auth/pages/LoginPage.jsx), [DemoAccounts.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/auth/components/DemoAccounts.jsx#L199), `03-login.jpg`.
- **What's Wrong:** In `AuthLayout.jsx`, the desktop split wrapper caps at `978px` (`560px` showcase + `400px` form card) surrounded by wide empty margins on 1440px screens. Inside the `400px` card, the brand icon even hides via `@media (max-height: 760px)`, inputs feel tight, `Forgot password?` sits tiny, and the `DemoAccounts` quick-fill popover (`340×380px`) feels cramped (`03-login.jpg`).
- **Checkpoint Violated:** `VH-06`, `DS-09`, `US-18` (`P1`).
- **Mitigation Options:**
  - **Option A (Recommended — Expanded Proportional Split Modal, `1140px` Container / `480–520px` Form Card):** Expand `AuthLayout` container to `maxWidth: 1140` (`minmax(0, 620px)` showcase + `500px` form card) with generous internal padding (`36px–40px`), `48px` tall inputs, clear hierarchy on `"Log in with your GUC email"`, and a cleaner two-column `DemoAccounts` quick-access drawer/popover (`420px+` wide).
  - **Option B (Large Centered Focus Dialog, `520–560px`):** Remove the competing dark `AuthShowcase` preview card so the login card itself occupies a bold, spacious centered `540px` elevation without fighting an animated left panel.
  - **Rejected Option (`AI-06`):** Making the login card full-bleed 900px wide on empty space — overly wide inputs hurt horizontal eye-scanning.
- **Preserved Functionality (`UX-09`):** Email/password validation, show/hide password toggle, forgot-password flow, and dev `DemoAccounts` one-click fill all work identically.

---

### `D-05` · Overall Remove Unnecessary Gaps & Viewport-Lock Stretching *(User Feedback #5)*
- **Current Evidence:** [PageLayout.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/components/layout/PageLayout.jsx#L16-L108), [uiZoom.js](file:///d:/01_Dev/Projects/Advisa/client/src/theme/uiZoom.js#L7-L15), [Overview.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/home/components/Overview.jsx#L237), [StaffKit.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/home/components/StaffKit.jsx#L89-L91), `06-wallet.jpg`, `15-profile.jpg`, `28-advising-editor.jpg`.
- **What's Wrong:**
  1. `PageLayout.jsx` sets `minHeight: SCREEN` and `'&:has(.table-fill, .page-fill)': { height: SCREEN }`, locking containers to the exact viewport height and producing dead gradient voids inside panels when content is short (`06-wallet.jpg`, `15-profile.jpg`) or clipped inner scrolling when tall (`WorkflowDashboardPage.jsx`).
  2. `uiZoom.js` shrinks `#root` using `style.zoom` down to `0.7` on `< 1440×880` screens, distorting font hierarchy and MUI dialog alignment.
  3. Multi-column `Field` grids inside panels leave awkward dead holes on odd item counts (e.g., 5 fields in a 2-column grid on `28-advising-editor.jpg` and [CourseDetailsPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/courses/pages/CourseDetailsPage.jsx)), while top preambles (`CalendarConnectionCard`, oversized KPI strips) create vertical gaps before primary content.
- **Checkpoint Violated:** `VH-06`, `UX-05`, `DS-11`, `RB-06`, `RB-07` (`P0`).
- **Mitigation Options:**
  - **Option A (Recommended — Natural Content-Driven Height + Removed `uiZoom` Hack):** Remove `uiZoom.js` root zooming, replace fixed `SCREEN` / `clamp(760px..900px)` height locks with natural vertical flow + clean `20px–24px` vertical spacing, keep `table-fill` flex-grow *only* when a single full-page table benefits from bottom-aligned pagination, and align odd metadata grids cleanly (e.g., 3-column or compact definition rows instead of sparse 2-column half-empty rows).
  - **Option B (Strict 8px Density Scale with Compact Headers):** Keep a denser `16px` gap scale (`compact` mode across list/detail screens) and merge fragmented metadata panels into single horizontal summary headers.
  - **Rejected Option (`AI-06`):** Using CSS `zoom` or `transform: scale()` breakpoints — causes blurry text rendering, miscalculated popper coordinates, and broken zoom accessibility.
- **Preserved Functionality (`UX-09`):** Responsive desktop/tablet/mobile breakpoints and sticky sidebar scrolling stay intact.

---

### `D-06` · Remove Unnecessary Cards & Nested Container Clutter *(User Feedback #6)*
- **Current Evidence:** [Overview.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/home/components/Overview.jsx#L404-L439) (`TodoCard`), [StaffHomes.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/home/components/StaffHomes.jsx) (`All your students` filler card in `27-advisor-home.jpg`), [AdvisingSchedulePage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/schedules/pages/AdvisingSchedulePage.jsx#L445-L569), [FinancialRecordsList.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/financialRecords/components/FinancialRecordsList.jsx), [AcademicTermsPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/academicTerms/pages/AcademicTermsPage.jsx), [CourseDetailsPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/courses/pages/CourseDetailsPage.jsx).
- **What's Wrong:**
  - `TodoCard` renders two fake grey stacked backing `Box` layers behind the black card purely as ornamentation (`04-student-home.jpg`, `22-admin-home.jpg`, `27-advisor-home.jpg`, `30-coordinator-home.jpg`).
  - `AdvisorHome` puts a redundant dashed/white `"All your students"` card in slot 6 just to fill a 3×2 grid (`27-advisor-home.jpg`).
  - `TranscriptView` KPI cards include meaningless colored squares in their top-right corners (`05-transcript.jpg`).
  - Forms and detail views (`AdvisingSchedulePage`, `AcademicTermsPage`, `CourseForm`, `CourseDetailsPage`, `ProfilePage`) wrap every individual read-only field inside an inner bordered `Field` card inside a `Panel` card — classic "card-inside-a-card-inside-a-card" fatigue (`VH-04`).
  - `FinancialRecordsList` repeats 4 summary cards above a filterable table where totals already summarize obvious rows; `AdvisingSchedulePage` stacks 5 informational cards above the `Create draft` button (`28-advising-editor.jpg`).
- **Checkpoint Violated:** `VH-04`, `VH-05`, `AI-02`, `UX-05` (`P0`).
- **Mitigation Options:**
  - **Option A (Recommended — Flat Surface Hierarchy + Structural Dividers):** Delete the two fake `TodoCard` backing cards (`Overview.jsx:404-439`), remove decorative corner squares (`TranscriptView`), delete the filler `"All your students"` grid card (`StaffHomes.jsx`), convert `Field` inner rounded cards into borderless label/value definition pairs separated by hairline dividers, and collapse student metadata headers on workflow pages (`AdvisingSchedulePage`, `FinancialRecordsList`, `AcademicTermsPage`) into compact top strips or expandable drawers.
  - **Option B (Master-Detail Split Panels):** Keep one single surface container per view and use tabs or crisp subtle background fills (`#F8FAFC`) without borders for grouping.
  - **Rejected Option (`AI-06`):** Giving every KPI card heavy drop-shadows, glass blurs, and animated hover lifts (`HoverLift`) — amplifies visual noise instead of reducing card count.
- **Preserved Functionality (`UX-09`):** All field values, metadata, action links, and advisor student navigation remain accessible.

---

### `D-07` · Remove `"Days off"` Label — Better Visual Representation *(User Feedback #7)*
- **Current Evidence:** All **6** locations verified in source/screenshots:
  1. [Overview.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/home/components/Overview.jsx#L700-L715) (`WeekBoard` dashed `"Day off"` box)
  2. [WeeklySchedule.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/schedules/components/WeeklySchedule.jsx#L264-L383) (desktop dashed `"Day off"` row, mobile `"Day off"` row, `"Days off: ..."` summary text)
  3. [SchedulePage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/schedules/pages/SchedulePage.jsx#L132-L134) (`SummaryStrip` card `{ label: 'Days off', value: ... }`)
  4. [RegisteredCoursesPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/registration/pages/RegisteredCoursesPage.jsx#L289-L293) (`InkRow label="Days off"`)
  5. [DesignSystemPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/system/pages/DesignSystemPage.jsx#L503) (`"Day off"` showcase tile)
  6. [SchedulingPreferencesPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/preferences/pages/SchedulingPreferencesPage.jsx#L124) (`PREFERENCE_KINDS.DAY_OFF` — note: this is a functional Req 57 input option `"Preferred day off"`, NOT a timetable label).
- **What's Wrong:** Repeatedly printing dashed `"Day off"` boxes across empty timetable rows (`calendar-synced-desktop.png`, `19-timetable-desktop.jpg` summary strip) adds noisy dashed clutter and treats a passive *absence of classes* like an explicit calendar event box.
- **Checkpoint Violated:** `VH-04`, `VH-05`, `DS-07` (`P1`).
- **Mitigation Options:**
  - **Option A (Recommended — Subtle Recessed Column/Row State + `"Free"` Day Header Pill):**
    - On the weekly timetable (`WeeklySchedule` & Home `WeekBoard`), eliminate all `"Day off"` text boxes and dashed borders inside the slot cells. Instead, visually differentiate days with zero scheduled sessions via a **muted diagonal/subtle hatched or recessed surface wash (`opacity: 0.45`)** across that day's row/column, paired with a quiet neutral badge or dot on the day label itself (e.g., `Friday · Free` or dimmed day header), while Friday remains implicitly non-instructional unless needed.
    - Remove the dedicated `"Days off"` stat card from `SchedulePage`'s `SummaryStrip` and `RegisteredCoursesPage`'s `InkRow` (since the visual grid already communicates open days at a glance; if summary text is wanted, replace with `"Teaching days: 5 of 6"`).
  - **Option B (Compact 6-Day Strip Pill Bar):** Add a tiny `Sat–Thu` pill indicator strip above the grid where free days appear unfilled/hollow and active class days appear filled, leaving all empty grid cells completely blank.
  - **Rejected Option (`AI-06`):** Hiding unscheduled days from the grid entirely — disorients students comparing Saturday–Thursday schedules across swap candidates and hides free gaps during advising checks.
- **Preserved Functionality (`UX-09`):** `PREFERENCE_KINDS.DAY_OFF` in `SchedulingPreferencesPage.jsx` (Req 57) stays 100% functional as a preference choice (optionally phrased cleanly as `"Full day free"` / `"Day off preference"`).

---

### `D-08` · Back Button Must Return to Actual Previous Page *(User Feedback #8)*
- **Current Evidence:** [PageLayout.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/components/layout/PageLayout.jsx#L44-L146), plus redundant secondary `"Back"` / `"Cancel"` buttons in [ApprovedExtraHoursPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/extraHoursReview/pages/ApprovedExtraHoursPage.jsx), [ApprovedExtraHoursDetailsPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/extraHoursReview/pages/ApprovedExtraHoursDetailsPage.jsx), [ExtraHoursHistoryDetailsPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/extraHoursHistory/pages/ExtraHoursHistoryDetailsPage.jsx), [FinancialRecordsList.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/financialRecords/components/FinancialRecordsList.jsx), [FinancialRecordDetailsPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/financialRecords/pages/FinancialRecordDetailsPage.jsx), [MyExitExamsPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/graduationPlans/pages/MyExitExamsPage.jsx), [ExtraHoursRequestDetailsPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/extraHours/pages/ExtraHoursRequestDetailsPage.jsx).
- **What's Wrong:** `PageLayout.jsx:44` hardcodes `const back = backTo ?? (breadcrumbs.length > 1 ? breadcrumbs.at(-2).to : undefined)` and renders `<IconButton component={RouterLink} to={back}>`. If a coordinator opens a student from *Pending Work* (`/workflow-dashboard`), *Home* (`/`), *Command Palette* (`Ctrl+K`), or *Notifications* (`/notifications`), clicking the back arrow ignores their actual trail and dumps them into the parent breadcrumb (`/students` or `/`). Several detail pages also add redundant bottom/header `"Back to ..."` buttons.
- **Checkpoint Violated:** `UX-06`, `UX-07`, `RB-09` (`P0`).
- **Mitigation Options:**
  - **Option A (Recommended — History-Aware `navigate(-1)` with Breadcrumb Fallback):** Update `PageLayout`'s back button `onClick` to inspect React Router's history index (`window.history.state?.idx > 0`) — if internal history exists, execute `navigate(-1)`; otherwise safely fall back to `backTo ?? breadcrumbs.at(-2)?.to ?? '/'`. Keep explicit clickable breadcrumbs for hierarchical upward navigation, and remove duplicate `"Back to ..."` action buttons inside page bodies.
  - **Option B (Query-Param `from=` Origin Tracking + `navigate(-1)`):** Pass optional `state={{ fromLabel, fromPath }}` on deep links from Home/Notifications/Workflow so the button can even display a tooltip (`"Back to Pending Work"`), falling back to `navigate(-1)`.
  - **Rejected Option (`AI-06`):** Using `document.referrer` or browser-wide `history.back()` unconditionally — on a direct external paste or bookmark, `history.back()` exits the Advisa web app completely.
- **Preserved Functionality (`UX-09`):** Breadcrumb trail hierarchy and `backTo` explicit override prop remain supported for deep entry URLs.

---

### `D-09` · Make `"Good morning"` & Search Bar Bigger and Centralized *(User Feedback #9)*
- **Current Evidence:** [Overview.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/home/components/Overview.jsx#L185-L221) (`HomeHeader`), [StaffKit.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/home/components/StaffKit.jsx#L48-L71) (`StaffHeader`), [SearchPill.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/components/layout/SearchPill.jsx#L26-L27), `04-student-home.jpg`, `18-normal-home.jpg`, `22-admin-home.jpg`, `27-advisor-home.jpg`, `30-coordinator-home.jpg`.
- **What's Wrong:**
  - In Student `HomeHeader` (`04-student-home.jpg`), `"Overview"` takes left-aligned hero weight (`30px`) while `"Good evening, Farida"` is shrunk to `14px` muted grey (`text.secondary`) squeezed beside the `38px` high, `230px` wide `SearchPill` (`Ctrl K`) on the far right edge!
  - In Staff `StaffHeader` (`22-admin-home.jpg`), `"Good evening, Nadia"` is tiny (`14px`) on the right next to the same cramped `230px` search pill, leaving the center completely empty and making global search (`CommandPalette`) feel like an afterthought.
- **Checkpoint Violated:** `VH-01`, `VH-02`, `US-11` (`P1`).
- **Mitigation Options:**
  - **Option A (Recommended — Centered Hero Greeting + Prominent Spotlight Search on Home, Centered Search Bar in Shell):**
    - On Home (`HomeHeader` & `StaffHeader`), center a bold greeting block (`fontSize: 32–36px`, `fontWeight: 700`: `"Good morning, Farida"` + subtle date/term subtitle underneath) above a **centralized, generous Search Bar (`maxWidth: 520px`, `height: 46–48px`)** so greeting + command search serve as the unmistakable focal entry point.
    - On secondary pages (`PageLayout`), keep the page title left-aligned and expand `SearchPill` slightly (`minWidth: 280px–320px`, `height: 42px`) centered or balanced in the top header bar.
  - **Option B (Persistent Unified Top App Bar Above Workspace):** Move the greeting into the top of Home while lifting a wide centered global search bar (`480px`) into a shared persistent top bar across all authenticated pages.
  - **Rejected Option (`AI-06`):** Making the greeting + search bar consume 40% of the viewport height with decorative illustrations — pushes Home KPIs and timetables below the fold.
- **Preserved Functionality (`UX-09`):** `Ctrl+K` / `Cmd+K` hotkey and `CommandPalette.jsx` actions/routes remain unchanged.

---

### `D-10` · Make Swap Window a Whole Page *(User Feedback #10)*
- **Current Evidence:** [HomePage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/home/pages/HomePage.jsx#L567-L620) (`SwapCard`), [SwapRequestPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/swaps/pages/SwapRequestPage.jsx#L156-L399), [EligibleSwapGroupsPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/registration/pages/EligibleSwapGroupsPage.jsx), `18-normal-home.jpg`.
- **What's Wrong:** Currently, the swap experience is fragmented and squeezed twice:
  1. On Normal Student Home (`18-normal-home.jpg`), `SwapCard` ("Swap window · Open until 19 Nov") crams status, deadline, eligible swap groups, and notifications into a narrow `380px` side card.
  2. On `/swaps` ([SwapRequestPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/swaps/pages/SwapRequestPage.jsx)), the page forces `.page-fill` (`height: SCREEN`) and crushes *Initiate swap*, *Incoming requests*, and *My requests* (`maxHeight: 190, overflowY: 'auto'`) into the left column while relegating the interactive schedule comparison (`MiniWeek`) into a tiny `360px` right sidebar — and splits *Eligible swap groups* off onto an entirely separate page (`/eligible-swap-groups`).
- **Checkpoint Violated:** `UX-01`, `UX-05`, `VH-02`, `RB-06` (`P0`).
- **Mitigation Options:**
  - **Option A (Recommended — Full-Page Dedicated Swap Workspace with Integrated Tabs & Full-Width Schedule Diff):**
    - Reduce Home's `SwapCard` to a clean compact status tile/banner (`"Swap window open · 13 days left"` + `"Open Swap Workspace"` CTA) instead of listing groups and details inside Home.
    - Unify `/swaps` into a full-height, natural-scrolling whole-page workspace with three clear tabs (**1. Browse Eligible Groups & Propose Swap** · **2. Incoming Requests** · **3. Sent History**), giving the **Side-by-Side Current vs. Target Weekly Schedule Diff** the full `100%` content width instead of a `360px` `MiniWeek` thumbnail!
  - **Option B (Multi-Column Full-Width Split with Slide-Over Compare Sheet):** Keep `/eligible-swap-groups` as the discovery tab inside `/swaps`, and open a full-width schedule diff comparison view when selecting a candidate student.
  - **Rejected Option (`AI-06`):** Using a cramped `500px` modal popup for swaps — hides timetable clashes and makes side-by-side day/slot comparison unreadable.
- **Preserved Functionality (`UX-09`):** Reqs 48–54 (propose swap by email/group, accept/reject/withdraw, live clash/capacity validation, eligible groups list) are preserved and made clearer.

---

### `D-11` · Make Google Authentication a Button *(User Feedback #11)*
- **Current Evidence:** [CalendarConnectionCard.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/calendar/components/CalendarConnectionCard.jsx#L88-L174), [SchedulePage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/schedules/pages/SchedulePage.jsx#L138-L153), `19-timetable-desktop.jpg`, `20-timetable-mobile.jpg`, `21-timetable-1024.jpg`, `calendar-synced-desktop.png`.
- **What's Wrong:** Google Calendar integration (`CalendarConnectionCard`) currently renders as a **giant full-width empty banner card** above `SummaryStrip` and `WeeklySchedule` on `SchedulePage`. Even when Google Calendar is not configured by the administrator (`19-timetable-desktop.jpg`), it occupies ~135px of prime vertical height with a barely readable disabled pill (`20-timetable-mobile.jpg`: white text on `#F0F0F0`), pushing the student's actual weekly timetable off the bottom of the screen!
- **Checkpoint Violated:** `UX-05`, `VH-01`, `VH-04`, `US-12` (`P0`).
- **Mitigation Options:**
  - **Option A (Recommended — Compact Header Action Button + Status Popover/Menu):** Replace the full-width `CalendarConnectionCard` panel on `SchedulePage` with a clean **Google Calendar button** directly in `PageLayout`'s top-right `actions` bar (next to Print icon button):
    - Disconnected: `Outlined Button` with Google/Calendar icon → `"Connect Google Calendar"` (clickable triggers OAuth flow).
    - Connected: `Button` with green synced dot → `"Sync Calendar"` + compact chevron dropdown (`Last synced time` · `Disconnect`).
    - Unconfigured (`!status?.configured`): Either cleanly omit the unavailable card or show a subtle disabled button with clear tooltip (`"Google Calendar sync unavailable"` — with accessible contrast `#52525B`!).
  - **Option B (Move Rich Connection Management to Profile / Settings):** Keep a 1-click `"Sync Google"` button in the `SchedulePage` header and house connection/disconnect status inside `ProfilePage` (`Scheduling` tab).
  - **Rejected Option (`AI-06`):** Shrinking the full card slightly and keeping it stacked above the timetable — still steals vertical grid space above the fold.
- **Preserved Functionality (`UX-09`):** Reqs 116–121 (check configuration status, connect via OAuth popup/redirect, sync recurring schedule events, disconnect) work identically with zero lost vertical space.

---

### `D-12` · Make Print Button a Symbol *(User Feedback #12)*
- **Current Evidence:** [SchedulePage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/schedules/pages/SchedulePage.jsx#L48-L55), [ProcessedSchedulePage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/registration/pages/ProcessedSchedulePage.jsx#L70-L77), `19-timetable-desktop.jpg`, `20-timetable-mobile.jpg`, `calendar-synced-desktop.png`.
- **What's Wrong:** Renders a wide text pill (`"Print processed schedule"` / `"Print schedule"`) beside the search pill in `PageLayout` actions, crowding mobile headers (`20-timetable-mobile.jpg` wraps it onto its own row above the card) and desktop headers (`19-timetable-desktop.jpg`).
- **Checkpoint Violated:** `VH-05`, `US-11`, `RB-06` (`P2`).
- **Mitigation Options:**
  - **Option A (Recommended — Accessible `IconButton` with Tooltip & `aria-label`):** Replace the wide text `<Button>` in `SchedulePage.jsx` and `ProcessedSchedulePage.jsx` (and consider icon-compact PDF download on `TranscriptView` optionally, though keeping `Download PDF` explicit is acceptable) with `<Tooltip title="Print schedule"><IconButton aria-label="Print schedule" onClick={handlePrint}> <PrintRounded /> </IconButton></Tooltip>`, styled consistently with the Back icon button (`40×40px` bordered surface pill, high-contrast ink icon, proper focus ring).
  - **Option B (Icon + Optional Desktop Label / Mobile Icon-Only):** Show symbol-only globally across desktop and mobile so header width stays minimal and uniform (`IconButton` everywhere). *(Note: user explicitly asked to make the print button a symbol, so Option A is preferred).*
  - **Rejected Option (`AI-06`):** An unlabeled tiny `16px` icon without `Tooltip` or `aria-label` — fails accessibility (`US-07`) and touch-target minimums (`40–44px`).
- **Preserved Functionality (`UX-09`):** `window.print()` and `@media print` styles work identically.

---

### `D-13` · Keyboard Affordances, Contrast & Dense Table Consistency *(Cross-Cutting Accessibility)*
- **Current Evidence:** [DenseTable.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/components/common/DenseTable.jsx), [DataTable.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/components/common/DataTable.jsx), [surfaces.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/components/common/surfaces.jsx) (`PillTabs`), [theme.js](file:///d:/01_Dev/Projects/Advisa/client/src/theme/theme.js), `26-student-directory.jpg`.
- **What's Wrong:**
  1. `PillTabs` (`surfaces.jsx`) renders clickable buttons without full ARIA `role="tablist"` / `role="tab"` / `aria-selected` & arrow-key navigation (noted also in [UI-REVIEW.md](file:///d:/01_Dev/Projects/Advisa/docs/ui-standard/UI-REVIEW.md)).
  2. Clickable rows in `DenseTable` (`StudentsPage`, `AdvisorStudentsPage`, `OfferingsPage`) rely on subtle hover tint + passive `"Select a student to open their record"` instruction (`26-student-directory.jpg`), without an explicit trailing chevron/action column on each row.
  3. Email strings in `DenseTable` truncate tightly (`schedule.student10.demo@stude...` in `26-student-directory.jpg`).
  4. Duplicate table abstractions (`DataTable` vs `DenseTable`) have slightly inconsistent spacing, hover indicator (thick `#E2001A` left bar on `MuiTableRow` vs subtle highlight), and pagination bars.
- **Checkpoint Violated:** `US-01`, `US-04`, `US-07`, `US-14`, `US-20`, `DS-10` (`P1`).
- **Mitigation Options:**
  - **Option A (Recommended):** Implement standard ARIA `tablist`/`tab` + `ArrowLeft`/`ArrowRight` in `PillTabs`, unify hover/focus styling across `DataTable`/`DenseTable` (2px crisp focus outline + explicit trailing chevron/button on clickable rows), and remove redundant `"Select a row..."` helper text.
  - **Option B:** Replace `PillTabs` directly with styled MUI `<Tabs>` / `<Tab>` so native WAI-ARIA tab keyboard mechanics work out of the box.

---

## Part 2 — Page-by-Page 5-Step Audit (All 62 Modules)

Each entry follows the 5-step audit loop: **(1) Route & Evidence Status** · **(2) Personal UI/UX Audit** · **(3) Checkpoint Compliance** (`UX`, `VH`, `DS`, `US`, `RB`, `AI`) · **(4) Mitigation Options**.

> **Legend:**  
> - `Rendered screenshot + Source`: Audited both against the inspected `.jpg`/`.png` capture and current React JSX source.  
> - `Source-only (Live runtime NOT VERIFIED)`: Audited directly from React JSX source; live interactive execution blocked by missing Chrome `DevToolsActivePort`.

---

### Group 1 — Public & Authentication (4 Pages)

#### 1. `WelcomePage` (`/welcome` or `/`)
- **File & Evidence:** [WelcomePage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/welcome/pages/WelcomePage.jsx) (+ [HeroBeam.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/welcome/components/HeroBeam.jsx), [LandingHero.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/welcome/components/LandingHero.jsx), [FeatureMosaic.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/welcome/components/FeatureMosaic.jsx), [ScrollStatement.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/welcome/components/ScrollStatement.jsx), [HowItWorks.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/welcome/components/HowItWorks.jsx), [CampusTour.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/welcome/components/CampusTour.jsx)) · **Evidence:** Rendered screenshots (`01-landing-hero.jpg`, `02-landing-features.jpg`) + Source.
- **Personal UI/UX Audit:** Strong copy clarity ("Your semester, in one place."), but visually dominated by the hot fire-laser beam (`HeroBeam`), dark-to-light abrupt transition, `rotateX(24deg)` dashboard preview, excessive vertical height (~700vh across 250vh pinned `HowItWorks` and `110–140px` section paddings), hover-only animated feature cards (`FeatureMosaic`), and a non-functional `"Coming soon"` fake video player (`CampusTour`).
- **Checkpoint Status:** `VH-01` PASS (headline), `VH-05` FAIL, `DS-02` FAIL, `AI-01` FAIL, `AI-02` FAIL, `AI-08` FAIL (`CampusTour` fake controls), `RB-22` FAIL (continuous WebGL shader/scroll listeners). Severity: **P1**.
- **Mitigation Options:**
  - *Option A:* Apply `D-01`, `D-02`, `D-03` — neutral architectural palette, remove `HeroBeam` shader & ripple JS, flatten hero preview to static interactive schedule, replace `250vh` sticky scroll track with tabbed steps, and remove fake video controls in `CampusTour`.
  - *Option B:* Condense into a fast 2-section institutional gateway (Hero + Role Feature Grid) with direct login CTA.

#### 2. `LoginPage` (`/login`)
- **File & Evidence:** [LoginPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/auth/pages/LoginPage.jsx), [AuthLayout.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/components/layout/AuthLayout.jsx), [AuthScene.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/components/layout/AuthScene.jsx), [DemoAccounts.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/auth/components/DemoAccounts.jsx) · **Evidence:** Rendered screenshot (`03-login.jpg`) + Source; live error/submit states `NOT VERIFIED`.
- **Personal UI/UX Audit:** The floating confetti/beam background (`AuthScene`) feels distracting (`D-02`). On desktop (`03-login.jpg`), the login card (`400px`) feels noticeably small relative to the `1440px` viewport and hides its icon tile below `760px` height (`AuthLayout.jsx:177`); `DemoAccounts` popover (`340×380px`) is cramped (`D-04`). Note: `"Back"` top-left returns via `AuthLayout` to `/`.
- **Checkpoint Status:** `VH-05` FAIL (confetti/beam), `DS-02` FAIL, `US-18` PARTIAL (small form card), `RB-01..05` `NOT VERIFIED`. Severity: **P1**.
- **Mitigation Options:**
  - *Option A:* Enlarge `AuthLayout` (`1140px` split, `480–520px` form card), strip `AuthScene` blurred beam/blocks (`D-01`, `D-02`, `D-04`), keep brand mark visible regardless of screen height.
  - *Option B:* Full-focus `520px` centered card on a clean calm gradient/grid surface with expanded inline demo switcher.

#### 3. `ForgotPasswordPage` (`/forgot-password`)
- **File & Evidence:** [ForgotPasswordPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/auth/pages/ForgotPasswordPage.jsx) · **Evidence:** Source-only (shares `AuthLayout`); runtime submit `NOT VERIFIED`.
- **Personal UI/UX Audit:** Inherits the same `400px` tight form container and red-gold `AuthScene` backdrop. Email confirmation flow is clear (`REQ-3`), though back navigation uses static link instead of context-aware history (`D-08`) and inherits `#E2001A` focus rings.
- **Checkpoint Status:** `DS-02` FAIL, `AI-02` FAIL, `RB-01` `NOT VERIFIED`. Severity: **P2**.
- **Mitigation Options:**
  - *Option A:* Automatically inherits enlarged `AuthLayout` (`D-04`) + clean calm theme (`D-01`, `D-02`); ensure explicit confirmation feedback points directly to OTP entry.
  - *Option B:* Combine `ForgotPassword` & `ResetPassword` into a seamless 2-step inline stepper on `/reset-password` to avoid full route hops.

#### 4. `ResetPasswordPage` (`/reset-password`)
- **File & Evidence:** [ResetPasswordPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/auth/pages/ResetPasswordPage.jsx) · **Evidence:** Source-only; runtime OTP/validation `NOT VERIFIED`.
- **Personal UI/UX Audit:** Uses `AuthLayout` + segmented 6-digit OTP entry + password fields. Good security posture (no secret leak), but the `400px` width crowds 6 OTP boxes + helper copy + resend button on narrower viewports.
- **Checkpoint Status:** `DS-09` PARTIAL, `US-18` PARTIAL (tight `400px` box), `RB-04` `NOT VERIFIED`. Severity: **P2**.
- **Mitigation Options:**
  - *Option A:* Widen form card via `D-04` (`480–520px`) so the 6 OTP digit boxes have generous 48×52px touch targets and clear error text spacing.
  - *Option B:* Standardize single monospaced `Geist Mono` wide-tracked OTP input (`letterSpacing: '0.4em'`) for easier mobile autofill/paste.

---

### Group 2 — Home Dashboards (`HomePage` — 6 Role/State Views)

#### 5. `HomePage` (`/`)
- **File & Evidence:** [HomePage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/home/pages/HomePage.jsx), [Overview.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/home/components/Overview.jsx), [StaffKit.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/home/components/StaffKit.jsx), [StaffHomes.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/home/components/StaffHomes.jsx) · **Evidence:** Rendered screenshots (`04-student-home.jpg`, `18-normal-home.jpg`, `22-admin-home.jpg`, `27-advisor-home.jpg`, `30-coordinator-home.jpg`) + Source. (Advisor non-member branch `HomePage` → Source-only).
- **Personal UI/UX Audit (Across all 6 branches):**
  1. **Header (`HomeHeader` / `StaffHeader`):** `"Overview"` sits left while `"Good morning/evening, <Name>"` is tiny (`14px`) pushed next to a small `230px` `SearchPill` (`D-09`).
  2. **Fake Stacked Cards (`TodoCard`):** Every Home role renders 2 useless dark-grey backing sheets (`#7A7A7A`, `#3C3C3C`) behind the `To do` / `Needs attention` card (`D-06`).
  3. **Forced Viewport Frame (`HomeFrame` / `StaffFrame`):** Fixed `clamp(760px..900px)` height locks layout unnaturally (`D-05`).
  4. **Normal Student (`18-normal-home.jpg`):** `SwapCard` ("Swap window") squeezes swap eligibility, groups, deadline, and notifications into a `380px` column (`D-10`); `WeekBoard` prints dashed `"Day off"` cells (`D-07`).
  5. **Advising Student (`04-student-home.jpg`):** Status hero card renders intense red/orange gradient even on normal Step 1 waiting state; `WeekBoard` renders empty grey slots behind `"No timetable yet"` with `"Day off"` rows.
  6. **Advisor (`27-advisor-home.jpg`) & Advisor Non-Member:** Grid of student cards appends a filler `"All your students"` empty white card just to pad slot 6 (`D-06`); red left border lines on `"Not Started"` look like errors (`D-01`); non-member branch correctly falls back cleanly to directory link.
  7. **Coordinator (`30-coordinator-home.jpg`) & Admin (`22-admin-home.jpg`):** `"Where students are"` colors neutral `"Student review"` and `"Approval & payment"` counts bright crimson red (`D-01`), visually indistinguishable from errors.
- **Checkpoint Status:** `UX-05` FAIL, `VH-01` PARTIAL, `VH-04` FAIL (fake backing cards & filler card), `DS-02` FAIL, `DS-05` FAIL, `US-11` PARTIAL. Severity: **P0**.
- **Mitigation Options:**
  - *Option A:* Apply `D-01` (calm theme + true status colors), `D-05` (remove fixed `HomeFrame`/`StaffFrame` viewport clamping), `D-06` (remove `TodoCard` backing cards & Advisor slot-6 filler card), `D-07` (clean free-day shading on `WeekBoard`), `D-09` (large centered `"Good morning, <Name>"` + centered prominent search bar), `D-10` (collapse `SwapCard` into a concise single action tile linking to full-page `/swaps`).
  - *Option B:* Split Home into a 2-tier layout: top Centered Greeting + Search + Primary Action Strip, bottom single focused primary panel (Timetable / Student Queue / Pipeline) without the `Key dates` footer ticker competing at the bottom.

---

### Group 3 — Student Schedules, Swaps, Registration & Preferences (7 Pages)

#### 6. `SchedulePage` (`/schedule`)
- **File & Evidence:** [SchedulePage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/schedules/pages/SchedulePage.jsx), [WeeklySchedule.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/schedules/components/WeeklySchedule.jsx), [CalendarConnectionCard.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/calendar/components/CalendarConnectionCard.jsx) · **Evidence:** Rendered screenshots (`19-timetable-desktop.jpg`, `20-timetable-mobile.jpg`, `21-timetable-1024.jpg`, `calendar-synced-desktop.png`) + Source.
- **Personal UI/UX Audit:**
  - Heavy vertical clutter above the timetable: `Google Calendar` full-width empty banner (`D-11`) + 5-item `SummaryStrip` including `"Days off"` pill (`D-07`) push Thursday completely off the viewport at 1024px and 1440px (`19-timetable-desktop.jpg`, `21-timetable-1024.jpg`)!
  - Disabled `"Connect Google Calendar"` button on `20-timetable-mobile.jpg` renders near-invisible white text on `#F0F0F0`.
  - `"Print processed schedule"` wide text button crowds the top bar (`D-12`).
  - `"Day off"` dashed blocks clutter empty schedule days (`D-07`).
  - `WeeklySchedule` colors Lectures red (`#E2001A`) and Tutorials rose (`#E85878`), making a normal schedule look warning-heavy (`D-01`).
- **Checkpoint Status:** `UX-05` FAIL, `VH-01` FAIL (timetable below fold), `DS-03` FAIL (disabled contrast), `DS-05` FAIL, `RB-06` PARTIAL. Severity: **P0**.
- **Mitigation Options:**
  - *Option A:* Replace `CalendarConnectionCard` with a top-right Google Calendar button (`D-11`), turn Print into an `IconButton` symbol (`D-12`), strip `"Days off"` from `SummaryStrip` and timetable rows using recessed free-day shading (`D-07`), and apply Cobalt/Indigo/Amber slot colors (`D-01`) so the full Sat–Thu week fits above the fold!
  - *Option B:* Render metadata (`Term · Group · Credits`) as a single crisp 1-line bar above the timetable, freeing 100% of vertical space for the schedule grid.

#### 7. `ProcessedSchedulePage` (`/schedule/processed`)
- **File & Evidence:** [ProcessedSchedulePage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/registration/pages/ProcessedSchedulePage.jsx) · **Evidence:** Source-only.
- **Personal UI/UX Audit:** Mirrors `SchedulePage` issues (`Print processed schedule` wide text button instead of symbol `D-12`, `"Days off"` in summary/grid `D-07`, red lecture blocks `D-01`, static `backTo` `D-08`) plus adds a summary card strip above `WeeklySchedule`. Also overlaps in purpose with `/schedule` when processed.
- **Checkpoint Status:** `VH-04` FAIL, `DS-02` FAIL, `UX-06` FAIL. Severity: **P1**.
- **Mitigation Options:**
  - *Option A:* Convert Print to `IconButton` symbol (`D-12`), remove `"Days off"` label (`D-07`), apply history-aware back (`D-08`) and new theme (`D-01`).
  - *Option B:* Merge processed/current schedule view under `/schedule` with a `"Finalized Snapshot"` badge to avoid near-duplicate pages.

#### 8. `RegisteredCoursesPage` (`/registered-courses`)
- **File & Evidence:** [RegisteredCoursesPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/registration/pages/RegisteredCoursesPage.jsx) · **Evidence:** Source-only.
- **Personal UI/UX Audit:** Splits screen into `.page-fill` grid with dense dark `InkPanel` summary on right/top showing `InkRow label="Days off"` (`D-07`) and red-accented credits/status chips (`D-01`), plus list of course rows on left (`RegisteredCourseDetailsPage` drilldown). `.page-fill` constrains height cleanly on ideal ratios but clips/creates gaps on shorter course lists (`D-05`).
- **Checkpoint Status:** `VH-04` PARTIAL, `DS-02` FAIL, `DS-07` FAIL (`Days off`). Severity: **P1**.
- **Mitigation Options:**
  - *Option A:* Replace `InkRow label="Days off"` with `"Weekly schedule summary"` or free-day chip dots (`D-07`), drop `.page-fill` fixed height (`D-05`), and apply `D-01` palette.
  - *Option B:* Present course cards in a full-width clean table/grid with inline total credits header badge, dropping the dark `InkPanel` side box.

#### 9. `RegisteredCourseDetailsPage` (`/registered-courses/:courseId`)
- **File & Evidence:** [RegisteredCourseDetailsPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/registration/pages/RegisteredCourseDetailsPage.jsx) · **Evidence:** Source-only; modal/mutation runtime `NOT VERIFIED`.
- **Personal UI/UX Audit:** Clean single-course breakdown (`Slots`, `Actions` like slot change or removal request for advising students), but wraps basic course attributes in bordered `Field` sub-cards (`D-06`), uses red action/alert tones (`D-01`), and uses static breadcrumb back (`D-08`).
- **Checkpoint Status:** `VH-04` PARTIAL, `DS-05` FAIL, `UX-06` FAIL. Severity: **P2**.
- **Mitigation Options:**
  - *Option A:* Flatten attribute sub-cards into a header strip (`Course Code · Title · Credits · Group`), use history back (`D-08`), and color request actions neutrally (`D-01`).
  - *Option B:* Embed course slot details in a right-hand detail drawer on `RegisteredCoursesPage` for single-click inspection.

#### 10. `EligibleSwapGroupsPage` (`/eligible-swap-groups`)
- **File & Evidence:** [EligibleSwapGroupsPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/registration/pages/EligibleSwapGroupsPage.jsx) · **Evidence:** Source-only.
- **Personal UI/UX Audit:** Exists as a standalone table/card page showing compatible tutorial groups, forcing normal students to hop between `/eligible-swap-groups` and `/swaps` to inspect and initiate swaps (`D-10`). Uses `.table-fill` (`D-05`) and status red/rose badges (`D-01`).
- **Checkpoint Status:** `UX-01` FAIL (split swap discovery from swap execution), `UX-05` PARTIAL. Severity: **P1**.
- **Mitigation Options:**
  - *Option A:* Fold directly into **Tab 1 ("Eligible Groups & Swap Builder")** of the unified full-page `SwapRequestPage` (`D-10`), keeping `/eligible-swap-groups` as a clean alias/tab redirect so links/bookmarks still resolve!
  - *Option B:* Add a direct `"Propose swap with group"` action button on each row that pre-fills `/swaps` seamlessly.

#### 11. `SwapRequestPage` (`/swaps`)
- **File & Evidence:** [SwapRequestPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/swaps/pages/SwapRequestPage.jsx) · **Evidence:** Source-only; live swap/clash verification `NOT VERIFIED`.
- **Personal UI/UX Audit:** Major usability bottleneck (`D-10`): locks into `.page-fill` with a `minmax(0, 1fr) 360px` two-column layout, stuffing Initiate Form + Incoming Requests + My Requests (`maxHeight: 190` scroll box!) into the left side while squeezing the current vs. target `MiniWeek` timetable comparison into `360px`!
- **Checkpoint Status:** `UX-01` FAIL, `UX-05` FAIL, `VH-02` FAIL, `RB-06` FAIL (cramped `MiniWeek` & 190px list). Severity: **P0**.
- **Mitigation Options:**
  - *Option A:* Redesign as a **full-page tabbed Swap Workspace** (`D-10`) using natural page height (`D-05`): Tab 1 for *Browse & Propose* (with a full-width two-timetable visual comparison grid), Tab 2 for *Incoming Requests* (with instant diff preview), and Tab 3 for *Sent & History*.
  - *Option B:* Keep a two-panel full-width builder where the right side holds a **full 700px+ interactive Schedule Comparison Matrix** above/below request lists without fixed `.page-fill` height capping.

#### 12. `SchedulingPreferencesPage` (`/scheduling-preferences`)
- **File & Evidence:** [SchedulingPreferencesPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/preferences/pages/SchedulingPreferencesPage.jsx) · **Evidence:** Rendered screenshot (`08-preferences.jpg`) + Source.
- **Personal UI/UX Audit:** Structurally one of the clearest pages in `08-preferences.jpg`, with ordered priority rows (`1..4`) and an optional note. Minor issues: black deadline badge pairs a bright red `"Open"` pill (`D-01`), `"Day off"` appears as a selectable enum label (legitimate Req 57 preference — refine copy cleanly if needed without removing capability), priority number field (`width`) looks slightly disconnected on the right, and no drag/up-down reorder buttons exist besides typing priority numbers.
- **Checkpoint Status:** `VH-01` PASS, `DS-05` PARTIAL (`Open` is crimson red), `US-08` PARTIAL, `RB-02..05` `NOT VERIFIED`. Severity: **P2**.
- **Mitigation Options:**
  - *Option A:* Change `Open` badge to green/cobalt (`D-01`), merge deadline strip into header metadata instead of loose floating pills (`D-06`), add accessible Up/Down arrow buttons alongside priority input, and label `DAY_OFF` cleanly (e.g., `"Free day preference"`).
  - *Option B:* Replace raw `"08:15-11:30"` text input for `PREFERRED_TIME` / `AVOIDED_TIME` with GUC slot preset checkboxes (`1st–5th`) + custom range to reduce typing errors.

---

### Group 4 — Student Records, Extra Hours, Finance & Graduation (9 Pages)

#### 13. `TranscriptPage` (`/transcript`)
- **File & Evidence:** [TranscriptPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/transcript/pages/TranscriptPage.jsx), [TranscriptView.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/transcript/components/TranscriptView.jsx), [DegreeMap.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/transcript/components/DegreeMap.jsx) · **Evidence:** Rendered screenshot (`05-transcript.jpg`) + Source.
- **Personal UI/UX Audit:** Cleanest table layout in the evidence pack (`05-transcript.jpg`). However: (1) Three KPI cards render unexplained colored rounded squares (`green`, `black`, `red`) in their top-right corners (`VH-05` visual noise); (2) `By term` pills tint the selected term pill crimson/pink, blending visually with `F / Failed` row shading directly beneath it (`D-01`); (3) `DegreeMap` dependency tree layout responsiveness under long major plans is `NOT VERIFIED` live.
- **Checkpoint Status:** `VH-01` PASS, `VH-05` FAIL (decorative squares), `DS-05` FAIL (selected tab tint matches fail state), `US-06` PARTIAL (`PillTabs` ARIA). Severity: **P2**.
- **Mitigation Options:**
  - *Option A:* Remove decorative corner squares (`D-06`), replace with subtle muted icons only if meaningful, style active term pill cleanly in Cobalt/Slate (`D-01`), and give `PillTabs` full ARIA tablist keyboard support (`D-13`).
  - *Option B:* Combine `Completed hours` and `Semester` into one compact Student Standing bar above the tabs so the table rises closer to the top.

#### 14. `ApprovedExtraHoursPage` (`/approved-extra-hours`)
- **File & Evidence:** [ApprovedExtraHoursPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/extraHoursReview/pages/ApprovedExtraHoursPage.jsx) · **Evidence:** Source-only.
- **Personal UI/UX Audit:** Displays approved extra-hour requests requiring student payment method choice (`Wallet` vs `Next installment`). Issues: embeds redundant bottom/action `"Back"` / navigation links duplicating `PageLayout` back button (`D-08`), wraps fields in inner cards (`D-06`), and uses red `blue`/`accent` status pills (`D-01`).
- **Checkpoint Status:** `UX-06` FAIL, `DS-05` FAIL, `RB-11` `NOT VERIFIED`. Severity: **P2**.
- **Mitigation Options:**
  - *Option A:* Remove duplicate Back buttons (`D-08`), flatten summary cards (`D-06`), and clearly distinguish `"Payment Required"` (Amber) vs `"Processed"` (Green) (`D-01`).
  - *Option B:* Render inline `"Pay via Wallet"` / `"Defer"` quick actions directly in list rows with confirmation dialog.

#### 15. `ApprovedExtraHoursDetailsPage` (`/approved-extra-hours/:requestId`)
- **File & Evidence:** [ApprovedExtraHoursDetailsPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/extraHoursReview/pages/ApprovedExtraHoursDetailsPage.jsx) · **Evidence:** Source-only.
- **Personal UI/UX Audit:** Very thin wrapper (`57` lines) delegating detail/payment actions while duplicating a `"Back to approved requests"` action button alongside `PageLayout`'s top-left back icon (`D-08`).
- **Checkpoint Status:** `UX-06` FAIL, `VH-04` PARTIAL. Severity: **P2**.
- **Mitigation Options:**
  - *Option A:* Remove duplicate back button (`D-08`) and flatten metadata rows (`D-06`).
  - *Option B:* Merge detail view as a dedicated expandable/drawer panel directly inside `ApprovedExtraHoursPage`.

#### 16. `ExtraHoursHistoryPage` (`/extra-hours-history`)
- **File & Evidence:** [ExtraHoursHistoryPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/extraHoursHistory/pages/ExtraHoursHistoryPage.jsx) · **Evidence:** Source-only.
- **Personal UI/UX Audit:** Standard `PageLayout` + `DenseTable` view of student's past extra-hour decisions. Affected by global `D-01` red hover/accent bars, missing explicit row chevron affordance (`D-13`), and `.table-fill` spacing (`D-05`).
- **Checkpoint Status:** `DS-02` FAIL, `US-20` PARTIAL. Severity: **P2**.
- **Mitigation Options:**
  - *Option A:* Apply `D-01` + `D-13` table hover/chevron upgrades.
  - *Option B:* Unify `/approved-extra-hours` and `/extra-hours-history` into tabs on one `"Extra Hours"` student page to reduce sidebar/route fragmentation.

#### 17. `ExtraHoursHistoryDetailsPage` (`/extra-hours-history/:requestId`)
- **File & Evidence:** [ExtraHoursHistoryDetailsPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/extraHoursHistory/pages/ExtraHoursHistoryDetailsPage.jsx) · **Evidence:** Source-only.
- **Personal UI/UX Audit:** Stacks nested `Panel` + `Field` boxes (`D-06`) and duplicates a `"Back"` button (`D-08`) despite already having breadcrumbs and `PageLayout`'s back button.
- **Checkpoint Status:** `UX-06` FAIL, `VH-04` PARTIAL. Severity: **P2**.
- **Mitigation Options:**
  - *Option A:* Drop redundant back button (`D-08`), flatten inner boxes into crisp borderless key/value pairs (`D-06`).
  - *Option B:* Convert to side drawer off `ExtraHoursHistoryPage`.

#### 18. `WalletPage` (`/wallet`)
- **File & Evidence:** [WalletPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/profile/pages/WalletPage.jsx) · **Evidence:** Rendered screenshot (`06-wallet.jpg`) + Source.
- **Personal UI/UX Audit:** In `06-wallet.jpg`, the large black hero card (`EGP 1,400`) + white `Transactions` card sit cleanly, **but the bottom ~28% of the frame is empty gradient void** caused by `.page-fill` / `SCREEN` height reservation (`D-05`). Also, `ProfilePage` has no direct cross-link pill to `Wallet`, and filter/pagination on long transaction histories isn't obvious on the compact view.
- **Checkpoint Status:** `VH-06` FAIL (bottom gap), `DS-02` PARTIAL, `RB-06` PARTIAL. Severity: **P2**.
- **Mitigation Options:**
  - *Option A:* Remove `.page-fill` height stretch (`D-05`) so the card ends naturally without a trailing void, and add a lightweight type filter (`All · Credits · Debits`) for students with long histories.
  - *Option B:* Place a compact side-by-side layout on wide desktop showing `Balance + Usage Rules` beside `Transactions` without large empty margins.

#### 19. `MyFinancialHistoryPage` (`/my-financial-history`)
- **File & Evidence:** [MyFinancialHistoryPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/financialRecords/pages/MyFinancialHistoryPage.jsx), [FinancialRecordsList.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/financialRecords/components/FinancialRecordsList.jsx) · **Evidence:** Source-only.
- **Personal UI/UX Audit:** Delegates directly to `FinancialRecordsList`, which renders **4 top summary cards (`InkPanel` + 3 `TotalCard` boxes)** above the filterable table (`D-06`) AND renders an extra `"Back to Home"` button (`D-08`).
- **Checkpoint Status:** `VH-04` FAIL (unnecessary summary cards), `UX-06` FAIL (redundant back button). Severity: **P1**.
- **Mitigation Options:**
  - *Option A:* Collapse the 4 summary cards into a single compact 1-line totals bar above the table (`D-06`), remove `"Back to Home"` (`D-08`), and add row chevrons (`D-13`).
  - *Option B:* Combine `Wallet` and `MyFinancialHistory` under one `"Finance & Wallet"` hub with tabs.

#### 20. `MyGraduationPlansPage` (`/my-graduation-plans`)
- **File & Evidence:** [MyGraduationPlansPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/graduationPlans/pages/MyGraduationPlansPage.jsx) · **Evidence:** Source-only.
- **Personal UI/UX Audit:** Allows students to view graduation plans and submit plan comments/approval (`REQ-105..107`). Stacks multiple informational cards/tiles (`D-06`) and inherits `tones.blue` = crimson red for `"Ready for Review"` (`D-01`), visually alarming students unnecessarily.
- **Checkpoint Status:** `DS-05` FAIL, `VH-04` PARTIAL, `RB-02` `NOT VERIFIED`. Severity: **P1**.
- **Mitigation Options:**
  - *Option A:* Fix semantic status tones (`D-01`) so reviewable plans appear Cobalt/Indigo, simplify summary card rows (`D-06`), and ensure static back button uses history (`D-08`).
  - *Option B:* Open directly into the latest active Graduation Plan view with a compact history switcher dropdown at the top.

#### 21. `MyExitExamsPage` (`/my-exit-exams`)
- **File & Evidence:** [MyExitExamsPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/graduationPlans/pages/MyExitExamsPage.jsx) · **Evidence:** Source-only.
- **Personal UI/UX Audit:** Allows exit-exam requests + shows submitted requests. Duplicates `"Back"` navigation (`D-08`), uses `statusTones` red clash (`D-01`), and stretches vertically via `.table-fill`/`Panel` wrappers (`D-05`, `D-06`).
- **Checkpoint Status:** `UX-06` FAIL, `DS-05` FAIL, `RB-02` `NOT VERIFIED`. Severity: **P2**.
- **Mitigation Options:**
  - *Option A:* Remove redundant back button (`D-08`), adopt new color tokens (`D-01`), and render request form cleanly in a modal or collapsible drawer rather than crowding the table.
  - *Option B:* Integrate Exit Exams as a tab inside `MyGraduationPlansPage`.

#### 22. `SlotChangeRequestsPage` (`/slot-change-requests`)
- **File & Evidence:** [SlotChangeRequestsPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/slotChangeRequests/pages/SlotChangeRequestsPage.jsx) · **Evidence:** Source-only; modal submission `NOT VERIFIED`.
- **Personal UI/UX Audit:** Student slot-change request list + dialog creation. Uses `.table-fill` (`D-05`), `tones.blue`/`red` status ambiguity (`D-01`), and lacks explicit row navigation cues (`D-13`). Also note: `MuiDialog` inherits `zoom: var(--ui-zoom, 1)` from `theme.js`, risking popper misalignment (`D-05`).
- **Checkpoint Status:** `DS-05` FAIL, `DS-11` FAIL (`uiZoom` on dialogs), `US-20` PARTIAL. Severity: **P1**.
- **Mitigation Options:**
  - *Option A:* Remove `uiZoom` from `theme.js`/`uiZoom.js` (`D-05`), upgrade table row link affordances (`D-13`), and apply Cobalt/Green/Amber/Red status mapping (`D-01`).
  - *Option B:* Expose a quick `"Request slot change"` shortcut directly from clicked cells on `SchedulePage` (`RegisteredCourseDetailsPage`).

---

### Group 5 — Shared Account & Notifications (2 Pages)

#### 23. `ProfilePage` (`/profile`)
- **File & Evidence:** [ProfilePage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/profile/pages/ProfilePage.jsx) · **Evidence:** Rendered screenshot (`15-profile.jpg`) + Source.
- **Personal UI/UX Audit:** Look at `15-profile.jpg`: **over 45% of the page below the 2×3 `Field` box is empty gradient background** (`D-05`), while inside the white `Panel`, all 6 academic fields sit inside individual rounded sub-cards (`D-06`). Meanwhile, the `Scheduling` tab (`Advising Student` / `Schedule` links) hides behind an under-emphasized underlined tab. Notice also sidebar bottom card turns black `"Viewing my profile"`.
- **Checkpoint Status:** `VH-04` FAIL (cards inside card), `VH-06` FAIL (large empty void below), `DS-05` FAIL (Probation chip + warm tint). Severity: **P1**.
- **Mitigation Options:**
  - *Option A:* Remove viewport gap (`D-05`), flatten the 6 `Field` sub-cards into crisp hairline-divided definition rows (`D-06`), and display both `Account & Identity` and `Academic & Scheduling Summary` cleanly side-by-side on desktop (eliminating nearly empty tabs).
  - *Option B:* Include `Google Calendar Connection` status & `Notification Preferences` directly inside `ProfilePage` (`Scheduling` tab) to make better use of the spacious canvas while keeping `SchedulePage` ultra-clean (`D-11`).

#### 24. `NotificationsPage` (`/notifications`)
- **File & Evidence:** [NotificationsPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/profile/pages/NotificationsPage.jsx) · **Evidence:** Source-only.
- **Personal UI/UX Audit:** Filterable notification inbox (`All` / `Unread`), mark-read actions, and deep links to linked items (`actionUrl`). Uses crimson red unread dot badges (`D-01`) and stretches inside `.page-fill` (`D-05`). Because notifications deep-link directly to `/swaps`, `/slot-change-requests/:id`, or `/advising-schedules/:id`, users clicking `Back` from those target pages currently **cannot return to `/notifications`** (`D-08`!).
- **Checkpoint Status:** `UX-06` FAIL (downstream Back link ignores Notifications origin), `DS-02` FAIL, `RB-06` PARTIAL. Severity: **P1**.
- **Mitigation Options:**
  - *Option A:* Fix `PageLayout` back button to use `navigate(-1)` (`D-08`), replace crimson unread badges with Cobalt blue (`D-01`), and remove `.page-fill` artificial stretching (`D-05`).
  - *Option B:* Add a compact notification quick-popover in the TopBar/Sidebar so users can triage 1–2 alerts without leaving their page.

---

### Group 6 — Advisor Workspace (10 Pages)

#### 25. `AdvisorStudentsPage` (`/advisor-students`)
- **File & Evidence:** [AdvisorStudentsPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/advisorStudents/pages/AdvisorStudentsPage.jsx) · **Evidence:** Source-only.
- **Personal UI/UX Audit:** Lists assigned advising students with filter pills and table rows. Shares `FilterBar` multi-row wrap issues on 1024px (`26-student-directory.jpg` pattern), `.table-fill` stretch (`D-05`), crimson `tones.blue` status badges (`D-01`), and clickable rows lacking clear trailing action buttons (`D-13`).
- **Checkpoint Status:** `DS-05` FAIL, `US-20` PARTIAL, `VH-06` PARTIAL. Severity: **P1**.
- **Mitigation Options:**
  - *Option A:* Apply `D-01` status colors, consolidate filter chips into a single clean row with collapsible secondary filters, and add explicit `"Open record ›"` / `"Build schedule"` quick actions on rows (`D-13`).
  - *Option B:* Add a `"Needs My Action"` default quick-filter chip so advisors immediately isolate `Not Started` / `Change Request Pending` students.

#### 26. `AdvisorStudentDetailsPage` (`/advisor-students/:studentId`)
- **File & Evidence:** [AdvisorStudentDetailsPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/advisorStudents/pages/AdvisorStudentDetailsPage.jsx) · **Evidence:** Source-only.
- **Personal UI/UX Audit:** Monolithic `690`-line detail page displaying student header, probation/advising profile, mandatory courses, preferences, slot-change links, graduation plan link, and schedule builder link. Suffers heavily from **card-inside-card fatigue** (`D-06`: every profile attribute in `Field` boxes inside panels), vertical scrolling preamble before actionable buttons (`D-05`), and static breadcrumb back (`D-08` breaks return from `Home` or `Inbox`).
- **Checkpoint Status:** `VH-04` FAIL, `UX-05` FAIL, `UX-06` FAIL, `DS-05` FAIL. Severity: **P1**.
- **Mitigation Options:**
  - *Option A:* Compress top Student Summary into a flat 1-card header with action pills (`Edit Schedule`, `View Transcript`, `Create Extra-Hours`, `Email Student`), turn `Field` cards into hairline definition rows (`D-06`), and enable history back (`D-08`).
  - *Option B:* Organize secondary sections (`Preferences`, `Mandatory Courses`, `Requests`) into tabs below the sticky Student Header.

#### 27. `AdvisingSchedulePage` (`/advising-schedules/:studentId`)
- **File & Evidence:** [AdvisingSchedulePage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/schedules/pages/AdvisingSchedulePage.jsx), [ScheduleBuilder.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/schedules/components/ScheduleBuilder.jsx) · **Evidence:** Rendered screenshot (`28-advising-editor.jpg`) + Source.
- **Personal UI/UX Audit:** In `28-advising-editor.jpg` (when `!hasDraft`), the page stacks: (1) Full-width red/amber Alert banner → (2) `Student` panel containing 5 oversized bordered `Field` boxes with an ugly empty hole beside `Academic standing` → (3) `Mandatory courses` panel → (4) `Other eligible courses` table — **burying `"No draft schedule yet"` and the primary `"Create draft"` button completely off the bottom of the screen**! Once draft exists, `ScheduleBuilder` adds slot grid + course picker + preference notes, all styled with crimson alerts/blue-red collisions (`D-01`).
- **Checkpoint Status:** `UX-05` FAIL (primary CTA buried below fold), `VH-01` FAIL, `VH-04` FAIL, `VH-06` FAIL (empty hole in 5-item grid), `DS-05` FAIL. Severity: **P0**.
- **Mitigation Options:**
  - *Option A:* Move `"Create draft"` / draft status action bar **directly into the Page Header / top sticky strip** so advisors can act in 1 click without scrolling! Flatten the 5-item `Student` card into a sleek 1-row summary bar (`Name · ID · Major · Sem 7 · Standing`) (`D-05`, `D-06`), and move `Other eligible courses` / `Mandatory` into a collapsible drawer or side tab inside `ScheduleBuilder`.
  - *Option B:* Make `"Advising schedule"` open straight into a 2-column workspace (Course/Mandatory Checklist on left 340px collapsible rail, Interactive Weekly Grid / Create Draft Canvas on right).

#### 28. `StudentSchedulesPage` (`/student-schedules`)
- **File & Evidence:** [StudentSchedulesPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/schedules/pages/StudentSchedulesPage.jsx) · **Evidence:** Source-only.
- **Personal UI/UX Audit:** Directory of student schedules for Advisors/Coordinators/Admins. Uses `DenseTable` inside `.table-fill` (`D-05`), `tones.blue` red collision (`D-01`), and click-row navigation without explicit trailing view buttons (`D-13`).
- **Checkpoint Status:** `DS-05` FAIL, `US-20` PARTIAL, `VH-06` PARTIAL. Severity: **P2**.
- **Mitigation Options:**
  - *Option A:* Standardize table hover/chevron affordances (`D-13`), apply Cobalt/Indigo status colors (`D-01`), and remove `.table-fill` fixed height gap (`D-05`).
  - *Option B:* Add a split quick-preview drawer so staff can glance at a student's weekly grid without leaving the list.

#### 29. `StudentTranscriptPage` (`/students/:studentId/transcript`)
- **File & Evidence:** [StudentTranscriptPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/transcript/pages/StudentTranscriptPage.jsx) · **Evidence:** Source-only (delegates to `TranscriptView`).
- **Personal UI/UX Audit:** Thin wrapper around `TranscriptView` (`29` lines), inheriting the decorative colored KPI squares (`D-06`), crimson term tab clash (`D-01`), and static `backTo` link (`D-08` — when reached from `AdvisingSchedulePage` or `Pending Work`, Back ignores history).
- **Checkpoint Status:** `UX-06` FAIL, `VH-05` FAIL, `DS-05` FAIL. Severity: **P2**.
- **Mitigation Options:**
  - *Option A:* Automatically fixed by `TranscriptView` cleanup (`D-01`, `D-06`, `D-13`) + history-aware `PageLayout` back button (`D-08`).
  - *Option B:* Also surface a direct `"Open advising schedule"` pill in the header actions for advising students.

#### 30. `StaffSlotChangeRequestsPage` (`/staff/slot-change-requests`)
- **File & Evidence:** [StaffSlotChangeRequestsPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/slotChangeRequests/pages/StaffSlotChangeRequestsPage.jsx) · **Evidence:** Source-only.
- **Personal UI/UX Audit:** Advisor/Coordinator queue of slot-change requests. Inherits `FilterBar` multi-filter wrapping (`D-05`), red/pink status pills (`D-01`), and row-click ambiguity (`D-13`).
- **Checkpoint Status:** `DS-05` FAIL, `US-20` PARTIAL, `RB-06` PARTIAL. Severity: **P2**.
- **Mitigation Options:**
  - *Option A:* Tighten `FilterBar` layout (`D-05`), fix status tokens (`D-01`), and add `"Review ›"` button on each row (`D-13`).
  - *Option B:* Group or badge urgent `PENDING` requests at the top with a 1-click tab toggle (`Pending · All`).

#### 31. `SlotChangeRequestDetailsPage` (`/slot-change-requests/:requestId` — Student & Staff Shared)
- **File & Evidence:** [SlotChangeRequestDetailsPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/slotChangeRequests/pages/SlotChangeRequestDetailsPage.jsx) · **Evidence:** Source-only.
- **Personal UI/UX Audit:** Displays requested current/target slot metadata + approve/reject/withdraw controls. Stacks bordered `Field` cards inside `Panel` (`D-06`), renders static breadcrumb back (`D-08` fails when arrived from Home `To do` or `Notifications`), and inherits crimson `blue` tones (`D-01`).
- **Checkpoint Status:** `UX-06` FAIL, `VH-04` PARTIAL, `DS-05` FAIL. Severity: **P2**.
- **Mitigation Options:**
  - *Option A:* History-aware back (`D-08`), compact horizontal before→after slot comparison strip (`Current Slot → Requested Slot`) without nested cards (`D-06`).
  - *Option B:* Open detail view as a slide-over review drawer directly from both student & staff request tables.

#### 32. `CreateExtraHoursRequestPage` (`/extra-hours-requests/new`)
- **File & Evidence:** [CreateExtraHoursRequestPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/extraHours/pages/CreateExtraHoursRequestPage.jsx) · **Evidence:** Source-only; submission `NOT VERIFIED`.
- **Personal UI/UX Audit:** Advisor creation form for extra credit hours (`REQ-61..63`). Uses `Panel` + bordered sub-blocks (`D-06`), red-tinted alerts/focus (`D-01`), and static back (`D-08` when navigated from `AdvisorStudentDetailsPage`).
- **Checkpoint Status:** `UX-06` FAIL, `DS-02` FAIL, `RB-01..05` `NOT VERIFIED`. Severity: **P2**.
- **Mitigation Options:**
  - *Option A:* Enforce history back (`D-08`), apply calm theme (`D-01`), and show live student credit-allowance math (`Base + Requested = Total / EGP Cost`) clearly without nested boxes (`D-06`).
  - *Option B:* Launch this form as a centered wide dialog/drawer directly inside `AdvisorStudentDetailsPage`.

#### 33. `AdvisorInboxPage` (`/advisor-inbox`)
- **File & Evidence:** [AdvisorInboxPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/advisorEmails/pages/AdvisorInboxPage.jsx), [InboxView.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/advisorEmails/components/InboxView.jsx) · **Evidence:** Source-only.
- **Personal UI/UX Audit:** Renders advisor inbox inside `.page-fill` via `InboxView` (`416` lines). Locking height to `SCREEN` (`D-05`) forces inner scrolling on email threads, uses crimson unread dots (`D-01`), and splits email details onto a separate route (`/advisor-inbox/:emailId`) rather than keeping a smooth master-detail reading pane.
- **Checkpoint Status:** `VH-06` PARTIAL, `DS-02` FAIL, `UX-05` PARTIAL. Severity: **P2**.
- **Mitigation Options:**
  - *Option A:* Remove forced `.page-fill` clipping (`D-05`), switch unread dots to Cobalt (`D-01`), and keep clean row spacing.
  - *Option B:* Convert `/advisor-inbox` on desktop into a crisp 2-pane split Inbox (Thread List left, Email Reader right), eliminating unnecessary page hops to `AdvisorEmailDetailsPage`.

#### 34. `AdvisorEmailDetailsPage` (`/advisor-inbox/:emailId`)
- **File & Evidence:** [AdvisorEmailDetailsPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/advisorEmails/pages/AdvisorEmailDetailsPage.jsx) · **Evidence:** Source-only (delegates to `InboxView`).
- **Personal UI/UX Audit:** Thin wrapper (`8` lines) opening a single email thread. Because advisors can also open emails directly from `HomePage` (`Latest emails → Open` in `27-advisor-home.jpg`), static `backTo` forces them into `/advisor-inbox` instead of returning to `Home` (`D-08`).
- **Checkpoint Status:** `UX-06` FAIL, `DS-02` FAIL. Severity: **P2**.
- **Mitigation Options:**
  - *Option A:* History-aware `navigate(-1)` (`D-08`) + calm palette (`D-01`).
  - *Option B:* Keep deep route `/advisor-inbox/:emailId` synced with Option B split-pane reader in `AdvisorInboxPage`.

---

### Group 7 — Shared Advisor / Coordinator Graduation Planning (2 Pages)

#### 35. `GraduationPlansPage` (`/graduation-plans`)
- **File & Evidence:** [GraduationPlansPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/graduationPlans/pages/GraduationPlansPage.jsx) · **Evidence:** Source-only.
- **Personal UI/UX Audit:** Filterable table of graduation plans for Advisors/Coordinators (`401` lines). Uses `.table-fill` (`D-05`), crimson `READY_FOR_REVIEW` / status clashes (`D-01`), and implicit row clicking without clear trailing action affordance (`D-13`).
- **Checkpoint Status:** `DS-05` FAIL, `US-20` PARTIAL, `VH-06` PARTIAL. Severity: **P2**.
- **Mitigation Options:**
  - *Option A:* Apply `D-01` semantic colors, `D-05` natural flow, and `D-13` explicit row chevron/button.
  - *Option B:* Add a `"Needs Action"` filter pill on top so Advisors/Coordinators jump straight to submitted or draft plans.

#### 36. `GraduationPlanPage` (`/graduation-plans/:planId`)
- **File & Evidence:** [GraduationPlanPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/graduationPlans/pages/GraduationPlanPage.jsx) · **Evidence:** Source-only; interactive placement `NOT VERIFIED`.
- **Personal UI/UX Audit:** Massive `662`-line multi-role workspace: read-only `PlanReview` (for Student/Coordinator) locks into `.page-fill` (`D-05`), while Advisor `Editor` forces a narrow `300px` scrolling left sidebar (`"Not placed yet"` + `"Exit-exam requests"` + `"Approved exit-exam request"` select) beside a multi-term column grid! On laptops (`1024px–1280px`), term columns crowd horizontally and `300px` unplaced-course panel scrolls tightly.
- **Checkpoint Status:** `UX-05` PARTIAL, `RB-06` FAIL (cramped `300px` sidebar + horizontal term columns), `DS-05` FAIL, `UX-06` FAIL (`D-08`). Severity: **P1**.
- **Mitigation Options:**
  - *Option A:* Drop `.page-fill` viewport lock (`D-05`), widen unplaced-course rail to `340px` or make it a collapsible drawer, separate `"Exit-exam requests"` out of the narrow placement sidebar into a clean top modal/tab, and apply `D-01` + `D-08`.
  - *Option B:* Display the term roadmap vertically by Academic Year (two terms per row) so columns never overflow horizontally on 1280px laptops.

---

### Group 8 — Coordinator Operations, Reviews & Records (13 Pages)

#### 37. `WorkflowDashboardPage` (`/workflow-dashboard` — "Pending work")
- **File & Evidence:** [WorkflowDashboardPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/workflowDashboard/pages/WorkflowDashboardPage.jsx) · **Evidence:** Rendered screenshot (`31-pending-work.jpg` shows earlier grouped-list layout; current JSX source implements horizontal Kanban lanes) + Source.
- **Personal UI/UX Audit:** Current `WorkflowDashboardPage.jsx:220-289` forces `.page-fill` height (`D-05`) and arranges workflow steps as horizontal Kanban lanes (`flex: '1 0 290px', maxWidth: 380`), nesting advisor headers and `StudentWorkRow` cards inside nested scrolling boxes (`D-06` card-inside-lane-inside-page). Note: `31-pending-work.jpg` shows an earlier vertical grouped list with full text `"Status: ... / Blocking: ... / Awaiting action: ..."` repeated 10+ times, confirming both versions struggle with visual density and nested containers.
- **Checkpoint Status:** `VH-04` FAIL, `RB-06` FAIL (horizontal lane overflow + nested vertical scrollbars inside `.page-fill`), `DS-05` FAIL. Severity: **P1**.
- **Mitigation Options:**
  - *Option A:* Replace `.page-fill` locked Kanban with collapsible accordion lane groups or a full-width cleanly grouped actionable table (`Status Pill · Student · Blocking Reason · Advisor · Last Update · Open ›`), eliminating nested scrolling traps (`D-05`, `D-06`).
  - *Option B:* Keep Kanban only as an optional toggle (`Board | List`), making `List` (compact grouped table without nested cards) the high-density default.

#### 38. `StudentsPage` (`/students`)
- **File & Evidence:** [StudentsPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/students/pages/StudentsPage.jsx), [StudentDrawer.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/students/components/StudentDrawer.jsx) · **Evidence:** Rendered screenshot (`26-student-directory.jpg`) + Source.
- **Personal UI/UX Audit:** Look at `26-student-directory.jpg`:
  1. `FilterBar` overflows into **2 full rows** (7 controls including disabled `Blocking step`), pushing the `All students | Normal | Advising` tabs down!
  2. Student emails clip with ellipses (`schedule.student10.demo@stude...`).
  3. Clicking a row relies on passive helper hint `"Select a student to open their record"` rather than a clear action column (`D-13`).
  4. `StudentDrawer.jsx` renders a dark `InkPanel` + `InkRow` card inside the drawer + redundant `"Full page"` and `"Close"` grid (`D-06`).
- **Checkpoint Status:** `VH-04` PARTIAL, `VH-06` PARTIAL, `US-20` PARTIAL (discoverability), `DS-05` FAIL, `RB-06` PARTIAL. Severity: **P1**.
- **Mitigation Options:**
  - *Option A:* Keep Search + Top 2 Filters (`Type`, `Status`) in row 1 and collapse secondary filters (`Advisor`, `Major`, `Semester`, `Standing`, `Blocking step`, `Account`) behind a `"Filters (n)"` popover (`D-05`), remove passive `"Select a student..."` copy, add an explicit `"Details ›"` column (`D-13`), and simplify `StudentDrawer` (`D-06`).
  - *Option B:* Give `Student` column slightly more width for full GUC email readability and auto-hide disabled `Blocking step` dropdown unless `Advising Student` is active.

#### 39. `StudentDetailsPage` (`/students/:studentId`)
- **File & Evidence:** [StudentDetailsPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/students/pages/StudentDetailsPage.jsx) · **Evidence:** Source-only.
- **Personal UI/UX Audit:** Stacks bordered profile sub-cards (`D-06`), uses static `backTo` (`D-08` ignores arrivals from `Home` / `Pending work` / `StudentDrawer`), and renders crimson status tones (`D-01`).
- **Checkpoint Status:** `UX-06` FAIL, `VH-04` PARTIAL, `DS-05` FAIL. Severity: **P2**.
- **Mitigation Options:**
  - *Option A:* Enforce `navigate(-1)` back (`D-08`), flatten inner profile cards (`D-06`), apply Cobalt/Slate tones (`D-01`).
  - *Option B:* Align layout identically with streamlined `AdvisorStudentDetailsPage` Option A so staff see one consistent student profile pattern.

#### 40. `AdvisorsPage` (`/advisors`)
- **File & Evidence:** [AdvisorsPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/advisors/pages/AdvisorsPage.jsx) · **Evidence:** Source-only; bulk-assign mutation `NOT VERIFIED`.
- **Personal UI/UX Audit:** Coordinator advisor assignment & load balancing page (`521` lines). Uses `.page-fill` split panels (`D-05`), card-inside-card advisor workload rows (`D-06`), and crimson progress/assignment warnings (`D-01`).
- **Checkpoint Status:** `VH-04` PARTIAL, `DS-02` FAIL, `RB-06` PARTIAL. Severity: **P1**.
- **Mitigation Options:**
  - *Option A:* Remove `.page-fill` clamping (`D-05`), replace nested workload cards with a clean progress bar table (`D-06`), and adopt `D-01` colors.
  - *Option B:* Place `"Unassigned Advising Students"` as a top priority banner/drawer above the clean Advisor Load table so coordinators don't hunt between columns.

#### 41. `ScheduleTemplatesPage` (`/schedule-templates`)
- **File & Evidence:** [ScheduleTemplatesPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/scheduleTemplates/pages/ScheduleTemplatesPage.jsx) · **Evidence:** Source-only.
- **Personal UI/UX Audit:** Complex `583`-line coordinator template matrix (`Major · Semester · Group`). Heavy card stacking (`D-06`), crimson `Lecture` / `blue` mismatch (`D-01`), and `MiniWeek`/grid density pressures on `< 1280px` (`RB-06`).
- **Checkpoint Status:** `VH-04` PARTIAL, `DS-02` FAIL, `RB-06` PARTIAL. Severity: **P1**.
- **Mitigation Options:**
  - *Option A:* Flatten template selector cards into compact top filter dropdowns (`Term · Major · Semester · Group`), apply `D-01` slot colors, and free grid vertical space (`D-05`).
  - *Option B:* Give template editing a full-width schedule matrix with a collapsible course-slot sidebar.

#### 42. `ExtraHoursRequestsPage` (`/extra-hours-requests`)
- **File & Evidence:** [ExtraHoursRequestsPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/extraHours/pages/ExtraHoursRequestsPage.jsx) · **Evidence:** Source-only.
- **Personal UI/UX Audit:** Coordinator queue for extra-hour approvals (`REQ-62`). Shares `.table-fill` (`D-05`), `tones.blue` red pill issue (`D-01`), and implicit click rows (`D-13`).
- **Checkpoint Status:** `DS-05` FAIL, `US-20` PARTIAL. Severity: **P2**.
- **Mitigation Options:**
  - *Option A:* Standardize table hover/chevron (`D-13`), apply Cobalt/Amber/Green status colors (`D-01`), drop `.table-fill` height lock (`D-05`).
  - *Option B:* Add tab badges (`Pending Decision · Reviewed`) above the table.

#### 43. `ExtraHoursRequestDetailsPage` (`/extra-hours-requests/:requestId`)
- **File & Evidence:** [ExtraHoursRequestDetailsPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/extraHours/pages/ExtraHoursRequestDetailsPage.jsx) · **Evidence:** Source-only.
- **Personal UI/UX Audit:** Thin wrapper (`61` lines) that duplicates a `"Back"` button (`D-08`) inside the detail header/body while delegating decision details.
- **Checkpoint Status:** `UX-06` FAIL, `DS-05` FAIL. Severity: **P2**.
- **Mitigation Options:**
  - *Option A:* Remove redundant Back button (`D-08`) and apply new status colors (`D-01`).
  - *Option B:* Consolidate with `ExtraHoursDecisionPage` / `ExtraHoursReviewPage` so staff don't navigate across 4 separate extra-hour detail routes!

#### 44. `ExtraHoursReviewPage` (`/extra-hours-review`)
- **File & Evidence:** [ExtraHoursReviewPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/extraHoursReview/pages/ExtraHoursReviewPage.jsx) · **Evidence:** Source-only (`6` lines delegating coordinator/advisor review view).
- **Personal UI/UX Audit:** Thin wrapper duplicating route segmentation (`ExtraHoursRequestsPage` vs `ExtraHoursReviewPage`). Inherits `D-01`, `D-05`, `D-13`.
- **Checkpoint Status:** `UX-01` PARTIAL (fragmented extra-hours routes), `DS-05` FAIL. Severity: **P2**.
- **Mitigation Options:**
  - *Option A:* Inherit shared table & token updates (`D-01`, `D-05`, `D-13`).
  - *Option B:* Unify coordinator extra-hours queues into tabs under one route (`/extra-hours`).

#### 45. `ExtraHoursDecisionPage` (`/extra-hours-decision/:requestId`)
- **File & Evidence:** [ExtraHoursDecisionPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/extraHoursReview/pages/ExtraHoursDecisionPage.jsx) · **Evidence:** Source-only (`7` lines).
- **Personal UI/UX Audit:** Thin route wrapper (`7` lines) inheriting nested cards (`D-06`), redundant back action (`D-08`), and red tones (`D-01`).
- **Checkpoint Status:** `UX-06` FAIL, `DS-05` FAIL. Severity: **P2**.
- **Mitigation Options:**
  - *Option A:* Inherit shared detail flattening (`D-06`), history back (`D-08`), and `D-01`.
  - *Option B:* Merge into unified `ExtraHoursRequestDetailsPage` with role-aware decision panel.

#### 46. `ExitExamsPage` (`/exit-exams`)
- **File & Evidence:** [ExitExamsPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/graduationPlans/pages/ExitExamsPage.jsx) · **Evidence:** Source-only.
- **Personal UI/UX Audit:** Coordinator exit-exam request review list + action dialogs (`342` lines). Stacks `.table-fill` (`D-05`), crimson pending/info pills (`D-01`), and dialog `uiZoom` scaling (`D-05`).
- **Checkpoint Status:** `DS-05` FAIL, `DS-11` FAIL, `RB-06` PARTIAL. Severity: **P2**.
- **Mitigation Options:**
  - *Option A:* Drop `uiZoom` and `.table-fill` (`D-05`), update status tones (`D-01`), and add row action buttons (`Approve` / `Reject` or `Inspect ›`) (`D-13`).
  - *Option B:* Support keyboard-accessible inline decision popovers cleanly.

#### 47. `ScheduleHistoryPage` (`/schedule-history`)
- **File & Evidence:** [ScheduleHistoryPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/scheduleHistory/pages/ScheduleHistoryPage.jsx), [ScheduleActivityHistory.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/scheduleHistory/components/ScheduleActivityHistory.jsx) · **Evidence:** Source-only.
- **Personal UI/UX Audit:** Renders audit trail of schedule actions (`443` lines in `ScheduleActivityHistory`). Heavy card-per-event or dense filter stack (`D-06`), `.page-fill` scroll box (`D-05`), and red tones (`D-01`).
- **Checkpoint Status:** `VH-04` PARTIAL, `DS-02` FAIL, `RB-06` PARTIAL. Severity: **P2**.
- **Mitigation Options:**
  - *Option A:* Present timeline/audit log in a crisp compact vertical feed or borderless data table without card wrapping (`D-06`) and without `.page-fill` clipping (`D-05`).
  - *Option B:* Add a single clean date/actor search bar + CSV/JSON quick filter toggle.

#### 48. `FinancialRecordsPage` (`/financial-records`)
- **File & Evidence:** [FinancialRecordsPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/financialRecords/pages/FinancialRecordsPage.jsx), [FinancialRecordsList.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/financialRecords/components/FinancialRecordsList.jsx) · **Evidence:** Source-only.
- **Personal UI/UX Audit:** Shares `FinancialRecordsList.jsx` (`444` lines): **4 large summary cards (`InkPanel` + 3 `TotalCard` cards)** sit above the table (`D-06`), pushing table rows far down on laptops, plus includes an unnecessary `"Back to Home"` button (`D-08`).
- **Checkpoint Status:** `VH-04` FAIL, `UX-05` PARTIAL, `UX-06` FAIL. Severity: **P1**.
- **Mitigation Options:**
  - *Option A:* Collapse the 4 summary panels into a sleek horizontal KPI ribbon (`D-06`), delete `"Back to Home"` (`D-08`), and add explicit row chevrons (`D-13`).
  - *Option B:* Move summary totals into a subtle footer bar synchronized with active table filters.

#### 49. `FinancialRecordDetailsPage` (`/financial-records/:recordId`)
- **File & Evidence:** [FinancialRecordDetailsPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/financialRecords/pages/FinancialRecordDetailsPage.jsx) · **Evidence:** Source-only.
- **Personal UI/UX Audit:** Nested `Field` cards inside `Panel` (`D-06`), redundant bottom `"Back"` button duplicating `PageLayout` back (`D-08`), and crimson `blue` tones (`D-01`).
- **Checkpoint Status:** `UX-06` FAIL, `VH-04` PARTIAL, `DS-05` FAIL. Severity: **P2**.
- **Mitigation Options:**
  - *Option A:* Remove redundant Back button (`D-08`), use borderless definition rows (`D-06`), apply Cobalt/Green/Amber status colors (`D-01`).
  - *Option B:* Present details in a quick drawer from `FinancialRecordsList`.

---

### Group 9 — Admin Catalog, Offerings, Terms & Users (10 Pages)

#### 50. `UsersPage` (`/users`)
- **File & Evidence:** [UsersPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/users/pages/UsersPage.jsx) · **Evidence:** Source-only; create/CSV/deactivate dialogs `NOT VERIFIED`.
- **Personal UI/UX Audit:** Staff & student account manager (`create user`, `CSV import`, `toggle active`). Uses `.table-fill` (`D-05`), `uiZoom` dialogs (`D-05`), crimson accents (`D-01`), and implicit click rows (`D-13`).
- **Checkpoint Status:** `DS-02` FAIL, `DS-11` FAIL, `US-20` PARTIAL. Severity: **P1**.
- **Mitigation Options:**
  - *Option A:* Fix `D-01` palette, drop `uiZoom` & `.table-fill` (`D-05`), and add explicit `"Inspect ›"` / `"Active"` switch accessibility (`D-13`).
  - *Option B:* Split primary actions cleanly (`+ Add user` primary, `Import CSV` secondary outlined) in `PageLayout` actions.

#### 51. `UserDetailsPage` (`/users/:userId`)
- **File & Evidence:** [UserDetailsPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/users/pages/UserDetailsPage.jsx) · **Evidence:** Source-only.
- **Personal UI/UX Audit:** Thin user inspection/activation view (`138` lines). Renders fields in nested sub-cards (`D-06`), static breadcrumb back (`D-08`), and red status tones (`D-01`).
- **Checkpoint Status:** `UX-06` FAIL, `VH-04` PARTIAL, `DS-05` FAIL. Severity: **P2**.
- **Mitigation Options:**
  - *Option A:* History back (`D-08`), flat definition grid (`D-06`), and Cobalt/Slate tokens (`D-01`).
  - *Option B:* Open user details in a right-hand drawer on `UsersPage` instead of a full page hop.

#### 52. `AcademicTermsPage` (`/academic-terms`)
- **File & Evidence:** [AcademicTermsPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/academicTerms/pages/AcademicTermsPage.jsx) · **Evidence:** Source-only; term form/deadline modal `NOT VERIFIED`.
- **Personal UI/UX Audit:** Visually noisy `612`-line screen: renders **3 top term cards + horizontal chip strip + `TermGlance` (9 nested `Field` boxes inside a `Panel`!) + `TermImpact` side panel** (`D-06`). Creates classic card-box clutter before letting admins edit term deadlines or switch active terms.
- **Checkpoint Status:** `VH-04` FAIL (heavy nested boxes & triple-card redundancy), `VH-06` PARTIAL, `DS-02` FAIL. Severity: **P1**.
- **Mitigation Options:**
  - *Option A:* Replace the 3 redundant top cards + chip strip with a single clean Term Selector bar (`Active · Upcoming · Past`) + 1 crisp hairline-divided Deadline & Calendar grid (zero nested `Field` borders) (`D-06`, `D-05`).
  - *Option B:* Convert to a crisp Master-Detail layout: compact left term list (`280px`) and clean right term timeline/deadline editor.

#### 53. `CourseCatalogPage` (`/courses`)
- **File & Evidence:** [CourseCatalogPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/courses/pages/CourseCatalogPage.jsx) · **Evidence:** Source-only.
- **Personal UI/UX Audit:** Admin catalog table (`241` lines). Uses `.table-fill` (`D-05`), red `CORE` / accent highlights (`D-01`), and implicit click rows (`D-13`).
- **Checkpoint Status:** `DS-02` FAIL, `US-20` PARTIAL, `VH-06` PARTIAL. Severity: **P2**.
- **Mitigation Options:**
  - *Option A:* Update color tokens (`D-01`), drop `.table-fill` lock (`D-05`), and add explicit `"View / Edit ›"` row affordances (`D-13`).
  - *Option B:* Include quick inline `Prerequisites count` tooltip & major tag pills on catalog rows.

#### 54. `CourseDetailsPage` (`/courses/:courseId`)
- **File & Evidence:** [CourseDetailsPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/courses/pages/CourseDetailsPage.jsx) · **Evidence:** Source-only.
- **Personal UI/UX Audit:** Wraps course attributes inside nested bordered `Field` boxes (`D-06`) + **4 colored hour tiles inside `Panel`** (`Lecture`, `Tutorial`, `Lab`, `Total` — unnecessary mini-cards!) and uses static `backTo` (`D-08`).
- **Checkpoint Status:** `VH-04` FAIL (nested tiles & `Field` boxes), `UX-06` FAIL, `DS-02` FAIL. Severity: **P2**.
- **Mitigation Options:**
  - *Option A:* Replace the 4 colored hour mini-cards with a sleek segmented `"Weekly Contact Hours"` bar (`2L · 2T · 2Lab · 4 CH`), flatten `Field` cards (`D-06`), and use history back (`D-08`).
  - *Option B:* Merge `CourseDetailsPage` and `EditCoursePage` into a view/edit inline toggle header to drop a redundant route.

#### 55. `CreateCoursePage` (`/courses/new`)
- **File & Evidence:** [CreateCoursePage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/courses/pages/CreateCoursePage.jsx), [CourseForm.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/courses/components/CourseForm.jsx) · **Evidence:** Source-only.
- **Personal UI/UX Audit:** `CourseForm.jsx` (`631` lines) stacks multiple rounded sub-boxes (`Field`-style inner sections), includes a `"Cancel"` button duplicating `PageLayout` Back (`D-08`), and highlights inputs/toggles in red (`D-01`).
- **Checkpoint Status:** `VH-04` PARTIAL, `UX-06` PARTIAL, `DS-02` FAIL, `RB-01..05` `NOT VERIFIED`. Severity: **P2**.
- **Mitigation Options:**
  - *Option A:* Flatten `CourseForm` sections using subtle divider lines rather than inner cards (`D-06`), apply Cobalt focus states (`D-01`), and keep one unambiguous `"Back"` in header while keeping `"Reset"` or `"Cancel"` cleanly contextualized (`D-08`).
  - *Option B:* Open creation inside a clean wide slide-over drawer from `CourseCatalogPage`.

#### 56. `EditCoursePage` (`/courses/:courseId/edit`)
- **File & Evidence:** [EditCoursePage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/courses/pages/EditCoursePage.jsx) · **Evidence:** Source-only (delegates to `CourseForm.jsx`).
- **Personal UI/UX Audit:** Shares all `CourseForm.jsx` nested-box and red-theme issues (`D-01`, `D-06`), plus static breadcrumb `backTo` (`D-08`) when jumping directly from catalog/offerings.
- **Checkpoint Status:** `VH-04` PARTIAL, `UX-06` FAIL, `DS-02` FAIL. Severity: **P2**.
- **Mitigation Options:**
  - *Option A:* Automatically improved via `CourseForm.jsx` + `PageLayout` history back (`D-01`, `D-06`, `D-08`).
  - *Option B:* Edit directly inline on `CourseDetailsPage` to eliminate the extra route hop.

#### 57. `OfferingsPage` (`/offerings`)
- **File & Evidence:** [OfferingsPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/offerings/pages/OfferingsPage.jsx) · **Evidence:** Source-only; live N+1 `useOfferingSlots` load `NOT VERIFIED`.
- **Personal UI/UX Audit:** `OfferingsPage.jsx` fires per-offering slot fetches (`slotsById`), renders a `nearlyFull` alert card above the table (`D-06`), enforces `.table-fill` (`D-05`), and maps `Unpublished` / `Published` alongside red accents (`D-01`). Notice also in `22-admin-home.jpg` `"Publish 2 offerings"` links here, so `Back` should return to Home (`D-08`).
- **Checkpoint Status:** `VH-04` PARTIAL, `DS-02` FAIL, `RB-19` PARTIAL (potential N+1 fan-out load). Severity: **P1**.
- **Mitigation Options:**
  - *Option A:* Fold `nearlyFull` warning into a compact inline filter pill (`"Nearly full (n)"`) instead of an extra card (`D-06`), fix color palette (`D-01`), and add clear `"Manage slots ›"` row button (`D-13`).
  - *Option B:* Add bulk `"Publish selected"` checkboxes on unpublished rows so admins don't click into every single offering separately.

#### 58. `OfferingDetailsPage` (`/offerings/:offeringId`)
- **File & Evidence:** [OfferingDetailsPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/offerings/pages/OfferingDetailsPage.jsx) · **Evidence:** Source-only; slot editor dialogs `NOT VERIFIED`.
- **Personal UI/UX Audit:** `729`-line dense slot-management screen (add/edit/delete/publish slots, weekly grid/table preview). Wraps summary fields in nested cards (`D-06`), relies on red lecture/accent tokens (`D-01`), uses `uiZoom` dialogs (`D-05`), and static `backTo` (`D-08`).
- **Checkpoint Status:** `VH-04` PARTIAL, `DS-02` FAIL, `DS-11` FAIL, `UX-06` FAIL. Severity: **P1**.
- **Mitigation Options:**
  - *Option A:* Flatten offering summary header into a sleek top bar (`Course · Term · Status · Published Toggle`), remove `uiZoom` (`D-05`), and apply Cobalt/Indigo/Amber slot colors (`D-01`).
  - *Option B:* Provide a `Table | Weekly Grid` toggle right on the slot workspace so admins spot clashes immediately.

#### 59. `OfferingDuplicationPage` (`/offerings/duplicate`)
- **File & Evidence:** [OfferingDuplicationPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/offerings/pages/OfferingDuplicationPage.jsx) · **Evidence:** Source-only; duplication mutation `NOT VERIFIED`.
- **Personal UI/UX Audit:** Multi-step term-to-term offering copy tool (`541` lines). Uses stacked source/target cards (`D-06`), red selection/alert tones (`D-01`), and `.page-fill` constraints (`D-05`).
- **Checkpoint Status:** `VH-04` PARTIAL, `DS-02` FAIL, `RB-06` PARTIAL. Severity: **P2**.
- **Mitigation Options:**
  - *Option A:* Merge source & target term pickers into one compact 2-column horizontal header above the course checklist table (`D-06`), drop `.page-fill` (`D-05`), and apply `D-01` colors.
  - *Option B:* Display preview diff badges (`"Will copy"`, `"Already exists — skip"`) clearly in emerald/slate instead of red warnings.

---

### Group 10 — System & Error Pages (3 Pages)

#### 60. `DesignSystemPage` (`/design-system` — Dev Only)
- **File & Evidence:** [DesignSystemPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/system/pages/DesignSystemPage.jsx#L503) · **Evidence:** Source-only (visible link in all sidebars in evidence screenshots).
- **Personal UI/UX Audit:** Explicitly showcases and enforces the very anti-patterns targeted for removal: `GUC red` hero swatches (`D-01`), `"Day off"` dashed/tile pattern (`D-07`, line 503), `HoverLift` cursor spotlight (`D-02`), and `Field` inner card patterns (`D-06`). Also stays visible in `dev` sidebar rail across all screenshots.
- **Checkpoint Status:** `DS-02` FAIL, `DS-05` FAIL, `DS-07` FAIL. Severity: **P1**.
- **Mitigation Options:**
  - *Option A:* Update `DesignSystemPage` simultaneously with the shared theme PR so it becomes the single source of truth for the new Cobalt/Slate palette, recessed free-day grid pattern (`D-07`), non-stacked cards (`D-06`), and accessible focus/disabled contrast (`D-13`).
  - *Option B:* Hide `"Design system"` behind a subtle footer/dev pill rather than occupying a top-level sidebar slot even in dev screenshots.

#### 61. `ForbiddenPage` (`/forbidden` — 403)
- **File & Evidence:** [ForbiddenPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/system/pages/ForbiddenPage.jsx) · **Evidence:** Source-only (`16` lines).
- **Personal UI/UX Audit:** Simple clean centered card (`16` lines), inherits background red/gold wash (`D-01`) and static `"Go home"` CTA without a `"Go back"` (`navigate(-1)`) recovery option (`D-08`).
- **Checkpoint Status:** `UX-06` PARTIAL, `DS-02` FAIL. Severity: **P3**.
- **Mitigation Options:**
  - *Option A:* Add a secondary `"Go back"` (`navigate(-1)`) button alongside `"Return to Home"` (`D-08`) and apply calm neutral surface palette (`D-01`).
  - *Option B:* Keep ultra-minimal centered layout inside `AppShell` when authenticated so sidebar navigation stays accessible.

#### 62. `NotFoundPage` (`*` — 404)
- **File & Evidence:** [NotFoundPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/system/pages/NotFoundPage.jsx) · **Evidence:** Source-only (`16` lines).
- **Personal UI/UX Audit:** Simple 16-line fallback, inherits global background wash (`D-01`) and lacks a `"Go back"` history button (`D-08`).
- **Checkpoint Status:** `UX-06` PARTIAL, `DS-02` FAIL. Severity: **P3**.
- **Mitigation Options:**
  - *Option A:* Include both `"Go back"` (`navigate(-1)`) and `"Go to Home"` buttons (`D-08`) on the updated neutral palette (`D-01`).
  - *Option B:* Suggest quick search (`Ctrl+K`) shortcut right on the 404 card so users can jump straight to what they typed.

---

## Part 3 — Master Findings Register (`F-001` .. `F-018`)

| ID | Scope | Domain / Check | Sev | Verified Fact / Citation | Mitigation Ref | Status |
|---|---|---|---|---|---|---|
| `F-001` | Global Theme | `DS-02`, `DS-05` | **P0** | [tokens.js](file:///d:/01_Dev/Projects/Advisa/client/src/theme/tokens.js#L94-L100) maps `tones.blue` to `#E2001A`; `statusTones.js` & `22-admin-home.jpg` show review/info states in error red. | `D-01` | `FAIL` |
| `F-002` | Global Theme Contrast | `DS-03`, `US-12` | **P0** | `tokens.js` `#8A8A8A` (3.45:1) & `#A6A6A6` (2.43:1) fail AA; `20-timetable-mobile.jpg` shows faint white-on-grey disabled Google Calendar button. | `D-01`, `D-11` | `FAIL` |
| `F-003` | Navigation (`Back`) | `UX-06`, `UX-07` | **P0** | [PageLayout.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/components/layout/PageLayout.jsx#L44-L146) hardcodes static breadcrumb parent link (`to={back}`) instead of history `navigate(-1)`. Multiple pages add duplicate Back buttons. | `D-08` | `FAIL` |
| `F-004` | Layout Stretching & Zoom | `VH-06`, `DS-11` | **P0** | [PageLayout.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/components/layout/PageLayout.jsx#L16-L108) `.page-fill`/`.table-fill` + [uiZoom.js](file:///d:/01_Dev/Projects/Advisa/client/src/theme/uiZoom.js#L7-L15) shrink UI & leave empty gaps (`06-wallet.jpg`, `15-profile.jpg`). | `D-05` | `FAIL` |
| `F-005` | Swap Experience | `UX-01`, `UX-05` | **P0** | [HomePage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/home/pages/HomePage.jsx#L567-L620) & [SwapRequestPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/swaps/pages/SwapRequestPage.jsx#L156-L399) squeeze swaps into Home side col & `360px` `MiniWeek`, split from `/eligible-swap-groups`. | `D-10` | `FAIL` |
| `F-006` | Google Auth Banner | `UX-05`, `VH-01` | **P0** | [CalendarConnectionCard.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/calendar/components/CalendarConnectionCard.jsx#L88-L174) pushes Thursday off `SchedulePage` (`19-timetable-desktop.jpg`, `21-timetable-1024.jpg`). | `D-11` | `FAIL` |
| `F-007` | Advising Editor CTA Buried | `UX-05`, `VH-01` | **P0** | [AdvisingSchedulePage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/schedules/pages/AdvisingSchedulePage.jsx#L445-L569) (`28-advising-editor.jpg`) stacks 5 cards + awkward 5-field grid hole before `Create draft`. | `D-05`, `D-06` | `FAIL` |
| `F-008` | Unnecessary / Fake Cards | `VH-04`, `VH-05` | **P0** | [Overview.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/home/components/Overview.jsx#L404-L439) `TodoCard` fake backing cards; Advisor 6th filler card (`27-advisor-home.jpg`); `TranscriptView` colored squares (`05-transcript.jpg`); `FinancialRecordsList` & `AcademicTermsPage` excess boxes. | `D-06` | `FAIL` |
| `F-009` | `"Days off"` Labels | `VH-04`, `VH-05` | **P1** | Dashed `"Day off"` rows & stat boxes across 5 display components (`Overview.jsx`, `WeeklySchedule.jsx`, `SchedulePage.jsx`, `RegisteredCoursesPage.jsx`, `DesignSystemPage.jsx`). | `D-07` | `FAIL` |
| `F-010` | Fire Trail & Auth Beams | `AI-01`, `AI-02` | **P1** | [HeroBeam.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/welcome/components/HeroBeam.jsx#L17-L33), [useLandingFx.js](file:///d:/01_Dev/Projects/Advisa/client/src/features/welcome/useLandingFx.js), [AuthScene.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/components/layout/AuthScene.jsx) WebGL fire/smoke + ripples + beams. | `D-02` | `FAIL` |
| `F-011` | Landing Vertical Flow | `AI-01`, `AI-08` | **P1** | `250vh` pinned `HowItWorks`, `rotateX(24deg)` hero tilt, hover-only `FeatureMosaic`, fake `"Coming soon"` player in `CampusTour`. | `D-03` | `FAIL` |
| `F-012` | Login Modal / Card Size | `VH-06`, `US-18` | **P1** | [AuthLayout.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/components/layout/AuthLayout.jsx#L130-L177) caps form at `400px` & hides icon at `<= 760px` height; `DemoAccounts` constrained to `340×380px`. | `D-04` | `FAIL` |
| `F-013` | Greeting & Search Bar | `VH-01`, `US-11` | **P1** | `Overview.jsx` & `StaffKit.jsx` shrink greeting to `14px` beside small `230px` `SearchPill` (`04-student-home.jpg`, `22-admin-home.jpg`). | `D-09` | `FAIL` |
| `F-014` | Print Text Pill | `VH-05`, `RB-06` | **P2** | `SchedulePage.jsx` & `ProcessedSchedulePage.jsx` show wide `"Print processed schedule"` pill crowding mobile/desktop headers (`20-timetable-mobile.jpg`). | `D-12` | `FAIL` |
| `F-015` | Pending Work Kanban / List | `VH-04`, `RB-06` | **P1** | [WorkflowDashboardPage.jsx](file:///d:/01_Dev/Projects/Advisa/client/src/features/workflowDashboard/pages/WorkflowDashboardPage.jsx#L220-L289) locks horizontal Kanban lanes inside `.page-fill` with nested scrollbars. | `D-05`, `D-06` | `FAIL` |
| `F-016` | FilterBar & Table Rows | `US-20`, `RB-06` | **P1** | `StudentsPage` wraps `FilterBar` across 2 rows (`26-student-directory.jpg`), clips emails, lacks explicit row action buttons (`DenseTable`); `PillTabs` lacks ARIA tablist. | `D-13` | `FAIL` |
| `F-017` | Plan Editor Narrow Rail | `RB-06` | **P1** | `GraduationPlanPage.jsx` crowds unplaced courses + exit-exam selectors in `300px` column beside wide term grid. | Group 7 #36 | `FAIL` |
| `F-018` | Live Runtime Checks | `UX`, `US`, `RB` | **P0** | Live keyboard traversal, form submit/error states, 200% zoom, and multi-role live mutations unverified because Chrome `DevToolsActivePort` was unavailable. | Re-run live | `NOT VERIFIED` |

---

## Part 4 — Shared-File PR Rollout Plan ([AGENTS.md](file:///d:/01_Dev/Projects/Advisa/AGENTS.md) §5.4 Compliant)

Because `client/src/theme/*`, `client/src/components/*`, `client/src/motion/*`, and `client/src/constants/*` are **shared files**, execute fixes in isolated sequential PRs coordinated with the team/Scrum Master:

1. **PR 1 — Shared Theme, Palette & Accessibility Tokens (`client/src/theme/*`)** *(Shared PR — announce in team chat)*:
   - Implement `D-01` (Cobalt/Indigo/Emerald/Amber/Crimson tokens, fix `tones.blue`, fix AA text & disabled contrast), remove `uiZoom.js` (`D-05`), remove `#E2001A` table row/alert overrides in `theme.js`.
2. **PR 2 — Shared Layout, Navigation & Common Components (`client/src/components/*`)** *(Shared PR)*:
   - Fix `PageLayout.jsx` (`navigate(-1)` history-aware `back` `D-08`, drop forced `.page-fill`/`SCREEN` height locks `D-05`), expand `AuthLayout.jsx` & strip `AuthScene.jsx` beams (`D-02`, `D-04`), enlarge & center `SearchPill.jsx` styling (`D-09`), upgrade `PillTabs` ARIA + `DenseTable` row chevrons (`D-13`).
3. **PR 3 — Public Landing & Auth Pages (`features/welcome/*`, `features/auth/*`)**:
   - Remove `HeroBeam.jsx` WebGL & `useLandingFx.js` ripples (`D-02`), flatten & shorten vertical `WelcomePage` + remove fake video player (`D-03`), enlarge `DemoAccounts.jsx` (`D-04`).
4. **PR 4 — Home Dashboards (`features/home/*`)**:
   - Remove fake stacked `TodoCard` backing sheets & Advisor filler card (`D-06`), center large `"Good morning"` + prominent search bar (`D-09`), condense `SwapCard` (`D-10`), replace `"Day off"` cells in `WeekBoard` (`D-07`), drop fixed `HomeFrame`/`StaffFrame` clamping (`D-05`).
5. **PR 5 — Student Schedule, Google Calendar Button, Print Symbol & Full-Page Swaps (`features/schedules/*`, `features/calendar/*`, `features/swaps/*`, `features/registration/*`)**:
   - Convert `CalendarConnectionCard` into a header button (`D-11`), convert Print into `IconButton` symbol (`D-12`), strip `"Days off"` labels across timetables (`D-07`), build full-page tabbed `SwapRequestPage` integrating `EligibleSwapGroupsPage` (`D-10`), and bring `Create draft` above the fold on `AdvisingSchedulePage`.
6. **PR 6 — Coordinator, Admin, Profile & Dev System Cleanup**:
   - Flatten `ProfilePage`, `AcademicTermsPage`, `FinancialRecordsList`, `CourseDetailsPage`, `WorkflowDashboardPage`, `StudentsPage` filter wrap, `GraduationPlanPage` sidebar, duplicate `"Back"` buttons (`D-08`), and update `DesignSystemPage.jsx`.

---

## Verification Gate After Implementation
Once PRs 1–6 are merged and Chrome debugging is active, execute **runtime `NOT VERIFIED` checks** from [MASTER_UI_REVISION_CHECKPOINT.md](file:///d:/01_Dev/Projects/Advisa/MASTER_UI_REVISION_CHECKPOINT.md) §10: keyboard-only Tab/Enter/Escape sweep, real login + OTP + swap + advising draft mutations, 200% zoom, and 390px/1024px/1440px visual re-capture.
