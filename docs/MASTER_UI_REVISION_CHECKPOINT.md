# Master UI/UX Revision Checkpoint

> Design the experience, not just the screen.
>
> Make the user's next step obvious. Make every exception intentional.

**Version:** 1.0  
**Purpose:** A repeatable, evidence-based UI/UX audit, revision and release gate for human designers, developers and AI coding agents.  
**Scope:** Every screen, component, user journey, supported viewport and relevant interaction state.  
**Source:** GUC Advanced Computer Lab (ACL), *UI/UX · Design with AI*, instructor edition, October 2026, pp. 1–34.

This document translates the workshop into operational checkpoints. The six principles and pattern trade-offs are source-derived; the checkpoint IDs, severity labels, evidence requirements and release gates are implementation conventions added to make the revision repeatable. They are not additional rules attributed to the lecture.

---

## 0. Operating instructions

Do not treat this as a cosmetic redesign prompt. Assess whether the existing product enables users to accomplish their goals, then improve the interface without silently changing its requirements.

- [ ] Inventory all routes, screens, shared components and important user journeys before editing.
- [ ] Identify the actual users, their goals, context, constraints and most frequent tasks.
- [ ] Capture the current UI and record existing problems before changing it.
- [ ] Inspect existing design tokens, components, interaction conventions and product requirements.
- [ ] Preserve functional capabilities, data integrity, permissions and existing business logic unless a change is explicitly authorized.
- [ ] Evaluate the six checkpoints in this document against every applicable screen and journey.
- [ ] Compare alternatives where the appropriate design is not obvious; justify the chosen solution.
- [ ] Implement through the shared design system rather than adding isolated visual patches.
- [ ] Verify the rendered result and actual behavior; do not infer usability from source code or a static screenshot alone.
- [ ] Record unresolved issues, trade-offs, exceptions and unavailable evidence.

### Checkpoint status

| Status | Meaning |
|---|---|
| PASS | Requirement is met and supported by evidence. |
| FAIL | Requirement is applicable but not met. |
| NOT VERIFIED | Evidence or access is insufficient; do not count as a pass. |
| N/A | Requirement is genuinely inapplicable; document the reason. |

### Issue severity

| Severity | Definition |
|---|---|
| P0 — Blocker | A critical task cannot be completed, or a dangerous/unintended action or serious loss of data is possible. |
| P1 — Major | A core journey is confusing, inaccessible, unreliable or significantly obstructed. |
| P2 — Moderate | Avoidable friction, inconsistent presentation or discoverability issues that do not block completion. |
| P3 — Minor | Localized polish or low-impact consistency issue. |

Do not manufacture findings to fill a checklist. A design exception may be valid if its purpose and evidence are documented.

---

## 1. Think like a user — goals and journey

**Source:** pp. 3–6. The booking example demonstrates why generic marketing text, a vague action and scattered decision information make a real task difficult. Its redesign puts the specific experience, price, date/time selection and availability action together.

**Core question:** Can the intended user understand what this screen is for and complete the next meaningful step?

### Checkpoints

- [ ] **UX-01 — User:** The intended user and their context are identified.
- [ ] **UX-02 — Goal:** Each screen has a clear purpose tied to an actual user task.
- [ ] **UX-03 — Journey:** The flow covers discovery, evaluation, selection and confirmation, or the corresponding stages appropriate to this product.
- [ ] **UX-04 — Orientation:** The title and navigation make the current location and purpose understandable.
- [ ] **UX-05 — Decision information:** Information necessary to decide appears before the user must act.
- [ ] **UX-06 — Proximity:** Related information, required inputs and the corresponding action are grouped logically.
- [ ] **UX-07 — Action clarity:** The main action uses a specific verb and object; its result is predictable.
- [ ] **UX-08 — Next step:** Completion, cancellation and failure provide a meaningful route forward; avoid dead ends.
- [ ] **UX-09 — Requirements:** Every required capability remains available through the redesigned journey.
- [ ] **UX-10 — Task sequence:** Screen order reflects user decisions, not merely backend data structure or a feature list.

### Journey map template

| Stage | User question | Information required | User action | Result / next step |
|---|---|---|---|---|
| Find | What is available? | Relevant options | Search or browse | Evaluate |
| Evaluate | Is this suitable? | Key details, conditions, cost or equivalent | Inspect / compare | Choose |
| Choose | What do I need to specify? | Required choices and constraints | Select / enter | Confirm |
| Confirm | Did it work? | Outcome, consequences, follow-up | Continue / recover | Next task |

Adapt this sequence to the actual product; do not force a booking metaphor onto unrelated workflows.

### Revision decision

Prefer task-specific labels over vague CTAs, and surface decision-critical information rather than generic introductory content. Keep supporting information when it genuinely helps the user decide.

**Acceptance test:** Walk through the most important task from its real starting point. At each stage, record the goal, information needed, action taken and observed result. A task must be completable without unexplained navigation or missing decision information.

---

## 2. Visual hierarchy — attention, grouping and whitespace

**Source:** pp. 7–11. The event example replaces nested boxes and equally weighted actions with a readable event overview and a clear registration action. The empty-state example distinguishes useful whitespace from an unexplained blank screen.

**Core question:** Does the visual structure direct attention to the information and action that matter most?

### Checkpoints

- [ ] **VH-01 — Hierarchy:** The title, key information and primary action are distinguishable from supporting content.
- [ ] **VH-02 — Grouping:** Related information is organized through meaningful headings, spacing, alignment or dividers.
- [ ] **VH-03 — Card necessity:** Each card represents an independent item, self-contained summary or a deliberately isolated action/context.
- [ ] **VH-04 — Card restraint:** Avoid nested or repetitive containers for ordinary fields, labels and related details.
- [ ] **VH-05 — Action weight:** The main action is visually stronger than secondary and tertiary actions in the same decision area.
- [ ] **VH-06 — Redundancy:** Remove duplicated headings, repeated labels and decorative wrappers that provide no additional meaning.
- [ ] **VH-07 — Spacing:** Related elements sit closer together; separate unrelated groups with larger gaps.
- [ ] **VH-08 — Whitespace:** Empty space supports reading, grouping or focus rather than concealing missing content.
- [ ] **VH-09 — Empty state:** Explain why content is absent and provide a relevant next action when one exists.
- [ ] **VH-10 — Scanability:** Key facts and differences can be found without reading every paragraph or inspecting every container.

### Card decision matrix

| Situation | Prefer | Reason |
|---|---|---|
| Independent comparable or selectable items | Cards or structured rows | Each item has its own identity. |
| Related attributes of one entity | Text groups, definition lists or aligned fields | Extra boxes add visual weight without separating concepts. |
| Dense comparison | A table or aligned list | Shared columns make differences easier to identify. |
| One focused decision | A dedicated action area if useful | Separates the next action from supporting details. |
| Empty collection | Explanatory empty state | Gives the user orientation and a next step. |

Cards are not forbidden. Use them when their boundary communicates meaningful structure. Avoid removing boundaries that users actually need.

**Acceptance test:** Inspect the rendered screen at its normal viewing size. Identify the first, second and third elements competing for attention. Explain why that order supports the task. Review every prominent container for a functional purpose.

---

## 3. Design systems — one product, one visual language

**Source:** pp. 12–17. The workshop shows mismatched page styles becoming coherent through shared typography, spacing, controls and color roles. Atlassian examples illustrate tokenized spacing, radius and primary-action hierarchy; Material Theme Builder illustrates named roles derived from a source color.

**Core question:** Does the interface behave and look like a single product rather than a collection of unrelated screens?

### Checkpoints

- [ ] **DS-01 — Tokens:** Shared spacing, typography, colors and corner radii are defined centrally.
- [ ] **DS-02 — Spacing:** Repeated layouts use the existing spacing scale; arbitrary values require justification.
- [ ] **DS-03 — Radius:** Inputs, cards, dialogs and other component classes have consistent radius rules.
- [ ] **DS-04 — Typography:** Page titles, section headings, body text, labels and controls use a coherent type hierarchy.
- [ ] **DS-05 — Semantic color:** Color is assigned by role (primary action, surface, text, border, status), not chosen ad hoc per screen.
- [ ] **DS-06 — Theme:** The palette remains coherent across pages and supported themes.
- [ ] **DS-07 — Buttons:** Equivalent actions use shared button variants, dimensions and interaction behavior.
- [ ] **DS-08 — Primary action:** Each decision area has one clearly dominant action where a dominant action exists; do not make every button primary.
- [ ] **DS-09 — Inputs:** Labels, control styles, sizes, focus, validation and disabled treatment are consistent.
- [ ] **DS-10 — Navigation:** Shared navigation uses consistent placement, styling and selected-state behavior.
- [ ] **DS-11 — Reuse:** Repeated patterns use shared components rather than duplicated implementations.
- [ ] **DS-12 — Exceptions:** Any departure from the design system is documented and justified by the user task.

### Token reference — examples, not mandatory product values

The workshop cites Atlassian's 8 px spacing base and examples of 4, 8, 12, 16, 24 and 32 px spacing. Example radii are 6 px for controls, 8 px for cards/containers and 12 px for large dialogs/tables. Use the project's established values if coherent; do not replace them merely to match these examples.

| Token group | Establish / verify |
|---|---|
| Spacing | Named scale and rules for intra-group vs. inter-group spacing. |
| Radius | Component-specific values for controls, surfaces and large containers. |
| Typography | Display/heading, body and control/label roles. |
| Color | Primary, on-primary, background, surface, text, border and semantic status roles. |
| Actions | Primary, secondary, tertiary and destructive variants. |
| States | Default, hover, focus, pressed, disabled and relevant loading/error treatments. |

### Implementation rule

Audit the existing system before creating another. When a shared component is the root cause, fix it centrally and verify affected screens. Derive semantic roles from a coherent palette rather than inventing a new accent color per route.

**Acceptance test:** Compare at least three representative screens where available. Check equivalent components against the same tokens and inspect whether their differences reflect meaningful context rather than drift.

---

## 4. Usability — reduce friction without removing capability

**Source:** pp. 18–27. Frequent filters remain visible while less frequent controls move into a panel; the same requirements remain supported. Other examples distinguish meaningful horizontal scrolling from inaccessible actions, short confirmations from long forms, and visible row actions from hover-only controls.

**Core question:** Can users complete frequent tasks efficiently while still discovering and using advanced capabilities?

### 4.1 Progressive disclosure, search and filtering

- [ ] **US-01 — Priority:** Most frequently used and contextually relevant controls are easiest to access.
- [ ] **US-02 — Advanced options:** Less common controls remain discoverable without cluttering the main view.
- [ ] **US-03 — Capability preservation:** Hidden advanced controls retain their functionality.
- [ ] **US-04 — Active filters:** Current filters are visible and understandable even when the full panel is closed.
- [ ] **US-05 — Reset:** Individual selections and all filters can be cleared where relevant.
- [ ] **US-06 — Feedback:** Results and result counts reflect applied filters accurately when applicable.
- [ ] **US-07 — Responsive controls:** The filter arrangement adapts to space and task frequency.

| Pattern | Best fit | Trade-off |
|---|---|---|
| Toolbar | A few frequent controls | Limited space for complex criteria. |
| Sidebar | Many recurring filters in a desktop catalog | Consumes persistent horizontal space. |
| Drawer / panel | Limited space or infrequently used options | Adds an interaction to reach hidden controls. |

### 4.2 Scrolling and data presentation

- [ ] **US-08 — Intentional scrolling:** Horizontal scrolling follows meaningful content structure rather than accidental overflow.
- [ ] **US-09 — Reachability:** Important row actions and decision-critical information remain reachable at supported widths.
- [ ] **US-10 — Representation:** Tables, lists, boards and other patterns are chosen based on comparison or workflow tasks.
- [ ] **US-11 — Discoverability:** Scrolling affordances are clear when necessary.

Horizontal scrolling can be appropriate for a workflow board whose stages run left to right. It is a poor default when an orders table hides critical actions beyond the visible columns. If a wide table genuinely needs horizontal scrolling, explicitly address action access.

### 4.3 Modals, drawers and full pages

- [ ] **US-12 — Modal purpose:** A modal serves a short, focused task or confirmation requiring contextual emphasis.
- [ ] **US-13 — Complex tasks:** Long forms or multi-step work have enough room for grouping, guidance, validation and review.
- [ ] **US-14 — Consequences:** Confirmations clearly explain the action and any irreversible consequence.
- [ ] **US-15 — Escape:** Overlays have an appropriate dismissal or cancellation path, with no accidental loss of important work.

| Pattern | Use when |
|---|---|
| Modal | Short confirmation or tightly scoped interaction. |
| Drawer | A secondary task or options panel that benefits from retaining underlying context. |
| Full page | Complex work, long forms, detailed review or tasks needing substantial space. |
| Guided form | Multiple meaningful stages help users understand or manage a complex form. |

A well-organized single-page form can be preferable to a wizard. Choose based on the task, not a blanket ban on modals or forms.

### 4.4 Forms and action discoverability

- [ ] **US-16 — Field groups:** Inputs are organized into meaningful sections rather than an undifferentiated stack.
- [ ] **US-17 — Labels:** Fields have persistent, descriptive labels rather than placeholder-only identification.
- [ ] **US-18 — Examples:** Useful examples or hints clarify expected formats where needed.
- [ ] **US-19 — Navigation:** Long forms expose progress, draft/save or back/continue controls when appropriate.
- [ ] **US-20 — Row actions:** Important actions are discoverable without relying exclusively on hover.
- [ ] **US-21 — Interaction modes:** Keyboard and touch users can find and operate important controls.
- [ ] **US-22 — Friction:** Extra steps, duplicate entries and competing controls have a clear purpose; remove those that do not.

**Acceptance test:** Perform a frequent task, an advanced task, a filter-and-reset flow and a form submission where applicable. Test actual controls rather than assuming that their presence means they work. Repeat important interactions without a mouse.

---

## 5. Real-world behavior — states, responsiveness and recovery

**Source:** pp. 28–30. The booking example includes default, loading, success and conflict states; the itinerary example compares a precise list with a time-based view; the responsive booking example changes layout between desktop and mobile rather than simply shrinking it. Accessibility is also introduced in the workshop outline and action-discoverability example (pp. 2, 27).

**Core question:** Does the interface still work when data, devices or user behavior differ from the ideal screenshot?

### 5.1 Interaction state coverage

- [ ] **RB-01 — Default:** The user knows what to do before an action begins.
- [ ] **RB-02 — Loading:** Ongoing work is visible and clearly communicated.
- [ ] **RB-03 — Repeat submissions:** Pending actions prevent unintended duplicate submission where relevant.
- [ ] **RB-04 — Success:** Completion is confirmed and the user knows where to find the result or what to do next.
- [ ] **RB-05 — Error / conflict:** The problem is explained in understandable language and the user has a recovery route.
- [ ] **RB-06 — Empty:** An empty collection or no-results state is explained and offers a useful next action where possible.
- [ ] **RB-07 — Validation:** Invalid input identifies the affected field and explains what needs correction.
- [ ] **RB-08 — Unavailability:** Unavailable controls or options communicate relevant reasons where needed.
- [ ] **RB-09 — Recovery:** Preserve useful user input when retrying is safe and practical.
- [ ] **RB-10 — Honest status:** Do not report success, completion or availability without the underlying outcome supporting it.

| State | Example feedback | Expected next action |
|---|---|---|
| Default | Choose a date and time. | Enter or select. |
| Loading | Booking in progress; do not submit again. | Wait for the result. |
| Success | Booking confirmed; find it in My bookings. | Open result or continue. |
| Conflict | The selected time is unavailable. | Choose another time. |
| Empty | No upcoming bookings yet. | Browse experiences. |
| Validation / failure | Explain what is invalid or failed. | Correct, retry or recover. |

The validation, recovery and honest-status checks extend the workshop's feedback principle into implementation acceptance checks.

### 5.2 Task-appropriate data views

- [ ] **RB-11 — View choice:** Representation reflects what the user needs to understand or compare.
- [ ] **RB-12 — Time-based data:** Consider whether a timeline or schedule better communicates ordering, gaps and timing than a plain list.
- [ ] **RB-13 — Precision:** A visual representation does not hide information needed for exact decisions.
- [ ] **RB-14 — Consistency:** Alternate views of the same data remain consistent in meaning and available information.

### 5.3 Responsive design and accessibility

- [ ] **RB-15 — Supported widths:** Test every supported viewport class; the source examples use 1200 px desktop and 375 px mobile, not mandatory universal breakpoints.
- [ ] **RB-16 — Reflow:** Layout, hierarchy and control placement adapt instead of proportionally shrinking the desktop layout.
- [ ] **RB-17 — Mobile order:** Essential summary information and actions remain in a logical reading order.
- [ ] **RB-18 — Overflow:** No accidental page overflow, clipping, overlapping text or unreachable primary actions.
- [ ] **RB-19 — Keyboard access:** Important controls can be reached and operated using a keyboard with a logical focus order.
- [ ] **RB-20 — Touch access:** Important actions remain discoverable without hover and are practical to activate by touch where supported.
- [ ] **RB-21 — Accessible names:** Interactive controls have understandable text or accessible names.
- [ ] **RB-22 — Focus and contrast:** Focus is visible, text is readable, and state is not communicated through color alone.
- [ ] **RB-23 — Content stress:** Test realistic long labels, large datasets, empty datasets and narrow supported windows.

The source teaches responsive layout and discoverability; detailed focus, naming, contrast and content-stress checks are practical extensions. This checklist alone does not establish formal accessibility compliance.

**Acceptance test:** Render at supported viewport sizes and exercise default, pending, success, error and empty states with real or controlled test data. Capture evidence for recovery, keyboard access and appropriate reflow. If a platform is intentionally desktop-only, document that scope and test supported desktop window sizes instead of pretending mobile is supported.

---

## 6. Guiding AI — deliberate design decisions

**Source:** pp. 31–34. A feature requirement is not a design brief. The workshop compares toolbar, sidebar and drawer designs, then specifies an understand → explore → choose → build → test workflow. At least one AI proposal must be rejected or modified with an explanation.

**Core question:** Are design changes justified by real user needs and validated outcomes rather than generated aesthetics alone?

### Checkpoints

- [ ] **AI-01 — Brief:** The design task specifies users, goals, requirements, constraints and success criteria.
- [ ] **AI-02 — Inspect first:** Review the current UI, real workflows, design system and implementation constraints before proposing changes.
- [ ] **AI-03 — Alternatives:** Present at least two plausible options for substantive ambiguous design decisions before implementation.
- [ ] **AI-04 — Trade-offs:** Explain each option's effect on user effort, clarity, capability and supported screen sizes.
- [ ] **AI-05 — Selection:** Select the option that best supports the actual task, with a reason.
- [ ] **AI-06 — Critique:** Reject or modify at least one AI suggestion and explain why; if no AI suggestions were used, mark this N/A.
- [ ] **AI-07 — Preservation:** Do not remove features simply because their existing presentation is cluttered.
- [ ] **AI-08 — Reuse:** Implement the decision using shared components and tokens.
- [ ] **AI-09 — Verification:** Test real workflows and states, not only the generated mockup.
- [ ] **AI-10 — Accountability:** Record design decisions, unresolved risks and any unverified claims.

### Design brief template

```yaml
screen_or_journey:
primary_user:
user_goal:
current_problems:
required_capabilities:
frequent_actions:
advanced_actions:
design_system_constraints:
supported_devices_and_viewports:
functional_constraints:
edge_cases:
success_criteria:
```

### Decision record template

```markdown
## Decision: [name]
- User problem:
- Evidence:
- Option A:
- Option B:
- Optional alternative:
- Trade-offs:
- Chosen option and why:
- Rejected or modified suggestion and why:
- Capabilities preserved:
- Verification performed:
- Remaining limitations:
```

Do not demand a lengthy alternative analysis for every trivial spacing correction. Reserve it for genuine design decisions and document the reason for an established pattern.

---

## 7. Execution protocol for a full UI revision

This protocol operationalizes the workshop's five-stage workflow.

### Phase A — Understand and inventory

- Record routes, key journeys, shared components, current tokens and supported viewports.
- Map each screen to its user goal, primary action, required information and required capabilities.
- Capture baseline screenshots and interaction evidence where possible.
- Identify common problems at the system level and local problems at the screen level.
- Complete an initial checkpoint assessment; mark unavailable evidence NOT VERIFIED.

### Phase B — Explore and decide

- Group findings by root cause, journey and severity.
- Compare plausible patterns for major layout or interaction decisions.
- Record what remains, what moves, what is consolidated and what is proposed for removal.
- Prioritize changes that unblock tasks, then reduce friction, then improve consistency and polish.
- Fix shared-system causes before isolated symptoms where practical; document expected effects on dependent screens.
- Do not implement unauthorized feature or business-logic changes.

### Phase C — Build

- Implement a coherent revision using the existing component system or explicitly approved additions.
- Keep primary journeys, data contracts and functionality intact.
- Add appropriate state handling and responsive behavior as part of the feature, not as an afterthought.
- Update related screens when changing shared patterns, or document intentionally deferred migrations.
- Keep code changes reviewable and tied to the audit findings.

### Phase D — Verify

- Re-render affected screens at representative supported viewport sizes.
- Compare before and after screenshots against the specific findings.
- Execute real or controlled end-to-end user tasks.
- Verify important interactions, empty/loading/success/error states and recovery paths.
- Run available relevant automated tests, lint and build checks where applicable.
- Record actual results, failures, exceptions and any environment or test-access blockers.
- Re-audit shared components and affected dependent screens for regressions.

### Phase E — Sign off or continue revision

- Update every applicable checkpoint with its actual status.
- Close findings only when evidence demonstrates the fix.
- Reopen findings that remain unresolved or introduce new regressions.
- Declare the scope, outstanding issues and final release-gate result.

---

## 8. Audit records and evidence

### Screen inventory

| Screen / route | User goal | Main action | Required capabilities | Supported widths | Evidence |
|---|---|---|---|---|---|
| [screen] | [goal] | [action] | [features] | [widths] | [links] |

### Findings register

| ID | Checkpoint | Screen / state | Severity | Observed problem and evidence | User impact | Proposed fix | Status |
|---|---|---|---|---|---|---|---|
| F-001 | UX-07 | [route] | P1 | [observation] | [impact] | [change] | NOT VERIFIED |

The row above is a placeholder, not an actual finding. Use one row per issue and link repeat occurrences to the same root cause where appropriate.

### Per-screen verification record

```markdown
# Screen: [name / route]

## Purpose
- Primary user:
- Goal:
- Main action:
- Required capabilities:

## Checkpoint results
| Checkpoint ID | Status | Evidence / reason | Finding IDs |
|---|---|---|---|
| UX-01 | NOT VERIFIED | | |

## Visual evidence
- Before:
- After:
- Viewport(s), state and test data:

## Interaction evidence
- Scenario:
- Expected result:
- Observed result:
- Pass / fail:

## Changes
- Shared components changed:
- Screen-specific changes:
- Capabilities preserved:
- Regressions checked:

## Exceptions / unresolved issues
- Reason:
- Impact:
- Follow-up:
```

### Minimum test coverage matrix

| Scenario | Evidence expected |
|---|---|
| Primary journey | Start, required choices, completion, observed result. |
| Secondary / advanced journey | Discoverability and functionality preserved. |
| Search and filter | Apply, inspect result, change and reset. |
| Forms | Valid input, invalid input, correction, submission. |
| Data actions | Discover, invoke, cancel or confirm, observe result. |
| Async operations | Pending, success, failure, recovery; no unintended repeat submission. |
| Empty states | Explanation and relevant next action. |
| Responsive behavior | Layout and action access at supported sizes. |
| Keyboard / touch | Reachability and usability for supported input modes. |
| Shared-system changes | Before/after checks on affected dependent screens. |

Mark genuinely irrelevant scenarios N/A with reasons. For evidence, use paths to screenshots, recordings, test output or reproducible manual test steps. A source-code inspection alone cannot prove visual or interaction quality.

---

## 9. Final release checkpoint — definition of done

### Mandatory gates

- [ ] All in-scope routes and primary journeys have been inventoried and reviewed.
- [ ] Every applicable checkpoint has a recorded status, with evidence for PASS and reasons for N/A.
- [ ] All P0 and P1 findings are resolved and verified; no critical path remains unverified.
- [ ] No required capability was removed, broken or silently changed.
- [ ] Main actions, decision information and next steps are clear in actual rendered screens.
- [ ] Shared visual and interaction patterns are coherent across the product.
- [ ] Supported viewport layouts and relevant real-world states have been verified.
- [ ] Important actions are accessible using supported input modes.
- [ ] Relevant tests and build checks have been run, or limitations are explicitly documented.
- [ ] Before/after evidence and important design decisions are recorded.
- [ ] Remaining P2/P3 issues and intentional exceptions are explicitly accepted by the responsible reviewer or remain open.

### Gate outcome

| Outcome | Condition |
|---|---|
| READY | Mandatory gates met; all remaining lower-severity exceptions explicitly accepted and documented. |
| NEEDS REVISION | A mandatory gate fails, a P0/P1 issue remains, or a lower-severity exception still requires resolution or acceptance. |
| NOT VERIFIED | Necessary access, runtime or evidence is missing; cannot establish readiness. |

Do not substitute an average score, visual polish or the number of checked boxes for successful completion of the mandatory gates. Do not claim a full audit when only selected screenshots or routes were inspected.

### Final report template

```markdown
# UI/UX Revision Report

- Scope reviewed:
- Routes / journeys reviewed:
- Supported viewport sizes tested:
- Baseline evidence:
- Final evidence:

| Domain | Pass | Fail | Not verified | N/A |
|---|---:|---:|---:|---:|
| User journey | | | | |
| Visual hierarchy | | | | |
| Design system | | | | |
| Usability | | | | |
| Real-world behavior | | | | |
| AI-guided decisions | | | | |

## Findings and resolutions
## Major design decisions and rejected alternatives
## Shared-system improvements
## Functional preservation and regression tests
## Unresolved issues, limitations and accepted exceptions
## Final gate: READY / NEEDS REVISION / NOT VERIFIED
```

---

## 10. Reusable AI coding-agent instruction

Use the following instruction alongside this file in a repository or AI coding session.

```text
Act as a senior product designer and UI/UX engineer auditing this application.
Treat MASTER_UI_REVISION_CHECKPOINT.md as the UI/UX revision standard for this task.

First inspect the application, actual user journeys, existing design system,
requirements, components, supported viewports and current rendered behavior.
Do not assume a screen is correct because its source compiles.

Audit every in-scope screen against the six checkpoint domains. Produce a
findings register with exact checkpoint IDs, affected screens, severity,
evidence, user impact and proposed fixes. Distinguish verified findings from
suspected issues and unknowns.

For major design decisions, compare plausible alternatives and justify the
selected approach. Do not blindly apply AI-generated suggestions. Reject or
modify at least one suggestion when AI alternatives are part of the workflow,
and explain the reasoning.

Preserve all required capabilities. Simplify the presentation, not the product.
Use the existing component system and semantic tokens; repair shared causes
before adding local overrides. Make the next action clear, prioritize frequent
controls, and keep advanced options discoverable. Avoid decorative cards,
redundant labels, competing primary buttons and purposeless containers.
Use layout patterns according to the actual task rather than aesthetic fashion.

If implementation is authorized, revise the affected screens and shared
components, test real interactions, verify all relevant states, and render at
supported viewport sizes. Capture before/after evidence. Run relevant automated
checks if available and disclose anything that could not be tested. Never
fabricate screenshots, test results or success claims.

Return the final report using the templates in this document. Do not mark the
revision complete until the mandatory release gates are met. If a requirement
cannot be verified, say so and report the exact blocker.
```

---

## Source map

| Workshop pages | Topic | Checkpoint section |
|---|---|---|
| 1–2 | Experience-first design; six concepts | Introduction / operating instructions |
| 3–6 | User journey and booking redesign | 1 |
| 7–11 | Cards, visual hierarchy and empty states | 2 |
| 12–17 | Design systems, tokens, primary actions and themes | 3 |
| 18–27 | Progressive disclosure, filters, scrolling, modals, forms and row actions | 4 |
| 28–30 | Interaction states, time-based views and responsive layouts | 5 |
| 31–34 | AI design briefs, alternatives, decision ownership and verification | 6 |

Professional references named in the workshop: Atlassian Design System, Google Material Design / Material Theme Builder, and U.S. Web Design System (USWDS). This file does not claim to independently verify the current versions of those external standards.

**Final principle:** Good UI/UX is a series of defensible decisions, not a collection of universally applicable visual rules.
