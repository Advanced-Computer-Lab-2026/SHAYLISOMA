import { AcademicTerm } from '../models/AcademicTerm.js';
import { CourseOffering } from '../models/CourseOffering.js';
import { CourseResult } from '../models/CourseResult.js';
import { ExtraHoursRequest } from '../models/ExtraHoursRequest.js';
import { Slot } from '../models/Slot.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { User } from '../models/User.js';
import {
  REQUEST_STATUSES,
  ROLES,
  SCHEDULE_SOURCES,
  SLOT_TYPES,
  STUDENT_TYPES,
} from '../constants/enums.js';
import { createExtraHoursBody } from '../validators/extraHours.validators.js';
import { AppError } from '../utils/AppError.js';
import { loadEligibleCourses } from './advisingEligibility.service.js';
import { mandatoryCourseResults } from './advisingSchedule.service.js';
import {
  assertNoOverlappingRequest,
  calculateExtraHours,
  EXTRA_HOURS_APPROVAL_WORKFLOWS,
  hasCurrentAcceptedGraduationPlan,
} from './extraHours.service.js';

const COMPONENT_HOURS = {
  [SLOT_TYPES.LECTURE]: 'lectureHours',
  [SLOT_TYPES.TUTORIAL]: 'tutorialHours',
  [SLOT_TYPES.LAB]: 'labHours',
};
const sameId = (left, right) => Boolean(left && right && String(left) === String(right));

const sources = {
  pendingExtraHours: { availability: 'available' },
  registrationAttempts: {
    availability: 'unavailable',
    reason: 'Unsuccessful registration attempts are not recorded.',
  },
  schedulingPreferences: {
    availability: 'insufficient',
    reason: 'Scheduling preferences do not identify courses or offerings.',
  },
};

function requiredComponents(course) {
  return Object.entries(COMPONENT_HOURS).filter(([, field]) => course?.[field] > 0);
}

// Req 87 reviews pending requests only while the exact saved advising draft is still valid.
export function isCurrentPendingRequest(request, term, student, schedule, now) {
  return Boolean(
    term?.isCurrent &&
    (!term.advisingDeadline || now <= term.advisingDeadline) &&
    sameId(request.term, term._id) &&
    request.decision === REQUEST_STATUSES.PENDING &&
    request.settlementStatus === 'NOT_APPLICABLE' &&
    (request.settlementOption ?? null) === null &&
    (request.decidedAt ?? null) === null &&
    student?.role === ROLES.STUDENT &&
    student.isActive &&
    student.studentProfile?.studentType === STUDENT_TYPES.ADVISING &&
    EXTRA_HOURS_APPROVAL_WORKFLOWS.includes(student.studentProfile.workflowStatus) &&
    sameId(student._id, request.student) &&
    sameId(schedule?._id, request.schedule) &&
    sameId(schedule.student, request.student) &&
    sameId(schedule.term, term._id) &&
    schedule.source === SCHEDULE_SOURCES.ADVISING &&
    !schedule.processedAt &&
    schedule.version === request.scheduleVersion,
  );
}

function hasCompleteReservation(offering, schedule, slotsById) {
  const course = offering.course;
  const reserved = schedule.items
    .filter((item) => sameId(item.course, course._id))
    .flatMap((item) => item.slots)
    .map((id) => slotsById.get(String(id)))
    .filter(
      (slot) =>
        sameId(slot?.offering, offering._id) &&
        sameId(slot.term, offering.term) &&
        sameId(slot.course, course._id),
    );

  // Match the existing complete-schedule rule: one group must cover all meetings per type.
  return requiredComponents(course).every(([type, hours]) =>
    reserved.some(
      (slot) => slot.type === type && slot.meetings.length >= Math.ceil(course[hours] / 2),
    ),
  );
}

function coverageGap(offering, term, now) {
  if (!term) return 'No current academic term.';
  if (!sameId(offering.term, term._id))
    return 'Pending requests are evaluated only for the current term.';
  if (term.advisingDeadline && now > term.advisingDeadline)
    return 'The advising deadline has passed.';
  if (!offering.isPublished) return 'The offering is unpublished.';
  if (!requiredComponents(offering.course).length)
    return 'Required seat components are unavailable.';
  return null;
}

// Validated demand signals can come from multiple sources. Keep per-source and union sets.
export function summarizeCourseDemand({ offerings, termsById, term, now, slots, signals }) {
  const slotsById = new Map(slots.map((slot) => [String(slot._id), slot]));
  const byOffering = new Map();
  for (const signal of signals) {
    const key = String(signal.offeringId);
    const group = byOffering.get(key) ?? [];
    group.push(signal);
    byOffering.set(key, group);
  }

  return {
    coverage: 'partial',
    sources,
    offerings: offerings.map((offering) => {
      const reason = coverageGap(offering, term, now);
      const students = new Set();
      const studentsBySource = new Map(
        Object.entries(sources)
          .filter(([, source]) => source.availability === 'available')
          .map(([source]) => [source, new Set()]),
      );
      if (!reason) {
        for (const signal of byOffering.get(String(offering._id)) ?? []) {
          if (
            !sameId(signal.schedule.term, offering.term) ||
            !sameId(signal.schedule.student, signal.studentId) ||
            hasCompleteReservation(offering, signal.schedule, slotsById)
          )
            continue;
          const sourceStudents = studentsBySource.get(signal.source);
          if (!sourceStudents) continue;
          const studentId = String(signal.studentId);
          students.add(studentId);
          sourceStudents.add(studentId);
        }
      }
      const { course } = offering;
      return {
        offeringId: offering._id,
        course: course ? { _id: course._id, code: course.code, name: course.name } : null,
        term: termsById.get(String(offering.term)) ?? null,
        coverage: reason ? 'unavailable' : 'partial',
        reason,
        uniqueStudents: reason ? null : students.size,
        bySource: Object.fromEntries(
          Object.keys(sources).map((key) => [
            key,
            reason ? null : (studentsBySource.get(key)?.size ?? null),
          ]),
        ),
      };
    }),
  };
}

async function loadStudentEligibility(studentId) {
  const [eligible, mandatory, results, isGraduatingWithinOneYear] = await Promise.all([
    loadEligibleCourses(studentId),
    mandatoryCourseResults(studentId),
    CourseResult.find({ student: studentId }).select('course status').lean(),
    hasCurrentAcceptedGraduationPlan(studentId),
  ]);
  return { eligible, mandatory, results, isGraduatingWithinOneYear };
}

async function isStillEligible(request, student, schedule, availableCourses, eligibility) {
  const parsed = createExtraHoursBody.safeParse({
    studentId: student.studentProfile.studentId,
    courses: request.courses.map(({ course, requestedHours }) => ({
      course: String(course),
      requestedHours,
    })),
  });
  if (!parsed.success) return false;

  const { eligible, mandatory, results, isGraduatingWithinOneYear } = eligibility;
  const selectable = eligible.eligible.concat(
    mandatory.map((result) => result.course).filter(Boolean),
  );
  try {
    await assertNoOverlappingRequest({
      studentId: student._id,
      termId: request.term,
      courseIds: request.courses.map((line) => line.course),
      exceptRequestId: request._id,
      approvedOnly: true,
    });
    const confirmed = calculateExtraHours(
      {
        student,
        schedule,
        courses: selectable.filter((course) => availableCourses.has(String(course._id))),
        results,
      },
      { ...parsed.data, isGraduatingWithinOneYear },
    );
    const savedLines = new Map(request.courses.map((line) => [String(line.course), line]));
    return (
      confirmed.requestedHours === request.requestedHours &&
      confirmed.totalCost === request.totalCost &&
      confirmed.courses.every((line) => {
        const saved = savedLines.get(String(line.course));
        return [
          'code',
          'creditHours',
          'requestedHours',
          'isRepeated',
          'pricePerHour',
          'subtotal',
        ].every((field) => line[field] === saved?.[field]);
      })
    );
  } catch (error) {
    if (error instanceof AppError && [400, 409].includes(error.status)) return false;
    throw error;
  }
}

async function loadPendingExtraHoursSignals(offerings, term, now) {
  const requests = await ExtraHoursRequest.find({
    term: term._id,
    decision: REQUEST_STATUSES.PENDING,
    settlementStatus: 'NOT_APPLICABLE',
    settlementOption: null,
    decidedAt: null,
  }).lean();
  if (!requests.length) return [];

  const [students, schedules] = await Promise.all([
    User.find({ _id: { $in: requests.map((request) => request.student) } })
      .select('role isActive studentProfile')
      .lean(),
    StudentSchedule.find({
      _id: { $in: requests.map((request) => request.schedule) },
      term: term._id,
    })
      .populate('items.course', 'code name creditHours type')
      .lean(),
  ]);
  const studentsById = new Map(students.map((student) => [String(student._id), student]));
  const schedulesById = new Map(schedules.map((schedule) => [String(schedule._id), schedule]));
  const eligibilityByStudent = new Map();
  const signals = [];

  for (const request of requests) {
    const studentId = String(request.student);
    const student = studentsById.get(studentId);
    const schedule = schedulesById.get(String(request.schedule));
    if (!isCurrentPendingRequest(request, term, student, schedule, now)) continue;

    const availableCourses = new Map(
      offerings
        .filter((offering) =>
          offering.eligibleGroups.some(({ major }) => major === student.studentProfile.major),
        )
        .map((offering) => [String(offering.course._id), offering._id]),
    );
    if (
      !request.courses.length ||
      !request.courses.every((line) => availableCourses.has(String(line.course)))
    )
      continue;

    if (!eligibilityByStudent.has(studentId)) {
      eligibilityByStudent.set(studentId, await loadStudentEligibility(student._id));
    }
    if (
      !(await isStillEligible(
        request,
        student,
        schedule,
        availableCourses,
        eligibilityByStudent.get(studentId),
      ))
    )
      continue;

    const reservations = {
      student: schedule.student,
      term: schedule.term,
      items: schedule.items.map((item) => ({ course: item.course?._id, slots: item.slots })),
    };
    for (const line of request.courses) {
      signals.push({
        source: 'pendingExtraHours',
        offeringId: availableCourses.get(String(line.course)),
        studentId,
        schedule: reservations,
      });
    }
  }
  return signals;
}

// EF-10
export async function getCourseDemand() {
  const now = new Date();
  const [offerings, terms] = await Promise.all([
    CourseOffering.find()
      .select('course term isPublished eligibleGroups')
      .populate('course', 'code name lectureHours tutorialHours labHours')
      .lean(),
    AcademicTerm.find().select('season academicYear isCurrent advisingDeadline').lean(),
  ]);
  const termsById = new Map(
    terms.map(({ _id, season, academicYear }) => [String(_id), { _id, season, academicYear }]),
  );
  const term = terms.find((entry) => entry.isCurrent);
  const isAdvisingOpen = term && (!term.advisingDeadline || now <= term.advisingDeadline);
  const published = offerings.filter(
    (offering) => sameId(offering.term, term?._id) && offering.isPublished && offering.course,
  );
  const signals =
    isAdvisingOpen && published.length
      ? await loadPendingExtraHoursSignals(published, term, now)
      : [];
  const slotIds = [
    ...new Set(
      signals.flatMap(({ schedule }) => schedule.items.flatMap((item) => item.slots.map(String))),
    ),
  ];
  const slots = slotIds.length
    ? await Slot.find({ _id: { $in: slotIds }, term: term._id })
        .select('offering course term type meetings')
        .lean()
    : [];
  return summarizeCourseDemand({ offerings, termsById, term, now, slots, signals });
}
