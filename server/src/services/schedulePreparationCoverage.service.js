import { AdvisorWorkforceConfiguration } from '../models/AdvisorWorkforceConfiguration.js';
import { canReceiveEvaluationCase, evaluationScope } from '../utils/delegatorEvaluationIdentity.js';
import { workforceSummary } from './advisorWorkforcePolicy.js';
import { editLock } from './advisingSchedule.service.js';
import { AcademicTerm } from '../models/AcademicTerm.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { User } from '../models/User.js';
import { AdvisorCaseDelegation } from '../models/AdvisorCaseDelegation.js';
import { AppError } from '../utils/AppError.js';
import { schedulePreparationSource } from '../utils/schedulePreparationIdentity.js';
import { activeDelegationFilter } from './advisorDelegationAccess.service.js';
import { withAllocationFence } from './advisorAllocationFence.service.js';

export async function getScheduleCoverage(id, viewer, action, session = null) {
  const unavailable = () => new AppError(404, 'Schedule coverage is unavailable.');
  if (viewer.role !== 'ADVISOR') throw unavailable();
  const scope = await AdvisorCaseDelegation.findOne({
    _id: id,
    kind: 'SCHEDULE_PREPARATION',
    recipient: viewer._id,
    ...activeDelegationFilter(),
    actions: action,
  })
    .session(session)
    .lean();
  const termId = scope?.scheduleBinding?.term;
  if (!termId) throw unavailable();
  const reads = [
    () =>
      User.findOne({
        _id: viewer._id,
        role: 'ADVISOR',
        isActive: true,
        'advisorProfile.isInAdvisingSystem': true,
      })
        .select('email')
        .session(session)
        .lean(),
    () => AdvisorWorkforceConfiguration.findById(viewer._id).session(session).lean(),
    () =>
      AcademicTerm.findOne({ _id: termId, isCurrent: true })
        .select('advisingDeadline')
        .session(session)
        .lean(),
    () =>
      User.findOne({
        _id: scope.student,
        role: 'STUDENT',
        isActive: true,
        'studentProfile.studentType': 'ADVISING',
        'studentProfile.assignedAdvisor': scope.originalAdvisor,
      })
        .select('email studentProfile.workflowStatus')
        .session(session)
        .lean(),
    () =>
      StudentSchedule.findOne({ student: scope.student, term: termId })
        .select('source processedAt')
        .session(session)
        .lean(),
  ];
  // MongoDB sessions require sequential reads within write transactions.
  const results = [];
  if (session) {
    for (const read of reads) results.push(await read());
  } else results.push(...(await Promise.all(reads.map((read) => read()))));
  const [advisor, configuration, term, student, schedule] = results;
  if (
    !advisor ||
    !term ||
    !student ||
    workforceSummary(configuration, 0).isOnLeave ||
    !canReceiveEvaluationCase(
      evaluationScope(advisor.email),
      evaluationScope(student.email),
      scope.kind,
    ) ||
    (scope.scheduleBinding.scheduleAtApproval &&
      String(schedule?._id) !== String(scope.scheduleBinding.scheduleAtApproval)) ||
    editLock(student, term, schedule) ||
    (schedule && schedule.source !== 'ADVISING') ||
    (term.advisingDeadline && term.advisingDeadline <= new Date()) ||
    scope.expiresAt <= new Date() ||
    String(scope.source) !== schedulePreparationSource(scope.student, term._id)
  )
    throw unavailable();
  return scope;
}

export function withScheduleCoverageWrite(studentId, viewer, action, work) {
  return withAllocationFence(async (session) => {
    const term = await AcademicTerm.findOne({ isCurrent: true }).session(session).lean();
    if (!term) throw new AppError(409, 'There is no current academic term.');
    const student = await User.findOne({ _id: studentId, role: 'STUDENT' }).session(session).lean();
    const schedule = await StudentSchedule.findOne({ student: studentId, term: term._id })
      .session(session)
      .lean();
    let grant;
    if (viewer.scheduleGrantId) {
      grant = await getScheduleCoverage(viewer.scheduleGrantId, viewer, action, session);
      if (
        String(grant.student) !== String(studentId) ||
        String(grant.scheduleBinding.term) !== String(term._id)
      ) {
        throw new AppError(404, 'Schedule coverage is unavailable.');
      }
    } else if (
      await AdvisorCaseDelegation.exists({
        ...activeDelegationFilter(),
        kind: 'SCHEDULE_PREPARATION',
        source: schedulePreparationSource(studentId, term._id),
      }).session(session)
    ) {
      throw new AppError(
        409,
        'This schedule is currently being prepared under temporary coverage.',
      );
    }
    return work(session, { term, student, schedule, grant });
  });
}
