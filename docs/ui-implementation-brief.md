# Implementing the approved page designs

Read this fully before touching a page. It tells you where the designs are, what the shared
kit already gives you, and the rules the product owner (Adam) has set.

## Where the designs are

Every page has an approved design board, 1440 x 900, one per page:

- `docs/approved-designs/<Board>.dc.html`: the board's markup. The real content is between
  `<x-dc>` and `</x-dc>`. Boards made later share `docs/approved-designs/ui.css`.
- `docs/approved-designs/png/<Board>.png`: a rendered picture of the same board. **Open the PNG
  first** (the Read tool shows images), then read the markup for exact text, sizes and colours.
- `docs/approved-designs/canvas.json`: the list of boards and their titles.

The board is the target. Build the page so that, with real data, it has the board's layout:
the same regions in the same places, the same focal card, the same order of information.
Boards use invented sample data; the page must use the real data it already loads. If a board
shows a figure or an action the API does not provide, leave it out. Never invent data and never
show a control that does nothing.

## What you may and may not change

- Work only on the pages and feature components assigned to you. Other people are editing other
  pages in this same working tree right now.
- **Do not edit shared files**: anything in `client/src/components/`, `client/src/theme/`,
  `client/src/motion/`, `client/src/constants/`, `client/src/hooks/`, `client/src/api/`,
  `client/src/routes/`, `client/src/context/`, any `package.json`, and anything under `server/`.
  If you believe a shared file must change, do not change it: say so in your final report.
- Keep every behaviour. Every API call, permission check, validation, dialog, toast, link,
  `// REQ-n` comment and empty/loading/error state that exists today must still exist. You are
  re-laying-out pages, not removing features. If a page has a feature the board does not show,
  keep it and place it sensibly (a tab, a secondary button, a row action).
- No new dependencies. No new models, fields or enum values.
- Do not run `git commit`, `git add`, `git stash`, `git checkout`, `git switch` or any other
  git command that changes state. Do not start the dev servers. Do not run the seed.
- Check your work with `npx eslint <the files you changed>` from the repo root, and fix what it
  reports. Do not run a full build (several agents share the output folder).

## The look: flat liquid glass, never blank

Full rules: `docs/design-system.md` (it overrides AGENTS.md section 7). The short version:

- Flat 2D glass cards: a white tint, a hairline edge, radius 22 to 24. No drop shadows, no
  gloss, no hover lift or tilt.
- One black "ink" focal card per page (`InkPanel`). A red to dark gradient card only for the
  page's single main action.
- Sora for display numbers and hero titles (`displayFamily`), Geist for text, Geist Mono
  (`monoFamily`) for IDs, codes, times and money.
- Session colours come from `sessionTone(type)`: lecture red, tutorial rose, lab gold.
- Statuses are shown only with `StatusChip`.
- Never hard-code a colour, font or shadow when a token or theme path exists. MUI 9 has no
  system props: style with `sx` only.

## The kit (already built: use it, do not rebuild it)

`client/src/components/layout/surfaces.jsx`:
`Panel` (glass card; `flush` for tables), `InkPanel` (black card), `InkRow`, `InkNumber`,
`Metric`, `MetricRow`, `Progress`, `Ring`, `PillTabs`, `PanelBar`, `PanelTitle`, `NameCode`
(name over code), `Chip`, `Facts`, `Tile`, `BarSlot`. Read the file for each one's props.

Also: `components/layout/DenseTable.jsx` (the dense 10-row table, put inside
`<Panel flush>`), `components/layout/PageLayout.jsx`, `components/common/DataTable`,
`FilterBar`, `StatusChip`, `DetailsCard`, `EmptyState`, `ErrorState`, `LoadingState`,
`ConfirmDialog`, `FormDialog`, and `features/schedules/components/MiniWeek.jsx` (a whole week
as a small grid that stretches to the height it is given) and `WeeklySchedule.jsx`.

Good examples to copy the approach from:
`features/swaps/pages/SwapRequestPage.jsx`, `features/advisors/pages/AdvisorsPage.jsx`,
`features/workflowDashboard/pages/WorkflowDashboardPage.jsx`,
`features/schedules/components/advising/ScheduleBuilder.jsx`.

## Every page fits one screen, and no card is blank

These two rules come straight from Adam and matter more than anything else here.

1. **A page fits one screen** at 1440 x 900 without the page scrolling. `PageLayout` already
   makes every page at least one screen tall.
2. **No card holds a blank block.** Never stretch a card and leave empty space inside it, and
   never push a button to the bottom of a card with a gap above it.

How the leftover height is used:

- `PageLayout` gives the leftover height to any direct child of the page that has, or contains,
  the class `table-fill` or `page-fill`, and then pins the page to exactly one screen.
- `DenseTable` and `DataTable` add `table-fill` themselves when they have 6 or more rows: the
  rows share the height (up to 84px each) and the table scrolls inside its card. With fewer
  rows they stay compact. So a list page usually needs nothing extra.
- For anything else, put `className="page-fill"` on the element that should take the leftover
  height. It must be something that looks right at any height: a week grid (`MiniWeek`,
  `WeeklySchedule`), a chart or bar visual, lanes, a text area, or a list whose rows share the
  height (`flex: 1` on each row) or that scrolls inside (`overflowY: 'auto'`). A two-column
  page is a grid with `className="page-fill"` and `gridTemplateRows: 'minmax(0, 1fr)'`; inside
  it each column is a flex column, and one element per column has `flex: 1; minHeight: 0`.
- A card that is only a paragraph or a few facts does not stretch. If a column would be left
  short, add a second useful card under it, as the boards do.

## Finishing

Reply with: the files you changed, each page's status (done, or what is missing and why),
anything the board shows that the API cannot provide, and any shared-file change you think is
needed. Do not describe work you did not do. If lint fails on a file, say so.
