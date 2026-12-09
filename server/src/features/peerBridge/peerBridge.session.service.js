import { randomUUID } from 'node:crypto';
import { Notification } from '../../models/Notification.js';
import { User } from '../../models/User.js';
import { AppError } from '../../utils/AppError.js';
import { PeerBridgeTutorProfile } from './models/PeerBridgeTutorProfile.js';
import {
  PeerBridgeSession,
  PEER_BRIDGE_SESSION_STATUSES as STATUS,
} from './models/PeerBridgeSession.js';
import { PeerBridgeBookingSlot } from './models/PeerBridgeBookingSlot.js';
import { PeerBridgeTutorLock } from './models/PeerBridgeTutorLock.js';
import { PeerBridgeFeedback } from './models/PeerBridgeFeedback.js';
import { assertFeedbackAllowed, transitionSession } from './peerBridge.session.domain.js';
import {
  assertValidBookingSlot,
  findTutorRescheduleSlots,
} from './peerBridge.recommendation.service.js';
import * as eligibilityService from './peerBridge.service.js';

function notify(user, type, title, message, session, link = '/my-tutoring-sessions') {
  return Notification.create([{ user, type, title, message, link }], { session });
}

function slotKeys(ownerIds, startsAt, endsAt) {
  const keys = [];
  for (const owner of ownerIds) {
    for (let time = startsAt.getTime(); time < endsAt.getTime(); time += 30 * 60_000)
      keys.push({ key: `${owner}:${time}`, owner, session: null });
  }
  return keys;
}

async function reserve(sessionDoc, dbSession) {
  const reservations = slotKeys(
    [sessionDoc.tutor, sessionDoc.student],
    sessionDoc.startsAt,
    sessionDoc.endsAt,
  ).map((item) => ({ ...item, session: sessionDoc._id }));
  await PeerBridgeBookingSlot.insertMany(reservations, { session: dbSession, ordered: true });
}

async function createStandaloneSession(studentId, input) {
  const { startsAt, endsAt } = await assertValidBookingSlot(
    studentId,
    input.tutorId,
    input.courseId,
    input.startsAt,
    input.duration,
  );
  await ensureUnderLimit(input.tutorId, null);
  const tutor = await User.findById(input.tutorId).select('_id');
  if (!tutor) throw new AppError(404, 'Tutor not found');
  const doc = new PeerBridgeSession({
    tutor: input.tutorId,
    student: studentId,
    course: input.courseId,
    startsAt,
    endsAt,
    duration: input.duration,
    mode: input.mode,
    note: input.note,
    location: input.location,
    meetingLink: input.meetingLink,
    status: STATUS.PENDING,
  });
  let saved = false;
  try {
    await reserve(doc, null);
    await doc.save();
    saved = true;
    await notify(
      tutor._id,
      'TUTORING_REQUEST_CREATED',
      'New tutoring request',
      'A student requested a tutoring session.',
      null,
      '/tutor-sessions',
    );
    return doc;
  } catch (error) {
    await PeerBridgeBookingSlot.deleteMany({ session: doc._id }).catch(() => {});
    if (saved) await PeerBridgeSession.deleteOne({ _id: doc._id }).catch(() => {});
    if (error?.code === 11000)
      throw new AppError(409, 'This time was just booked. Choose another available slot');
    throw error;
  }
}

export function transactionsUnavailable(error) {
  return (
    error?.code === 20 ||
    (error?.codeName === 'IllegalOperation' &&
      /transaction|replica set|mongos/i.test(error.message ?? '')) ||
    /transaction numbers are only allowed on a replica set member or mongos/i.test(
      error?.message ?? '',
    )
  );
}

async function withTransaction(work, standaloneFallback = () => work(null)) {
  try {
    return await PeerBridgeSession.db.transaction(work);
  } catch (error) {
    if (transactionsUnavailable(error) && standaloneFallback) return standaloneFallback();
    if (
      error?.code === 11000 ||
      error?.code === 112 ||
      error?.hasErrorLabel?.('TransientTransactionError')
    )
      throw new AppError(409, 'This time was just booked. Choose another available slot');
    throw error;
  }
}

const pause = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

async function withTutorLease(tutorId, work) {
  const owner = randomUUID();
  let acquired = false;
  for (let attempt = 0; attempt < 100 && !acquired; attempt += 1) {
    const now = new Date();
    try {
      const lease = await PeerBridgeTutorLock.findOneAndUpdate(
        {
          tutor: tutorId,
          $or: [{ lockedUntil: { $exists: false } }, { lockedUntil: { $lte: now } }],
        },
        {
          $set: { lockOwner: owner, lockedUntil: new Date(now.getTime() + 15_000) },
          $setOnInsert: { tutor: tutorId },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      );
      acquired = Boolean(lease && lease.lockOwner === owner);
    } catch (error) {
      if (error?.code !== 11000) throw error;
    }
    if (!acquired) await pause(50);
  }
  if (!acquired) throw new AppError(409, 'Another tutor request is being processed; try again');
  try {
    return await work();
  } finally {
    await PeerBridgeTutorLock.updateOne(
      { tutor: tutorId, lockOwner: owner },
      { $set: { lockOwner: null, lockedUntil: new Date(0) } },
    );
  }
}

async function ensureUnderLimit(tutorId, dbSession, excludeSessionId) {
  const settings = await eligibilityService.getSettings();
  const now = new Date();
  const filter = {
    tutor: tutorId,
    status: STATUS.ACCEPTED,
    startsAt: { $gt: now },
  };
  if (excludeSessionId) filter._id = { $ne: excludeSessionId };
  const limit = settings.maxConcurrentActiveSessions;
  const count = PeerBridgeSession.countDocuments(filter);
  const active = dbSession ? await count.session(dbSession) : await count;
  if (active >= limit)
    throw new AppError(409, 'This tutor has reached the concurrent-session limit');
}

async function loadSessionFor(actor, sessionId, role, dbSession) {
  const filter = { _id: sessionId, [role]: actor };
  const item = await PeerBridgeSession.findOne(filter).session(dbSession);
  if (!item) throw new AppError(404, 'Tutoring session not found');
  return item;
}

export async function listStudentSessions(studentId) {
  const sessions = await PeerBridgeSession.find({ student: studentId })
    .populate({ path: 'tutor', select: 'fullName studentProfile.studentId' })
    .populate({ path: 'course', select: 'code name' })
    .sort({ startsAt: -1 })
    .lean();
  return sessionsWithFeedback(sessions, studentId);
}

export async function listTutorSessions(tutorId) {
  const sessions = await PeerBridgeSession.find({ tutor: tutorId })
    .populate({ path: 'student', select: 'fullName studentProfile.studentId' })
    .populate({ path: 'course', select: 'code name' })
    .sort({ startsAt: 1 })
    .lean();
  return sessionsWithFeedback(sessions, tutorId);
}

async function sessionsWithFeedback(sessions, viewerId) {
  if (!sessions.length) return sessions;
  const feedback = await PeerBridgeFeedback.find({
    session: { $in: sessions.map((item) => item._id) },
  }).lean();
  const bySession = new Map();
  for (const entry of feedback) {
    const key = String(entry.session);
    bySession.set(key, [...(bySession.get(key) ?? []), entry]);
  }
  return sessions.map((item) => {
    const entries = bySession.get(String(item._id)) ?? [];
    return {
      ...item,
      feedback: entries,
      myFeedbackSubmitted: entries.some((entry) => String(entry.submittedBy) === String(viewerId)),
      myFeedback: entries.find((entry) => String(entry.submittedBy) === String(viewerId)) ?? null,
    };
  });
}

export async function submitFeedback(submittedBy, sessionId, input) {
  await PeerBridgeFeedback.init();
  const session = await PeerBridgeSession.findById(sessionId);
  if (!session) throw new AppError(404, 'Tutoring session not found');
  const fromRole = assertFeedbackAllowed(session, submittedBy);
  try {
    return await PeerBridgeFeedback.create({
      session: session._id,
      student: session.student,
      tutor: session.tutor,
      submittedBy,
      fromRole,
      rating: input.rating,
      comment: input.comment,
    });
  } catch (error) {
    if (error?.code === 11000)
      throw new AppError(
        409,
        'You already submitted feedback for this session; feedback cannot be edited',
      );
    throw error;
  }
}

export async function createSession(studentId, input) {
  await PeerBridgeBookingSlot.init();
  const createInTransaction = async (dbSession) => {
    const { startsAt, endsAt } = await assertValidBookingSlot(
      studentId,
      input.tutorId,
      input.courseId,
      input.startsAt,
      input.duration,
    );
    await ensureUnderLimit(input.tutorId, dbSession);
    const tutor = await User.findById(input.tutorId).select('_id').session(dbSession);
    if (!tutor) throw new AppError(404, 'Tutor not found');
    const doc = new PeerBridgeSession({
      tutor: input.tutorId,
      student: studentId,
      course: input.courseId,
      startsAt,
      endsAt,
      duration: input.duration,
      mode: input.mode,
      note: input.note,
      location: input.location,
      meetingLink: input.meetingLink,
      status: STATUS.PENDING,
    });
    await doc.save({ session: dbSession });
    await reserve(doc, dbSession);
    await notify(
      tutor._id,
      'TUTORING_REQUEST_CREATED',
      'New tutoring request',
      'A student requested a tutoring session.',
      dbSession,
      '/tutor-sessions',
    );
    return doc;
  };
  return withTransaction(createInTransaction, () => createStandaloneSession(studentId, input));
}

export async function getRescheduleOptions(studentId, sessionId) {
  const item = await loadSessionFor(studentId, sessionId, 'student', null);
  if (![STATUS.PENDING, STATUS.ACCEPTED].includes(item.status))
    throw new AppError(409, `A ${item.status.toLowerCase()} session cannot be rescheduled`);
  if (item.rescheduleRequest?.status === 'PENDING')
    throw new AppError(409, 'Your current time proposal is waiting for the tutor');
  const result = await findTutorRescheduleSlots(
    studentId,
    item.tutor,
    item.course,
    item.duration,
    item._id,
  );
  const availableSlots = result.availableSlots.filter(
    (slot) => slot.startsAt.getTime() !== item.startsAt.getTime(),
  );
  const keys = availableSlots.flatMap((slot) =>
    slotKeys([item.tutor, item.student], slot.startsAt, slot.endsAt).map((entry) => entry.key),
  );
  const held = await PeerBridgeBookingSlot.find({
    key: { $in: keys },
    session: { $ne: item._id },
  })
    .select('key')
    .lean();
  const heldKeys = new Set(held.map((entry) => entry.key));
  return {
    availableSlots: availableSlots.filter((slot) =>
      slotKeys([item.tutor, item.student], slot.startsAt, slot.endsAt).every(
        (entry) => !heldKeys.has(entry.key),
      ),
    ),
    windowEnd: result.windowEnd,
  };
}

export async function rescheduleSession(studentId, sessionId, input) {
  await PeerBridgeBookingSlot.init();
  const propose = async (dbSession) => {
    const item = await loadSessionFor(studentId, sessionId, 'student', dbSession);
    if (![STATUS.PENDING, STATUS.ACCEPTED].includes(item.status))
      throw new AppError(409, `A ${item.status.toLowerCase()} session cannot be rescheduled`);
    if (item.rescheduleRequest?.status === 'PENDING')
      throw new AppError(409, 'Your current time proposal is waiting for the tutor');
    const uniqueStarts = [...new Set(input.startsAtOptions.map((date) => new Date(date).getTime()))];
    if (uniqueStarts.length !== input.startsAtOptions.length)
      throw new AppError(400, 'Choose each suggested time only once');
    const options = [];
    for (const startsAt of uniqueStarts) {
      const slot = await assertValidBookingSlot(
        studentId,
        item.tutor,
        item.course,
        new Date(startsAt),
        input.duration,
        item._id,
      );
      if (slot.startsAt.getTime() === item.startsAt.getTime())
        throw new AppError(400, 'A suggested time must differ from the current session time');
      options.push(slot);
    }
    const existing = await PeerBridgeBookingSlot.find({ session: item._id })
      .session(dbSession)
      .lean();
    const existingKeys = new Set(existing.map((entry) => entry.key));
    const additionsByKey = new Map();
    for (const { startsAt, endsAt } of options)
      for (const entry of slotKeys([item.tutor, item.student], startsAt, endsAt))
        if (!existingKeys.has(entry.key) && !additionsByKey.has(entry.key))
          additionsByKey.set(entry.key, { ...entry, session: item._id });
    const additions = [...additionsByKey.values()];
    const additionKeys = additions.map((entry) => entry.key);
    let saved = false;
    try {
      if (additions.length)
        await PeerBridgeBookingSlot.insertMany(additions, { ordered: true, session: dbSession });
      const rescheduleRequest = {
        status: 'PENDING',
        options,
        proposedAt: new Date(),
        rejectedAt: null,
        rejectedReason: '',
      };
      const updated = await PeerBridgeSession.findOneAndUpdate(
        {
          _id: item._id,
          status: { $in: [STATUS.PENDING, STATUS.ACCEPTED] },
          'rescheduleRequest.status': { $ne: 'PENDING' },
        },
        { $set: { rescheduleRequest } },
        { new: true, runValidators: true, session: dbSession },
      );
      if (!updated)
        throw new AppError(409, 'This session changed. Refresh it and try again');
      saved = true;
      await notify(
        item.tutor,
        'TUTORING_SESSION_RESCHEDULED',
        'New suggested tutoring times',
        'The student suggested one or more new times. Choose one or decline them; the current time remains reserved until you decide.',
        dbSession,
        '/tutor-sessions',
      );
      return updated;
    } catch (error) {
      if (!saved && !dbSession && additionKeys.length)
        await PeerBridgeBookingSlot.deleteMany({
          session: item._id,
          key: { $in: additionKeys },
        }).catch(() => {});
      if (error?.code === 11000)
        throw new AppError(409, 'One of these times was just booked. Refresh and choose again');
      throw error;
    }
  };
  return withTransaction(propose, () => propose(null));
}

export async function acceptReschedule(tutorId, sessionId, startsAt) {
  await PeerBridgeTutorLock.init();
  const decide = async (dbSession) => {
    if (dbSession)
      await PeerBridgeTutorLock.findOneAndUpdate(
        { tutor: tutorId },
        { $inc: { version: 1 }, $setOnInsert: { tutor: tutorId } },
        { upsert: true, new: true, session: dbSession, setDefaultsOnInsert: true },
      );
    const item = await loadSessionFor(tutorId, sessionId, 'tutor', dbSession);
    const request = item.rescheduleRequest;
    if (request?.status !== 'PENDING')
      throw new AppError(409, 'There is no suggested time waiting for your decision');
    const selected = request.options.find(
      (option) => new Date(option.startsAt).getTime() === new Date(startsAt).getTime(),
    );
    if (!selected) throw new AppError(400, 'Choose one of the times suggested by the student');
    const slot = await assertValidBookingSlot(
      item.student,
      item.tutor,
      item.course,
      selected.startsAt,
      item.duration,
      item._id,
    );
    if (slot.startsAt <= new Date())
      throw new AppError(409, 'This suggested time has passed');
    await ensureUnderLimit(tutorId, dbSession, item.status === STATUS.ACCEPTED ? item._id : null);
    item.startsAt = slot.startsAt;
    item.endsAt = slot.endsAt;
    item.status = STATUS.ACCEPTED;
    item.rescheduleRequest = undefined;
    item.declineReason = '';
    await item.save({ session: dbSession });
    const keepKeys = slotKeys([item.tutor, item.student], slot.startsAt, slot.endsAt).map(
      (entry) => entry.key,
    );
    await PeerBridgeBookingSlot.deleteMany(
      { session: item._id, key: { $nin: keepKeys } },
      { session: dbSession },
    );
    await notify(
      item.student,
      'TUTORING_SESSION_RESCHEDULED',
      'Suggested tutoring time accepted',
      'Your tutor accepted one of the suggested times. Your session is now scheduled for that time.',
      dbSession,
    );
    return item;
  };
  return withTransaction(decide, () => withTutorLease(tutorId, () => decide(null)));
}

export async function rejectReschedule(tutorId, sessionId, reason) {
  await PeerBridgeTutorLock.init();
  const reject = async (dbSession) => {
    if (dbSession)
      await PeerBridgeTutorLock.findOneAndUpdate(
        { tutor: tutorId },
        { $inc: { version: 1 }, $setOnInsert: { tutor: tutorId } },
        { upsert: true, new: true, session: dbSession, setDefaultsOnInsert: true },
      );
    const item = await loadSessionFor(tutorId, sessionId, 'tutor', dbSession);
    if (item.rescheduleRequest?.status !== 'PENDING')
      throw new AppError(409, 'There is no suggested time waiting for your decision');
    const originalKeys = slotKeys([item.tutor, item.student], item.startsAt, item.endsAt).map(
      (entry) => entry.key,
    );
    item.rescheduleRequest.status = 'REJECTED';
    item.rescheduleRequest.rejectedAt = new Date();
    item.rescheduleRequest.rejectedReason = reason || '';
    await item.save({ session: dbSession });
    await PeerBridgeBookingSlot.deleteMany(
      { session: item._id, key: { $nin: originalKeys } },
      { session: dbSession },
    );
    await notify(
      item.student,
      'TUTORING_SESSION_RESCHEDULED',
      'Suggested tutoring times declined',
      `Your tutor declined the suggested times. Your original session remains scheduled${reason ? `: ${reason}` : '.'} You can keep the original time or cancel the session.`,
      dbSession,
    );
    return item;
  };
  return withTransaction(reject, () => withTutorLease(tutorId, () => reject(null)));
}

export async function keepOriginalSession(studentId, sessionId) {
  return withTransaction(async (dbSession) => {
    const item = await loadSessionFor(studentId, sessionId, 'student', dbSession);
    if (item.rescheduleRequest?.status !== 'REJECTED')
      throw new AppError(409, 'There is no declined time proposal to resolve');
    item.rescheduleRequest = undefined;
    await item.save({ session: dbSession });
    return item;
  });
}

export async function cancelStudentSession(studentId, sessionId, reason) {
  return withTransaction(async (dbSession) => {
    const item = await loadSessionFor(studentId, sessionId, 'student', dbSession);
    transitionSession(item, 'studentCancel');
    item.cancelReason = reason;
    await item.save({ session: dbSession });
    await PeerBridgeBookingSlot.deleteMany({ session: item._id }, { session: dbSession });
    await notify(
      item.tutor,
      'TUTORING_SESSION_CANCELLED',
      'Tutoring session cancelled',
      'The student cancelled a tutoring session.',
      dbSession,
      '/tutor-sessions',
    );
    return item;
  });
}

export async function acceptRequest(tutorId, sessionId) {
  await PeerBridgeTutorLock.init();
  const acceptInTransaction = async (dbSession) => {
    if (dbSession) {
      await PeerBridgeTutorLock.findOneAndUpdate(
        { tutor: tutorId },
        { $inc: { version: 1 }, $setOnInsert: { tutor: tutorId } },
        { upsert: true, new: true, session: dbSession, setDefaultsOnInsert: true },
      );
    }
    const item = await loadSessionFor(tutorId, sessionId, 'tutor', dbSession);
    if (['PENDING', 'REJECTED'].includes(item.rescheduleRequest?.status))
      throw new AppError(409, 'Resolve the student time proposal before accepting the original time');
    transitionSession(item, 'accept');
    if (item.startsAt <= new Date())
      throw new AppError(409, 'This request has expired because its start time has passed');
    const overlap = await PeerBridgeSession.exists({
      _id: { $ne: item._id },
      tutor: tutorId,
      status: STATUS.ACCEPTED,
      startsAt: { $lt: item.endsAt },
      endsAt: { $gt: item.startsAt },
    }).session(dbSession);
    if (overlap) throw new AppError(409, 'This request overlaps an accepted tutoring session');
    const eligibility = await eligibilityService.getMyEligibility(tutorId);
    const profile = await PeerBridgeTutorProfile.findOne({
      student: tutorId,
      isVolunteering: true,
    }).session(dbSession);
    if (!profile?.preferredCourses.some((course) => String(course) === String(item.course)))
      throw new AppError(409, 'You must still be volunteering for this course to accept');
    if (!eligibility.eligibleCourses.some((course) => String(course._id) === String(item.course)))
      throw new AppError(409, 'You are no longer eligible to teach this course');
    await ensureUnderLimit(tutorId, dbSession);
    await item.save({ session: dbSession });
    await notify(
      item.student,
      'TUTORING_REQUEST_ACCEPTED',
      'Tutoring request accepted',
      'Your tutor accepted the session request.',
      dbSession,
    );
    return item;
  };
  return withTransaction(acceptInTransaction, () =>
    withTutorLease(tutorId, () => acceptInTransaction(null)),
  );
}

export async function declineRequest(tutorId, sessionId, reason) {
  return withTransaction(async (dbSession) => {
    const item = await loadSessionFor(tutorId, sessionId, 'tutor', dbSession);
    if (['PENDING', 'REJECTED'].includes(item.rescheduleRequest?.status))
      throw new AppError(409, 'Resolve the student time proposal before declining this request');
    transitionSession(item, 'decline');
    item.declineReason = reason;
    await item.save({ session: dbSession });
    await PeerBridgeBookingSlot.deleteMany({ session: item._id }, { session: dbSession });
    await notify(
      item.student,
      'TUTORING_REQUEST_DECLINED',
      'Tutoring request declined',
      reason || 'Your tutor declined the session request.',
      dbSession,
    );
    return item;
  });
}

export async function cancelTutorSession(tutorId, sessionId, reason) {
  return withTransaction(async (dbSession) => {
    const item = await loadSessionFor(tutorId, sessionId, 'tutor', dbSession);
    transitionSession(item, 'tutorCancel');
    if (!reason?.trim())
      throw new AppError(400, 'Give a reason when cancelling a tutoring session');
    item.cancelReason = reason;
    await item.save({ session: dbSession });
    await PeerBridgeBookingSlot.deleteMany({ session: item._id }, { session: dbSession });
    await notify(
      item.student,
      'TUTORING_SESSION_CANCELLED',
      'Tutoring session cancelled',
      reason || 'The tutor cancelled a tutoring session.',
      dbSession,
    );
    return item;
  });
}

export async function completeSession(tutorId, sessionId) {
  return withTransaction(async (dbSession) => {
    const item = await loadSessionFor(tutorId, sessionId, 'tutor', dbSession);
    if (['PENDING', 'REJECTED'].includes(item.rescheduleRequest?.status))
      throw new AppError(409, 'Resolve the student time proposal before completing this session');
    transitionSession(item, 'complete');
    if (item.endsAt > new Date())
      throw new AppError(409, 'A session can be completed only after its end time');
    await item.save({ session: dbSession });
    await PeerBridgeBookingSlot.deleteMany({ session: item._id }, { session: dbSession });
    await notify(
      item.student,
      'TUTORING_SESSION_COMPLETED',
      'How was your tutoring session?',
      'Your session is complete. Please leave feedback for your tutor.',
      dbSession,
    );
    return item;
  });
}
