import { publishNotificationEvent } from './notificationPublisher.service.js';
import { ExtraHoursRequest } from '../models/ExtraHoursRequest.js';
import { User } from '../models/User.js';
import { AcademicTerm } from '../models/AcademicTerm.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { CourseOffering } from '../models/CourseOffering.js';
import { CourseResult } from '../models/CourseResult.js';
import { ROLES, STUDENT_TYPES, SCHEDULE_SOURCES } from '../constants/enums.js';
import { AppError } from '../utils/AppError.js';
import { paginate } from '../utils/query.js';
import {
  assertNoOverlappingRequest,
  calculateExtraHours,
  EXTRA_HOURS_APPROVAL_WORKFLOWS,
  hasCurrentAcceptedGraduationPlan,
} from './extraHours.service.js';
import { getEligibleCourses } from './advisingEligibility.service.js';
import { mandatoryCourseResults } from './advisingSchedule.service.js';
import { createExtraHoursBody } from '../validators/extraHours.validators.js';

const populate = [
  { path: 'student', select: 'fullName studentProfile.studentId' },
  { path: 'advisor coordinator', select: 'fullName email' },
  { path: 'term', select: 'season academicYear' },
];

function assertCoordinator(viewer) {
  if (!viewer) throw new AppError(401, 'Please log in to continue');
  if (viewer.role !== ROLES.COORDINATOR)
    throw new AppError(403, 'Only Coordinators can review extra-hours requests');
}
function assertAdvisingStudent(viewer) {
  if (!viewer) throw new AppError(401, 'Please log in to continue');
  if (
    viewer.role !== ROLES.STUDENT ||
    viewer.studentProfile?.studentType !== STUDENT_TYPES.ADVISING
  )
    throw new AppError(403, 'Only Advising Students can view their approved extra-hours requests');
}

// REQ-86: separate filtered endpoint preserves REQ-84/85's existing query contract.
export async function filterExtraHoursRequests(viewer, query) {
  assertCoordinator(viewer);
  const filter = {};
  for (const key of ['advisor', 'decision', 'settlementStatus'])
    if (query[key]) filter[key] = query[key];
  if (query.settlementOption)
    filter.settlementOption =
      query.settlementOption === 'UNSELECTED' ? null : query.settlementOption;
  return paginate(ExtraHoursRequest, filter, { query, populate });
}

// Coordinator Home only needs its existing pending rows and the people displayed on them.
export async function listPendingForCoordinatorHome(viewer) {
  assertCoordinator(viewer);
  return ExtraHoursRequest.find({ decision: 'PENDING' })
    .sort({ createdAt: -1, _id: -1 })
    .limit(100)
    .select('requestedHours totalCost student advisor createdAt')
    .populate('student', 'fullName studentProfile.studentId')
    .populate('advisor', 'fullName')
    .lean();
}

// REQ-86: include requesting Advisors even if subsequently removed/deactivated.
export async function getRequestingAdvisors(viewer) {
  assertCoordinator(viewer);
  const ids = await ExtraHoursRequest.distinct('advisor');
  return User.find({ _id: { $in: ids }, role: ROLES.ADVISOR })
    .select('fullName email')
    .sort({ fullName: 1 });
}

// REQ-87: Coordinator-only decision screen; REQ-84's existing read-only screen stays unchanged.
export async function getReviewRequest(viewer, id) {
  assertCoordinator(viewer);
  const request = await ExtraHoursRequest.findById(id).populate(populate);
  if (!request) throw new AppError(404, 'Extra-hours request not found');
  return request;
}

function priceSignature(lines) {
  return lines
    .map((line) => ({
      course: String(line.course),
      code: line.code,
      creditHours: line.creditHours,
      requestedHours: line.requestedHours,
      isRepeated: line.isRepeated,
      pricePerHour: line.pricePerHour,
      subtotal: line.subtotal,
    }))
    .sort((a, b) => a.course.localeCompare(b.course));
}

async function confirmEligibilityAndCost(request, viewer) {
  const student = await User.findOne({
    _id: request.student,
    role: ROLES.STUDENT,
    isActive: true,
    'studentProfile.studentType': STUDENT_TYPES.ADVISING,
  }).select('fullName studentProfile');
  if (!student) throw new AppError(409, 'The student is no longer an active Advising Student');
  const term = await AcademicTerm.findOne({ _id: request.term, isCurrent: true });
  if (!term) throw new AppError(409, 'This request is not for the current academic term');
  if (term.advisingDeadline && new Date() > new Date(term.advisingDeadline))
    throw new AppError(409, 'The advising deadline has passed. This request cannot be approved');
  const schedule = await StudentSchedule.findOne({
    _id: request.schedule,
    student: student._id,
    term: term._id,
    source: SCHEDULE_SOURCES.ADVISING,
  }).populate('items.course', 'code name creditHours type');
  if (!schedule || schedule.processedAt)
    throw new AppError(409, 'An unprocessed advising schedule is required before approval');
  // REQ-90–92: approving a request the student could never pay would leave it waiting forever.
  // Payment needs a draft schedule and the exact draft version the request was made against.
  if (!EXTRA_HOURS_APPROVAL_WORKFLOWS.includes(student.studentProfile.workflowStatus))
    throw new AppError(
      409,
      'The schedule is no longer a draft, so these hours could not be paid. Reject this request; the Advisor can request again while the schedule is a draft',
    );
  if (schedule.version !== request.scheduleVersion)
    throw new AppError(
      409,
      'The draft changed after this request was made, so it could not be paid. Reject it and ask the Advisor for an updated request',
    );
  await assertNoOverlappingRequest({
    studentId: student._id,
    termId: term._id,
    courseIds: request.courses.map((line) => line.course),
    exceptRequestId: request._id,
    approvedOnly: true,
  });

  const parsed = createExtraHoursBody.safeParse({
    studentId: student.studentProfile.studentId,
    courses: request.courses.map((line) => ({
      course: String(line.course),
      requestedHours: line.requestedHours,
    })),
  });
  if (!parsed.success)
    throw new AppError(
      409,
      'The saved request is invalid. Reject it and ask for a corrected submission',
    );
  const eligible = await getEligibleCourses(student._id, viewer);
  const mandatory = await mandatoryCourseResults(student._id);
  const offerings = await CourseOffering.find({
    term: term._id,
    isPublished: true,
    eligibleGroups: { $elemMatch: { major: student.studentProfile.major } },
  }).select('course');
  const offered = new Set(offerings.map((offering) => String(offering.course)));
  const courses = new Map(eligible.eligible.map((course) => [String(course._id), course]));
  for (const result of mandatory)
    if (result.course && offered.has(String(result.course._id)))
      courses.set(String(result.course._id), result.course);
  const results = await CourseResult.find({ student: student._id }).select('course status');
  const confirmed = calculateExtraHours(
    { student, schedule, courses: [...courses.values()], results },
    {
      ...parsed.data,
      isGraduatingWithinOneYear: await hasCurrentAcceptedGraduationPlan(student._id),
    },
  );
  if (
    confirmed.requestedHours !== request.requestedHours ||
    confirmed.totalCost !== request.totalCost ||
    JSON.stringify(priceSignature(confirmed.courses)) !==
      JSON.stringify(priceSignature(request.courses))
  )
    throw new AppError(
      409,
      'The course details or itemized cost changed. Reject this request and ask for an updated submission',
    );
}

// REQ-87: atomic compare-and-set prevents two Coordinators from deciding the same request.
// Only request decision metadata changes; no schedule, seat, workflow or financial writes.
export async function decideExtraHoursRequest(viewer, id, input) {
  assertCoordinator(viewer);
  const request = await ExtraHoursRequest.findById(id);
  if (!request) throw new AppError(404, 'Extra-hours request not found');
  if (
    request.decision !== 'PENDING' ||
    (request.settlementOption !== null && request.settlementOption !== undefined) ||
    request.settlementStatus !== 'NOT_APPLICABLE'
  )
    throw new AppError(409, 'Only pending, unsettled requests can be decided. Reload the request');
  if (input.decision === 'APPROVED') await confirmEligibilityAndCost(request, viewer);
  await ExtraHoursRequest.db.transaction(async (session) => {
    // REQ-95: history and decision share one atomic write and one timestamp.
    const decidedAt = new Date();
    const updated = await ExtraHoursRequest.findOneAndUpdate(
      {
        _id: id,
        decision: 'PENDING',
        settlementOption: null,
        settlementStatus: 'NOT_APPLICABLE',
        __v: request.__v,
        updatedAt: request.updatedAt,
      },
      {
        $set: {
          decision: input.decision,
          responseNote: input.responseNote,
          coordinator: viewer._id,
          decidedAt,
          ...(input.decision === 'APPROVED' && { settlementStatus: 'AWAITING_PAYMENT_CHOICE' }),
        },
        $inc: { __v: 1 },
        $push: {
          history: {
            action: 'COORDINATOR_DECISION',
            actor: viewer._id,
            occurredAt: decidedAt,
            decision: input.decision,
            settlementStatus:
              input.decision === 'APPROVED' ? 'AWAITING_PAYMENT_CHOICE' : request.settlementStatus,
            responseNote: input.responseNote,
          },
        },
      },
      { returnDocument: 'after', runValidators: true, session },
    );
    if (!updated)
      throw new AppError(
        409,
        'This request changed while you were reviewing it. Reload before trying again',
      );
    // REQ-117
    await publishNotificationEvent(
      {
        type: input.decision === 'APPROVED' ? 'EXTRA_HOURS_APPROVED' : 'EXTRA_HOURS_REJECTED',
        studentId: String(request.student),
        resourceId: String(id),
        transitionId: 'decided',
      },
      { session },
    );
  });
  return getReviewRequest(viewer, id);
}

// REQ-88: derive ownership from the authenticated session, never a client-supplied student ID.
export async function listApprovedExtraHours(viewer, query) {
  assertAdvisingStudent(viewer);
  return paginate(
    ExtraHoursRequest,
    { student: viewer._id, decision: 'APPROVED' },
    { query, populate },
  );
}
export async function getApprovedExtraHours(viewer, id) {
  assertAdvisingStudent(viewer);
  const request = await ExtraHoursRequest.findOne({
    _id: id,
    student: viewer._id,
    decision: 'APPROVED',
  }).populate(populate);
  if (!request) throw new AppError(404, 'Approved extra-hours request not found');
  return request;
}

// REQ-90: selection is not settlement. REQ-91/92 must check option and awaiting status
// in their own atomic settlement transaction before charging or activating anything.
export async function selectSettlementOption(viewer, id, { settlementOption }) {
  assertAdvisingStudent(viewer);
  const request = await ExtraHoursRequest.findOne({
    _id: id,
    student: viewer._id,
    decision: 'APPROVED',
  });
  if (!request) throw new AppError(404, 'Approved extra-hours request not found');
  if (request.settlementStatus !== 'AWAITING_PAYMENT_CHOICE')
    throw new AppError(409, 'Only requests awaiting payment choice can change their option');
  // Repeating an already saved selection has no write or financial side effect.
  if (request.settlementOption === settlementOption) return getApprovedExtraHours(viewer, id);
  const updated = await ExtraHoursRequest.findOneAndUpdate(
    {
      _id: id,
      student: viewer._id,
      decision: 'APPROVED',
      settlementStatus: 'AWAITING_PAYMENT_CHOICE',
      settlementOption: request.settlementOption ?? null,
      __v: request.__v,
      updatedAt: request.updatedAt,
    },
    { $set: { settlementOption }, $inc: { __v: 1 } },
    { returnDocument: 'after', runValidators: true },
  );
  if (!updated) throw new AppError(409, 'This request changed. Reload before choosing again');
  return getApprovedExtraHours(viewer, id);
}
