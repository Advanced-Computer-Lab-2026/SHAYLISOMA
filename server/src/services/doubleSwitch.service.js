import { AcademicTerm } from '../models/AcademicTerm.js';
import {
  DoubleSwitchProposal,
  DOUBLE_SWITCH_STATUS as STATUS,
} from '../models/DoubleSwitchProposal.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { SwapRequest } from '../models/SwapRequest.js';
import { User } from '../models/User.js';
import { SWAP_STATUSES } from '../constants/enums.js';
import { AppError } from '../utils/AppError.js';
import {
  directMatches,
  matchDoubleSwitchCandidates,
  wantsAssignment,
} from './doubleSwitchMatching.js';
import {
  beforeDoubleSwitchDeadline,
  doubleSwitchCandidate,
  doubleSwitchSchedulePopulation,
  doubleSwitchStudentFilter,
  hasConsistentSeatCounts,
  isActiveNormalStudent,
} from './doubleSwitchSchedules.js';
import { executeDoubleSwitch } from './doubleSwitchExecution.js';
import { queueDoubleSwitchNotifications } from './doubleSwitchNotifications.js';

const REASON = {
  DEADLINE: 'DEADLINE',
  DECLINED: 'DECLINED',
  TERM_CHANGED: 'TERM_CHANGED',
  REQUEST_OR_SCHEDULE_CHANGED: 'REQUEST_OR_SCHEDULE_CHANGED',
  DIRECT_MATCH: 'DIRECT_MATCH',
};

class DeadlineElapsed extends Error {}

function ensureParticipantRole(viewer) {
  if (!isActiveNormalStudent(viewer)) {
    throw new AppError(403, 'Double Switch is only available to active Normal Students');
  }
}

async function loadContext(session = null) {
  const term = await AcademicTerm.findOne({ isCurrent: true }).session(session);
  const now = new Date();
  if (!beforeDoubleSwitchDeadline(term, now)) {
    return { term, candidates: [], byRequest: new Map(), direct: new Set() };
  }
  const requests = await SwapRequest.find({ term: term._id, status: SWAP_STATUSES.OPEN }).session(
    session,
  );
  const ids = requests.map(({ requester }) => requester);
  if (!ids.length) return { term, candidates: [], byRequest: new Map(), direct: new Set() };
  // The driver does not support concurrent operations on a single transaction session.
  const students = await User.find({ _id: { $in: ids }, ...doubleSwitchStudentFilter })
    .select('role isActive studentProfile.studentType')
    .session(session);
  const schedules = await StudentSchedule.find({ term: term._id, student: { $in: ids } })
    .session(session)
    .populate(doubleSwitchSchedulePopulation.map((path) => ({ ...path, ordered: true })));
  const byStudent = new Map(students.map((student) => [String(student._id), student]));
  const bySchedule = new Map(schedules.map((schedule) => [String(schedule.student), schedule]));
  const entries = requests.map((request) => ({
    request,
    student: byStudent.get(String(request.requester)),
    schedule: bySchedule.get(String(request.requester)),
  }));
  const candidates = entries
    .map((entry) => doubleSwitchCandidate(entry, term, now))
    .filter(Boolean);
  return {
    term,
    candidates,
    byRequest: new Map(
      candidates.map((candidate) => [String(candidate.participant.request), candidate]),
    ),
    direct: directMatches(candidates),
  };
}

function checkProposal(proposal, context, now = new Date()) {
  const { term, byRequest, direct } = context;
  if (now >= proposal.expiresAt) return { status: STATUS.EXPIRED, reason: REASON.DEADLINE };
  if (!term || String(proposal.term) !== String(term._id)) {
    return { status: STATUS.CANCELLED, reason: REASON.TERM_CHANGED };
  }
  if (!beforeDoubleSwitchDeadline(term, now)) {
    return { status: STATUS.EXPIRED, reason: REASON.DEADLINE };
  }
  const cycle = proposal.participants.map(({ request }) => byRequest.get(String(request)));
  if (
    cycle.some(
      (candidate, index) =>
        !candidate ||
        candidate.participant.fingerprint !== proposal.participants[index].fingerprint ||
        String(candidate.participant.student) !== String(proposal.participants[index].student),
    ) ||
    cycle.some(
      (candidate, index) => !wantsAssignment(candidate, cycle[(index + 1) % cycle.length]),
    ) ||
    !hasConsistentSeatCounts(cycle)
  ) {
    return { status: STATUS.CANCELLED, reason: REASON.REQUEST_OR_SCHEDULE_CHANGED };
  }
  if (cycle.some((candidate) => direct.has(candidate))) {
    return { status: STATUS.CANCELLED, reason: REASON.DIRECT_MATCH };
  }
  return { cycle };
}

async function queueNewProposals(context) {
  const { term, candidates, direct } = context;
  if (!beforeDoubleSwitchDeadline(term, new Date())) return;
  const cycles = matchDoubleSwitchCandidates(candidates, direct);
  if (!cycles.length) return;

  await DoubleSwitchProposal.init();
  const existing = new Set(
    await DoubleSwitchProposal.distinct('cycleKey', {
      cycleKey: { $in: cycles.map(({ cycleKey }) => cycleKey) },
    }),
  );
  for (const cycle of cycles) {
    if (existing.has(cycle.cycleKey)) continue;
    try {
      await DoubleSwitchProposal.db.transaction(async (session) => {
        if (!beforeDoubleSwitchDeadline(term, new Date())) return;
        const [proposal] = await DoubleSwitchProposal.create(
          [
            {
              ...cycle,
              term: term._id,
              expiresAt: term.swapDeadline,
            },
          ],
          { session },
        );
        await queueDoubleSwitchNotifications(proposal, session);
      });
    } catch (error) {
      // Parallel app workers can discover this cycle together. The unique key owns the event.
      if (error.code !== 11000 || !error.keyPattern?.cycleKey) throw error;
    }
  }
}

export async function scanDoubleSwitches() {
  const context = await loadContext();
  const proposals = DoubleSwitchProposal.find({ status: STATUS.PENDING })
    .sort({ expiresAt: 1 })
    .cursor({ batchSize: 50 });
  for await (const proposal of proposals) await reconcileProposal(proposal, context);
  await queueNewProposals(context);
}

function forViewer(proposal, viewerId) {
  const members = proposal.participants;
  const viewerIndex = members.findIndex(({ student }) => String(student) === String(viewerId));
  if (viewerIndex === -1) throw new AppError(404, 'Double Switch proposal not found');
  const oriented = [...members.slice(viewerIndex), ...members.slice(0, viewerIndex)];
  return {
    _id: String(proposal._id),
    status: proposal.status,
    reason: proposal.reason,
    expiresAt: proposal.expiresAt,
    completedAt: proposal.completedAt,
    acceptedCount: members.filter(({ acceptedAt }) => acceptedAt).length,
    acceptedByViewer: Boolean(oriented[0].acceptedAt),
    participants: oriented.map((member, index) => ({
      label: ['You', 'Student B', 'Student C'][index],
      current: groupForResponse(member.original),
      final: groupForResponse(oriented[(index + 1) % oriented.length].original),
      accepted: Boolean(member.acceptedAt),
    })),
  };
}

function groupForResponse({ groupNumber, tutorialNumber, major, semester }) {
  return { groupNumber, tutorialNumber, major, semester };
}

function timetableForResponse(assignment) {
  return {
    ...groupForResponse(assignment),
    items: assignment.items.map(({ code, name, slots }) => ({
      course: { code, name },
      slots: slots.map(({ type, groupNumber, meetings }) => ({
        type,
        groupNumber,
        meetings: meetings.map(({ day, startTime, endTime, room }) => ({
          day,
          startTime,
          endTime,
          room,
        })),
      })),
    })),
  };
}

function findOwnedProposal(viewer, id, session = null) {
  return DoubleSwitchProposal.findOne({ _id: id, 'participants.student': viewer._id }).session(
    session,
  );
}

async function reconcileProposal(proposal, context) {
  if (proposal.status !== STATUS.PENDING) return proposal;
  const { status, reason } = checkProposal(proposal, context);
  if (!status) return proposal;
  return DoubleSwitchProposal.db.transaction(async (session) => {
    const updated = await DoubleSwitchProposal.findOneAndUpdate(
      { _id: proposal._id, status: STATUS.PENDING },
      { $set: { status, reason } },
      { session, returnDocument: 'after' },
    );
    if (!updated) return DoubleSwitchProposal.findById(proposal._id).session(session);
    await queueDoubleSwitchNotifications(updated, session);
    return updated;
  });
}

export async function listDoubleSwitches(viewer) {
  ensureParticipantRole(viewer);
  const proposals = await DoubleSwitchProposal.find({ 'participants.student': viewer._id }).sort({
    createdAt: -1,
    _id: -1,
  });
  if (!proposals.some(({ status }) => status === STATUS.PENDING)) {
    return proposals.map((proposal) => forViewer(proposal, viewer._id));
  }
  const context = await loadContext();
  const reconciled = await Promise.all(
    proposals.map((proposal) => reconcileProposal(proposal, context)),
  );
  return reconciled.map((proposal) => forViewer(proposal, viewer._id));
}

export async function getDoubleSwitch(viewer, id, { comparison = false } = {}) {
  ensureParticipantRole(viewer);
  const proposal = await findOwnedProposal(viewer, id);
  if (!proposal) throw new AppError(404, 'Double Switch proposal not found');
  const current =
    proposal.status === STATUS.PENDING
      ? await reconcileProposal(proposal, await loadContext())
      : proposal;
  if (!comparison) return forViewer(current, viewer._id);
  const members = current.participants;
  const index = members.findIndex(({ student }) => String(student) === String(viewer._id));
  return {
    current: timetableForResponse(members[index].original),
    final: timetableForResponse(members[(index + 1) % members.length].original),
  };
}

function deadlineReached(proposal, term) {
  const now = new Date();
  return now >= proposal.expiresAt || !beforeDoubleSwitchDeadline(term, now);
}

async function respondInTransaction(viewer, id, action, session) {
  const proposal = await findOwnedProposal(viewer, id, session);
  if (!proposal) throw new AppError(404, 'Double Switch proposal not found');
  if (proposal.status !== STATUS.PENDING) return proposal;

  const context = await loadContext(session);
  const { status, reason, cycle } = checkProposal(proposal, context);
  if (status || action === 'decline') {
    proposal.status = status ?? STATUS.DECLINED;
    proposal.reason = reason ?? REASON.DECLINED;
    await proposal.save({ session });
    await queueDoubleSwitchNotifications(proposal, session);
    return proposal;
  }

  const member = proposal.participants.find(
    ({ student }) => String(student) === String(viewer._id),
  );
  if (member.acceptedAt) return proposal;
  member.acceptedAt = new Date();
  if (proposal.participants.every(({ acceptedAt }) => acceptedAt)) {
    if (deadlineReached(proposal, context.term)) throw new DeadlineElapsed();
    await executeDoubleSwitch(cycle, context.term, session);
    proposal.status = STATUS.COMPLETED;
    proposal.completedAt = new Date();
    await proposal.save({ session });
    await queueDoubleSwitchNotifications(proposal, session);
    // Recheck after the last write so slow transactions roll back if the window closes.
    if (deadlineReached(proposal, context.term)) throw new DeadlineElapsed();
    return proposal;
  }
  return proposal.save({ session });
}

export async function respondToDoubleSwitch(viewer, id, action) {
  ensureParticipantRole(viewer);
  try {
    const proposal = await DoubleSwitchProposal.db.transaction(
      (session) => respondInTransaction(viewer, id, action, session),
      { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } },
    );
    return forViewer(proposal, viewer._id);
  } catch (error) {
    if (error instanceof DeadlineElapsed) return getDoubleSwitch(viewer, id);
    if (error.code === 20 || error.codeName === 'IllegalOperation') {
      throw new AppError(503, 'Double Switch requires database transaction support');
    }
    if (
      error.hasErrorLabel?.('UnknownTransactionCommitResult') ||
      error.hasErrorLabel?.('TransientTransactionError') ||
      error.code === 112
    ) {
      throw new AppError(
        409,
        'The swap could not be confirmed. Refresh the proposal and try again',
      );
    }
    throw error;
  }
}
