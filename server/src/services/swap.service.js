import { publishNotificationEvent } from './notificationPublisher.service.js';
import { AcademicTerm } from '../models/AcademicTerm.js';
import { ScheduleTemplate } from '../models/ScheduleTemplate.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { SwapRequest } from '../models/SwapRequest.js';
import { User } from '../models/User.js';
import { Slot } from '../models/Slot.js';
import { SWAP_STATUSES, ROLES, STUDENT_TYPES, SCHEDULE_SOURCES } from '../constants/enums.js';
import { AppError } from '../utils/AppError.js';
import { getEligibleSwapGroups, sameCourseCodeSet } from './eligibleSwapGroups.service.js';
import { slotPopulation } from './scheduleTemplate.service.js';
import { validateScheduleSlots } from './scheduleValidation.js';
import { normalizeCourseCode } from '../models/Course.js';
import { recomputeWorkflowStatus } from './workflow.service.js';

function ensureNormalStudent(viewer) {
  if (
    viewer?.role !== ROLES.STUDENT ||
    viewer.studentProfile?.studentType !== STUDENT_TYPES.NORMAL
  ) {
    throw new AppError(403, 'Whole-schedule swaps are only available to Normal Students');
  }
}

export function ensureBeforeSwapDeadline(term, now = new Date()) {
  if (!term?.swapDeadline || now.getTime() >= new Date(term.swapDeadline).getTime()) {
    throw new AppError(409, 'The schedule swap deadline has passed');
  }
}

export function requestStatusForRead(request, now = new Date()) {
  if (
    request.status === SWAP_STATUSES.OPEN &&
    request.term?.swapDeadline &&
    now.getTime() >= new Date(request.term.swapDeadline).getTime()
  ) {
    return SWAP_STATUSES.EXPIRED;
  }
  return request.status;
}

export async function expirePastDeadlineRequests({ bestEffort = false, now = new Date() } = {}) {
  try {
    const terms = await AcademicTerm.find({ swapDeadline: { $lte: now } }, '_id isCurrent').lean();
    if (!terms.length) return;
    const overdue = { term: { $in: terms.map(({ _id }) => _id) }, status: SWAP_STATUSES.OPEN };
    const requesters = await SwapRequest.distinct('requester', overdue);
    // Older expiry runs could leave the profile open after the underlying request was closed.
    if (terms.some((term) => term.isCurrent)) {
      requesters.push(
        ...(await User.distinct('_id', {
          role: ROLES.STUDENT,
          'studentProfile.studentType': STUDENT_TYPES.NORMAL,
          'studentProfile.workflowStatus': 'SWAP_REQUEST_OPEN',
        })),
      );
    }
    for (const requester of new Set(requesters.map(String))) {
      await SwapRequest.db.transaction(async (session) => {
        const termIds = await AcademicTerm.distinct('_id', {
          _id: overdue.term,
          swapDeadline: { $lte: now },
        }).session(session);
        await SwapRequest.updateMany(
          { requester, term: { $in: termIds }, status: SWAP_STATUSES.OPEN },
          { $set: { status: SWAP_STATUSES.EXPIRED } },
          { session },
        );
        await recomputeWorkflowStatus(requester, session);
      });
    }
  } catch (error) {
    if (!bestEffort) throw error;
  }
}

async function currentTerm() {
  const term = await AcademicTerm.findOne({ isCurrent: true });
  if (!term) throw new AppError(409, 'No current academic term is configured');
  return term;
}

async function currentProcessedSchedule(studentId, termId) {
  const schedule = await StudentSchedule.findOne({ student: studentId, term: termId })
    .populate('template', 'groupNumber major semester')
    .populate('items.course', 'code name')
    .populate({
      path: 'items.slots',
      options: { retainNullValues: true },
      populate: slotPopulation,
    });
  if (
    !schedule?.processedAt ||
    schedule.source !== SCHEDULE_SOURCES.TEMPLATE ||
    !schedule.template
  ) {
    throw new AppError(409, 'A processed schedule is required before submitting a swap request');
  }
  const slots = schedule.items.flatMap((item) => item.slots ?? []);
  if (
    schedule.items.some(
      (item) => !item.course || !item.slots?.length || item.slots.some((slot) => !slot),
    )
  ) {
    throw new AppError(409, 'The processed schedule is incomplete. Contact your Coordinator');
  }
  validateScheduleSlots(slots, { term: termId, complete: true });
  return schedule;
}

function snapshotFromTemplate(template) {
  return {
    template: template._id,
    groupNumber: template.groupNumber,
    major: template.major,
    semester: template.semester,
    items: template.items.map((item) => ({
      course: item.course._id,
      code: item.course.code,
      name: item.course.name ?? '',
      slots: item.slots.map((slot) => ({
        slot: slot._id,
        type: slot.type,
        groupNumber: slot.groupNumber,
        meetings: slot.meetings.map(({ day, startTime, endTime, room }) => ({
          day,
          startTime,
          endTime,
          room: room ?? '',
        })),
      })),
    })),
  };
}

function snapshotFromSchedule(schedule) {
  return {
    template: schedule.template._id,
    groupNumber: schedule.template.groupNumber,
    major: schedule.template.major,
    semester: schedule.template.semester,
    items: schedule.items.map((item) => ({
      course: item.course._id,
      code: item.course.code,
      name: item.course.name ?? '',
      slots: item.slots.map((slot) => ({
        slot: slot._id,
        type: slot.type,
        groupNumber: slot.groupNumber,
        meetings: slot.meetings.map(({ day, startTime, endTime, room }) => ({
          day,
          startTime,
          endTime,
          room: room ?? '',
        })),
      })),
    })),
  };
}

// REQ-35/36/38: snapshots keep template IDs. Session group numbers can differ from the tutorial.
async function tutorialNumbersForRequests(requests) {
  const ids = new Set();
  for (const request of requests) {
    for (const group of [request.requesterSchedule, ...request.desiredGroups]) {
      ids.add(String(group.template));
    }
  }
  if (!ids.size) return new Map();
  const templates = await ScheduleTemplate.find(
    { _id: { $in: [...ids] } },
    'tutorialNumber',
  ).lean();
  return new Map(templates.map((template) => [String(template._id), template.tutorialNumber ?? 1]));
}

function snapshotForResponse(group, tutorialNumber) {
  return {
    ...group,
    tutorialNumber,
    items: group.items.map((item) => ({
      course: { _id: item.course, code: item.code, name: item.name },
      slots: item.slots.map((slot) => ({
        _id: slot.slot,
        type: slot.type,
        groupNumber: slot.groupNumber,
        meetings: slot.meetings,
      })),
    })),
  };
}

// REQ-36: expose only timetable fields; never serialize stored snapshots or populated documents.
export function eligibleSwapGroupForResponse(group) {
  return {
    groupNumber: group.groupNumber,
    tutorialNumber: group.tutorialNumber,
    major: group.major,
    semester: group.semester,
    items: group.items.map((item) => ({
      course: {
        _id: item.course._id ?? item.course,
        code: item.course.code,
        name: item.course.name,
      },
      slots: item.slots.map((slot) => ({
        _id: slot._id ?? slot.slot,
        type: slot.type,
        groupNumber: slot.groupNumber,
        meetings: slot.meetings.map((meeting) => ({
          day: meeting.day,
          startTime: meeting.startTime,
          endTime: meeting.endTime,
          room: meeting.room,
        })),
      })),
    })),
  };
}

function scheduleCodes(schedule) {
  return schedule.items.map(({ course }) => normalizeCourseCode(course?.code));
}

function isCompleteProcessedSchedule(schedule, termId) {
  if (
    !schedule?.processedAt ||
    schedule.source !== SCHEDULE_SOURCES.TEMPLATE ||
    !schedule.template ||
    !schedule.items?.length ||
    String(schedule.term) !== String(termId) ||
    schedule.items.some(
      (item) => !item.course?.code || !item.slots?.length || item.slots.some((slot) => !slot),
    )
  )
    return false;
  try {
    validateScheduleSlots(
      schedule.items.flatMap((item) => item.slots),
      {
        term: termId,
        complete: true,
      },
    );
    return true;
  } catch (error) {
    if (error instanceof AppError) return false;
    throw error;
  }
}

// REQ-36: this same rule powers the list and the transaction's final eligibility check.
export function isSwapRequestEligible(
  viewerId,
  viewerSchedule,
  request,
  requesterSchedule,
  termId,
) {
  if (
    !request ||
    request.status !== SWAP_STATUSES.OPEN ||
    String(request.requester) === String(viewerId) ||
    String(request.term) !== String(termId) ||
    !isCompleteProcessedSchedule(viewerSchedule, termId) ||
    !isCompleteProcessedSchedule(requesterSchedule, termId) ||
    request.scheduleVersion !== requesterSchedule.version ||
    !sameCourseCodeSet(scheduleCodes(viewerSchedule), scheduleCodes(requesterSchedule))
  )
    return false;

  const viewerTemplateId = String(viewerSchedule.template._id ?? viewerSchedule.template);
  return request.desiredGroups.some((group) => String(group.template) === viewerTemplateId);
}

function populatedSchedule(studentId, termId, session = null) {
  const query = StudentSchedule.findOne({ student: studentId, term: termId })
    .populate('template', 'groupNumber major semester')
    .populate('items.course', 'code name')
    .populate({
      path: 'items.slots',
      options: { retainNullValues: true },
      populate: slotPopulation,
    });
  return session ? query.session(session) : query;
}

// REQ-36: eligibility is derived from live processed schedules and the authenticated viewer.
export async function listEligibleSwapRequests(viewer) {
  ensureNormalStudent(viewer);
  const now = new Date();
  await expirePastDeadlineRequests({ bestEffort: true, now });
  const term = await AcademicTerm.findOne({ isCurrent: true });
  if (!term) return { term: null, requests: [] };
  if (!term.swapDeadline || now.getTime() >= new Date(term.swapDeadline).getTime()) {
    return { term: { season: term.season, academicYear: term.academicYear }, requests: [] };
  }

  const viewerSchedule = await populatedSchedule(viewer._id, term._id);
  if (!isCompleteProcessedSchedule(viewerSchedule, term._id)) {
    return { term: { season: term.season, academicYear: term.academicYear }, requests: [] };
  }

  const requests = await SwapRequest.find({
    term: term._id,
    status: SWAP_STATUSES.OPEN,
    requester: { $ne: viewer._id },
  }).sort({ createdAt: -1 });
  const requesterIds = requests.map((request) => request.requester);
  const schedules = requesterIds.length
    ? await StudentSchedule.find({ student: { $in: requesterIds }, term: term._id })
        .populate('template', 'groupNumber tutorialNumber major semester')
        .populate('items.course', 'code name')
        .populate({
          path: 'items.slots',
          options: { retainNullValues: true },
          populate: slotPopulation,
        })
    : [];
  const byStudent = new Map(schedules.map((schedule) => [String(schedule.student), schedule]));
  const eligible = requests.filter((request) =>
    isSwapRequestEligible(
      viewer._id,
      viewerSchedule,
      request,
      byStudent.get(String(request.requester)),
      term._id,
    ),
  );
  const tutorials = await tutorialNumbersForRequests(eligible);
  const rows = eligible.map((request) => {
    const schedule = byStudent.get(String(request.requester));
    return {
      _id: String(request._id),
      status: SWAP_STATUSES.OPEN,
      requesterSchedule: eligibleSwapGroupForResponse({
        groupNumber: schedule.template.groupNumber,
        tutorialNumber: schedule.template.tutorialNumber ?? 1,
        major: schedule.template.major,
        semester: schedule.template.semester,
        items: schedule.items.map((item) => ({
          course: item.course,
          slots: item.slots,
        })),
      }),
      desiredGroups: request.desiredGroups.map((group) =>
        eligibleSwapGroupForResponse({
          groupNumber: group.groupNumber,
          tutorialNumber: tutorials.get(String(group.template)) ?? null,
          major: group.major,
          semester: group.semester,
          items: group.items.map((item) => ({
            course: { _id: item.course, code: item.code, name: item.name },
            slots: item.slots,
          })),
        }),
      ),
    };
  });

  return { term: { season: term.season, academicYear: term.academicYear }, requests: rows };
}

function scheduleSlotIds(schedule) {
  return new Set(schedule.items.flatMap((item) => item.slots.map((slot) => String(slot._id))));
}

function scheduleItemsForWrite(schedule) {
  return schedule.items.map((item) => ({
    course: item.course._id ?? item.course,
    slots: item.slots.map((slot) => slot._id ?? slot),
  }));
}

function isTransientTransactionError(error) {
  return (
    error?.hasErrorLabel?.('TransientTransactionError') ||
    error?.hasErrorLabel?.('UnknownTransactionCommitResult') ||
    error?.code === 112 ||
    error?.codeName === 'WriteConflict'
  );
}

function hasUnknownCommitResult(error) {
  return error?.hasErrorLabel?.('UnknownTransactionCommitResult');
}

function assertProcessedSchedule(schedule, studentId, termId) {
  if (!isCompleteProcessedSchedule(schedule, termId)) {
    throw new AppError(409, `Student ${studentId} needs a complete processed schedule to swap`);
  }
}

// REQ-37: all revalidation, the winner CAS, schedule/seat writes and workflow recomputes commit
// together. MongoDB's transaction helper retries transient conflicts; a remaining conflict is
// returned as a refreshable 409 instead of leaking a driver error.
export async function completeSwapRequest(viewer, requestId, now = null) {
  ensureNormalStudent(viewer);
  try {
    return await StudentSchedule.db.transaction(async (session) => {
      const term = await AcademicTerm.findOne({ isCurrent: true }).session(session);
      ensureBeforeSwapDeadline(term, now ?? new Date());

      const request = await SwapRequest.findById(requestId).session(session);
      if (!request) throw new AppError(404, 'Swap request not found');
      if (request.status !== SWAP_STATUSES.OPEN)
        throw new AppError(409, 'This swap request is no longer open');
      if (String(request.term) !== String(term._id))
        throw new AppError(409, 'Only current-term swap requests can be completed');
      if (String(request.requester) === String(viewer._id))
        throw new AppError(409, 'You cannot complete your own swap request');

      const viewerSchedule = await populatedSchedule(viewer._id, term._id, session);
      const requesterSchedule = await populatedSchedule(request.requester, term._id, session);
      assertProcessedSchedule(viewerSchedule, viewer._id, term._id);
      assertProcessedSchedule(requesterSchedule, request.requester, term._id);
      if (
        !isSwapRequestEligible(viewer._id, viewerSchedule, request, requesterSchedule, term._id)
      ) {
        throw new AppError(409, 'This swap is no longer eligible. Refresh the request list');
      }

      ensureBeforeSwapDeadline(term, now ?? new Date());
      const claimed = await SwapRequest.updateOne(
        { _id: request._id, status: SWAP_STATUSES.OPEN },
        { $set: { status: SWAP_STATUSES.COMPLETED } },
        { session },
      );
      if (claimed.matchedCount !== 1)
        throw new AppError(409, 'This swap request was already completed or closed');

      const viewerSlots = scheduleSlotIds(viewerSchedule);
      const requesterSlots = scheduleSlotIds(requesterSchedule);
      const allSlotIds = [...new Set([...viewerSlots, ...requesterSlots])];
      const slots = await Slot.find({ _id: { $in: allSlotIds } }).session(session);
      const slotById = new Map(slots.map((slot) => [String(slot._id), slot]));
      for (const slotId of allSlotIds) {
        const slot = slotById.get(slotId);
        if (!slot)
          throw new AppError(409, 'A schedule slot no longer exists. Contact your Coordinator');

        const wasAssignedCount = Number(slot.assignedCount ?? 0);
        const capacity = Number(slot.capacity);
        // The two schedules exchange occupants, so each slot's net assigned count is preserved.
        const delta = 0;
        const nextCount = wasAssignedCount + delta;
        if (
          !Number.isInteger(wasAssignedCount) ||
          !Number.isInteger(capacity) ||
          nextCount < 0 ||
          nextCount > capacity
        ) {
          throw new AppError(409, 'A destination slot cannot accept this schedule swap');
        }

        // A zero net delta is still written for changed memberships, serializing swaps with
        // Req 30 assignment and slot edits without rejecting a full group that has a leaver.
        if (viewerSlots.has(slotId) !== requesterSlots.has(slotId)) {
          const moved = await Slot.updateOne(
            {
              _id: slot._id,
              assignedCount: wasAssignedCount,
              __v: slot.__v,
              $expr: {
                $and: [
                  { $gte: [{ $add: ['$assignedCount', delta] }, 0] },
                  { $lte: [{ $add: ['$assignedCount', delta] }, '$capacity'] },
                ],
              },
            },
            { $inc: { assignedCount: delta, __v: 1 } },
            { session },
          );
          if (moved.matchedCount !== 1)
            throw new AppError(409, 'Slot capacity changed during the swap. Refresh and try again');
        }
      }

      const scheduleUpdates = [
        {
          schedule: viewerSchedule,
          template: requesterSchedule.template._id ?? requesterSchedule.template,
          items: scheduleItemsForWrite(requesterSchedule),
        },
        {
          schedule: requesterSchedule,
          template: viewerSchedule.template._id ?? viewerSchedule.template,
          items: scheduleItemsForWrite(viewerSchedule),
        },
      ];
      for (const { schedule, template, items } of scheduleUpdates) {
        const updated = await StudentSchedule.updateOne(
          {
            _id: schedule._id,
            version: schedule.version,
            template: schedule.template._id ?? schedule.template,
          },
          {
            $set: {
              template,
              items,
            },
            $inc: { version: 1 },
          },
          { session, runValidators: true },
        );
        if (updated.matchedCount !== 1)
          throw new AppError(
            409,
            'A student schedule changed during the swap. Refresh and try again',
          );
      }

      // REQ-35/37: accepting a different swap supersedes the taker's advertised assignment.
      await SwapRequest.updateMany(
        { requester: viewer._id, term: term._id, status: SWAP_STATUSES.OPEN },
        { $set: { status: SWAP_STATUSES.WITHDRAWN } },
        { session },
      );
      // REQ-117: each receipt identifies the exact schedule revision the participant received.
      for (const { schedule } of scheduleUpdates) {
        await publishNotificationEvent(
          {
            type: 'SWAP_COMPLETED',
            studentId: String(schedule.student),
            resourceId: String(schedule._id),
            transitionId: String(schedule.version + 1),
          },
          { session },
        );
        await recomputeWorkflowStatus(schedule.student, session);
      }
      return { _id: request._id, status: SWAP_STATUSES.COMPLETED };
    });
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (hasUnknownCommitResult(error))
      throw new AppError(
        409,
        'The swap result could not be confirmed. Refresh your schedule before trying again',
      );
    if (isTransientTransactionError(error))
      throw new AppError(409, 'Schedules changed during the swap. Refresh and try again');
    throw error;
  }
}

async function liveScheduleForRead(viewer) {
  const term = await AcademicTerm.findOne({ isCurrent: true });
  if (!term) return null;
  const schedule = await StudentSchedule.findOne({ student: viewer._id, term: term._id })
    .populate('template', 'groupNumber tutorialNumber major semester')
    .populate('items.course', 'code name')
    .populate({
      path: 'items.slots',
      options: { retainNullValues: true },
      populate: slotPopulation,
    });
  if (!schedule?.processedAt || schedule.source !== SCHEDULE_SOURCES.TEMPLATE || !schedule.template)
    return null;
  return { term, schedule };
}

function requestForResponse(request, now, tutorials) {
  const row = request.toObject ? request.toObject() : request;
  const groupForResponse = (group) =>
    snapshotForResponse(group, tutorials.get(String(group.template)) ?? null);
  return {
    ...row,
    status: requestStatusForRead(row, now),
    requesterSchedule: groupForResponse(row.requesterSchedule),
    desiredGroups: row.desiredGroups.map(groupForResponse),
  };
}

// REQ-35: current schedule and destination groups are derived from persisted records, never input.
export async function submitSwapRequest(viewer, { desiredGroupIds }, now = new Date()) {
  ensureNormalStudent(viewer);
  await expirePastDeadlineRequests({ now });
  const term = await currentTerm();
  ensureBeforeSwapDeadline(term, now);
  const schedule = await currentProcessedSchedule(viewer._id, term._id);
  const eligible = await getEligibleSwapGroups(viewer);
  const wantedIds = new Set(desiredGroupIds.map(String));
  if (wantedIds.size !== desiredGroupIds.length) {
    throw new AppError(400, 'Each desired group may be selected only once');
  }
  const selected = eligible.groups.filter((group) => wantedIds.has(String(group._id)));
  if (selected.length !== wantedIds.size) {
    throw new AppError(400, 'Choose only eligible destination groups for your current schedule');
  }
  try {
    return await SwapRequest.db.transaction(async (session) => {
      const liveTerm = await AcademicTerm.findOne({ _id: term._id, isCurrent: true }).session(
        session,
      );
      ensureBeforeSwapDeadline(liveTerm);
      if (
        !(await StudentSchedule.exists({ _id: schedule._id, version: schedule.version }).session(
          session,
        ))
      ) {
        throw new AppError(409, 'Your schedule changed. Refresh the destination groups');
      }
      // Also recover an open request stranded by a swap or reassignment on an earlier release.
      await SwapRequest.updateMany(
        {
          requester: viewer._id,
          term: term._id,
          status: SWAP_STATUSES.OPEN,
          scheduleVersion: { $ne: schedule.version },
        },
        { $set: { status: SWAP_STATUSES.WITHDRAWN } },
        { session },
      );
      const [request] = await SwapRequest.create(
        [
          {
            requester: viewer._id,
            term: term._id,
            status: SWAP_STATUSES.OPEN,
            scheduleVersion: schedule.version,
            requesterSchedule: snapshotFromSchedule(schedule),
            desiredGroups: selected.map(snapshotFromTemplate),
          },
        ],
        { session },
      );
      // REQ-117: acknowledge the request without disclosing it to classmates.
      await publishNotificationEvent(
        {
          type: 'SWAP_OPENED',
          studentId: String(viewer._id),
          resourceId: String(request._id),
          transitionId: 'opened',
        },
        { session },
      );
      await recomputeWorkflowStatus(viewer._id, session);
      return request;
    });
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError(409, 'You already have an open schedule swap request');
    }
    throw error;
  }
}

// REQ-38: status is read from MongoDB, with deadline-based expiry as a read-time fallback.
export async function listMySwapRequests(viewer, now = new Date()) {
  ensureNormalStudent(viewer);
  await expirePastDeadlineRequests({ bestEffort: true, now });
  const [current, requests] = await Promise.all([
    liveScheduleForRead(viewer),
    SwapRequest.find({ requester: viewer._id })
      .populate('term', 'season academicYear swapDeadline')
      .sort({ createdAt: -1 }),
  ]);
  const tutorials = await tutorialNumbersForRequests(requests);
  return {
    currentSchedule: current
      ? {
          term: { season: current.term.season, academicYear: current.term.academicYear },
          scheduleVersion: current.schedule.version,
          ...snapshotForResponse(
            snapshotFromSchedule(current.schedule),
            current.schedule.template.tutorialNumber ?? 1,
          ),
        }
      : null,
    requests: requests.map((request) => requestForResponse(request, now, tutorials)),
  };
}

// REQ-39: only the authenticated request owner may withdraw an Open request before the cutoff.
export async function withdrawSwapRequest(viewer, requestId, now = new Date()) {
  ensureNormalStudent(viewer);
  await expirePastDeadlineRequests({ now });
  const term = await currentTerm();
  ensureBeforeSwapDeadline(term, now);
  const request = await SwapRequest.findOne({ _id: requestId, requester: viewer._id }).populate(
    'term',
    'swapDeadline',
  );
  if (!request) throw new AppError(404, 'Swap request not found');
  if (String(request.term?._id ?? request.term) !== String(term._id)) {
    throw new AppError(409, 'Only current-term swap requests can be withdrawn');
  }
  if (requestStatusForRead(request, now) !== SWAP_STATUSES.OPEN) {
    throw new AppError(409, 'Only an open swap request can be withdrawn');
  }
  ensureBeforeSwapDeadline(term);
  return SwapRequest.db.transaction(async (session) => {
    const updated = await SwapRequest.findOneAndUpdate(
      { _id: request._id, requester: viewer._id, term: term._id, status: SWAP_STATUSES.OPEN },
      { $set: { status: SWAP_STATUSES.WITHDRAWN } },
      { returnDocument: 'after', runValidators: true, session },
    );
    if (!updated) throw new AppError(409, 'This swap request is no longer open');
    await recomputeWorkflowStatus(viewer._id, session);
    return updated;
  });
}
