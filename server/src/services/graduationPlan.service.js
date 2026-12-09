import { GraduationDelegationConsent } from '../models/GraduationDelegationConsent.js';
import { publishNotificationEvent } from './notificationPublisher.service.js';
import mongoose from 'mongoose';
import { AdvisorCaseDelegation } from '../models/AdvisorCaseDelegation.js';
import {
  activeDelegationFilter,
  findCaseGrant,
  closeCaseGrant,
} from './advisorDelegationAccess.service.js';
import { withAllocationFence } from './advisorAllocationFence.service.js';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';
import { GraduationPlan } from '../models/GraduationPlan.js';
import { ExitExamRequest } from '../models/ExitExamRequest.js';
import { AcademicTerm } from '../models/AcademicTerm.js';
import { Course } from '../models/Course.js';
import { CourseResult } from '../models/CourseResult.js';
import { CourseOffering } from '../models/CourseOffering.js';
import { User } from '../models/User.js';
import { Notification } from '../models/Notification.js';
import { AppError } from '../utils/AppError.js';
import { paginate, searchFilter } from '../utils/query.js';
import { TIMEZONE } from '../constants/rules.js';
import {
  academicIssues,
  curriculumCodes,
  key,
  passedCourses,
} from './graduationAcademic.service.js';

dayjs.extend(utc);
dayjs.extend(timezone);

const submittedStatuses = ['SUBMITTED', 'ACCEPTED'];

function assertCoordinator(viewer) {
  if (viewer?.role !== 'COORDINATOR' || !viewer.isActive)
    throw new AppError(403, 'Coordinator access required');
}

// REQ-114/115: student read access is restricted to active Advising Students.
export function assertAdvisingStudent(viewer) {
  if (
    viewer?.role !== 'STUDENT' ||
    !viewer.isActive ||
    viewer.studentProfile?.studentType !== 'ADVISING'
  )
    throw new AppError(403, 'An active Advising Student is required');
}

// REQ-110: this predicate is also used for direct reads; DRAFT never reaches Coordinators.
export function planVisibility(viewer) {
  // REQ-114: ownership and acceptance constrain every list, count and direct read.
  if (viewer?.role === 'STUDENT') {
    assertAdvisingStudent(viewer);
    return { student: viewer._id, status: 'ACCEPTED' };
  }
  if (viewer?.role === 'COORDINATOR') {
    assertCoordinator(viewer);
    return { status: { $in: submittedStatuses } };
  }
  assertAdvisor(viewer);
  return { advisor: viewer._id };
}

export function assertAdvisor(viewer) {
  if (viewer?.role !== 'ADVISOR' || !viewer.isActive || !viewer.advisorProfile?.isInAdvisingSystem)
    throw new AppError(403, 'An active advising-system Advisor is required');
}

async function context(studentId, viewer, session = null) {
  if (viewer?.role === 'COORDINATOR') assertCoordinator(viewer);
  else assertAdvisor(viewer);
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
      link: title === 'Graduation plan submitted' ? '/graduation-plans' : '/exit-exams',
    })),
    { session, ordered: true },
  );
}

export async function options(studentId, viewer) {
  assertAdvisor(viewer);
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

// REQ-110/111/112: all predicates apply before both pagination and counting.
export async function listPlans(viewer, query) {
  const filter = planVisibility(viewer);
  if (viewer.role === 'COORDINATOR' || viewer.role === 'STUDENT') {
    // Keep the visibility predicate even if a caller bypasses HTTP query validation.
    if (query.status) filter.$and = [{ status: query.status }];
    if (query.advisor) filter.advisor = query.advisor;
    if (query.submittedFrom || query.submittedTo) {
      filter.submittedAt = {};
      if (query.submittedFrom)
        filter.submittedAt.$gte = dayjs.tz(query.submittedFrom, TIMEZONE).startOf('day').toDate();
      if (query.submittedTo)
        filter.submittedAt.$lte = dayjs.tz(query.submittedTo, TIMEZONE).endOf('day').toDate();
    }
    if (query.search) {
      const students = await User.find({
        role: 'STUDENT',
        ...searchFilter(query.search, ['studentProfile.studentId']),
      })
        .select('_id')
        .lean();
      const advisors = await User.find({
        role: 'ADVISOR',
        ...searchFilter(query.search, ['fullName', 'email']),
      })
        .select('_id')
        .lean();
      filter.$or = [
        { student: { $in: students.map((u) => u._id) } },
        { advisor: { $in: advisors.map((u) => u._id) } },
      ];
    }
  }
  return paginate(GraduationPlan, filter, {
    query: { ...query, sort: viewer.role === 'COORDINATOR' ? '-submittedAt' : '-updatedAt' },
    sortable: ['updatedAt', 'submittedAt'],
    populate: [
      { path: 'student', select: 'fullName studentProfile.studentId' },
      { path: 'advisor', select: 'fullName email' },
    ],
    // Counts and lists need no private content or review snapshots.
    select: 'student advisor status version submittedAt updatedAt',
  });
}

// REQ-111: do not expose Advisors whose only plans are private drafts.
export async function listPlanAdvisors(viewer) {
  assertCoordinator(viewer);
  const ids = await GraduationPlan.distinct('advisor', planVisibility(viewer));
  return User.find({ _id: { $in: ids }, role: 'ADVISOR' })
    .select('fullName email')
    .sort({ fullName: 1, _id: 1 })
    .lean();
}

// REQ-110: response-only display data leaves Batch 1's raw IDs and mutation helper intact.
export async function getPlanDetails(id, viewer) {
  const owned = await GraduationPlan.findOne({ _id: id, ...planVisibility(viewer) }).lean();
  const delegated =
    !owned && viewer.role === 'ADVISOR' ? await readDelegatedDraft(id, viewer, 'VIEW') : null;
  const plan = owned ?? delegated?.draft;
  if (delegated) plan.reviews = [];
  if (!plan) throw new AppError(404, 'Graduation plan not found');
  // REQ-114: earlier rejected submissions remain staff-only, even after later acceptance.
  if (viewer.role === 'STUDENT')
    plan.reviews = plan.reviews.slice(-1).filter((review) => review.decision === 'APPROVED');
  const studentDetails = await User.findById(plan.student)
    .select(
      delegated ? 'fullName studentProfile.studentId' : 'fullName email studentProfile.studentId',
    )
    .lean();
  const advisorDetails = await User.findById(plan.advisor).select('fullName email').lean();
  const snapshots = [plan, ...plan.reviews];
  const courseDetails = await Course.find({
    _id: { $in: snapshots.flatMap((p) => p.items.map((i) => i.course)) },
  })
    .select('code name creditHours')
    .lean();
  const termDetails = await AcademicTerm.find({ _id: { $in: snapshots.flatMap((p) => p.terms) } })
    .select('season academicYear startDate endDate')
    .lean();
  const exitExamDetails = await ExitExamRequest.find({
    _id: { $in: snapshots.map((p) => p.exitExamRequest).filter(Boolean) },
    ...(viewer.role === 'STUDENT' ? { student: viewer._id } : {}),
  })
    .select('course status responseNote decidedAt')
    .populate('course', 'code name')
    .lean();
  return {
    ...plan,
    studentDetails,
    advisorDetails,
    courseDetails,
    termDetails,
    exitExamDetails,
    delegated: Boolean(delegated),
  };
}
async function readDelegatedDraft(id, viewer, action, session = null) {
  const grant = await findCaseGrant(viewer, id, action, session, 'GRADUATION_DRAFT');
  if (!grant) return null;
  const draft = await GraduationPlan.findOne({
    _id: id,
    advisor: grant.originalAdvisor,
    student: grant.student,
    status: 'DRAFT',
    exitExamRequest: null,
  })
    .session(session)
    .lean();
  return draft ? { grant, draft } : null;
}

export async function delegatedPlanOptions(id, viewer) {
  assertAdvisor(viewer);
  const result = await readDelegatedDraft(id, viewer, 'VIEW');
  if (!result) throw new AppError(404, 'Graduation plan not found');
  const ctx = await context(result.draft.student, viewer);
  return {
    ...ctx,
    student: {
      _id: ctx.student._id,
      fullName: ctx.student.fullName,
      studentProfile: { major: ctx.student.studentProfile.major },
    },
    requiredCodes: curriculumCodes(ctx.student.studentProfile.major),
    electiveSlots: 4,
    exitRequests: [],
  };
}

async function recordDelegatedDraftChange(plan, viewer, action, revision, session) {
  if (!plan.grantId) return;
  const at = new Date();
  const updated = await AdvisorCaseDelegation.updateOne(
    { ...activeDelegationFilter(at), _id: plan.grantId, recipient: viewer._id, actions: action },
    {
      $inc: { revision: 1 },
      $push: {
        history: { status: 'ACTIVE', actor: viewer._id, at, outcome: action + ':' + revision },
      },
    },
    { session },
  );
  if (!updated.matchedCount) throw new AppError(409, 'Draft coverage expired or was revoked.');
}

export async function getPlan(id, viewer, session = null, action = null) {
  assertAdvisor(viewer);
  const plan = await GraduationPlan.findOne({ _id: id, advisor: viewer._id })
    .session(session)
    .lean();
  if (plan) return plan;
  const delegated = action ? await readDelegatedDraft(id, viewer, action, session) : null;
  if (!delegated) throw new AppError(404, 'Graduation plan not found');
  return { ...delegated.draft, grantId: delegated.grant._id };
}
// REQ-103 (Product Manager): "only one active graduation plan" per student. A draft, a submitted
// and an accepted plan are all active (a rejected plan is returned as a draft, so it still is);
// only deleting the draft frees the student for a new plan.
const ACTIVE_PLAN_STATUSES = ['DRAFT', 'SUBMITTED', 'ACCEPTED'];

export async function createPlan(input, viewer) {
  const ctx = await context(input.student, viewer);
  const active = await GraduationPlan.findOne({
    student: input.student,
    status: { $in: ACTIVE_PLAN_STATUSES },
  })
    .select('status advisor')
    .lean();
  if (active)
    throw new AppError(
      409,
      String(active.advisor) === String(viewer._id)
        ? `${ctx.student.fullName} already has a graduation plan (${active.status.toLowerCase()}). Open it from your list instead of creating another`
        : `${ctx.student.fullName} already has a graduation plan from another Advisor (${active.status.toLowerCase()})`,
    );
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
  return withAllocationFence(async (session) => {
    const plan = await getPlan(id, viewer, session, 'EDIT_DRAFT');
    assertDraft(plan, input.version);
    const ctx = await context(plan.student, viewer, session);
    assertReferences(ctx, input);
    if (input.exitExamRequest) {
      if (
        plan.grantId ||
        (await AdvisorCaseDelegation.exists({
          ...activeDelegationFilter(),
          source: id,
          kind: 'GRADUATION_DRAFT',
        }).session(session))
      )
        throw new AppError(403, 'Exit exams are outside temporary draft coverage.');
      await exitCourse(ctx, { ...plan, ...input }, session);
    }
    const { version, preserveCoverageConsent, ...content } = input;
    if (
      preserveCoverageConsent &&
      !plan.grantId &&
      (await GraduationDelegationConsent.exists({
        _id: id,
        author: plan.advisor,
        draftVersion: version,
        withdrawnAt: null,
        consumedAt: null,
        expiresAt: { $gt: new Date() },
      }).session(session))
    ) {
      throw new AppError(
        409,
        'Withdraw pending coverage permission before saving changes to this draft.',
      );
    }
    const updated = await GraduationPlan.findOneAndUpdate(
      { _id: id, advisor: plan.advisor, status: 'DRAFT', version },
      { $set: content, $inc: { version: 1 } },
      { returnDocument: 'after', runValidators: true, session },
    );
    if (!updated) throw new AppError(409, 'This plan changed; reload before trying again');
    await recordDelegatedDraftChange(plan, viewer, 'EDIT_DRAFT', updated.version, session);
    return updated;
  });
}
export async function deletePlan(id, version, viewer) {
  return withAllocationFence(async (session) => {
    const plan = await getPlan(id, viewer, session);
    assertDraft(plan, version);
    await context(plan.student, viewer, session);
    if (
      await AdvisorCaseDelegation.exists({
        ...activeDelegationFilter(),
        source: id,
        kind: 'GRADUATION_DRAFT',
      }).session(session)
    ) {
      throw new AppError(409, 'Withdraw active draft coverage before deleting this draft.');
    }
    const deleted = await GraduationPlan.deleteOne({
      _id: id,
      advisor: viewer._id,
      status: 'DRAFT',
      version,
    }).session(session);
    if (!deleted.deletedCount)
      throw new AppError(409, 'This plan changed; reload before trying again');
    return { _id: id };
  });
}

// REQ-107/113: submission and acceptance use the same academic rules.
export async function validateSubmission(plan, viewer, session) {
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
  return ctx;
}

// REQ-107: immutable submission snapshot and notifications commit together.
export async function submitPlan(id, version, viewer) {
  assertAdvisor(viewer);
  return withAllocationFence(async (session) => {
    const plan = await getPlan(id, viewer, session, 'SUBMIT_DRAFT');
    assertDraft(plan, version);
    const ctx = await validateSubmission(plan, viewer, session);
    const submittedAt = new Date();
    const updated = await GraduationPlan.findOneAndUpdate(
      { _id: id, advisor: plan.advisor, status: 'DRAFT', version },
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
    await recordDelegatedDraftChange(plan, viewer, 'SUBMIT_DRAFT', updated.version, session);
    await closeCaseGrant(id, viewer._id, 'SUBMITTED', session, 'GRADUATION_DRAFT');
    await notifyCoordinators(
      'Graduation plan submitted',
      `A graduation plan for ${ctx.student.fullName} awaits review.`,
      session,
    );
    return updated;
  });
}

// REQ-113: decisions attach only to the current immutable submission, never an older review.
export function assertPendingReview(plan, version) {
  if (plan.status !== 'SUBMITTED' || plan.version !== version)
    throw new AppError(409, 'This plan changed or was already decided; reload before reviewing');
  const index = plan.reviews.length - 1;
  const review = plan.reviews[index];
  const content = (p) =>
    JSON.stringify({
      terms: p.terms.map(key),
      items: p.items.map((i) => ({ course: key(i.course), term: key(i.term) })),
      exitExamRequest: p.exitExamRequest ? key(p.exitExamRequest) : null,
    });
  if (
    !review ||
    review.decision ||
    review.submissionVersion !== version ||
    new Date(review.submittedAt).getTime() !== new Date(plan.submittedAt).getTime() ||
    content(review) !== content(plan)
  )
    throw new AppError(409, 'The current submission snapshot is missing or inconsistent');
  return index;
}

// REQ-113: state, review metadata and creator notification are one versioned transaction.
export async function decidePlan(id, input, viewer) {
  assertCoordinator(viewer);
  return mongoose.connection.transaction(async (session) => {
    const plan = await GraduationPlan.findOne({ _id: id, ...planVisibility(viewer) })
      .session(session)
      .lean();
    if (!plan) throw new AppError(404, 'Graduation plan not found');
    const index = assertPendingReview(plan, input.version);
    // Invalid academic plans must still be returnable for correction.
    if (input.decision === 'APPROVED') await validateSubmission(plan, viewer, session);
    const updated = await GraduationPlan.findOneAndUpdate(
      { _id: id, status: 'SUBMITTED', version: input.version, [`reviews.${index}.decision`]: null },
      {
        $set: {
          status: input.decision === 'APPROVED' ? 'ACCEPTED' : 'DRAFT',
          submittedAt: input.decision === 'APPROVED' ? plan.submittedAt : null,
          [`reviews.${index}.decision`]: input.decision,
          [`reviews.${index}.responseNote`]: input.responseNote,
          [`reviews.${index}.decidedBy`]: viewer._id,
          [`reviews.${index}.decidedAt`]: new Date(),
        },
        $inc: { version: 1 },
      },
      { session, returnDocument: 'after', runValidators: true },
    );
    if (!updated) throw new AppError(409, 'This plan changed; reload before reviewing');
    await Notification.create(
      [
        {
          user: plan.advisor,
          type: 'GRADUATION_PLAN_DECISION',
          title:
            input.decision === 'APPROVED'
              ? 'Graduation plan accepted'
              : 'Graduation plan returned for correction',
          message: input.responseNote,
          link: `/graduation-plans/${plan._id}`,
        },
      ],
      { session },
    );
    // REQ-117
    await publishNotificationEvent(
      {
        type:
          input.decision === 'APPROVED' ? 'GRADUATION_PLAN_ACCEPTED' : 'GRADUATION_PLAN_REJECTED',
        studentId: String(plan.student),
        resourceId: String(plan._id),
        transitionId: String(input.version),
      },
      { session },
    );
    // Rejection must not return the now-private draft to its Coordinator caller.
    return {
      _id: updated._id,
      status: updated.status,
      version: updated.version,
      review: updated.reviews[index],
    };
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
  return paginate(ExitExamRequest, exitRequestVisibility(viewer), {
    query: { ...query, sort: '-createdAt' },
    sortable: ['createdAt'],
    populate: [
      { path: 'course', select: 'code name' },
      { path: 'student', select: 'fullName studentProfile.studentId' },
      { path: 'advisor', select: 'fullName email' },
    ],
  });
}

// REQ-115: the same ownership predicate protects collection counts and direct URLs.
export function exitRequestVisibility(viewer) {
  if (viewer?.role === 'STUDENT') {
    assertAdvisingStudent(viewer);
    return { student: viewer._id };
  }
  if (viewer?.role === 'ADVISOR') {
    assertAdvisor(viewer);
    return { advisor: viewer._id };
  }
  assertCoordinator(viewer);
  return {};
}

// REQ-115: only populated display fields are returned, never User secrets.
export async function getExitRequest(id, viewer) {
  const request = await ExitExamRequest.findOne({ _id: id, ...exitRequestVisibility(viewer) })
    .populate('course', 'code name')
    .populate('student', 'fullName studentProfile.studentId')
    .populate('advisor', 'fullName email')
    .populate('terms', 'season academicYear startDate endDate')
    .populate('decidedBy', 'fullName email')
    .lean();
  if (!request) throw new AppError(404, 'Exit-exam request not found');
  return request;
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
          link: `/my-exit-exams/${request._id}`,
        },
      ],
      { session, ordered: true },
    );
    return updated;
  });
}
