import { publishNotificationEvent } from './notificationPublisher.service.js';
import { ExtraHoursRequest } from '../models/ExtraHoursRequest.js';
import { User } from '../models/User.js';
import { AcademicTerm } from '../models/AcademicTerm.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { CourseResult } from '../models/CourseResult.js';
import { CourseOffering } from '../models/CourseOffering.js';
import { GraduationPlan } from '../models/GraduationPlan.js';
import {
  ACADEMIC_STANDING,
  RESULT_STATUSES,
  ROLES,
  STUDENT_TYPES,
  SCHEDULE_SOURCES,
} from '../constants/enums.js';
import {
  creditHourAllowance,
  MAX_TOTAL_CREDIT_HOURS,
  PRICE_PER_NEW_HOUR,
  PRICE_PER_REPEATED_HOUR,
  PROBATION_GPA_THRESHOLD,
} from '../constants/rules.js';
import { AppError } from '../utils/AppError.js';
import { paginate, searchFilter } from '../utils/query.js';
import { getEligibleCourses, isOnProbation } from './advisingEligibility.service.js';
import { mandatoryCourseResults, validateBachelorCompanions } from './advisingSchedule.service.js';

// REQ-83 uses the REQ-113 acceptance decision through the last selected term's end.
export async function hasCurrentAcceptedGraduationPlan(studentId, session = null) {
  const plan = await GraduationPlan.findOne({ student: studentId, status: 'ACCEPTED' })
    .sort({ 'reviews.decidedAt': -1, _id: -1 })
    .select('terms')
    .session(session)
    .lean();
  if (!plan?.terms.length) return false;

  const terms = await AcademicTerm.find({ _id: { $in: plan.terms } })
    .select('endDate')
    .session(session)
    .lean();
  const now = new Date();
  return terms.length === plan.terms.length && terms.some((term) => term.endDate >= now);
}

function maximumTotalHoursFor(standardAllowance, isGraduationConfirmed) {
  return isGraduationConfirmed
    ? MAX_TOTAL_CREDIT_HOURS
    : Math.min(MAX_TOTAL_CREDIT_HOURS, standardAllowance + 3);
}

const requestPopulate = [
  { path: 'student', select: 'fullName studentProfile.studentId' },
  { path: 'advisor', select: 'fullName email' },
  { path: 'term', select: 'season academicYear' },
];

function assertRole(viewer, role) {
  if (!viewer) throw new AppError(401, 'Please log in to continue');
  if (viewer.role !== role) throw new AppError(403, 'You do not have permission to do this');
  if (role === ROLES.ADVISOR && !viewer.advisorProfile?.isInAdvisingSystem)
    throw new AppError(403, 'You are not in the advising system');
}

// REQ-83: reload the saved draft after REQ-72/82; neither its courses, seats nor workflow change.
async function loadContext(viewer, studentId) {
  assertRole(viewer, ROLES.ADVISOR);
  const student = await User.findOne({
    role: ROLES.STUDENT,
    isActive: true,
    'studentProfile.studentType': STUDENT_TYPES.ADVISING,
    'studentProfile.studentId': studentId,
  }).select('fullName studentProfile');
  if (!student) throw new AppError(404, 'Active Advising Student not found');
  const term = await AcademicTerm.findOne({ isCurrent: true });
  if (!term) throw new AppError(409, 'There is no current academic term');
  if (term.advisingDeadline && new Date() > new Date(term.advisingDeadline))
    throw new AppError(409, 'The advising deadline has passed. Contact the Coordinator');
  const schedule = await StudentSchedule.findOne({
    student: student._id,
    term: term._id,
    source: SCHEDULE_SOURCES.ADVISING,
  }).populate('items.course', 'code name creditHours type');
  if (!schedule) throw new AppError(409, 'Create an advising draft before requesting extra hours');
  if (schedule.processedAt)
    throw new AppError(409, 'Reopen the processed schedule before requesting extra hours');

  const eligible = await getEligibleCourses(student._id, viewer);
  const mandatory = await mandatoryCourseResults(student._id);
  const offerings = await CourseOffering.find({
    term: term._id,
    isPublished: true,
    eligibleGroups: { $elemMatch: { major: student.studentProfile.major } },
  }).select('course');
  const offeredIds = new Set(offerings.map((offering) => String(offering.course)));
  const courses = new Map(eligible.eligible.map((course) => [String(course._id), course]));
  for (const result of mandatory) {
    if (result.course && offeredIds.has(String(result.course._id)))
      courses.set(String(result.course._id), result.course);
  }
  const results = await CourseResult.find({ student: student._id }).select('course status');
  return { student, term, schedule, courses: [...courses.values()], results };
}

// REQ-83: pure rule calculation used by submission; never trusts client prices or eligibility.
export function calculateExtraHours(
  { student, schedule, courses, results, activeHours = 0 },
  input,
) {
  const profile = student.studentProfile;
  const isOnProbation =
    profile.academicStanding === ACADEMIC_STANDING.PROBATION ||
    profile.gpa >= PROBATION_GPA_THRESHOLD;
  if (isOnProbation)
    throw new AppError(409, 'Probation students cannot receive extra credit hours');
  const standardAllowance = creditHourAllowance(profile.currentSemester);
  if (standardAllowance === null)
    throw new AppError(409, 'There is no advising credit-hour allowance for this semester');
  const maximumTotalHours = maximumTotalHoursFor(
    standardAllowance,
    input.isGraduatingWithinOneYear,
  );
  const requestedHours = input.courses.reduce((total, line) => total + line.requestedHours, 0);
  if (standardAllowance + activeHours + requestedHours > maximumTotalHours)
    throw new AppError(
      409,
      `This student may request at most ${maximumTotalHours - standardAllowance} extra hours`,
    );

  const proposedCourses = new Map();
  for (const item of schedule.items) {
    if (!item.course)
      throw new AppError(409, 'A draft course no longer exists. Update the draft first');
    proposedCourses.set(String(item.course._id), item.course);
  }
  const scheduledHours = [...proposedCourses.values()].reduce(
    (sum, course) => sum + course.creditHours,
    0,
  );
  const lines = input.courses.map((line, index) => {
    const course = courses.find(
      (candidate) => String(candidate._id).toLowerCase() === line.course.toLowerCase(),
    );
    if (!course)
      throw new AppError(409, 'Select a currently eligible, published course', [
        {
          field: `courses.${index}.course`,
          message: 'This course is no longer eligible for this student',
        },
      ]);
    if (line.requestedHours > course.creditHours)
      throw new AppError(400, `Requested hours exceed ${course.code}'s credit hours`, [
        {
          field: `courses.${index}.requestedHours`,
          message: `Enter at most ${course.creditHours} hours`,
        },
      ]);
    const history = results.filter((result) => String(result.course) === String(course._id));
    if (
      history.some((result) =>
        [RESULT_STATUSES.PASSED, RESULT_STATUSES.IN_PROGRESS].includes(result.status),
      )
    )
      throw new AppError(409, `${course.code} is already passed or in progress`);
    const isRepeated = history.some((result) =>
      [RESULT_STATUSES.FAILED, RESULT_STATUSES.UNATTENDED].includes(result.status),
    );
    const pricePerHour = isRepeated ? PRICE_PER_REPEATED_HOUR : PRICE_PER_NEW_HOUR;
    proposedCourses.set(String(course._id), course);
    return {
      course: course._id,
      code: course.code,
      name: course.name,
      creditHours: course.creditHours,
      requestedHours: line.requestedHours,
      isRepeated,
      pricePerHour,
      subtotal: Math.round(line.requestedHours * pricePerHour * 100) / 100,
    };
  });
  const proposedHours = [...proposedCourses.values()].reduce(
    (sum, course) => sum + course.creditHours,
    0,
  );
  if (proposedHours > Math.min(maximumTotalHours, standardAllowance + activeHours + requestedHours))
    throw new AppError(
      409,
      'The proposed courses exceed the allowance plus requested hours or the total-hour limit',
    );
  if (schedule.bachelorProject) validateBachelorCompanions([...proposedCourses.values()]);
  return {
    courses: lines,
    requestedHours,
    totalCost: Math.round(lines.reduce((sum, line) => sum + line.subtotal, 0) * 100) / 100,
    eligibility: {
      standardAllowance,
      scheduledHours,
      proposedHours,
      maximumTotalHours,
      isOnProbation,
      hasBachelorProject: Boolean(schedule.bachelorProject),
      checkedAt: new Date(),
    },
  };
}

// REQ-83: new request only; no mutations to the saved schedule or existing student records.
export async function createExtraHoursRequest(viewer, input) {
  const context = await loadContext(viewer, input.studentId);
  const isGraduatingWithinOneYear = await hasCurrentAcceptedGraduationPlan(context.student._id);
  const calculation = calculateExtraHours(context, { ...input, isGraduatingWithinOneYear });
  return ExtraHoursRequest.db.transaction(async (session) => {
    const [request] = await ExtraHoursRequest.create(
      [
        {
          student: context.student._id,
          advisor: viewer._id,
          term: context.term._id,
          schedule: context.schedule._id,
          scheduleVersion: context.schedule.version,
          isGraduatingWithinOneYear,
          ...calculation,
        },
      ],
      { session },
    );
    // REQ-120
    await publishNotificationEvent(
      {
        type: 'EXTRA_HOURS_SUBMITTED',
        studentId: String(context.student._id),
        resourceId: String(request._id),
        transitionId: 'submitted',
      },
      { session },
    );
    return request;
  });
}

// REQ-83: choices and draft summary for the request form, sourced from P7's existing services.
export async function getExtraHoursOptions(viewer, studentId) {
  const { student, term, schedule, courses, results } = await loadContext(viewer, studentId);
  const profile = student.studentProfile;
  const standardAllowance = creditHourAllowance(profile.currentSemester);
  const isGraduatingWithinOneYear = await hasCurrentAcceptedGraduationPlan(student._id);
  const maximumExtraHours =
    standardAllowance === null ||
    profile.academicStanding === ACADEMIC_STANDING.PROBATION ||
    isOnProbation(profile)
      ? 0
      : maximumTotalHoursFor(standardAllowance, isGraduatingWithinOneYear) - standardAllowance;
  return {
    student: {
      _id: student._id,
      fullName: student.fullName,
      studentId: profile.studentId,
    },
    term: { _id: term._id, season: term.season, academicYear: term.academicYear },
    scheduleVersion: schedule.version,
    standardAllowance,
    isGraduatingWithinOneYear,
    maximumExtraHours,
    // REQ-59: show the hours this student can actually use in the advising draft.
    allowedHours: creditHourAllowance(profile.currentSemester, isOnProbation(profile)),
    scheduledHours: schedule.items.reduce((sum, item) => sum + (item.course?.creditHours ?? 0), 0),
    courses: courses
      .map((course) => {
        const isRepeated = results.some(
          (result) =>
            String(result.course) === String(course._id) &&
            [RESULT_STATUSES.FAILED, RESULT_STATUSES.UNATTENDED].includes(result.status),
        );
        return {
          _id: course._id,
          code: course.code,
          name: course.name,
          creditHours: course.creditHours,
          isRepeated,
          pricePerHour: isRepeated ? PRICE_PER_REPEATED_HOUR : PRICE_PER_NEW_HOUR,
        };
      })
      .sort((a, b) => a.code.localeCompare(b.code)),
  };
}

// REQ-84, REQ-85: Coordinator-only list/search; no REQ-86 filters or student view.
export async function listExtraHoursRequests(viewer, query) {
  assertRole(viewer, ROLES.COORDINATOR);
  const filter = {};
  if (query.search) {
    const students = await User.find({
      role: ROLES.STUDENT,
      ...searchFilter(query.search, ['studentProfile.studentId']),
    }).select('_id');
    filter.student = { $in: students.map((student) => student._id) };
  }
  return paginate(ExtraHoursRequest, filter, { query, populate: requestPopulate });
}

// REQ-84: a Coordinator can inspect the saved eligibility and cost snapshot after reload.
export async function getExtraHoursRequest(viewer, id) {
  assertRole(viewer, ROLES.COORDINATOR);
  const request = await ExtraHoursRequest.findById(id).populate(requestPopulate);
  if (!request) throw new AppError(404, 'Extra-hours request not found');
  return request;
}
