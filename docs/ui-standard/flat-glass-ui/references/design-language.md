# Flat Glass Workspace: reusable design language

These are starting values and compositional relationships, not a replacement for project rules.
Adapt brand, copy, data, roles, and framework. Keep the light canvas, ink hierarchy, flat glass,
compact controls, purposeful accents, and clear task order consistent.

## Foundations

| Role | Reference preset | Application |
|---|---|---|
| Ink | `#111111` | Titles, body, selected pills, primary action, dark focal panel |
| Secondary text | `#5E5E5E` | Supporting copy and readable labels |
| Quiet neutral | `#8A8A8A` | Meta/decorative use after contrast checks; too light for ordinary small text on white |
| Canvas | `#ECECEE`, softly lit toward `#F6F6F6` | Neutral working background |
| Surface | White at 58–66% | Frosted panels; use 74–88% for forms or overlays |
| Hairline | Ink at 6–10% | Panel edges, row rules, input boundaries |
| Action accent | `#E2001A`; text `#B8001A` | Links, focus, unread indicators, current step |
| Warm support | `#FFC20E`; text `#7A5300` | Small emphasis, completed marks on dark panels, attention items |
| Pale companion | `#F5A3AD` | Secondary category fill or soft highlight |
| Success / warning / error | `#1F7A3A` / `#A54D00` / `#C4140B` | Semantic states, labeled in words |

Brand colors can change together. A red accent must not make every action look destructive.
Choose distinct semantics, icons, and wording for danger. Keep status tokens separate from
literal color names so a palette change does not turn an old `blue` token into a surprise red.

Ambient fields should be low contrast, large, and behind content. A neutral workspace needs only
a trace of warmth. Do not put bright blobs behind small text or animate every surface.

| Surface | Fill and treatment | Shape |
|---|---|---|
| Main panel | White 58–66%, blur about 20px, saturation about 180%, 1px hairline, no shadow | 22–24px radius |
| Inner tile | Slightly whiter than parent, lighter or no blur, faint border | 14–16px |
| Ink focal panel | Opaque or nearly opaque ink, white text, readable muted labels | 22–24px |
| Floating sheet | White 82–88%, blur 24–40px, restrained shadow and scrim | 20–24px |
| Track/well | Ink 4–6%, optional hairline | Rounded to match content |
| Pill control | White tint or ink fill, minimal edge, no shadow | Fully rounded |

Avoid more than two visible surface levels. Use rules or spacing for lower-level structure.
Backdrop blur is progressive enhancement: readability must survive a solid fallback and changing
background content. Apply translucency to the surface, not to all its children.

## Typography, spacing, and icons

Reference pairing: Sora for large headings and numbers, Geist for UI copy, Geist Mono for IDs,
codes, exact times, and money. Equivalent existing fonts are fine. Use 400, 500, and 600 as the
core weights; avoid a different weight or face for every component.

| Element | Starting range | Treatment |
|---|---|---|
| Public hero | 56–96px desktop, 36–48px phone | Tight line height, editorial line breaks |
| Page title | 28–32px desktop, 26px phone | 600, tracking around −0.035 to −0.04em |
| Main section | 18–20px | 500–600 |
| Small section | 15–17px | 500–600 |
| Main body / table | 14–15px | Around 1.45–1.5 line height |
| Supporting line | 13px | Readable secondary color |
| Label / mono detail | 12–13px minimum | Never make essential content 10–11px |
| Key number | 32–40px | Tight tracking; tabular numerals where useful |

Dense data views still need readable text. Avoid global CSS zoom as a layout mechanism; preserve
user zoom and reflow naturally. Measure the actual rendered size, not just its token value.

Use a 4px spacing rhythm: 16px panel gaps, 20–24px panel padding, 12–16px inner gaps. Larger
spaces separate tasks. Match sibling card heights only when it improves scanning; do not fill
missing records with fake data or large blank filler rows.

Use one installed icon family. Navigation icons are about 18–20px; solid icon tiles about
28–36px with an icon near half that size. Icons supplement labels. Decorative icons stay out
of the accessibility tree; icon-only actions get explicit names.

## Shell and page composition

Desktop: compact rail around 220–240px, inset from the viewport by 16–20px, sticky position,
overflow only when needed. Brand at top; navigation in one predictable column; account and exit
at bottom. Selection is an ink pill with white text/icon; hover is a quiet tint. Unread counts
are small and semantic.

The main column has a sensible maximum around 1280–1320px and `min-width: 0`. Narrow viewports
get a compact top bar and temporary navigation drawer. Preserve the user's position when it
closes. Reflow content instead of preserving desktop column counts on a phone.

Page anatomy:

1. Breadcrumbs and explicit Back on nested pages.
2. Title and a small action group with one dominant action; global search if supported.
3. A one-sentence instruction or context line.
4. Optional compact summary that helps the task.
5. Main work area; secondary detail behind a view switch, drawer, or disclosure.

Reveal the main task in the first viewport at normal readable sizing. About 1–1.5 desktop
screens is useful for routine task pages, not an absolute height limit. Marketing, complex
editors, and phone agendas may be longer. Fix hierarchy before adding nested scroll regions.

## Components and states

### Actions and fields

- Primary: near-black filled pill, white label. Secondary: clear/light pill, ink label.
  Tertiary: accent text. Danger: explicit destructive wording and distinguishable danger tone.
- Heights: small 34px, regular 42px, large 50px. Increase touch targets on phones. Input corners
  around 12–14px; auth controls may share a 12px shape.
- Hover changes tint/edge; press may scale to 0.98. No elevation, glow, or bounce loops.
- Focus has a visible accent outline or halo, independent from hover and selected states.
- Labels sit above fields. Placeholder is an example, never the sole label. Errors stay with
  their fields. Keep input on failure and announce submission results.
- Cancel precedes Save. Prevent duplicate submission. Use dialogs for short forms and pages for
  complex editors. A live summary is optional when it materially helps a decision.

### Tables, filters, and view controls

Sentence-case muted headers, thin rules, about 50–60px data rows, bold name above a smaller mono
identifier, right-aligned numbers, visible row selection. An accent edge can reinforce selection
but is not its only signal.

Search first, relevant filters next, Clear when active. Controls align and wrap. An ink pill
selects a table view; underline tabs can distinguish top-level sections. Keep each use consistent.

Ten rows is a density starting point, not a backend contract. Page sizes, totals, queries, and
next/previous actions must agree. Preserve view/filter/sort state. Do not silently slice server
data to fit the screen. Provide visible keyboard-openable record actions and proper table header
semantics. Phones get deliberate overflow or reflow without losing columns' information.

### Summaries and workflows

One meaningful focal element is enough. An overview can pair a warm next-action tile with an ink
attention panel and large main view; a detail page can use one ink identity panel. Do not force
metrics onto every page or repeat a value in multiple tiles.

Steps communicate done/current/upcoming with text plus check/dot treatment. On ink, gold can
mark done, accent current, neutral upcoming. A restrained accent-to-warm gradient encodes real
progress or quantity. Category colors in a schedule/chart use a stable legend. Text, icons,
and accessible details carry meaning without color or hover.

### Overlays and recovery

Floating sheets are denser and more opaque than panels. Give them a title, close control, focus
management, Escape, and focus return. Drawers preserve list context; modals isolate short
decisions. Do not stack overlays unnecessarily.

Global jump search, if supported, has a prominent input, compact results, arrows/Enter/Escape,
and a no-results state. Show the platform-appropriate shortcut.

Loading uses content-shaped skeletons. Empty explains why and gives a useful next action.
Error offers retry/recovery; a fetch failure must not appear as empty. Toasts confirm outcomes;
errors requiring action remain available. Important messages also belong near the task.
Disabled controls need a nearby reason when it is not obvious.

## Motion and public surfaces

Use 150–250ms hover/focus, 250–450ms view changes, optional 450–800ms entrances/count-ups.
A 40–60ms stagger on the first few items is enough. Prefer a small fade/translation to elastic
squash. Never delay input, restagger every query change, or leave blur on readable content.
Reduced motion removes movement and perpetual loops.

Public pages may be expressive: dark opening, oversized statement, one accented phrase,
floating navigation, and authentic app previews. Light feature sections, asymmetric demo
mosaics, workflow explainers, help, and a closing action are options when the product needs them.
Rich lighting and pointer/scroll effects are optional marketing enhancements with static
fallbacks. Essential content remains visible without hover or animation.

Auth bridges the modes: warm quiet background, one light form, optional dark product showcase
on wide screens. Hide the showcase on phones before shrinking the form. Credentials, demo
passwords, private data, institution names, and domain rules do not belong in reusable artifacts.

## Acceptance checks

Check populated desktop, intermediate, and phone views, long labels, and realistic record counts.
Verify keyboard navigation, focus return, text zoom, reduced motion, and overlays. Check contrast
on the actual composited surface, not just a white token swatch. Aim for 4.5:1 ordinary text and
clear control boundaries. Screenshots alone do not establish accessibility compliance. Document
untested states instead of implying a full audit.
