import mongoose from 'mongoose';
import { GraduationPlan } from '../models/GraduationPlan.js';
import { ExitExamRequest } from '../models/ExitExamRequest.js';
import { AcademicTerm } from '../models/AcademicTerm.js';
import { Course } from '../models/Course.js';
import { CourseResult } from '../models/CourseResult.js';
import { CourseOffering } from '../models/CourseOffering.js';
import { User } from '../models/User.js';
import { Notification } from '../models/Notification.js';
import { AppError } from '../utils/AppError.js';
import { paginate } from '../utils/query.js';
import {
  academicIssues,
  curriculumCodes,
  key,
  passedCourses,
} from './graduationAcademic.service.js';

export function assertAdvisor(viewer) {
  if (viewer?.role !== 'ADVISOR' || !viewer.isActive || !viewer.advisorProfile?.isInAdvisingSystem)
    throw new AppError(403, 'An active advising-system Advisor is required');
}

async function context(studentId, viewer, session = null) {
  assertAdvisor(viewer);
  const student = await User.findOne({
    _id: studentId,
    role: 'STUDENT',
    isActive: true,
    'studentProfile.studentType': 'ADVISING',
  })
    .select('fullName email studentProfile')
    .session(session)
    .lean();
  if (!student) throw new AppError(404, 'Active advising student not found');
  // REQ-53/103/108: active advising-system Advisors can select advising students.
  // Draft ownership is separately enforced using the authenticated creator.
  const current = await AcademicTerm.findOne({ isCurrent: true }).session(session).lean();
  if (!current) throw new AppError(409, 'No current academic term is configured');
  const available = await AcademicTerm.find({ startDate: { $gte: current.startDate } })
    .sort({ startDate: 1 })
    .session(session)
    .lean();
  const terms = ['WINTER', 'SPRING', 'SUMMER']
    .map((season) => available.find((t) => t.season === season))
    .filter(Boolean);
  // The transaction convention requires sequential operations on one session.
  const courses = await Course.find({ majors: student.studentProfile.major })
    .session(session)
    .lean();
  const results = await CourseResult.find({ student: studentId }).session(session).lean();
  const offerings = await CourseOffering.find({
    term: { $in: terms.map((t) => t._id) },
    isPublished: true,
  })
    .session(session)
    .lean();
  return { student, terms, courses, results, offerings };
}

function assertTerms(ctx, ids, complete = false) {
  const allowed = new Set(ctx.terms.map(key));
  if (new Set(ids.map(key)).size !== ids.length || ids.some((id) => !allowed.has(key(id))))
    throw new AppError(400, 'Choose distinct next Winter, Spring or Summer terms');
  if (complete && (allowed.size !== 3 || ids.length !== 3))
    throw new AppError(
      409,
      'All three next Winter, Spring and Summer academic terms must exist and be selected',
    );
  if (complete) {
    const sorted = [...ctx.terms].sort((a, b) => new Date(a.startDate) - new Date(b.startDate));
    const anniversary = new Date(sorted[0].startDate);
    anniversary.setUTCFullYear(anniversary.getUTCFullYear() + 1);
    if (new Date(sorted[2].startDate) >= anniversary)
      throw new AppError(409, 'The configured planning terms do not fit within one academic year');
  }
}

function assertReferences(ctx, input) {
  assertTerms(ctx, input.terms);
  if (
    input.items.some(
      (i) =>
        !ctx.courses.some((c) => key(c) === key(i.course)) ||
        !input.terms.map(key).includes(key(i.term)),
    )
  )
    throw new AppError(400, 'Each item must reference a major course and a selected term');
  if (new Set(input.items.map((i) => key(i.course))).size !== input.items.length)
    throw new AppError(400, 'A course may appear only once');
}

// REQ-108: conservative proof of inability to repeat. Missing terms are not proof.
export function assertExitEligibility(ctx, request) {
  assertTerms(ctx, request.terms, true);
  const passed = passedCourses(ctx.results);
  const failed = new Set(
    ctx.results
      .filter((r) => r.status === 'FAILED' && !passed.has(key(r.course)))
      .map((r) => key(r.course)),
  );
  if (failed.size !== 1 || !failed.has(key(request.course)))
    throw new AppError(
      409,
      'Academic history must show exactly one unresolved failed course matching this request',
    );
  const course = ctx.courses.find((c) => key(c) === key(request.course));
  if (!course) throw new AppError(409, 'The failed course is not in this major catalogue');
  if (ctx.results.some((r) => key(r.course) === key(course) && r.status === 'IN_PROGRESS'))
    throw new AppError(409, 'This course is currently in progress; its final result is required');
  if (
    ctx.offerings.some(
      (o) =>
        key(o.course) === key(course) &&
        ctx.terms.some((t) => key(t) === key(o.term) && course.offeringSeasons.includes(t.season)),
    )
  )
    throw new AppError(
      409,
      'A published repeat offering exists; inability to place it requires academic policy review',
    );
}

async function exitCourse(ctx, plan, session) {
  if (!plan.exitExamRequest) return undefined;
  const request = await ExitExamRequest.findOne({
    _id: plan.exitExamRequest,
    student: plan.student,
    advisor: plan.advisor,
    status: 'APPROVED',
  })
    .session(session)
    .lean();
  if (!request || !request.decidedBy || !request.decidedAt || !request.responseNote)
    throw new AppError(
      409,
      'A valid approved exit-exam request for this student and Advisor is required',
    );
  assertExitEligibility(ctx, request);
  if (request.terms.map(key).sort().join() !== plan.terms.map(key).sort().join())
    throw new AppError(409, 'The exit-exam approval covers different planning terms');
  return key(request.course);
}

async function notifyCoordinators(title, message, session) {
  const coordinators = await User.find({ role: 'COORDINATOR', isActive: true })
    .select('_id')
    .session(session)
    .lean();
  if (!coordinators.length) throw new AppError(409, 'An active Coordinator must be configured');
  await Notification.create(
    coordinators.map((u) => ({
      user: u._id,
      type: 'GRADUATION_ACTION_REQUIRED',
      title,
      message,
      link: title === 'Graduation plan submitted' ? '/pending-work' : '/exit-exams',
    })),
    { session, ordered: true },
  );
}

export async function options(studentId, viewer) {
  const ctx = await context(studentId, viewer);
  return {
    ...ctx,
    requiredCodes: curriculumCodes(ctx.student.studentProfile.major),
    electiveSlots: 4,
    exitRequests: await ExitExamRequest.find({ student: studentId, advisor: viewer._id })
      .sort({ createdAt: -1 })
      .lean(),
  };
}

// REQ-106: both the collection and individual reads enforce private ownership.
export async function listPlans(viewer, query) {
  assertAdvisor(viewer);
  return paginate(
    GraduationPlan,
    { advisor: viewer._id },
    {
      query: { ...query, sort: '-updatedAt' },
      sortable: ['updatedAt'],
      populate: { path: 'student', select: 'fullName studentProfile.studentId' },
    },
  );
}
export async function getPlan(id, viewer, session = null) {
  assertAdvisor(viewer);
  const plan = await GraduationPlan.findOne({ _id: id, advisor: viewer._id })
    .session(session)
    .lean();
  if (!plan) throw new AppError(404, 'Graduation plan not found');
  return plan;
}
export async function createPlan(input, viewer) {
  const ctx = await context(input.student, viewer);
  assertReferences(ctx, input);
  if (input.exitExamRequest) await exitCourse(ctx, { ...input, advisor: viewer._id }, null);
  return GraduationPlan.create({ ...input, advisor: viewer._id });
}

export function assertDraft(plan, version) {
  if (plan.status !== 'DRAFT') throw new AppError(409, 'Submitted or accepted plans are locked');
  if (plan.version !== version)
    throw new AppError(409, 'This plan changed; reload before trying again');
}

export async function savePlan(id, input, viewer) {
  const plan = await getPlan(id, viewer);
  assertDraft(plan, input.version);
  const ctx = await context(plan.student, viewer);
  assertReferences(ctx, input);
  if (input.exitExamRequest) await exitCourse(ctx, { ...plan, ...input }, null);
  const { version, ...content } = input;
  const updated = await GraduationPlan.findOneAndUpdate(
    { _id: id, advisor: viewer._id, status: 'DRAFT', version },
    { $set: content, $inc: { version: 1 } },
    { returnDocument: 'after', runValidators: true },
  );
  if (!updated) throw new AppError(409, 'This plan changed; reload before trying again');
  return updated;
}
export async function deletePlan(id, version, viewer) {
  const plan = await getPlan(id, viewer);
  assertDraft(plan, version);
  await context(plan.student, viewer);
  const deleted = await GraduationPlan.deleteOne({
    _id: id,
    advisor: viewer._id,
    status: 'DRAFT',
    version,
  });
  if (!deleted.deletedCount)
    throw new AppError(409, 'This plan changed; reload before trying again');
  return { _id: id };
}

// REQ-107: immutable submission snapshot and notifications commit together.
export async function submitPlan(id, version, viewer) {
  return mongoose.connection.transaction(async (session) => {
    const plan = await getPlan(id, viewer, session);
    assertDraft(plan, version);
    const ctx = await context(plan.student, viewer, session);
    assertTerms(ctx, plan.terms);
    const chronological = [...ctx.terms].sort(
      (a, b) => new Date(a.startDate) - new Date(b.startDate),
    );
    const anniversary = new Date(chronological[0].startDate);
    anniversary.setUTCFullYear(anniversary.getUTCFullYear() + 1);
    if (
      ctx.terms.some(
        (term) => plan.terms.map(key).includes(key(term)) && new Date(term.endDate) > anniversary,
      )
    )
      throw new AppError(409, 'The selected planning terms do not finish within one academic year');
    const covered = await exitCourse(ctx, plan, session);
    const issues = academicIssues(ctx, plan, covered);
    if (issues.length)
      throw new AppError(
        409,
        'Graduation plan is incomplete or academically invalid',
        issues.map((message) => ({ field: 'items', message })),
      );
    const submittedAt = new Date();
    const updated = await GraduationPlan.findOneAndUpdate(
      { _id: id, advisor: viewer._id, status: 'DRAFT', version },
      {
        $set: { status: 'SUBMITTED', submittedAt },
        $inc: { version: 1 },
        $push: {
          reviews: {
            submissionVersion: version + 1,
            submittedAt,
            terms: plan.terms,
            items: plan.items,
            exitExamRequest: plan.exitExamRequest,
          },
        },
      },
      { returnDocument: 'after', session, runValidators: true },
    );
    if (!updated) throw new AppError(409, 'This plan changed; reload before trying again');
    await notifyCoordinators(
      'Graduation plan submitted',
      `A graduation plan for ${ctx.student.fullName} awaits review.`,
      session,
    );
    return updated;
  });
}

// REQ-108
export async function createExitRequest(input, viewer) {
  return mongoose.connection.transaction(async (session) => {
    const ctx = await context(input.student, viewer, session);
    assertExitEligibility(ctx, input);
    if (
      await ExitExamRequest.exists({
        student: input.student,
        course: input.course,
        status: { $in: ['PENDING', 'APPROVED'] },
      }).session(session)
    )
      throw new AppError(409, 'An active exit-exam request already exists for this course');
    const [request] = await ExitExamRequest.create([{ ...input, advisor: viewer._id }], {
      session,
    });
    await notifyCoordinators(
      'Exit-exam request',
      `${ctx.student.fullName} has an exit-exam request requiring a decision.`,
      session,
    );
    return request;
  });
}
export async function listExitRequests(viewer, query) {
  if (viewer.role === 'ADVISOR') assertAdvisor(viewer);
  else if (viewer.role !== 'COORDINATOR') throw new AppError(403, 'Staff access required');
  return paginate(ExitExamRequest, viewer.role === 'ADVISOR' ? { advisor: viewer._id } : {}, {
    query: { ...query, sort: '-createdAt' },
    sortable: ['createdAt'],
    populate: [
      { path: 'course', select: 'code name' },
      { path: 'student', select: 'fullName studentProfile.studentId' },
      { path: 'advisor', select: 'fullName email' },
    ],
  });
}

// REQ-109: decision and Advisor notification are atomic; approval never changes CourseResult.
export async function decideExitRequest(id, input, viewer) {
  if (viewer.role !== 'COORDINATOR' || !viewer.isActive)
    throw new AppError(403, 'Coordinator access required');
  return mongoose.connection.transaction(async (session) => {
    const request = await ExitExamRequest.findById(id).session(session).lean();
    if (!request) throw new AppError(404, 'Exit-exam request not found');
    if (request.status !== 'PENDING' || request.version !== input.version)
      throw new AppError(409, 'This request changed or was already decided');
    if (input.decision === 'APPROVED') {
      const advisor = await User.findById(request.advisor).session(session).lean();
      assertExitEligibility(await context(request.student, advisor, session), request);
    }
    const updated = await ExitExamRequest.findOneAndUpdate(
      { _id: id, status: 'PENDING', version: input.version },
      {
        $set: {
          status: input.decision,
          responseNote: input.responseNote,
          decidedBy: viewer._id,
          decidedAt: new Date(),
        },
        $inc: { version: 1 },
      },
      { session, returnDocument: 'after', runValidators: true },
    );
    if (!updated) throw new AppError(409, 'This request changed; reload');
    await Notification.create(
      [
        {
          user: request.advisor,
          type: 'EXIT_EXAM_DECISION',
          title: 'Exit-exam decision',
          message: `${input.decision}: ${input.responseNote}`,
          link: '/graduation-plans',
        },
        {
          user: request.student,
          type: 'EXIT_EXAM_DECISION',
          title: 'Exit-exam decision',
          message: `${input.decision}: ${input.responseNote}`,
          link: '/notifications',
        },
      ],
      { session, ordered: true },
    );
    return updated;
  });
}
