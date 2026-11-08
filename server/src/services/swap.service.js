import { AcademicTerm } from '../models/AcademicTerm.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { SwapRequest } from '../models/SwapRequest.js';
import { SWAP_STATUSES, ROLES, STUDENT_TYPES, SCHEDULE_SOURCES } from '../constants/enums.js';
import { AppError } from '../utils/AppError.js';
import { getEligibleSwapGroups, sameCourseCodeSet } from './eligibleSwapGroups.service.js';
import { slotPopulation } from './scheduleTemplate.service.js';
import { validateScheduleSlots } from './scheduleValidation.js';
import { normalizeCourseCode } from '../models/Course.js';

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

async function populatedSchedule(studentId, termId) {
  return StudentSchedule.findOne({ student: studentId, term: termId })
    .populate('template', 'groupNumber major semester')
    .populate('items.course', 'code name')
    .populate({
      path: 'items.slots',
      options: { retainNullValues: true },
      populate: slotPopulation,
    });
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
  const eligible = [];
  for (const request of requests) {
    const schedule = byStudent.get(String(request.requester));
    if (!isCompleteProcessedSchedule(schedule, term._id)) continue;
    if (!sameCourseCodeSet(scheduleCodes(viewerSchedule), scheduleCodes(schedule))) continue;
    const viewerGroupId = String(viewerSchedule.template._id ?? viewerSchedule.template);
    if (!request.desiredGroups.some((group) => String(group.template) === viewerGroupId)) continue;

    eligible.push({
      _id: String(request._id),
      status: SWAP_STATUSES.OPEN,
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

  return { term: { season: term.season, academicYear: term.academicYear }, requests: eligible };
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
  return {
    ...row,
    status: requestStatusForRead(row, now),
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
  return {
    currentSchedule: current
      ? {
          term: { season: current.term.season, academicYear: current.term.academicYear },
          scheduleVersion: current.schedule.version,
          ...snapshotForResponse(snapshotFromSchedule(current.schedule)),
        }
      : null,
    requests: requests.map((request) => requestForResponse(request, now)),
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
  const updated = await SwapRequest.findOneAndUpdate(
    { _id: request._id, requester: viewer._id, term: term._id, status: SWAP_STATUSES.OPEN },
    { $set: { status: SWAP_STATUSES.WITHDRAWN } },
    { returnDocument: 'after', runValidators: true },
  );
  if (!updated) throw new AppError(409, 'This swap request is no longer open');
  return updated;
}
