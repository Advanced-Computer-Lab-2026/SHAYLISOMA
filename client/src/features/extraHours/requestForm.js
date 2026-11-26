import { ACADEMIC_STANDING, COURSE_TYPES } from '../../constants/enums.js';

// REQ-83 policy mirrors the server's fixed ceilings. The student's allowance and prices come
// from the request options, and the server recalculates eligibility on submission.
const MAX_TOTAL_CREDIT_HOURS = 34;
const NON_GRADUATING_EXTRA_HOURS = 3;
const PROBATION_GPA_THRESHOLD = 3.7;

export function isOnProbation(profile) {
  return (
    profile.academicStanding === ACADEMIC_STANDING.PROBATION ||
    profile.gpa >= PROBATION_GPA_THRESHOLD
  );
}

export function extraHoursLimit(allowance, graduating) {
  if (!Number.isFinite(allowance)) return 0;
  return Math.max(
    0,
    Math.min(
      MAX_TOTAL_CREDIT_HOURS - allowance,
      graduating ? MAX_TOTAL_CREDIT_HOURS : NON_GRADUATING_EXTRA_HOURS,
    ),
  );
}

export function requestSummary(courses, values, allowance, maximum, draft) {
  const lines = [];
  const fieldErrors = {};
  const proposed = new Map(draft.items.map(({ course }) => [course?._id, course]));
  for (const course of courses) {
    const hours = Number(values[course._id] || 0);
    if (!Number.isFinite(hours) || hours < 0 || hours > course.creditHours) {
      fieldErrors[course._id] = `Enter between 0 and ${course.creditHours} hours.`;
    }
    if (Number.isFinite(hours) && hours > 0) {
      lines.push({ course, hours, subtotal: Math.round(hours * course.pricePerHour * 100) / 100 });
      proposed.set(course._id, course);
    }
  }
  const requestedHours = lines.reduce((sum, line) => sum + line.hours, 0);
  const allowanceAfter = allowance + requestedHours;
  const total = Math.round(lines.reduce((sum, line) => sum + line.subtotal, 0) * 100) / 100;
  let limitError = '';
  if (allowanceAfter > allowance + maximum) {
    limitError = `Reduce the selection to ${maximum} extra hours or fewer.`;
  } else if (lines.length > MAX_TOTAL_CREDIT_HOURS) {
    limitError = `Select at most ${MAX_TOTAL_CREDIT_HOURS} courses.`;
  } else if (lines.length) {
    const proposedCourses = [...proposed.values()];
    const proposedHours = proposedCourses.reduce(
      (sum, course) => sum + (course?.creditHours ?? 0),
      0,
    );
    const humanities = proposedCourses.filter(
      (course) => course?.type === COURSE_TYPES.HUMA,
    ).length;
    if (proposedHours > allowanceAfter) {
      limitError = `The selected courses and saved draft require ${proposedHours} hours. Increase the requested hours within the limit or change the courses.`;
    } else if (
      draft.bachelorProject &&
      (humanities > 2 || proposedCourses.length - humanities > 2)
    ) {
      limitError =
        'With a bachelor project, select at most two humanities and two other courses, including the saved draft.';
    }
  }
  return { lines, requestedHours, allowanceAfter, total, fieldErrors, limitError };
}

export function adjustRequestedHours(value, change, courseLimit, remaining) {
  const current = Number(value) || 0;
  const next = Number((current + change).toFixed(12));
  const ceiling = change > 0 ? Math.min(courseLimit, current + remaining) : courseLimit;
  return Math.max(0, Math.min(next, ceiling));
}
