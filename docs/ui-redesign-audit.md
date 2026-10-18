# Advisa UI audit — 18 October 2026

## Scope and evidence

Three specialist subagents reviewed student workflows, administration workflows, and Home/shared UI. This is a **source-based audit**, not screenshot approval. No connected browser was available; desktop heights, contrast, and phone rendering remain to be measured. File references below are relative to `client/src/features/` unless stated otherwise.

The target remains flat liquid glass with red, gold, rose and ink; a compact aligned grid; and a dark steps card. The supplied dashboard reference informs composition, not its 3D effects or redundant statistics. Main tasks should be visible at 1440×900, task pages should stay within roughly 1.5 screens, and the desktop timetable should fit one screen. Validate student flows at 390px and all layouts at 1024px. Do not achieve fit by shrinking text or concealing records.

**Redo** means reorganize the relevant layout, not rewrite business logic. **Refine** means preserve the existing structure and fix specific density/usability problems. **Keep** still requires visual validation.

## Implementation order

1. Establish common 10-row pagination, readable type, compact headers and mobile day selection. Coordinate API request limits and pager calculations; do not simply truncate responses.
2. Redesign the offering/slot editor, preferences, wallet, notifications and unbounded advising summaries. These have the strongest source evidence of excessive length.
3. Apply the approved Home composition to every role and mirror actual student Home in `HeroAppMock.jsx`.
4. Consolidate student/course detail layouts, course forms, template editing and the processed schedule screen.
5. Refine remaining lists, filters, inbox and already-compact transcript views. Finish public landing and auth polish.

## Student and scheduling pages

| Page | Decision | Evidence | Proposed layout |
|---|---|---|---|
| My schedule / staff student schedule | Refine | `schedules/pages/SchedulePage.jsx:104`; `schedules/components/WeeklySchedule.jsx:375` has a 760px minimum | Keep summary + week. Select one day on phone; account for available container width in preview columns. |
| Student schedules roster | Keep/refine | `schedules/pages/StudentSchedulesPage.jsx:33` | Preserve filters and table; 10 visible records, validate populated height. |
| Advising schedule | Redo secondary layout | `schedules/pages/AdvisingSchedulePage.jsx:402`; `MandatoryCoursesCard.jsx:54` and `PreferencesSummaryCard.jsx:39` under `schedules/components/advising/` map all entries | Retain URL Courses/Week views and 10-course paging. Compact requirements/preferences summaries with details in drawer; full-width week preview. |
| Registered courses | Refine | `registration/pages/RegisteredCoursesPage.jsx:84`; `schedules/components/StackedRows.jsx:15` maps all mobile records | Summary in header, paged mobile records; optional routed detail drawer. |
| Registered course details | Redo | `registration/pages/RegisteredCourseDetailsPage.jsx:104` stacks session sections | One meetings table/list with session type and time range instead of Lecture/Tutorial/Lab tables. |
| Eligible swap groups | Refine | `registration/pages/EligibleSwapGroupsPage.jsx:108` combines choice rail and timetable | Preserve ten choices and one preview. Phone selection control immediately above preview; avoid narrow desktop preview. Swap continues to mean whole tutorial schedule. |
| Processed schedule | Redo screen; preserve print | `registration/pages/ProcessedSchedulePage.jsx:103`; `processedSchedule.css:13` | Compact screen agenda with filters/paging. Print must continue to include every meeting regardless of selected screen page. |
| Own transcript | Keep/refine | `transcript/components/TranscriptView.jsx:98,261,426,490` | Existing URL tabs, term selector and paging already solve original stacked-table problem. Improve phone selector/summary and broad tables. |
| Student transcript | Keep/refine | `transcript/pages/StudentTranscriptPage.jsx:18` reuses TranscriptView | Apply shared refinement once; keep role breadcrumbs. |
| Preferences | Redo form presentation | `preferences/pages/SchedulingPreferencesPage.jsx:387,400,558` | Ten compact preference summaries; edit one inline or in drawer. Collapse optional note and retain visible save action and jump-to-error behavior. |
| Schedule templates | Refine list; redo editor | `scheduleTemplates/pages/ScheduleTemplatesPage.jsx:120`; `components/TemplateForm.jsx:190` | Search/group slot choices by course rather than a 360px unfiltered checkbox region. Keep publish validation and payloads. |
| Wallet | Redo density | `wallet/pages/WalletPage.jsx:23,107,122` | Ten concise transactions under compact balance focal panel; detail drawer. Current 20 padded two-line records alone imply roughly 1,300px+, an estimate rather than a measured height. |

Shared mobile timetable issue: `schedules/components/WeeklySchedule.jsx:221–290` renders all days and meetings. A selected-day agenda would improve schedule, advising and swap views together. Preserve conflict visibility; never hide overlapping sessions merely to meet height targets.

## Administration and advisor pages

| Page | Decision | Evidence | Proposed layout |
|---|---|---|---|
| Academic terms | Refine | `academicTerms/pages/AcademicTermsPage.jsx:56`; `components/AcademicTermForm.jsx:158` | Term range/deadline summary, full dates in drawer; pair related form dates. |
| Users | Refine | `users/pages/UsersPage.jsx:54,78` | Ten rows; URL filters/page; optional account drawer. |
| User details | Keep | `users/pages/UserDetailsPage.jsx:49` | Existing compact three-column card; verify long email wrapping. |
| Students | Refine | `students/pages/StudentsPage.jsx:31,291` | Keep existing drawer. Search + key filters; advanced-filter drawer with active chips; ten rows and URL state. |
| Student details | Redo | `students/pages/StudentDetailsPage.jsx:99,182,193` | Identity/next-action strip and URL Overview/Advisor history views; compact paged history. |
| Advisors | Refine | `advisors/pages/AdvisorsPage.jsx:61,75` | Row-level remove using existing confirmation and unassignment warning; ten rows. |
| Advising students | Refine | `advisorStudents/pages/AdvisorStudentsPage.jsx:59,117` | Preserve URL state; compact key filters and advanced drawer; schedule as primary detail action. |
| Advising student details | Redo | `advisorStudents/pages/AdvisorStudentDetailsPage.jsx:106,124,173` | Compact identity/workflow and Overview/Preferences views. Label blocking enum; retry failed preference load. |
| Course catalogue | Refine | `courses/pages/CourseCatalogPage.jsx:13,43` | Combine name/code; remove constant faculty column; supported search and ten rows. Never present loaded-page search as whole-catalogue search. |
| Course details | Keep | `courses/pages/CourseDetailsPage.jsx:118,131` | Preserve compact grid; group hours, validate prerequisite wrapping. |
| Create course | Redo form layout | `courses/components/CourseForm.jsx:220–315` | Paired field groups on desktop; compact mobile views with preserved draft/error navigation and Save/Cancel. |
| Edit course | Redo shared form | `courses/pages/EditCoursePage.jsx:47` | Same shared CourseForm improvement. |
| Offerings | Refine list; redo creation form first | `offerings/components/OfferingForm.jsx:392,474,579` | Details/Groups/Slots views sharing one draft; edit one slot at a time. Avoid unbounded nested groups, slots and meetings. |
| Offering details | Refine; redo editing form | `offerings/pages/OfferingDetailsPage.jsx:230,381,501` | Keep summary and paged slots; first meeting + count, remaining meetings in drawer; discoverable Add slot. |
| Advisor inbox | Refine | `advisorEmails/components/InboxView.jsx:24` | Keep two-pane/URL selection and phone navigation. Ten compact messages; bound long reading pane. |
| Advisor email details | Keep | `advisorEmails/pages/AdvisorEmailDetailsPage.jsx:7` | Existing redirect to selected inbox email is appropriate reuse. |

## Home, public pages and shared surfaces

| Page / role | Decision | Evidence | Proposed layout |
|---|---|---|---|
| Home — advising student | Refine | `home/pages/HomePage.jsx:293,306,407`; `home/components/Overview.jsx:159` | Keep wide schedule and black steps. Shorten next-action panel; compact advisor/wallet details. Phone: next action, selected day, current step; expand remaining steps/dates on demand. |
| Home — normal student | Refine | `home/pages/HomePage.jsx:370,384` | Preserve bounded schedule and steps; same glass treatment and mobile ordering. |
| Home — advisor in system | Refine | `home/pages/HomePage.jsx:778`; `home/components/Overview.jsx:244` | Queue is principal panel, next action a short strip, emails/dates secondary. Preserve six-item queue preview. |
| Home — advisor outside system | Refine | `home/pages/HomePage.jsx:767,798` | One membership explanation and inbox preview; remove repeated no-students explanation. |
| Home — coordinator | Refine | `home/pages/HomePage.jsx:667,690,694,698` | Review queue first; compact workflow distribution; advisor load secondary. |
| Home — admin | Refine | `home/pages/HomePage.jsx:639,657` | Compact semester setup and central attention queue; dates secondary. |
| Public welcome | Redo composition | `welcome/pages/WelcomePage.jsx:91–99`; `welcome/components/HowItWorks.jsx:277` | Short hero + accurate Home preview + compact role/how-it-works selector + FAQ. Current how-it-works section alone reserves 240vh on mobile and 250vh on desktop. Landing has a different purpose from a task page, but this forced length should go. |
| Landing dashboard mock | Redo for parity | `welcome/components/HeroAppMock.jsx:207,229,314,339` | Remove extra three-stat row and stacked-card illusion; match actual Home timetable orientation and steps hierarchy. Use shared presentation where practical. |
| Profile | Redo | `profile/pages/ProfilePage.jsx:93,154,182,201,222,236` | One identity header and one grouped details view; remove duplicate facts, inset/glow and hover lift. Student academic/account views can separate on phone. |
| Notifications | Redo density | `notifications/pages/NotificationsPage.jsx:24,151`; `notifications/components/NotificationItem.jsx:24,58,71,94` | Ten compact message previews with full-message dialog; URL All/Unread + page; no page-change restagger. Reposition phone actions and remove unread glow. |
| Notification popover/dialog | Refine | `notifications/components/NotificationCenter.jsx:17`; `NotificationItem.jsx:78` | Keep five previews, clamp previews, readable timestamps and full-message access. |
| Login | Keep/verify | `auth/pages/LoginPage.jsx:101`; `client/src/components/layout/AuthLayout.jsx:132` | Preserve focused form; test demo/error states and short viewport. |
| Forgot password | Keep | `auth/pages/ForgotPasswordPage.jsx:57` | Preserve focused single task and Back. |
| Reset password | Refine/verify | `auth/pages/ResetPasswordPage.jsx:115` | Check OTP/password/checklist/errors with phone keyboard; retain visible validation. |
| Forbidden / Not found | Keep | `system/pages/ForbiddenPage.jsx:15`; `NotFoundPage.jsx:15` | Existing single-state panel and Home action are compact. |
| Design system / Direction | Keep preview | `system/pages/DesignSystemPage.jsx:188,240` | Preserve current URL-tabbed preview; development-only wide-grid specimen is lower priority. |
| Shell/navigation | Keep/refine | `client/src/components/layout/AppShell.jsx:36,51,60`; `PageLayout.jsx:135` | Preserve responsive glass rail and drawer; validate header/action wrapping and keyboard navigation. |

Home data findings must be tracked separately from visual changes: advisor load failures can read like empty queues (`home/pages/HomePage.jsx:709,713,739`); coordinator distribution is derived from the first 100 students while server total can be larger (`:615,623`); admin groups completion is hardcoded while next-action selection skips it (`:583,595`). Do not silently change domain behavior in a styling pass; specify and verify these correctness fixes independently.

Shared `home/components/Overview.jsx:343` adds backing sheets and top padding to dark cards. Replace faux stacking with one flat translucent dark surface when applying the approved design.

## Shared behavior and optimization

- `client/src/components/common/DataTable.jsx:20–21,91–102`: client pages default to 10, server pages to 20. Server results are not sliced. Change request limits and displayed counts together, or implement correct subpaging; passing `pageSize={10}` alone would create inconsistent navigation.
- `client/src/theme/uiZoom.js:6–14`: at 1440×900 the current scaling formula produces 0.92. Record this in screenshots; do not count reduced text size as a compact-layout fix.
- `client/src/theme/theme.js:114–115`: body defaults are 14/13px while the design document calls for 15px list/detail body. Resolve readability deliberately before sizing layouts.
- `advisors/components/AssignAdvisorAction.jsx:17–24`: fetches all advisor pages sequentially when mounted. Reuse lookup results with explicit invalidation where appropriate.
- `offerings/pages/OfferingDetailsPage.jsx:54–64`: independent course/term lookups can be fetched concurrently. Do not change the API contract.

## WIP behavior check

Reviewing commit `92f812b` against its parent confirms `schedules/api.js` and `advisorStudents/api.js` changed only formatting/newline placement. `schedules/components/advising/slotOptions.js` adds `slotCompactLabel`, a display formatter; existing seat and option functions are unchanged. This targeted diff check is not an end-to-end regression test.

## Acceptance gate for implementation

- Capture populated 1440×900 pages, 1024px layouts and 390px student flows, including long names, full lists, errors, empty states and conflicts.
- Record actual page height and whether the principal task is above the fold. Validate at readable type sizes.
- Preserve filters and tabs through Back/refresh; keep selected records and drafts while switching views.
- Preserve permissions, validation, API semantics, confirmation flows and complete print output.
- Mirror all Home changes in the landing mock. Keep source and visual evidence distinct.
- Run relevant lint/build/tests after implementation. This audit changes documentation only and is not a completed redesign.

Team constraints: no main commits/pushes, no Atlas seeding, no secrets. AGENTS.md edits and the teammate whitespace-only form changes remain separate pending decisions. Future PR descriptions must flag teammate-owned seed planner, schedule templates, swap page and seed-test changes already on this branch.

## First implementation batch

Implemented, pending rendered review:

- Home for all roles: full-width next action and explicit main/side/secondary grid areas; flat dark glass cards with backing sheets removed; long information values wrap.
- Landing dashboard mock: uses the actual Home presentation components, correct day-row timetable and no redundant statistics. Fixture data remains decorative and inert.
- Profile: single dark glass identity header; URL-persisted Academic details/Scheduling views retain student information.
- Notifications: requests ten records per page; URL filter/page state; compact message previews with full-message dialogs; solid unread indicators and phone mark-read controls; no pagination restagger.
- Wallet: requests ten transactions per page; URL page state; compact dark balance panel and transaction rows; full transaction details in a keyboard-accessible drawer.

Client lint, production build and eight existing calendar tests pass. The production build still reports its existing large-bundle advisory. There is no connected browser in this session, so 1440×900/1024px/390px screenshots, actual page-height measurements and interaction QA are **not complete**. This batch is not final visual acceptance, and the remaining redesign work above is still outstanding.
