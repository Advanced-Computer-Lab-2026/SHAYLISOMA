import { AcademicTerm } from '../models/AcademicTerm.js';
import { Course } from '../models/Course.js';
import { CourseOffering } from '../models/CourseOffering.js';
import { CourseResult } from '../models/CourseResult.js';
import { GraduationPlan } from '../models/GraduationPlan.js';
import { SchedulingPreference } from '../models/SchedulingPreference.js';
import { Slot } from '../models/Slot.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import {
  DAYS,
  GRADUATION_PLAN_STATUSES,
  PREFERENCE_KINDS,
  REQUEST_STATUSES,
  RESULT_STATUSES,
  ROLES,
  STUDENT_TYPES,
} from '../constants/enums.js';
import { DAY_SLOTS } from '../constants/rules.js';
import { AppError } from '../utils/AppError.js';
import {
  calculateComponentMetrics,
  componentHours,
  loadDemandContext,
} from './demandAnalytics.service.js';
import { passedCourses } from './graduationAcademic.service.js';

const days = Object.values(DAYS);
const overlaps = (start, end, window) => start < window.endTime && window.startTime < end;
const pair = (term, course) => `${term}:${course}`;
const byId = (items) => new Map(items.map((item) => [String(item._id), item]));

export async function requireAnalyticsTerm(termId) {
  const term = await AcademicTerm.findById(termId)
    .select('season academicYear isCurrent advisingDeadline')
    .lean();
  if (!term) throw new AppError(404, 'Academic term not found');
  return term;
}

export function buildTeachingUtilization(slots, offerings, component) {
  const courses = byId(offerings);
  return DAY_SLOTS.map((window) =>
    days.map((day) => {
      const groups = slots
        .filter(
          (slot) =>
            (!component || slot.type === component) &&
            courses.get(String(slot.offering))?.course &&
            slot.meetings.some(
              (meeting) =>
                meeting.day === day && overlaps(meeting.startTime, meeting.endTime, window),
            ),
        )
        .map((slot) => ({
          ...slot,
          course: courses.get(String(slot.offering)).course,
        }));
      const { assigned, capacity, occupancy } = calculateComponentMetrics(groups, null);
      return { day, assigned, capacity, occupancy, groups };
    }),
  );
}

export function buildStudentPreferences(preferences) {
  const students = new Map();
  for (const { student, items } of preferences) {
    const key = String(student._id);
    if (!students.has(key)) students.set(key, { days: new Set(), windows: new Set() });
    const entry = students.get(key);
    for (const { kind, value } of items) {
      if (kind === PREFERENCE_KINDS.PREFERRED_DAY && days.includes(value)) entry.days.add(value);
      if (kind === PREFERENCE_KINDS.PREFERRED_TIME) {
        const [start, end] = value.split('-');
        for (const window of DAY_SLOTS) {
          if (overlaps(start, end, window)) entry.windows.add(window.index);
        }
      }
    }
  }
  const positive = [...students.values()].filter((entry) => entry.days.size || entry.windows.size);
  return {
    respondents: students.size,
    dayTotals: days.map((day) => positive.filter((entry) => entry.days.has(day)).length),
    timeTotals: DAY_SLOTS.map(
      ({ index }) => positive.filter((entry) => entry.windows.has(index)).length,
    ),
    cells: DAY_SLOTS.map(({ index }) =>
      days.map(
        (day) => positive.filter((entry) => entry.days.has(day) && entry.windows.has(index)).length,
      ),
    ),
  };
}

function matchesCohort(student, filters) {
  return (
    student?.role === ROLES.STUDENT &&
    student.isActive &&
    (!filters.major || student.studentProfile?.major === filters.major) &&
    (!filters.semester || student.studentProfile?.currentSemester === filters.semester)
  );
}

export async function loadTeachingPreferences(term, filters) {
  const entries = await SchedulingPreference.find({ term })
    .select('student items')
    .populate('student', 'role isActive studentProfile.major studentProfile.currentSemester')
    .lean();
  return buildStudentPreferences(entries.filter(({ student }) => matchesCohort(student, filters)));
}

export async function getTeachingTimes(filters) {
  const term = await requireAnalyticsTerm(filters.term);
  const [context, preferences] = await Promise.all([
    loadDemandContext(term, filters, undefined, { includeDemand: false }),
    loadTeachingPreferences(term._id, filters),
  ]);
  const utilization = buildTeachingUtilization(context.slots, context.offerings, filters.component);
  return { term, days, windows: DAY_SLOTS, utilization, preferences };
}

export function buildForecast({
  plans,
  terms,
  courses,
  offerings,
  slots,
  results,
  schedules = [],
  component,
}) {
  const termsById = byId(terms);
  const coursesById = byId(courses);
  const offeringsByPair = new Map(
    offerings.map((offering) => [pair(offering.term, offering.course), offering]),
  );
  const slotsByOffering = Map.groupBy(slots, (slot) => String(slot.offering));
  const resultsByStudent = Map.groupBy(results, (result) => String(result.student));
  const schedulesByStudentTerm = new Map(
    schedules.map((schedule) => [pair(schedule.term, schedule.student), schedule]),
  );
  const projections = new Map();
  for (const plan of plans) {
    const review = plan.reviews.at(-1);
    if (review?.decision !== REQUEST_STATUSES.APPROVED) continue;
    const studentId = String(plan.student._id);
    const passed = passedCourses(resultsByStudent.get(studentId) ?? []);
    for (const item of review.items) {
      const term = termsById.get(String(item.term));
      const course = coursesById.get(String(item.course));
      if (!term || !course || passed.has(String(item.course))) continue;
      if (
        !course.majors.includes(plan.student.studentProfile.major) ||
        !course.offeringSeasons.includes(term.season)
      )
        continue;
      const key = pair(item.term, item.course);
      if (!projections.has(key)) projections.set(key, { term, course, students: new Set() });
      projections.get(key).students.add(studentId);
    }
  }
  return [...projections.entries()]
    .flatMap(([key, { term, course, students }]) => {
      const offering = offeringsByPair.get(key);
      const planned = slotsByOffering.get(String(offering?._id)) ?? [];
      return Object.entries(componentHours).flatMap(([type, field]) => {
        if (!(course[field] > 0) || (component && type !== component)) return [];
        const groups = planned.filter((slot) => slot.type === type);
        const plannedCapacity = groups.length
          ? groups.reduce((sum, group) => sum + group.capacity, 0)
          : null;
        const groupIds = new Set(groups.map(({ _id }) => String(_id)));
        const alreadyReserved = [...students].filter((student) =>
          schedulesByStudentTerm
            .get(pair(term._id, student))
            ?.items.some((item) => item.slots.some((slot) => groupIds.has(String(slot)))),
        ).length;
        const assigned = groups.reduce((sum, group) => sum + (group.assignedCount ?? 0), 0);
        return [
          {
            term,
            course: { _id: course._id, code: course.code, name: course.name },
            offering: offering?._id,
            component: type,
            projected: students.size,
            plannedCapacity,
            alreadyReserved,
            shortage:
              plannedCapacity === null
                ? null
                : Math.max(0, assigned + students.size - alreadyReserved - plannedCapacity),
          },
        ];
      });
    })
    .sort(
      (a, b) =>
        new Date(a.term.startDate) - new Date(b.term.startDate) ||
        a.course.code.localeCompare(b.course.code) ||
        a.component.localeCompare(b.component),
    );
}

export async function getDemandForecast(filters) {
  const terms = await AcademicTerm.find({ startDate: { $gt: new Date() } })
    .select('season academicYear startDate')
    .sort('startDate')
    .lean();
  const selected = terms.filter(({ _id }) => !filters.term || String(_id) === filters.term);
  if (!selected.length) return { terms, rows: [], acceptedPlans: 0 };
  const termIds = selected.map(({ _id }) => _id);
  const plans = (
    await GraduationPlan.find({
      status: GRADUATION_PLAN_STATUSES.ACCEPTED,
      'items.term': { $in: termIds },
    })
      .select('student reviews.decision reviews.items')
      .populate(
        'student',
        'role isActive studentProfile.major studentProfile.currentSemester studentProfile.studentType',
      )
      .lean()
  ).filter(
    ({ student }) =>
      matchesCohort(student, filters) &&
      student.studentProfile.studentType === STUDENT_TYPES.ADVISING,
  );
  const allowedTerms = new Set(termIds.map(String));
  const courseIds = [
    ...new Set(
      plans.flatMap(({ reviews }) => {
        const review = reviews.at(-1);
        return review?.decision === REQUEST_STATUSES.APPROVED
          ? review.items
              .filter(
                ({ term, course }) =>
                  allowedTerms.has(String(term)) &&
                  (!filters.course || String(course) === filters.course),
              )
              .map(({ course }) => String(course))
          : [];
      }),
    ),
  ];
  if (!courseIds.length) return { terms, rows: [], acceptedPlans: 0 };
  const studentIds = [...new Set(plans.map(({ student }) => String(student._id)))];
  const [courses, offerings, results, schedules] = await Promise.all([
    Course.find({ _id: { $in: courseIds } })
      .select('code name majors offeringSeasons lectureHours tutorialHours labHours')
      .lean(),
    CourseOffering.find({ term: { $in: termIds }, course: { $in: courseIds } })
      .select('course term')
      .lean(),
    CourseResult.find({
      student: { $in: studentIds },
      course: { $in: courseIds },
      status: RESULT_STATUSES.PASSED,
    })
      .select('student course status')
      .lean(),
    StudentSchedule.find({ term: { $in: termIds }, student: { $in: studentIds } })
      .select('student term items.slots')
      .lean(),
  ]);
  const slots = await Slot.find({
    term: { $in: termIds },
    offering: { $in: offerings.map(({ _id }) => _id) },
  })
    .select('offering type capacity assignedCount')
    .lean();
  return {
    terms,
    acceptedPlans: plans.length,
    rows: buildForecast({
      plans,
      terms: selected,
      courses,
      offerings,
      slots,
      results,
      schedules,
      component: filters.component,
    }),
  };
}
