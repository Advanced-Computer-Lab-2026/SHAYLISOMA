// Owner: Person 7 — which courses an advising student may take (REQ-70).
import { Course } from '../models/Course.js';
import { CourseOffering } from '../models/CourseOffering.js';
import { CourseResult } from '../models/CourseResult.js';
import { RESULT_STATUSES } from '../constants/enums.js';
import { mandatoryCandidates } from './transcript.service.js';
import {
  assertStaffViewer,
  getAdvisingStudent,
  getCurrentTerm,
} from './advisingSchedule.service.js';

// Why a course is not eligible, checked in this order (the first one that applies is shown)
export const INELIGIBLE_REASONS = Object.freeze({
  COMPLETED: 'COMPLETED',
  IN_PROGRESS: 'IN_PROGRESS',
  NOT_OFFERED_IN_SEASON: 'NOT_OFFERED_IN_SEASON',
  NO_PUBLISHED_OFFERING: 'NO_PUBLISHED_OFFERING',
  LATER_SEMESTER: 'LATER_SEMESTER',
  MISSING_PREREQUISITES: 'MISSING_PREREQUISITES',
});

const COURSE_FIELDS =
  'code name creditHours type majors recommendedSemester offeringSeasons prerequisites';

const serializeCourse = (course) => ({
  _id: course._id,
  code: course.code,
  name: course.name,
  creditHours: course.creditHours,
  type: course.type,
  recommendedSemester: course.recommendedSemester,
  offeringSeasons: course.offeringSeasons,
  prerequisites: course.prerequisites ?? [],
});

/**
 * REQ-70: the courses, other than the mandatory ones (REQ-63), that an advising student may take
 * in the draft's term. Completed courses, unmet prerequisites and courses not offered in the
 * term's season are excluded; "semester progression" means the published offering is open to
 * the student's major at or below their current semester. Excluded courses come back with their
 * reason so the advisor (and a reviewer) can see why.
 */
export async function getEligibleCourses(studentId, viewer) {
  assertStaffViewer(viewer);

  const student = await getAdvisingStudent(studentId);
  const term = await getCurrentTerm();
  const { major, currentSemester } = student.studentProfile;

  const results = await CourseResult.find({ student: student._id })
    .populate('course', 'code')
    .select('course status academicYear period')
    .lean();
  const codesWith = (status) =>
    new Set(
      results
        .filter((result) => result.status === status)
        .map((result) => result.course?.code)
        .filter(Boolean),
    );
  const passedCodes = codesWith(RESULT_STATUSES.PASSED);
  const inProgressCodes = codesWith(RESULT_STATUSES.IN_PROGRESS);
  const mandatoryIds = new Set(
    mandatoryCandidates(results).map((result) => String(result.course._id)),
  );

  // REQ-27: only published offerings of this term, open to the student's major
  const offerings = await CourseOffering.find({
    term: term._id,
    isPublished: true,
    eligibleGroups: { $elemMatch: { major } },
  })
    .populate('course', COURSE_FIELDS)
    .select('course eligibleGroups')
    .lean();
  // The earliest semester of the major each offered course is open to (e.g. CS takes DMET 502 in 7)
  const openFrom = new Map();
  for (const offering of offerings) {
    if (!offering.course) continue;
    const semesters = offering.eligibleGroups
      .filter((group) => group.major === major)
      .map((group) => group.semester);
    openFrom.set(String(offering.course._id), Math.min(...semesters));
  }

  // The student's curriculum, plus anything offered to the major (e.g. electives)
  const curriculum = await Course.find({ majors: major }).select(COURSE_FIELDS).lean();
  const courses = new Map(curriculum.map((course) => [String(course._id), course]));
  for (const offering of offerings) {
    if (offering.course) courses.set(String(offering.course._id), offering.course);
  }

  const eligible = [];
  const excluded = [];
  for (const [courseId, course] of courses) {
    if (mandatoryIds.has(courseId)) continue; // listed with the mandatory courses (REQ-61/63)

    const missingPrerequisites = (course.prerequisites ?? []).filter(
      (code) => !passedCodes.has(code),
    );
    let reason = null;
    if (passedCodes.has(course.code)) reason = INELIGIBLE_REASONS.COMPLETED;
    else if (inProgressCodes.has(course.code)) reason = INELIGIBLE_REASONS.IN_PROGRESS;
    else if (!(course.offeringSeasons ?? []).includes(term.season))
      reason = INELIGIBLE_REASONS.NOT_OFFERED_IN_SEASON;
    else if (!openFrom.has(courseId)) reason = INELIGIBLE_REASONS.NO_PUBLISHED_OFFERING;
    else if (openFrom.get(courseId) > currentSemester) reason = INELIGIBLE_REASONS.LATER_SEMESTER;
    else if (missingPrerequisites.length) reason = INELIGIBLE_REASONS.MISSING_PREREQUISITES;

    const entry = { ...serializeCourse(course), semester: openFrom.get(courseId) ?? null };
    if (reason) excluded.push({ ...entry, reason, missingPrerequisites });
    else eligible.push(entry);
  }

  const bySemesterThenCode = (a, b) =>
    (a.semester ?? a.recommendedSemester ?? 99) - (b.semester ?? b.recommendedSemester ?? 99) ||
    a.code.localeCompare(b.code);
  eligible.sort(bySemesterThenCode);
  excluded.sort(bySemesterThenCode);

  return {
    term: { _id: term._id, season: term.season, academicYear: term.academicYear },
    student: { _id: student._id, major, currentSemester },
    eligible,
    excluded,
  };
}
