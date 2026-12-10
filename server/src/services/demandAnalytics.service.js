import { capacityBand } from '../../../shared/demandPressure.js';
import { AcademicTerm } from '../models/AcademicTerm.js';
import { CourseOffering } from '../models/CourseOffering.js';
import { EnrollmentDemand } from '../models/EnrollmentDemand.js';
import { Slot } from '../models/Slot.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { SCHEDULE_SOURCES, SLOT_TYPES, ROLES, STUDENT_TYPES } from '../constants/enums.js';
import { AppError } from '../utils/AppError.js';

export const componentHours = {
  [SLOT_TYPES.LECTURE]: 'lectureHours',
  [SLOT_TYPES.TUTORIAL]: 'tutorialHours',
  [SLOT_TYPES.LAB]: 'labHours',
};
const percent = (assigned, capacity) => (capacity > 0 ? (assigned / capacity) * 100 : null);
const componentKey = (offering, component) => `${offering}:${component}`;

export function calculateComponentMetrics(groups, unmet) {
  const capacity = groups.reduce((sum, group) => sum + group.capacity, 0);
  const assigned = groups.reduce((sum, group) => sum + (group.assignedCount ?? 0), 0);
  return {
    capacity,
    assigned,
    available: groups.reduce(
      (sum, group) => sum + Math.max(0, group.capacity - (group.assignedCount ?? 0)),
      0,
    ),
    occupancy: percent(assigned, capacity),
    unmet,
    pressure: unmet === null ? null : percent(assigned + unmet, capacity),
    shortage: unmet === null ? null : Math.max(0, assigned + unmet - capacity),
  };
}

export function activeComponentDemand(observations, schedules, slots, term, now) {
  const result = new Map();
  if (!term.isCurrent) return result;
  const scheduleByStudent = new Map(
    schedules.map((schedule) => [String(schedule.student), schedule]),
  );
  const slotsById = new Map(slots.map((slot) => [String(slot._id), slot]));
  for (const observation of observations) {
    const { student, source, offering, component, scheduleVersion } = observation;
    if (
      !student?.isActive ||
      student.role !== ROLES.STUDENT ||
      String(observation.term) !== String(term._id)
    )
      continue;
    const schedule = scheduleByStudent.get(String(student._id));
    if ((schedule?.version ?? 0) !== scheduleVersion || (schedule && schedule.source !== source))
      continue;
    if (
      source === SCHEDULE_SOURCES.ADVISING &&
      (!schedule || schedule.processedAt || now > new Date(term.advisingDeadline))
    )
      continue;
    const held = schedule?.items.some(({ slots: heldSlots }) =>
      heldSlots.some((id) => {
        const slot = slotsById.get(String(id));
        return slot?.type === component && String(slot.offering) === String(offering);
      }),
    );
    if (held) continue;
    const key = componentKey(offering, component);
    if (!result.has(key)) result.set(key, new Set());
    result.get(key).add(String(student._id));
  }
  return result;
}

export function summarizeDemand(offerings, slots, demand, { component, hasCoverage }) {
  const slotsByComponent = Map.groupBy(slots, ({ offering, type }) => componentKey(offering, type));
  const uniqueStudents = new Set();
  let assigned = 0;
  let capacity = 0;
  let requestedSeats = 0;
  let highDemand = 0;
  let shortageCourses = 0;
  const rows = [];
  for (const { _id, course, isPublished } of offerings) {
    if (!course) continue;
    const components = {};
    for (const [type, field] of Object.entries(componentHours)) {
      if (component && component !== type) continue;
      const key = componentKey(_id, type);
      const groups = slotsByComponent.get(key) ?? [];
      if (!groups.length && !(course[field] > 0)) continue;
      const students = demand.get(key) ?? new Set();
      const metrics = calculateComponentMetrics(
        groups,
        hasCoverage && isPublished ? students.size : null,
      );
      components[type] = { ...metrics, groups: groups.length };
      if (metrics.unmet !== null) {
        for (const student of students) uniqueStudents.add(student);
      }
      assigned += metrics.assigned;
      capacity += metrics.capacity;
      requestedSeats += metrics.shortage ?? 0;
    }
    const cells = Object.values(components);
    if (!cells.length) continue;
    if (cells.some(({ pressure }) => capacityBand(pressure).priority === 'High')) highDemand++;
    if (cells.some(({ shortage }) => shortage > 0)) shortageCourses++;
    rows.push({
      _id,
      course: { _id: course._id, code: course.code, name: course.name },
      components,
    });
  }
  return {
    rows,
    summary: {
      offerings: rows.length,
      occupancy: percent(assigned, capacity),
      highDemand: hasCoverage ? highDemand : null,
      shortageCourses: hasCoverage ? shortageCourses : null,
      uniqueStudents: hasCoverage ? uniqueStudents.size : null,
      requestedSeats: hasCoverage ? requestedSeats : null,
    },
  };
}

export async function loadDemandContext(
  term,
  filters,
  offeringId,
  { includeDemand = true, includeAllDemand = false } = {},
) {
  const eligible = {};
  if (filters.major) eligible.major = filters.major;
  if (filters.semester) eligible.semester = filters.semester;
  const offerings = await CourseOffering.find({
    term: term._id,
    ...(offeringId && { _id: offeringId }),
    ...(filters.course && { course: filters.course }),
    ...(Object.keys(eligible).length && { eligibleGroups: { $elemMatch: eligible } }),
  })
    .select('course isPublished')
    .populate('course', 'code name lectureHours tutorialHours labHours')
    .lean();
  const offeringIds = offerings.map(({ _id }) => _id);
  const [slots, observations] = await Promise.all([
    Slot.find({ term: term._id, offering: { $in: offeringIds } })
      .select('offering type groupNumber capacity assignedCount meetings')
      .lean(),
    includeDemand && term.isCurrent
      ? EnrollmentDemand.find({
          term: term._id,
          offering: { $in: offeringIds },
        })
          .select('student term offering component source scheduleVersion')
          .populate(
            'student',
            'role isActive studentProfile.studentType studentProfile.major studentProfile.currentSemester',
          )
          .lean()
      : [],
  ]);
  const eligibleObservations = observations.filter(({ student, source }) => {
    const profile = student?.studentProfile;
    const expectedType =
      source === SCHEDULE_SOURCES.ADVISING ? STUDENT_TYPES.ADVISING : STUDENT_TYPES.NORMAL;
    return profile?.studentType === expectedType;
  });
  const hasCohort = Boolean(filters.major || filters.semester);
  const matchingObservations = hasCohort
    ? eligibleObservations.filter(
        ({ student: { studentProfile } }) =>
          (!filters.major || studentProfile.major === filters.major) &&
          (!filters.semester || studentProfile.currentSemester === filters.semester),
      )
    : eligibleObservations;
  const observationsToLoad = includeAllDemand ? eligibleObservations : matchingObservations;
  const studentIds = [...new Set(observationsToLoad.map(({ student }) => String(student._id)))];
  const schedules = studentIds.length
    ? await StudentSchedule.find({
        term: term._id,
        student: { $in: studentIds },
      })
        .select('student source version processedAt items.slots')
        .lean()
    : [];
  const now = new Date();
  const demand = activeComponentDemand(matchingObservations, schedules, slots, term, now);
  const allDemand =
    includeAllDemand && hasCohort
      ? activeComponentDemand(eligibleObservations, schedules, slots, term, now)
      : demand;
  return { offerings, slots, demand, allDemand };
}

export async function getDemandDashboard(filters) {
  const terms = await AcademicTerm.find()
    .select('season academicYear isCurrent advisingDeadline')
    .sort('-startDate')
    .lean();
  const term = filters.term
    ? terms.find(({ _id }) => String(_id) === filters.term)
    : (terms.find(({ isCurrent }) => isCurrent) ?? terms[0]);
  if (!term) {
    if (filters.term) throw new AppError(404, 'Academic term not found');
    return { terms, term: null, courses: [], rows: [], summary: null, coverage: 'unavailable' };
  }
  const [context, courseOptions] = await Promise.all([
    loadDemandContext(term, filters),
    CourseOffering.find({ term: term._id }).select('course').populate('course', 'code name').lean(),
  ]);
  const courses = courseOptions
    .flatMap(({ course }) => (course ? [course] : []))
    .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
  const data = summarizeDemand(context.offerings, context.slots, context.demand, {
    component: filters.component,
    hasCoverage: term.isCurrent,
  });
  data.rows.sort((a, b) =>
    a.course.code.localeCompare(b.course.code, undefined, { numeric: true }),
  );
  return {
    ...data,
    terms,
    term,
    courses,
    coverage: term.isCurrent ? 'recorded-attempts' : 'unavailable',
  };
}

export async function getDemandComponent({ offering, component }, filters) {
  const record = await CourseOffering.findById(offering).select('term').lean();
  if (!record) throw new AppError(404, 'Course offering not found');
  const term = await AcademicTerm.findById(record.term)
    .select('season academicYear isCurrent advisingDeadline')
    .lean();
  if (!term) throw new AppError(404, 'Academic term not found');
  const context = await loadDemandContext(term, filters, offering);
  const { rows } = summarizeDemand(context.offerings, context.slots, context.demand, {
    component,
    hasCoverage: term.isCurrent,
  });
  if (!rows.length) throw new AppError(404, 'Course component not found');
  return {
    course: rows[0].course,
    term,
    component,
    metrics: rows[0].components[component],
    groups: context.slots
      .filter(({ type }) => type === component)
      .sort((a, b) => a.groupNumber - b.groupNumber),
  };
}
