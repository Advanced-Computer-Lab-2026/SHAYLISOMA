# UI extraction from `ui-huly-light`

Reviewed 6 November 2026. Source commit: `1e295eb`. Branch pulled with fast-forward only.

The reusable direction is **Flat Glass Workspace**: soft translucent panels on a neutral field,
strong ink hierarchy, red/gold/rose accents, compact data views, and clear next actions. The best
parts are the visual relationships and page composition, not any university-specific content.

The source has three related modes: a restrained working app, a cinematic public page, and a
warm authentication bridge. Preserve that distinction when standardizing it.

## Deliverables and use

- [Copy-and-paste prompt](flat-glass-ui/references/prompt.md)
- [Reusable skill](flat-glass-ui/SKILL.md), installed locally as `$flat-glass-ui`
- [Detailed visual language](flat-glass-ui/references/design-language.md)
- [All 42 page modules inventoried](PAGE-INVENTORY.md)
- [Current-run screenshots](evidence/), numbered in the table below

Example invocation: `Use $flat-glass-ui to style this product's records and detail screens,
preserving its existing stack and workflows.`

The reusable files keep the palette as an optional reference preset and abstract the product,
roles, terminology, and workflows. They contain no account credentials, seeded user records,
university rules, database setup, or requirement-specific behavior.

## Scope and evidence

Inspected the current theme/tokens, shell, shared surface components, tables, filtering, forms,
feedback, motion, public/auth layouts, route registry, page composition patterns, and all page
modules' component/title inventory. Captured 31 rendered screens/states using a fresh isolated
local replica-set database populated with the project's demo seed. The configured database and
`.env` were not changed. Screenshots contain demo records.

Desktop captures use 1440×900, laptop 1024×768, phone 390×844. Existing automatic UI scaling was
left active: `fitZoom()` gives 0.92 at 1440×900 and 0.85 at 1024×768. These images therefore show
the current product, not proof that its layouts fit at unscaled readable sizes.

This is a design extraction and representative rendered review across every role, **not a full
end-to-end acceptance test of every route/state**. The inventory explicitly distinguishes
captured pages from source-only coverage. Offscreen content, all editor permutations, submission
errors, print/PDF output, OAuth, screen-reader behavior, 200% text zoom, reduced-motion runtime,
and every keyboard path were not comprehensively exercised. No real emails were sent.

## What to standardize

| Area | Observed language | Reusable rule |
|---|---|---|
| Canvas | Neutral grey, faint red/gold/rose ambient washes | Soft atmosphere behind readable content |
| Surfaces | Flat white translucency, thin hairlines, broad corners | Tint and blur provide depth; avoid shiny 3D effects |
| Focal point | Ink steps/identity panels; warm next-action tile on Home | Make one task or decision visually dominant |
| Type | Sora display, Geist UI, Geist Mono data | Separate headings, prose, and precise information |
| Color | Red action, gold emphasis, rose companion, semantic statuses | Small purposeful palette with independent status meaning |
| Navigation | Inset rail, ink active pill, account below, jump search | Predictable orientation and reversible navigation |
| Lists | Name over code, restrained headers, thin rules, ink pager | Dense but readable records, complete pagination |
| Details | Compact summary, facts, tabbed supporting information | Prioritize useful context without stacking everything |
| Forms | Labels above inputs, short groups, optional live dark summary | Preserve clarity and feedback in editing tasks |
| Schedule | Category fills, readable labels, consistent legend | Meaning beyond color and full detail without hover |
| States | Content-shaped skeletons, purposeful empty/error messages | Every state has an explanation and recovery action |
| Motion | Tint hover, press dip, shared entrances/count-ups | Confirm change; avoid delaying or replaying the work |

### Representative evidence

The normal-student overview shows the core composition: warm next action, readable main task,
ink attention panel, and a consistent supporting column.

![Normal-student overview](evidence/18-normal-home.jpg)

The transcript shows the stronger record pattern: one compact summary row followed by a single
tabbed table, rather than several long tables.

![Transcript](evidence/05-transcript.jpg)

The course form shows useful asymmetry: grouped fields on the left and a concise ink summary
on the right. This is a pattern to adapt when the summary helps, not a mandatory form layout.

![Course form](evidence/25-course-form.jpg)

The public hero is intentionally more expressive. Its lighting and large type should remain a
public-page option, separate from daily workspace styling.

![Public hero](evidence/01-landing-hero.jpg)

## Findings to resolve before treating the branch as a finished standard

1. **Task order and length need another pass.** In captures 19/21, the calendar setup card and
   summary push the lower timetable below the first viewport. Capture 28 places a large student
   facts card and supporting information before the draft action. Capture 31 is a very long
   grouped work queue. Keep the task dominant; use compact summaries, tabs, and disclosure.
   Do not fix these by shrinking text or silently hiding records.
2. **The style is not yet uniformly flat.** Captures 04/18/22/27/30 show two backing sheets above
   the black attention card. `home/components/Overview.jsx` explicitly retains this stack.
   `theme/tokens.js` still exports older shiny `glass.*` recipes beside the newer `liquid.*`;
   `ToastProvider.jsx` retains icon drop/inset shadows. Prefer the flat working surfaces as the
   reusable default and keep floating-sheet treatment deliberate.
3. **Readability must be checked after scaling.** `theme/uiZoom.js` shrinks the root to 85–100%.
   Several Home metadata styles are 11–12px before this reduction. Capture 21 shows cramped,
   heavily truncated timetable text at laptop width. Preserve the density through layout;
   do not carry automatic root scaling into the generic skill.
4. **Muted text has contrast risk.** Token calculations on opaque white give `#8A8A8A` 3.45:1
   and `#A6A6A6` 2.43:1, compared with `#5E5E5E` 6.48:1. Small informational labels using the
   lighter colors need adjustment. Actual translucent backgrounds require composited checks;
   these token calculations do not establish page-level compliance. Disabled text is a separate
   state and should not be mistaken for readable helper copy.
5. **Phone reflow works, but remains lengthy.** Captures 16/17 retain identity and navigation;
   the long email breaks awkwardly. Capture 20 stacks every schedule day below setup and summary
   cards. A day switch or compact agenda is a reusable improvement, rather than forcing the
   full desktop week or all its preamble onto a narrow screen.
6. **Keyboard semantics need behavioral verification.** `PillTabs` in `layout/surfaces.jsx`
   sets tab roles/selection but does not implement the usual roving focus/arrow-key model.
   `DenseTable` makes whole rows Enter-operable; verify header relationships and provide a
   discoverable record link/action. Opening/closing the dialog, drawer, and jump search was
   observed, including Escape dismissal of search; this does not prove all focus paths.
7. **Token/component vocabulary has drift.** Theme, auth, Home, `surfaces.jsx`, and page-level
   styles repeat colors, radii, and text sizes. `tones.blue` now means red. Both `DataTable` and
   `DenseTable` remain in use with distinct paging strategies. Consolidation should preserve
   existing callers and API counts. Do this in the separate shared-file PR required by AGENTS.
8. **Docs and visual source disagree in places.** AGENTS §7 describes blue/Geist, while the
   branch renders red/gold with Sora display type. `docs/design-system.md` describes the newer
   direction but still states rules contradicted by some components. The landing mock also
   includes illustrative fixture content. The extraction records the observed branch without
   changing team policy or treating mock content as product truth.

## Capture steps and health

Health is a design observation for the visible state, not a functional acceptance result.

| Step | Screen / state | Health and implication | Evidence |
|---|---|---|---|
| 01 | Public hero | Strong identity; keep cinematic treatment optional | [Image](evidence/01-landing-hero.jpg) |
| 02 | Public feature mosaic | Clear product demonstrations; small demo text and hover dependence need care | [Image](evidence/02-landing-features.jpg) |
| 03 | Login | Clear form/showcase split; showcase can disappear on small screens | [Image](evidence/03-login.jpg) |
| 04 | Advising student Home | Clear next action and empty schedule; backing sheets remain | [Image](evidence/04-student-home.jpg) |
| 05 | Transcript | Strong compact tabbed data pattern; small metadata needs contrast check | [Image](evidence/05-transcript.jpg) |
| 06 | Wallet | Clear focal balance and scannable ledger | [Image](evidence/06-wallet.jpg) |
| 07 | Transaction drawer | Preserves ledger context; many nested tiles add density | [Image](evidence/07-transaction-drawer.jpg) |
| 08 | Preferences | Clear grouped fields; repeated rows could become very long | [Image](evidence/08-preferences.jpg) |
| 09 | Design direction | Strong ink steps panel and category treatments | [Image](evidence/09-design-direction.jpg) |
| 10 | Action variants | Clear families; disabled button text is extremely faint | [Image](evidence/10-actions.jpg) |
| 11 | Form dialog | Readable sheet and above-field labels; focus paths need further testing | [Image](evidence/11-form-dialog.jpg) |
| 12 | Jump search | Compact results and distinct selection; Escape closes it | [Image](evidence/12-command-palette.jpg) |
| 13 | Empty/error/loading gallery | Purposeful recovery states; continuous ornaments optional | [Image](evidence/13-states.jpg) |
| 14 | Notifications | Clear unread grouping and inline read actions | [Image](evidence/14-notifications.jpg) |
| 15 | Profile desktop | Strong identity header and short detail view | [Image](evidence/15-profile.jpg) |
| 16 | Profile phone | Reflows; long email wrap and vertical length need refinement | [Image](evidence/16-profile-mobile.jpg) |
| 17 | Phone navigation | Recognizable inset sheet, clear selection and exit | [Image](evidence/17-mobile-navigation.jpg) |
| 18 | Normal student Home | Strong one-screen overview; timetable labels become small | [Image](evidence/18-normal-home.jpg) |
| 19 | Timetable desktop | Consistent categories; preamble pushes week below fold | [Image](evidence/19-timetable-desktop.jpg) |
| 20 | Timetable phone | Agenda reflow works; all days and preamble make a long page | [Image](evidence/20-timetable-mobile.jpg) |
| 21 | Timetable laptop | Crowded columns and truncation; global scale reaches 0.85 | [Image](evidence/21-timetable-1024.jpg) |
| 22 | Admin Home | Clear setup/queue hierarchy; compact columns and small meta need care | [Image](evidence/22-admin-home.jpg) |
| 23 | Course catalogue | Strong name/code cells and pagination | [Image](evidence/23-course-catalogue.jpg) |
| 24 | Course details | Clear facts; avoid adding low-value metrics merely for symmetry | [Image](evidence/24-course-details.jpg) |
| 25 | Course form | Useful grouped editor plus summary; action variants differ from general theme | [Image](evidence/25-course-form.jpg) |
| 26 | Student directory | Consistent filters/rows; pager falls below first viewport | [Image](evidence/26-student-directory.jpg) |
| 27 | Advisor Home | Action-oriented queue and useful ownership context | [Image](evidence/27-advisor-home.jpg) |
| 28 | Advising editor, no draft | Supporting information precedes main action; too much stacking | [Image](evidence/28-advising-editor.jpg) |
| 29 | Advisor inbox | Effective master/detail split and selected row | [Image](evidence/29-advisor-inbox.jpg) |
| 30 | Coordinator Home | Clear approval priority and workload summary | [Image](evidence/30-coordinator-home.jpg) |
| 31 | Pending work | Grouping is understandable; large repeated rows create excessive length | [Image](evidence/31-pending-work.jpg) |

## Standardization boundary

Validation: both the portable skill and installed copy pass the skill creator's validator.
All local Markdown links resolve, the 31 screenshot files have valid JPEG signatures, and the
installed skill matches the portable copy byte for byte. The reusable files were checked for
unfinished placeholders and demo credentials. Validation tooling lives outside the application;
no project dependency or lockfile changed. Application tests were not rerun for documentation.

This change adds documentation, evidence, and a portable skill only. It does not redesign the
application, change models/business rules, or edit shared theme/components. Adopting the standard
inside Advisa still requires the team's existing shared-file process. No branch was pushed and
no commit was created.

TA explanation: the design was decomposed into tokens, shared components, page patterns, and
interaction rules. The generic prompt and skill preserve those relationships while removing
university-specific content and excluding observed defects from the reusable standard.
