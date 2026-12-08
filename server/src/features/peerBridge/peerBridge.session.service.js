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
import { transitionSession } from './peerBridge.session.domain.js';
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

async function withTransaction(work) {
  try {
    return await PeerBridgeSession.db.transaction(work);
  } catch (error) {
    if (
      error?.code === 11000 ||
      error?.code === 112 ||
      error?.hasErrorLabel?.('TransientTransactionError')
    )
      throw new AppError(409, 'This time was just booked. Choose another available slot');
    throw error;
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
  return PeerBridgeSession.find({ student: studentId })
    .populate({ path: 'tutor', select: 'fullName studentProfile.studentId' })
    .populate({ path: 'course', select: 'code name' })
    .sort({ startsAt: -1 })
    .lean();
}

export async function listTutorSessions(tutorId) {
  return PeerBridgeSession.find({ tutor: tutorId })
    .populate({ path: 'student', select: 'fullName studentProfile.studentId' })
    .populate({ path: 'course', select: 'code name' })
    .sort({ startsAt: 1 })
    .lean();
}

export async function createSession(studentId, input) {
  return withTransaction(async (dbSession) => {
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
  });
}

export async function rescheduleSession(studentId, sessionId, input) {
  const current = await PeerBridgeSession.findOne({ _id: sessionId, student: studentId });
  if (!current) throw new AppError(404, 'Tutoring session not found');
  if (![STATUS.PENDING, STATUS.ACCEPTED].includes(current.status))
    throw new AppError(409, `A ${current.status.toLowerCase()} session cannot be rescheduled`);
  return withTransaction(async (dbSession) => {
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
  return withTransaction(async (dbSession) => {
    await PeerBridgeTutorLock.findOneAndUpdate(
      { tutor: tutorId },
      { $inc: { version: 1 }, $setOnInsert: { tutor: tutorId } },
      { upsert: true, new: true, session: dbSession, setDefaultsOnInsert: true },
    );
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
  });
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
