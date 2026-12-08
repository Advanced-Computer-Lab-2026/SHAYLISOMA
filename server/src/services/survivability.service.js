// Sprint 3 · Survivability score: loads a schedule's courses and their timelines for the
// current term and hands them to the pure scorer (survivability.js).
import { Course } from '../models/Course.js';
import { CourseOffering } from '../models/CourseOffering.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { AppError } from '../utils/AppError.js';
import {
  assertStaffViewer,
  getAdvisingStudent,
  getCurrentTerm,
} from './advisingSchedule.service.js';
import { getCurrentSchedule } from './scheduleView.service.js';
import { scoreSchedule } from './survivability.js';

const COURSE_FIELDS = 'code name creditHours';

/** Each course with its offering's timeline this term (null when it has no offering). */
async function withTimelines(term, courses) {
  const offerings = await CourseOffering.find({
    term: term._id,
    course: { $in: courses.map((course) => course._id) },
  })
    .select('course assessments')
    .lean();
  const timelineOf = new Map(
    offerings.map((offering) => [String(offering.course), offering.assessments ?? []]),
  );
  return courses.map((course) => ({
    _id: String(course._id),
    code: course.code,
    name: course.name,
    assessments: timelineOf.get(String(course._id)) ?? null,
  }));
}

const brief = ({ score, band, complete, blocked }) => ({ score, band, complete, blocked });

/**
 * The score of an advising student's draft, for the Advisor or Coordinator building it.
 * `add` is a list of course ids not in the draft: for each one the answer says what the score
 * would become if that course were added, so the choice can be made before it is made.
 */
export async function getDraftSurvivability(studentId, viewer, { add = [] } = {}) {
  assertStaffViewer(viewer);
  const student = await getAdvisingStudent(studentId);
  const term = await getCurrentTerm();
  const schedule = await StudentSchedule.findOne({ student: student._id, term: term._id })
    .populate('items.course', COURSE_FIELDS)
    .lean();
  if (!schedule) throw new AppError(409, 'Create the draft schedule first');

  const inDraft = schedule.items.map((item) => item.course).filter(Boolean);
  const draftIds = new Set(inDraft.map((course) => String(course._id)));
  const candidates = add.length
    ? await Course.find({ _id: { $in: add.filter((id) => !draftIds.has(String(id))) } })
        .select(COURSE_FIELDS)
        .lean()
    : [];

  const all = await withTimelines(term, [...inDraft, ...candidates]);
  const current = all.slice(0, inDraft.length);
  const result = scoreSchedule(term, current);
  return {
    ...result,
    version: schedule.version,
    whatIf: all.slice(inDraft.length).map((candidate) => {
      const next = scoreSchedule(term, [...current, candidate]);
      return {
        course: candidate._id,
        code: candidate.code,
        ...brief(next),
        change: next.score - result.score,
        // what this course would add to the list of reasons
        newReasons: next.reasons
          .filter((reason) => reason.text.includes(candidate.code))
          .map((reason) => reason.text),
      };
    }),
  };
}

/**
 * The score of the student's own schedule. It follows the schedule's own visibility rule
 * (REQ-31): a draft the student may not see yet has no score to see either.
 */
export async function getMySurvivability(viewer) {
  const { term, schedule } = await getCurrentSchedule(viewer._id, viewer);
  if (!term || !schedule) return null;
  const fullTerm = await getCurrentTerm();
  const courses = schedule.items.map((item) => item.course).filter(Boolean);
  return scoreSchedule(fullTerm, await withTimelines(fullTerm, courses));
}
