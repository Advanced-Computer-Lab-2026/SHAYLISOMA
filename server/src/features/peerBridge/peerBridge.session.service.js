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
import { assertValidBookingSlot } from './peerBridge.recommendation.service.js';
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

async function rescheduleStandaloneSession(studentId, sessionId, input) {
  const item = await PeerBridgeSession.findOne({ _id: sessionId, student: studentId });
  if (!item) throw new AppError(404, 'Tutoring session not found');
  if (![STATUS.PENDING, STATUS.ACCEPTED].includes(item.status))
    throw new AppError(409, `A ${item.status.toLowerCase()} session cannot be rescheduled`);
  const { startsAt, endsAt } = await assertValidBookingSlot(
    studentId,
    item.tutor,
    item.course,
    input.startsAt,
    input.duration,
    item._id,
  );
  await ensureUnderLimit(item.tutor, null, item._id);
  const existing = await PeerBridgeBookingSlot.find({ session: item._id }).lean();
  const existingKeys = new Set(existing.map((entry) => entry.key));
  const desired = slotKeys([item.tutor, item.student], startsAt, endsAt).map((entry) => ({
    ...entry,
    session: item._id,
  }));
  const desiredKeys = desired.map((entry) => entry.key);
  const additions = desired.filter((entry) => !existingKeys.has(entry.key));
  const additionKeys = additions.map((entry) => entry.key);
  let saved = false;
  try {
    if (additions.length) await PeerBridgeBookingSlot.insertMany(additions, { ordered: true });
    item.startsAt = startsAt;
    item.endsAt = endsAt;
    item.duration = input.duration;
    transitionSession(item, 'reschedule');
    item.declineReason = '';
    await item.save();
    saved = true;
    await PeerBridgeBookingSlot.deleteMany({
      session: item._id,
      key: { $nin: desiredKeys },
    });
    await notify(
      item.tutor,
      'TUTORING_SESSION_RESCHEDULED',
      'Tutoring session rescheduled',
      'The student selected a new time. Please review the request.',
      null,
      '/tutor-sessions',
    );
    return item;
  } catch (error) {
    if (!saved && additionKeys.length)
      await PeerBridgeBookingSlot.deleteMany({
        session: item._id,
        key: { $in: additionKeys },
      }).catch(() => {});
    if (error?.code === 11000)
      throw new AppError(409, 'This time was just booked. Choose another available slot');
    throw error;
  }
}

export async function rescheduleSession(studentId, sessionId, input) {
  await PeerBridgeBookingSlot.init();
  const current = await PeerBridgeSession.findOne({ _id: sessionId, student: studentId });
  if (!current) throw new AppError(404, 'Tutoring session not found');
  if (![STATUS.PENDING, STATUS.ACCEPTED].includes(current.status))
    throw new AppError(409, `A ${current.status.toLowerCase()} session cannot be rescheduled`);
  const rescheduleInTransaction = async (dbSession) => {
    const sessionDoc = await loadSessionFor(studentId, sessionId, 'student', dbSession);
    if (![STATUS.PENDING, STATUS.ACCEPTED].includes(sessionDoc.status))
      throw new AppError(409, `A ${sessionDoc.status.toLowerCase()} session cannot be rescheduled`);
    const { startsAt, endsAt } = await assertValidBookingSlot(
      studentId,
      sessionDoc.tutor,
      sessionDoc.course,
      input.startsAt,
      input.duration,
      sessionDoc._id,
    );
    await ensureUnderLimit(sessionDoc.tutor, dbSession, sessionDoc._id);
    await PeerBridgeBookingSlot.deleteMany({ session: sessionDoc._id }, { session: dbSession });
    sessionDoc.startsAt = startsAt;
    sessionDoc.endsAt = endsAt;
    sessionDoc.duration = input.duration;
    transitionSession(sessionDoc, 'reschedule');
    sessionDoc.declineReason = '';
    await sessionDoc.save({ session: dbSession });
    await reserve(sessionDoc, dbSession);
    await notify(
      sessionDoc.tutor,
      'TUTORING_SESSION_RESCHEDULED',
      'Tutoring session rescheduled',
      'The student selected a new time. Please review the request.',
      dbSession,
      '/tutor-sessions',
    );
    return sessionDoc;
  };
  return withTransaction(rescheduleInTransaction, () =>
    rescheduleStandaloneSession(studentId, sessionId, input),
  );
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
