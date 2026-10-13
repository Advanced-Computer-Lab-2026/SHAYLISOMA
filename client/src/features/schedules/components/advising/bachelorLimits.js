import { COURSE_TYPES } from '../../../../constants/enums.js';

// REQ-60: "up to four courses with the project: at most two core courses and two humanities"
export const BACHELOR_LIMITS = Object.freeze({ total: 4, core: 2, humanities: 2 });

/** How many courses the draft holds with the project, split the way REQ-60 limits them. */
export function companionCounts(courses) {
  const humanities = courses.filter((course) => course?.type === COURSE_TYPES.HUMA).length;
  return { total: courses.length, humanities, core: courses.length - humanities };
}
