// GUC structure: every group has tutorials (Group 1 → Tutorial 1, 2, 3 …). A schedule template is
// one tutorial: the students of a tutorial share one complete weekly schedule, and a swap trades
// that whole tutorial schedule for another tutorial's.

/** "Group 1 · Tutorial 2" for a schedule template (older data without a tutorial is Tutorial 1) */
export const tutorialLabel = (template) =>
  template ? `Group ${template.groupNumber} · Tutorial ${template.tutorialNumber ?? 1}` : '';
