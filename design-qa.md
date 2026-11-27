# Transcript design QA

- Reference: the annotated Farida Samir transcript screenshot and the visual hierarchy and progressive disclosure sections of `MASTER_UI_REVISION_CHECKPOINT.md`.
- Evidence: `Assets/transcript-updated.jpg`, captured at 1313 × 782 CSS px with Farida's demo transcript, latest term, and all academic years.
- The student name leads a compact text summary. GPA, completed hours, standing, semester, major, and advisor remain readable. The courses table is the page's only card, and the term-chip row is now one selector. Existing Geist typography, status colors and shared icons carry the hierarchy.
- The page header contains a wider global search and an icon-only PDF action with a tooltip. Local course search is wider. The optional Degree map is reachable from Remaining and returns to the course list.
- Blue identifies selected views and filters, and the PDF action. Violet highlights the GPA. Standing uses the red or green status tone, and the Mandatory tab retains red when selected.
- Browser check: switched academic year and term, downloaded a filtered PDF, searched by course code, and navigated to the Degree map and back. At 390 CSS px, all filter controls fit and the page had no horizontal overflow.

final result: passed
