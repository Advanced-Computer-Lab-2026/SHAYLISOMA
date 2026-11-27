import { COURSE_TYPES } from '../../../../constants/enums.js';

// REQ-60: "up to four courses with the project: at most two core courses and two humanities"
export const BACHELOR_LIMITS = Object.freeze({ total: 4, core: 2, humanities: 2 });

/** How many courses the draft holds with the project, split the way REQ-60 limits them. */
export function companionCounts(courses) {
  const humanities = courses.filter((course) => course?.type === COURSE_TYPES.HUMA).length;
  return { total: courses.length, humanities, core: courses.length - humanities };
}

export function bachelorCourseLimitReason(counts, course) {
  if (!counts) return null;

  const isHumanities = course.type === COURSE_TYPES.HUMA;
  if (isHumanities && counts.humanities >= BACHELOR_LIMITS.humanities) {
    return 'Bachelor project limit reached: 2 humanities courses.';
  }
  if (!isHumanities && counts.core >= BACHELOR_LIMITS.core) {
    return 'Both spots for core courses and electives are filled.';
  }
  if (counts.total >= BACHELOR_LIMITS.total) {
    return 'Bachelor project limit reached: 4 courses total.';
  }
  return null;
}
