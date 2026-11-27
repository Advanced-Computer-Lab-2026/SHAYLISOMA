import { User } from '../models/User.js';
import { AcademicTerm } from '../models/AcademicTerm.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { Course } from '../models/Course.js';
import { CourseResult } from '../models/CourseResult.js';
import { CourseOffering } from '../models/CourseOffering.js';
import { ExtraHoursRequest } from '../models/ExtraHoursRequest.js';
import { SlotChangeRequest } from '../models/SlotChangeRequest.js';
import { AppError } from '../utils/AppError.js';
import { loadEligibleCourses } from './advisingEligibility.service.js';
import { calculateExtraHours, hasCurrentAcceptedGraduationPlan } from './extraHours.service.js';
import { activeExtraHours, mandatoryCourseResults } from './advisingSchedule.service.js';
import { collectIssues } from './advisingScheduleActions.service.js';

export const PAYMENT_WORKFLOWS = ['DRAFT', 'REOPENED', 'AWAITING_PAYMENT_CHOICE'];
const courseFields = 'code name creditHours type lectureHours tutorialHours labHours prerequisites';

// REQ-91: evaluated before starting a charge and again before committing activation.
export async function paymentContext(viewerId, requestId, session = null) {
  return settlementContext(viewerId, requestId, session, 'PAY_NOW');
}

// REQ-92: share academic checks without weakening the payment entry point's PAY_NOW guard.
export async function settlementContext(viewerId, requestId, session = null, option = 'PAY_NOW') {
  const request = await ExtraHoursRequest.findOne({
    _id: requestId,
    student: viewerId,
    decision: 'APPROVED',
  }).session(session);
  if (!request) throw new AppError(404, 'Approved extra-hours request not found');
  if (request.settlementOption !== option || request.settlementStatus !== 'AWAITING_PAYMENT_CHOICE')
    throw new AppError(
      409,
      option === 'PAY_NOW'
        ? 'Select Pay Now on an approved request awaiting payment choice'
        : 'Select Next Installment on an approved request awaiting payment choice',
    );
  const student = await User.findOne({
    _id: viewerId,
    role: 'STUDENT',
    isActive: true,
    'studentProfile.studentType': 'ADVISING',
  }).session(session);
  if (!student) throw new AppError(403, 'Only the owning active Advising Student can pay');
  if (!PAYMENT_WORKFLOWS.includes(student.studentProfile.workflowStatus))
    throw new AppError(
      409,
      'This schedule is locked by review, approval, or processing. Contact your Advisor',
    );
  const term = await AcademicTerm.findOne({ _id: request.term, isCurrent: true }).session(session);
  if (!term || !term.advisingDeadline || new Date() >= term.advisingDeadline)
    throw new AppError(409, 'The current advising term and an open advising deadline are required');
  const schedule = await StudentSchedule.findOne({
    _id: request.schedule,
    student: viewerId,
    term: request.term,
    source: 'ADVISING',
    processedAt: null,
  })
    .session(session)
    .populate('items.course', courseFields)
    .populate({
      path: 'items.slots',
      populate: [
        { path: 'course', select: courseFields },
        { path: 'offering', select: 'isPublished term' },
      ],
    });
  if (!schedule || schedule.version !== request.scheduleVersion)
    throw new AppError(
      409,
      'The schedule changed after this request. Ask your Advisor for an updated request',
    );
  if (
    await SlotChangeRequest.exists({
      student: viewerId,
      term: term._id,
      status: 'PENDING',
    }).session(session)
  )
    throw new AppError(409, 'Resolve the pending slot-change request before payment');
  if (
    await ExtraHoursRequest.exists({
      student: viewerId,
      term: term._id,
      decision: 'PENDING',
    }).session(session)
  )
    throw new AppError(409, 'Resolve pending extra-hours approvals before payment');

  const settledRequests = await ExtraHoursRequest.find({
    student: viewerId,
    term: term._id,
    decision: 'APPROVED',
    settlementStatus: { $in: ['PAID', 'DEFERRED_TO_NEXT_INSTALLMENT'] },
  })
    .session(session)
    .select('courses');
  if (
    settledRequests.some((paid) =>
      paid.courses.some((course) =>
        request.courses.some((line) => String(line.course) === String(course.course)),
      ),
    )
  )
    throw new AppError(409, 'An approved course is already covered by another paid request');

  const eligible = await loadEligibleCourses(viewerId);
  const mandatory = await mandatoryCourseResults(viewerId);
  const offerings = await CourseOffering.find({
    term: term._id,
    isPublished: true,
    eligibleGroups: { $elemMatch: { major: student.studentProfile.major } },
  })
    .session(session)
    .select('course');
  const offered = new Set(offerings.map((item) => String(item.course)));
  const choices = new Map(eligible.eligible.map((course) => [String(course._id), course]));
  for (const result of mandatory)
    if (result.course && offered.has(String(result.course._id)))
      choices.set(String(result.course._id), result.course);
  const results = await CourseResult.find({ student: viewerId })
    .session(session)
    .select('course status');
  const active = await activeExtraHours(viewerId, term._id, session);
  const confirmed = calculateExtraHours(
    { student, schedule, courses: [...choices.values()], results, activeHours: active },
    {
      isGraduatingWithinOneYear: await hasCurrentAcceptedGraduationPlan(viewerId, session),
      courses: request.courses.map((line) => ({
        course: String(line.course),
        requestedHours: line.requestedHours,
      })),
    },
  );
  if (
    confirmed.totalCost !== request.totalCost ||
    confirmed.requestedHours !== request.requestedHours ||
    confirmed.courses.some((line) => {
      const saved = request.courses.find((entry) => String(entry.course) === String(line.course));
      return (
        !saved ||
        [
          'code',
          'name',
          'creditHours',
          'requestedHours',
          'isRepeated',
          'pricePerHour',
          'subtotal',
        ].some((key) => saved[key] !== line[key])
      );
    })
  )
    throw new AppError(409, 'Approved prices or courses changed. Ask for an updated request');
  if (
    active + request.requestedHours + confirmed.eligibility.standardAllowance >
    confirmed.eligibility.maximumTotalHours
  )
    throw new AppError(409, "Cumulative active extra hours exceed this student's limit");
  const missingIds = request.courses
    .filter(
      (line) => !schedule.items.some((item) => String(item.course?._id) === String(line.course)),
    )
    .map((line) => line.course);
  const missing = await Course.find({ _id: { $in: missingIds } })
    .session(session)
    .select(courseFields);
  if (missing.length !== missingIds.length)
    throw new AppError(409, 'An approved course no longer exists');
  const proposed = {
    items: [...schedule.items, ...missing.map((course) => ({ course, slots: [] }))],
    bachelorProject: schedule.bachelorProject,
  };
  const { issues } = await collectIssues(student, term, proposed, {
    extraHours: active + request.requestedHours,
  });
  // Slot selection is staff work; every other existing academic validation remains blocking.
  // REQ-60: "courses with the bachelor project need extra hours" can't block paying for those
  // very hours (with two requests neither could be paid); it still blocks sending/processing.
  const blocking = issues.filter(
    (issue) => !['MISSING_SLOT', 'BACHELOR_EXTRA_HOURS'].includes(issue.code),
  );
  // The student can't fix the draft, so say who can, and keep the reason for their Advisor
  if (blocking.length)
    throw new AppError(
      409,
      `Your Advisor needs to finish your schedule before you can pay (${blocking[0].message}). Contact your Advisor`,
    );
  return {
    request,
    student,
    term,
    schedule,
    proposed,
    missingIds,
    incomplete: issues.some((issue) => issue.code === 'MISSING_SLOT'),
  };
}
