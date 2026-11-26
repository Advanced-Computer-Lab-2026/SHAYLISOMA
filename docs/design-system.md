# Advisa design system and page rules

This is the single source of truth for how Advisa looks and how its pages are laid out. It
**overrides AGENTS.md §7** where they differ (§7 still describes an older blue palette and
3D hover motion). See every piece live at **`/design-system`** (dev builds; code in
`client/src/features/system/pages/DesignSystemPage.jsx`).

---

## 1. The look: flat liquid glass (2D)

Every surface is **flat liquid glass**: a see-through white tint over a blur, with a hairline
edge, over a neutral page lit by faint GUC red, gold and rose light (`GlassBackdrop`).

**Never** add any of these. They make things look 3D, and the design is 2D:

- gloss or sheen gradients, bevels, inner (`inset`) shadows, rim lights
- drop shadows on cards, tiles, buttons, chips or blocks (floating menus and dialogs are the only exception, and they already have theirs)
- hover lift (`translateY`), tilt (`rotateX/Y`), perspective, `scale` bigger than 1.02
- glowing halos around dots, icons or buttons

Depth comes only from **blur and tint**: a tile is a little whiter than the card it sits on.

### Flat but never blank (Adam: "efficient doesn't have to look blank")

Every page must be **satisfying to look at: clean and catchy**. Flat means no 3D, NOT empty.
Give each page character with:

- **One focal element** per page: a dark ink card (`#111`, white text, gold/red accents), or a
  red → gold gradient hero strip, or a big bold number. The student Home "Your steps" card is black.
- **Solid colour accents**: icon tiles in solid GUC red / gold / rose / ink with white icons;
  coloured left bars or dots on section titles; tinted (`tones.*.bg`) chips and row highlights.
- **Bold display type** (Sora, `displayFamily`) for numbers and section heroes; strong hierarchy.
- **Colour-coded data**: session tones in timetables, status tones, progress with `gradient.progress`.
- **Rhythm**: consistent grid, generous but not empty whitespace, cards of matched heights.
- **Motion**: `StaggerItem variant="drop"` entrances, number count-ups, bars growing.
- Avoid: rows of identical white boxes, grey-on-white everything, big empty cards, tiny text.

### Tokens (`client/src/theme/tokens.js`)

| Token | What | Use |
|---|---|---|
| `liquid.card` | `rgba(255,255,255,.58)` + `blur(20px) saturate(180%)` + hairline `rgba(17,17,17,.07)` | Cards, sections (MUI `Card` already uses it) |
| `liquid.tile` | `rgba(255,255,255,.66)` + light blur + hairline | A tile inside a card (a field, an option, a list row block) |
| `liquid.groove` | `rgba(17,17,17,.05)` + faint edge | Tracks, wells, empty timetable cells, progress backgrounds |
| `liquid.gloss`, `liquid.glossInset`, `liquid.rim()`, `liquidInset` | **No-ops, kept only for old call sites.** | Don't use them; remove them when you touch a file |
| `sessionTone(type)` | LECTURE `#E2001A`/white · TUTORIAL `#F5A3AD`/`#7D0011` · LAB `#FFC20E`/`#5A3D00` | Timetable blocks and anything per session type |
| `tones.*` | green / blue (GUC red) / orange / red / gray: `bg`, `fg`, `solid` | Status (via `StatusChip`), coloured dots |
| `gradient.progress` | red → gold | Progress fills only, never decoration |
| `palette.ink[900]` `#111` | Ink | Text, primary buttons |
| `palette.accent` | GUC red `#E2001A`, link `#B8001A` | Links, focus, active page, new/unread |
| `palette.ember[500]` | Gold `#FFC20E` | Warm punctuation, lab blocks |

Never hard-code a colour, shadow, radius or font when a token or theme path exists
(`'grey.50'`, `'accent.700'`, `'text.secondary'`). MUI 9 has no system props: always `sx`.

### Buttons (from the theme, never restyled locally)

Flat liquid glass pills. Hover deepens the tint; press dips to 0.98. No lift, gloss or shadow.

| Variant | Look | Use |
|---|---|---|
| `contained` (default ink) | Ink tint `rgba(17,17,17,.86)` | **One** primary action per page/card, top right of the page header |
| `contained color="secondary"` | GUC red tint | Rare: a create action that must stand out |
| `contained color="error"` / `"success"` | Red / green tint | Confirm destroy / approve |
| `outlined` | Clear glass, ink text, hairline | Secondary actions (Edit, Print, View) |
| `outlined color="error"` | Clear glass, red text | Reject, Remove |
| `text` | Red text, faint glass on hover | Tertiary (Cancel, Replay, "View all") |

Sizes: `small` 34px (in tables and cards), `medium` 42px (page header, forms), `large` 50px
(auth only). Do not pass `sx` that changes a button's background, border or shadow.

### Type

Geist for words, **Geist Mono** for data (IDs, codes, rooms, times, money). Weights 400/500/600.

| Where | Size |
|---|---|
| Page title (`PageLayout`, h4) | 28 |
| Card / section title | h6 (15) for small cards, h5 (20) for main sections |
| Body in lists, tables, details | **15** (0.9375rem) |
| Secondary line in a row | 13 |
| Labels above values | 13, `text.secondary` |
| Values in details | 16–17, weight 600 |
| Mono data | 13 in tables |
| Smallest anything | 12 (never 10–11 for content people must read) |

### Spacing and shape

4-pt grid. Card padding **24** (`p: 3`), gap between cards **16** (`gap: 2`), gap inside a card 12–16.
Radii: cards 24, tiles 14–16, inputs 14, pills 999, timetable blocks 12–14.

---

## 2. Components (use these; don't rebuild them)

| Component | Use |
|---|---|
| `PageLayout` | Every page: breadcrumbs, Back, title, subtitle, `actions` (top right) |
| `DataTable` (+ `FilterBar`) | Every list of records. Pages 10 rows (server lists: 20). Put a secondary line inside a cell instead of another column |
| `DetailsCard` | Label/value blocks. `columns={3}` on wide pages to keep it short |
| `StatCard` | A key number. Max **4 in a row**, only the numbers that matter |
| `StatusChip` | The only way to show a status |
| `Rail` / `HistoryRail` | A workflow's steps / a history timeline |
| `SlotBlock` | A timetable block: course **name**, then the code smaller, then time · room |
| `WeeklySchedule` | The real timetable: days down the left, time across the top |
| `EmptyState` / `ErrorState` / `LoadingState` | Never a blank area or a lone spinner |
| `HoverLift` | A clickable card (flat: brightens + soft glare + faint red edge) |
| `Stagger` + `StaggerItem variant="drop"` | Card grids arriving; rows keep the default rise |
| `ConfirmDialog` / `FormDialog`, toasts, `useShake` | Feedback: **unchanged**, use as they are |
| MUI `Tabs` / `ToggleButtonGroup` (segmented) | Splitting a long page into views |
| MUI `Pagination` | Any non-table list that can grow: 10 per page |
| Side drawer (`features/students/components/StudentDrawer.jsx`) | Opening a record from a list without leaving it |

---

## 3. Page rules: efficient, clear, short

### 3.1 Every page has the same anatomy

1. **Header** (`PageLayout`): title says what the page is; subtitle says what to do here in one
   sentence; the one primary action top right.
2. **Summary**: at most one row: a few `StatCard`s or a compact `DetailsCard`. Only what helps
   the user decide what to do next.
3. **The main job**: the list, the timetable, the form. This is the biggest thing on the page.
4. **Secondary information**: behind tabs, a segmented control, a "Show all" toggle, an
   accordion, or a drawer; not stacked underneath.

### 3.2 No long pages

At 1440×900 a page should show its main job **without scrolling**, and the whole page should be
**no taller than about 1.5 screens**. If a page is longer:

- **Split it into tabs** (MUI `Tabs`, or a segmented `ToggleButtonGroup`) by what people look for.
  Keep the selected tab in the URL (`?tab=`) so Back and refresh keep it.
- **Page every list** at 10 (`DataTable` does it; elsewhere `Pagination`).
- **Put several small things side by side** on desktop (2–3 columns) instead of stacking them.
- **Collapse** rarely-needed detail (accordion, "Show more") and open records in a **drawer**.
- **Never repeat** the same information twice on one page.

Example, the transcript: a short header (student + 4 stats), then tabs **By term** (pick a term,
see that term's table) · **Completed** · **In progress** · **Remaining** · **Mandatory**, each a
paged table, instead of five long tables one under another.

### 3.3 Timetables fit one screen

A week (Sat–Thu, 08:15–17:15) must be readable **without scrolling** at 1440×900: day rows about
56–72px tall, blocks show name + code (+ time · room when there's space, otherwise in a tooltip).
Phones get the day-by-day list. Never make a timetable that needs a vertical scrollbar on desktop.

### 3.4 Smooth flow

- Lead with **what the user must do next** (deadline, pending decision, missing step).
- The same action has the same wording, button variant and position on every page.
- After an action, show the result where the user is (toast + updated row), don't navigate away.
- Empty states say **why it's empty and what to do** (with the action button when there is one).
- Forms: group fields into short titled sections (`liquid.tile`), the primary button bottom
  right, Cancel to its left. Inline validation stays exactly as it is.
- Destructive actions always confirm (`ConfirmDialog`).
- Reversible navigation: breadcrumbs + Back on every non-top-level page.

### 3.5 Fix irregularities (check every page)

- Card paddings, gaps and radii follow §1 (no one-off `p: 1.75`, `borderRadius: '19px'`)
- Headings: page h4, sections h5/h6; no mixed sizes for the same level on one page
- Text sizes follow §1 (no 10–11px content; no body below 13)
- Columns and labels aligned; numbers right-aligned in tables; mono for data
- Buttons: variants per §1; sizes consistent within a group; no locally restyled buttons
- No leftover gloss, `inset` shadows, drop shadows, glows, `translateY` hovers or tilts
- No duplicate titles (page title + identical card title right under it)
- Long text wraps or truncates with a tooltip; nothing overflows its card at 1024px
- Status always via `StatusChip`; dates `12 Oct 2026`, times `08:15`, money `EGP 1,000`
- Works at 1024px wide; student pages work on a 390px phone

---

## 4. Motion

Motion confirms; it never blocks input and stays under ~900ms. Use `client/src/motion/` only.

- Cards arrive with `StaggerItem variant="drop"`; rows with the default rise (first 12 only).
- Timetable blocks `FadeIn variant="pop"`; numbers `AnimatedNumber`; bars grow from the left.
- Hover is **2D only**: tint change, soft glare (`HoverLift`), edge colour. No lift or tilt.
- No per-row animation when paging, sorting or filtering. Respect *reduce motion*.

---

## 5. Done checklist for a page

1. Follows §3.1 anatomy; main job visible without scrolling at 1440×900; page ≤ ~1.5 screens.
2. Only flat liquid glass (§1); no 3D leftovers; buttons from the theme.
3. Lists paged; details in `DetailsCard`; statuses in `StatusChip`; states designed.
4. `npx prettier --write` + `npx eslint` clean; `npx vite build` passes; tests pass.
5. Screenshots before/after at 1440×900 (and 390px for student pages), checked by eye.
