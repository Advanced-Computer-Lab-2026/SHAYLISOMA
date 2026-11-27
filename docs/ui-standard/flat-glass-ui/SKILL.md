---
name: flat-glass-ui
description: Apply a flat glass visual language to dashboards, portals, and workflow applications, with ink hierarchy, translucent panels, compact data views, and restrained warm accents. Use when this style is requested or established; do not replace an unrelated product's design system.
---

# Flat Glass UI

Create a calm, efficient workspace with character: softly tinted glass, confident ink typography,
one clear next action, and a few purposeful accents. Adapt the product and content; preserve the
relationships that make the style recognizable.

Read [references/design-language.md](references/design-language.md) when designing or reviewing
screens. For a standalone brief, use [references/prompt.md](references/prompt.md).

## Establish the scope

- Inspect the existing shell, tokens, shared components, and a representative working screen.
  Follow repository instructions and use the existing stack. This skill does not authorize new
  dependencies, backend changes, or a product-wide redesign.
- Identify the screen's primary task, roles, content density, important states, and target sizes.
  Infer routine details from the project; ask only about choices that materially change the result.
- In an established product, map this language onto existing components before introducing new
  ones. Report conflicts with project rules instead of silently overriding them.
- Use supplied screenshots or working screens as evidence. Distinguish source observations from
  proposed improvements; do not preserve a defect merely because it appears in a reference.

## Preserve the visual identity

- Neutral light canvas, very soft ambient color, translucent white panels, thin dark hairlines.
  Keep text fully opaque. Use a solid surface fallback when blur is unavailable.
- Ink carries headings, selected navigation, and primary actions. One dark focal panel or compact
  accent-led next-action area anchors the composition when useful; do not add a hero to every list.
- One brand accent, one warm supporting color, and an optional pale companion tint. The reference
  preset is red, gold, and rose, but retain an established brand palette. Status colors remain
  independent from brand colors and always have text labels.
- Geometric display headings, a readable neutral sans for body, and mono for identifiers and
  precise data. Prefer the project's available fonts over adding new ones.
- Large rounded panels, smaller rounded inner tiles and inputs, pill buttons and navigation.
  Separate surfaces using tint and borders. Avoid bevels, shiny rims, card shadows, hover lift,
  tilt, and perspective. Floating overlays may use a restrained shadow.
- Visual richness comes from composition, readable type, a meaningful metric, small icon tiles,
  semantic color, and deliberate whitespace. Avoid both a wall of identical cards and empty
  oversized panels.

## Compose the workflow

Use the page's job to choose the layout:

- **Overview:** next action, main work area, dark steps or attention card, concise supporting
  information. Align them to a shared grid; adapt its shape to actual content.
- **Records:** compact header, search and filters, one main table, honest pagination. Put the
  name and secondary identifier in one cell. Keep numeric columns aligned.
- **Details:** identity or summary, compact facts, related information in tabs or a drawer.
- **Forms:** short labeled sections, inline errors, visible Cancel and Save, pending/success
  feedback. A live summary is optional when it helps the decision.
- **Time-based views:** readable desktop grid; a day selector or agenda on phones. Keep every
  item's full details accessible without relying on hover.

Keep the main task near the top. Use tabs, pagination, and progressive disclosure to manage
length without hiding required information, falsifying totals, or discarding drafts. Preserve
meaningful view/filter state through navigation using the host application's conventions.

## Match interaction to context

Hover changes tint or border; press may dip slightly. Selected items have an unmistakable fill
and accessible state. Keep a visible keyboard focus ring. Global search may use Ctrl/Cmd+K when
the product supports it; do not add a global feature solely to decorate a screen.

Use short entrances, optional count-ups, and progress transitions through existing motion
primitives. Inputs remain usable throughout. Avoid repeating entrances during sorting or paging.
Respect reduced motion, and offer static equivalents for ambient or scroll-driven effects.

The public landing page may use larger editorial type, a dark hero, authentic product previews,
and optional richer lighting. Authentication may use a dark showcase beside a light form.
These are separate modes, not permission to put cinematic effects inside a daily workspace.

## Verify and hand off

- Inspect rendered desktop, intermediate, and phone layouts with populated and long content.
  Suggested reference sizes: 1440×900, 1024×768, and 390×844; use the product's real targets.
- Check focus, keyboard operation, accessible names, readable contrast over translucent layers,
  text zoom, reduced motion, overlays, and loading/error/empty/disabled states. Do not claim full
  accessibility compliance from screenshots.
- Do not shrink the entire interface or make text tiny to satisfy a one-screen target. Reflow or
  simplify the hierarchy instead. Keep print/export output complete when relevant.
- Run checks appropriate to code changed. For documentation-only work, validate the skill and
  links; a full application test suite is unnecessary.
- Explain what changed, which screens/states were checked, and what remains unverified.
