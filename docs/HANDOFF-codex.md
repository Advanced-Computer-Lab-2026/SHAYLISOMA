# Handoff to Codex: Advisa UI redesign

## Where things stand

**Branch and commits**
- Branch: `ui-huly-light`. Nothing is pushed.
- Never push to or commit on `main`. PRs go to `main` only when Adam approves.
- Last commit: `92f812b WIP: page redesign pass`.
  - It is half-finished work from 4 agents that stopped at a usage limit.
  - It builds (`npx vite build`) and lints clean (`npx eslint src`), but it was **not visually reviewed**.

**Repo and run setup**
- Repo: `C:\Users\Adam\Desktop\ACL\SHAYLISOMA`. Client is in `client/` (React 19, MUI 9, motion/react, Vite). Server is in `server/` (Express 5, Mongoose 9).
- Read first: `docs/design-system.md`. It is the design rules and overrides AGENTS.md §7, which is outdated: blue palette, 3D hover.
- Live style guide: `/design-system`, in dev builds, logged in.
- Demo accounts:
  - Password for all: `Demo@2026`.
  - Accounts: `admin.demo@guc.edu.eg`, `coordinator.demo@guc.edu.eg`, `advisor1.demo@guc.edu.eg`, `advising.student.demo@student.guc.edu.eg`, `normal.student.demo@student.guc.edu.eg`, `schedule.student1.demo@student.guc.edu.eg` (has a processed schedule).
- Seed **only** a local or in-memory DB, never the Atlas DB in `server/.env`.
  - Seed command: `cd server && MONGO_URI=<local> node src/seed/seed.js`. It drops the DB.
- Never commit `.env`. Never print secrets.

## What Adam wants (his words, condensed)

1. **Flat 2D liquid glass, nothing 3D.** No gloss, bevels, inset or drop shadows, glows, tilt or lift. Done in the design system: tokens, theme and shared components.
2. **Redesign every page** for efficiency and a clear, smooth flow, and fix every irregularity: alignment, spacing, sizes.
3. **No long pages.**
   - The main content must be visible without scrolling at 1440×900.
   - A page should be no taller than about 1.5 screens.
   - Use tabs (keep the tab in the URL with `?tab=`), pagination at 10, side-by-side columns and drawers.
   - The **transcript** (about 3100px) and the **advising schedule** (about 3600px of stacked selects) are the worst offenders.
   - The **timetable** must fit one screen.
4. **Home dashboard, all roles:**
   - Remove useless cards: the "Credit hours" tile, the row of stat tiles above the main content, and the split "Your schedule · Step 3 of 4" bar.
   - Align everything to one grid, with no ragged rows.
   - Make it readable and not crowded.
   - The **"Your steps" card must be BLACK** (dark ink card, flat; gold "1 / 5" pill, gold check for done, red dot for current, grey for upcoming), like the landing page mock.
5. **Every Home change must also be mirrored** in the landing page's dashboard mock, `client/src/features/welcome/components/HeroAppMock.jsx`.
6. **LATEST and most important feedback:** "You removed the taste from everything. I said efficient but it should still look good. This looks too blank. It still needs to look satisfying for the eye: very clean and catchy."
   - Flat does **not** mean empty. Bring back visual richness without 3D:
     - confident colour accents (GUC red `#E2001A`, gold `#FFC20E`, rose `#F5A3AD`, ink `#111`);
     - tinted section headers and icon tiles in solid colour;
     - the dark ink card as a focal point;
     - bold display numbers (Sora);
     - coloured status and session tints;
     - subtle gradient fills (red→gold) for progress or a hero;
     - good whitespace rhythm;
     - the drop and stagger entrance motion.
   - Think of Linear, Vercel or Apple's flat glass: clean, but with character.
   - Before changing more pages, raise the design system's visual appeal and get Adam's OK on `/design-system`. He wants to be asked before big visual decisions ("u didn't take my opinion").

## Known issues and to-dos

- **Review the WIP commit page by page.** Screenshot every role and page at 1440×900, plus 390px for student pages, and fix what's broken or bland.
  - Areas touched: home, schedules, registration, preferences, templates, transcript, courses, offerings, students, users, advisors, advisor inbox, auth, and the shell.
  - Agents may have changed `client/src/features/schedules/api.js`, `advisorStudents/api.js` and `schedules/components/advising/slotOptions.js`. Verify no API behaviour changed. This was meant to be a visual-only pass.
- `client/src/features/offerings/components/OfferingForm.jsx` and `SlotForm.jsx` got whitespace-only prettier changes in commit `aa85bb3`; they're teammates' files. Ask Adam whether to revert them.
- Teammates' files changed in this branch must be flagged in the PR description: the seed planner, schedule templates, the swap page, and the team seed test.
- AGENTS.md §7 should be updated to point at `docs/design-system.md`; ask first, since it's a team doc.
- The in-memory Mongo used for e2e (`scratchpad/e2e/mongo-rs.mjs`, port 27998) died. Restart it before running the API or the integration tests.

## How to verify

- `cd client && npx eslint src && npx vite build && node --test src/features/schedules/tests/weekly-calendar.test.js`
- Server unit tests:

  ```sh
  cd server && ANTHROPIC_API_KEY= JWT_SECRET=test-only-secret-with-at-least-32-characters SMTP_HOST= MONGO_URI=mongodb://127.0.0.1:1/unused node --test $(find src -name "*.test.js" -not -path "*/integration-tests/*")
  ```

  Expected: 312 pass.

## Domain reminder

- GUC structure: major/semester → **Groups** → **Tutorials** → students. The label format is "Group N · Tutorial T".
- A swap trades a student's **whole tutorial schedule** with another tutorial (any group, same courses). Never a single session.
