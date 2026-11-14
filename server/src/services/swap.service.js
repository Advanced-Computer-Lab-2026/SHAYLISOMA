import { AcademicTerm } from '../models/AcademicTerm.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { SwapRequest } from '../models/SwapRequest.js';
import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import { MAX_SWAPS_PER_TERM } from '../constants/rules.js';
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

// A student may complete at most MAX_SWAPS_PER_TERM swaps a term, counted on either side:
// as the one who posted the request or as the one who took it.
export async function countCompletedSwaps(studentId, termId) {
  return SwapRequest.countDocuments({
    term: termId,
    status: SWAP_STATUSES.COMPLETED,
    $or: [{ requester: studentId }, { acceptedBy: studentId }],
  });
}

async function ensureSwapsLeft(studentId, termId, who = 'You have') {
  if ((await countCompletedSwaps(studentId, termId)) >= MAX_SWAPS_PER_TERM) {
    throw new AppError(
      409,
      `${who} already used the ${MAX_SWAPS_PER_TERM} schedule swaps allowed this semester`,
    );
  }
}

// Swapping is a deal between two classmates, so each sees who the other is: name, student ID
// and email, nothing else. Only students who could actually swap with each other get this.
function studentCard(user) {
  if (!user) return null;
  return {
    fullName: user.fullName,
    studentId: user.studentProfile?.studentId ?? null,
    email: user.email,
  };
}

async function studentCards(ids) {
  const wanted = [...new Set(ids.filter(Boolean).map(String))];
  if (!wanted.length) return new Map();
  const users = await User.find({ _id: { $in: wanted } }).select(
    'fullName email studentProfile.studentId',
  );
  return new Map(users.map((user) => [String(user._id), studentCard(user)]));
}

// Best effort: a missed notice must never undo a swap step that already happened
async function notify(userId, type, title, message) {
  try {
    await Notification.create({ user: userId, type, title, message, link: '/swaps' });
  } catch {
    // the swap page shows the same state, so nothing is lost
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

async function expirePastDeadlineRequests({ bestEffort = false, now = new Date() } = {}) {
  try {
    const terms = await AcademicTerm.find({ swapDeadline: { $lte: now } })
      .select('_id')
      .lean();
    if (!terms.length) return;
    await SwapRequest.updateMany(
      { term: { $in: terms.map(({ _id }) => _id) }, status: SWAP_STATUSES.OPEN },
      { $set: { status: SWAP_STATUSES.EXPIRED } },
    );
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

function snapshotForResponse(group) {
  return {
    ...group,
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
        .populate('template', 'groupNumber major semester')
        .populate('items.course', 'code name')
        .populate({
          path: 'items.slots',
          options: { retainNullValues: true },
          populate: slotPopulation,
        })
    : [];
  const byStudent = new Map(schedules.map((schedule) => [String(schedule.student), schedule]));
  const cards = await studentCards(requesterIds);
  const eligible = [];
  for (const request of requests) {
    const schedule = byStudent.get(String(request.requester));
    if (!isSwapRequestEligible(viewer._id, viewerSchedule, request, schedule, term._id)) continue;
    // Once a student has asked to take a request it is theirs until the requester answers
    const takenByViewer = String(request.acceptedBy ?? '') === String(viewer._id);
    if (request.acceptedBy && !takenByViewer) continue;

    eligible.push({
      _id: String(request._id),
      status: SWAP_STATUSES.OPEN,
      student: cards.get(String(request.requester)) ?? null,
      acceptedByMe: takenByViewer,
      acceptedAt: takenByViewer ? request.acceptedAt : null,
      requesterSchedule: eligibleSwapGroupForResponse({
        groupNumber: schedule.template.groupNumber,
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
          major: group.major,
          semester: group.semester,
          items: group.items.map((item) => ({
            course: { _id: item.course, code: item.code, name: item.name },
            slots: item.slots,
          })),
        }),
      ),
    });
  }

  return {
    term: { season: term.season, academicYear: term.academicYear },
    requests: eligible,
    swapsUsed: await countCompletedSwaps(viewer._id, term._id),
    swapLimit: MAX_SWAPS_PER_TERM,
  };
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
      // Two-step swaps: only the student the requester confirmed may trade places
      if (request.acceptedBy && String(request.acceptedBy) !== String(viewer._id))
        throw new AppError(409, 'Another student already asked to take this swap request');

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
        { $set: { status: SWAP_STATUSES.COMPLETED, acceptedBy: viewer._id } },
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

      await recomputeWorkflowStatus(viewer._id, session);
      await recomputeWorkflowStatus(request.requester, session);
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
    .populate('template', 'groupNumber major semester')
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

function requestForResponse(request, now) {
  const row = request.toObject ? request.toObject() : request;
  const status = requestStatusForRead(row, now);
  return {
    ...row,
    // The other student stays anonymous: only whether someone is waiting for an answer
    acceptedBy: undefined,
    awaitingConfirmation: status === SWAP_STATUSES.OPEN && Boolean(row.acceptedBy),
    status,
    requesterSchedule: snapshotForResponse(row.requesterSchedule),
    desiredGroups: row.desiredGroups.map(snapshotForResponse),
  };
}

// REQ-35: current schedule and destination groups are derived from persisted records, never input.
export async function submitSwapRequest(viewer, { desiredGroupIds }, now = new Date()) {
  ensureNormalStudent(viewer);
  await expirePastDeadlineRequests({ now });
  const term = await currentTerm();
  ensureBeforeSwapDeadline(term, now);
  await ensureSwapsLeft(viewer._id, term._id);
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
  if (await SwapRequest.exists({ requester: viewer._id, status: SWAP_STATUSES.OPEN })) {
    throw new AppError(409, 'You already have an open schedule swap request');
  }
  ensureBeforeSwapDeadline(term);

  try {
    const [request] = await SwapRequest.create([
      {
        requester: viewer._id,
        term: term._id,
        status: SWAP_STATUSES.OPEN,
        scheduleVersion: schedule.version,
        requesterSchedule: snapshotFromSchedule(schedule),
        desiredGroups: selected.map(snapshotFromTemplate),
      },
    ]);
    return request;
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
  const partnerCards = await studentCards(requests.map((request) => request.acceptedBy));
  return {
    currentSchedule: current
      ? {
          term: { season: current.term.season, academicYear: current.term.academicYear },
          scheduleVersion: current.schedule.version,
          ...snapshotForResponse(snapshotFromSchedule(current.schedule)),
        }
      : null,
    requests: await Promise.all(
      requests.map(async (request) => {
        // The student on the other side: whoever asked to take it, or whoever it was swapped with
        const row = {
          ...requestForResponse(request, now),
          otherStudent: partnerCards.get(String(request.acceptedBy ?? '')) ?? null,
        };
        if (!row.awaitingConfirmation) return row;
        // Which group the requester would move to: the waiting student's current group
        const partner = await StudentSchedule.findOne({
          student: request.acceptedBy,
          term: request.term?._id ?? request.term,
        }).populate('template', 'groupNumber major semester');
        const group = row.desiredGroups.find(
          (desired) => String(desired.template) === String(partner?.template?._id),
        );
        return { ...row, acceptedGroup: group ?? null };
      }),
    ),
    swapsUsed: current ? await countCompletedSwaps(viewer._id, current.term._id) : 0,
    swapLimit: MAX_SWAPS_PER_TERM,
  };
}

// REQ-37, step 1: a matching student asks to take the request. Nothing moves yet.
export async function acceptSwapRequest(viewer, requestId, now = new Date()) {
  ensureNormalStudent(viewer);
  const term = await currentTerm();
  ensureBeforeSwapDeadline(term, now);
  await ensureSwapsLeft(viewer._id, term._id);
  const request = await SwapRequest.findById(requestId);
  if (!request) throw new AppError(404, 'Swap request not found');
  if (request.status !== SWAP_STATUSES.OPEN)
    throw new AppError(409, 'This swap request is no longer open');
  if (String(request.requester) === String(viewer._id))
    throw new AppError(409, 'You cannot take your own swap request');
  if (request.acceptedBy && String(request.acceptedBy) !== String(viewer._id))
    throw new AppError(409, 'Another student already asked to take this swap request');
  const [viewerSchedule, requesterSchedule] = await Promise.all([
    populatedSchedule(viewer._id, term._id),
    populatedSchedule(request.requester, term._id),
  ]);
  if (!isSwapRequestEligible(viewer._id, viewerSchedule, request, requesterSchedule, term._id))
    throw new AppError(409, 'This swap is no longer eligible. Refresh the request list');

  const claimed = await SwapRequest.findOneAndUpdate(
    {
      _id: request._id,
      status: SWAP_STATUSES.OPEN,
      $or: [{ acceptedBy: null }, { acceptedBy: viewer._id }],
    },
    { $set: { acceptedBy: viewer._id, acceptedAt: now } },
    { returnDocument: 'after' },
  );
  if (!claimed) throw new AppError(409, 'Another student already asked to take this swap request');
  await notify(
    request.requester,
    'SWAP_AWAITING_CONFIRMATION',
    'A student wants to swap with you',
    `${viewer.fullName} (${viewer.studentProfile?.studentId ?? 'student'}, group ${viewerSchedule.template.groupNumber}) asked to take your swap request. Confirm it to trade schedules, or decline it.`,
  );
  return { _id: claimed._id, status: claimed.status, acceptedByMe: true };
}

// Either student can call the pending swap off: the requester declines it, or the student who
// asked changes their mind. The request stays open for someone else.
export async function declineSwapAcceptance(viewer, requestId) {
  ensureNormalStudent(viewer);
  const request = await SwapRequest.findById(requestId);
  if (!request) throw new AppError(404, 'Swap request not found');
  const isRequester = String(request.requester) === String(viewer._id);
  const isAccepter = String(request.acceptedBy ?? '') === String(viewer._id);
  if (!isRequester && !isAccepter) throw new AppError(404, 'Swap request not found');
  if (request.status !== SWAP_STATUSES.OPEN || !request.acceptedBy)
    throw new AppError(409, 'There is no pending swap to cancel on this request');
  const cleared = await SwapRequest.findOneAndUpdate(
    { _id: request._id, status: SWAP_STATUSES.OPEN, acceptedBy: request.acceptedBy },
    { $set: { acceptedBy: null, acceptedAt: null } },
    { returnDocument: 'after' },
  );
  if (!cleared) throw new AppError(409, 'This swap request changed. Refresh and try again');
  await notify(
    isRequester ? request.acceptedBy : request.requester,
    'SWAP_ACCEPTANCE_CANCELLED',
    isRequester ? 'Your swap was declined' : 'The other student cancelled the swap',
    isRequester
      ? 'The student declined the swap. Your schedule did not change.'
      : 'The student who asked to take your swap request cancelled. Your request is open again.',
  );
  return { _id: cleared._id, status: cleared.status };
}

// REQ-37, step 2: the requester confirms the student who asked, and only then do the two
// schedules trade places (in one transaction, with every check run again).
export async function confirmSwapRequest(viewer, requestId, now = null) {
  ensureNormalStudent(viewer);
  const request = await SwapRequest.findOne({ _id: requestId, requester: viewer._id });
  if (!request) throw new AppError(404, 'Swap request not found');
  if (request.status !== SWAP_STATUSES.OPEN)
    throw new AppError(409, 'This swap request is no longer open');
  if (!request.acceptedBy)
    throw new AppError(409, 'No student has asked to take this swap request yet');
  const partner = await User.findById(request.acceptedBy);
  if (!partner?.isActive) {
    await SwapRequest.updateOne(
      { _id: request._id, acceptedBy: request.acceptedBy },
      { $set: { acceptedBy: null, acceptedAt: null } },
    );
    throw new AppError(409, 'The other student is no longer available. Your request is open again');
  }
  await ensureSwapsLeft(viewer._id, request.term);
  await ensureSwapsLeft(partner._id, request.term, 'The other student has');
  const result = await completeSwapRequest(partner, requestId, now);
  await notify(
    partner._id,
    'SWAP_COMPLETED',
    'Schedule swap completed',
    'The other student confirmed. Your schedules have been swapped: check your new week.',
  );
  return result;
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
  const updated = await SwapRequest.findOneAndUpdate(
    { _id: request._id, requester: viewer._id, term: term._id, status: SWAP_STATUSES.OPEN },
    { $set: { status: SWAP_STATUSES.WITHDRAWN } },
    { returnDocument: 'after', runValidators: true },
  );
  if (!updated) throw new AppError(409, 'This swap request is no longer open');
  return updated;
}
