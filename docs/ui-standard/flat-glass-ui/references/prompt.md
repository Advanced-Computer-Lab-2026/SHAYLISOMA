# Reusable prompt: Flat Glass Workspace

Use the prompt below with a coding or design assistant. Replace the bracketed task, or append
your request after it. This prompt describes a style; it does not require a particular framework.

---

Design or refine **[product / screens / task]** using a consistent Flat Glass Workspace style.
Preserve the existing product's behavior, permissions, data, navigation, stack, and repository
rules. Inspect its tokens, components, and working screens first. Reuse what fits, and centralize
shared visual decisions instead of styling each screen independently.

The feeling is calm, precise, modern, and visually satisfying: a light neutral workspace, soft
frosted panels, confident ink typography, a clear next action, and restrained warm color.

**Visual language**

- Use a softly lit neutral canvas and translucent white panels with thin hairline borders.
  Glass is flat: depth comes from tint and blur. Avoid glossy bevels, shiny rims, heavy card
  shadows, hover lift, tilt, and perspective. Floating menus and dialogs may have a soft shadow.
- Let near-black ink carry headings, selected navigation, primary buttons, and one focal panel
  where it helps. Keep the rest quiet without turning the page into identical empty white cards.
- Retain existing brand colors. If none are set, start with ink `#111111`, light grey `#ECECEE`,
  red `#E2001A`, gold `#FFC20E`, and pale rose `#F5A3AD`. Treat them as tokens, not scattered values.
  Brand accent marks action/current/unread; status colors have independent meaning and labels.
  Use accent-to-warm gradients sparingly for progress. Do not apply a gradient to every surface.
- Pair a geometric display face with a readable UI sans and mono for precise data; use available
  project fonts. Reference pairing: Sora, Geist, Geist Mono. Titles around 28–32px, section titles
  15–20px, body 14–15px, secondary text 13px, readable small labels 12–13px. Use strong hierarchy
  and weights 400/500/600. Do not shrink the interface globally to fit content.
- Use a 4px spacing rhythm, about 16px card gaps, 20–24px card padding, 22–24px panel corners,
  12–16px input/tile corners, and pill buttons, chips, and selected navigation. Use one icon family.

**Layout and flow**

- Desktop applications get a compact inset side rail with an ink selected pill and account area
  below. Narrow screens get a compact top bar and navigation drawer. Align content to one grid.
- Start each task page with title, useful context, nested Back/breadcrumb navigation, and one
  dominant action. Keep the main job near the top; summaries support it rather than compete.
- An overview can pair a next-action area, large main work view, dark attention/steps panel, and
  concise secondary information. Lists need search/filters and one well-structured table.
  Details need a compact identity/facts section. Forms need short labeled groups and clear actions.
- Use tabs, drawers, and honest pagination to manage length. Show a bold name with a smaller
  identifier beneath it, align numeric columns, preserve meaningful view/filter state, and keep
  complete details accessible. Reflow schedules and dense data into a usable phone view.
- Keep controls consistent: ink primary, clear secondary, accent tertiary, explicit danger.
  Labels stay above inputs; errors stay beside fields. Show loading, saving, success, error,
  empty, selected, focus, and disabled states deliberately. Preserve input after errors.

**Interaction and quality**

Hover changes tint or edge; press may dip slightly. Use brief fades, restrained entrances,
optional number count-ups, and progress motion through existing primitives. Never block input
or replay a full entrance while paging/filtering. Respect reduced motion. Keep visible keyboard
focus, meaningful labels, accessible row actions, readable contrast, and overlay focus return.

Public landing and auth screens may be more expressive: larger display type, a dark showcase,
authentic product previews, and optional warm lighting. Keep those effects separate from the
daily workspace; provide static fallbacks and usable touch interactions.

Inspect the result with real content at desktop, intermediate, and phone sizes, including long
names and errors. Fix overflow and excessive stacking through layout, not tiny text. Explain
the reusable tokens/components, what was verified, and any remaining gaps. Do not claim every
route or accessibility state was tested unless it was.
