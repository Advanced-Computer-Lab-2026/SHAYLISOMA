import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';
import mongoose from 'mongoose';
import { RESULT_PERIODS, RESULT_STATUSES, ROLES, STUDENT_TYPES } from '../../constants/enums.js';
import { TIMEZONE } from '../../constants/rules.js';
import '../../models/AcademicTerm.js';
import { CourseResult } from '../../models/CourseResult.js';
import '../../models/Slot.js';
import { StudentSchedule } from '../../models/StudentSchedule.js';
import '../../models/Course.js';
import { User } from '../../models/User.js';
import { AppError } from '../../utils/AppError.js';
import { GRADE_POINTS } from './peerBridge.constants.js';
import { PeerBridgeTutorProfile } from './models/PeerBridgeTutorProfile.js';
import { PeerBridgeBookingSlot } from './models/PeerBridgeBookingSlot.js';
import { PeerBridgeAdvisorRecommendation } from './models/PeerBridgeAdvisorRecommendation.js';
import * as eligibilityService from './peerBridge.service.js';

dayjs.extend(utc);
dayjs.extend(timezone);

const FINAL = [RESULT_STATUSES.PASSED, RESULT_STATUSES.FAILED, RESULT_STATUSES.UNATTENDED];
// M4 session document contract: tutor/student ObjectIds, startsAt/endsAt Dates, and these blocking states.
const BUSY_STATUSES = ['PENDING', 'ACCEPTED'];
const DAY_CODES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const PERIOD_ORDER = Object.values(RESULT_PERIODS);

const sessionCollection = () => mongoose.connection.collection('peerbridgesessions');
// M5 feedback is recorded with { tutor, fromRole: 'STUDENT', rating }.
const feedbackCollection = () => mongoose.connection.collection('peerbridgefeedbacks');

function hasChallengingReason(results, thresholdPoints) {
  const attemptsByCourse = new Map();
  for (const result of results) {
    const id = String(result.course?._id ?? result.course);
    attemptsByCourse.set(id, [...(attemptsByCourse.get(id) ?? []), result]);
  }
  const reasons = new Map();
  for (const [id, attempts] of attemptsByCourse) {
    const flags = [];
    if (
      attempts.some((row) => row.status === RESULT_STATUSES.FAILED || GRADE_POINTS[row.grade] === 5)
    )
      flags.push('FAILED');
    if (attempts.length > 1) flags.push('REPEATED');
    const latest = [...attempts]
      .sort((a, b) => {
        const yearOrder = String(a.academicYear).localeCompare(String(b.academicYear));
        if (yearOrder) return yearOrder;
        const periodOrder = PERIOD_ORDER.indexOf(a.period) - PERIOD_ORDER.indexOf(b.period);
        return periodOrder || new Date(a.createdAt ?? 0) - new Date(b.createdAt ?? 0);
      })
      .at(-1);
    const points = GRADE_POINTS[latest?.grade];
    if (points !== undefined && points >= thresholdPoints) flags.push('LOW_GRADE');
    if (flags.length) reasons.set(id, { flags, latest });
  }
  return reasons;
}

export async function recommendCourses(studentId) {
  const [student, settings] = await Promise.all([
    User.findOne({
      _id: studentId,
      role: ROLES.STUDENT,
      'studentProfile.studentType': STUDENT_TYPES.ADVISING,
      isActive: true,
    }),
    eligibilityService.getSettings(),
  ]);
  if (!student) throw new AppError(404, 'Advising Student not found');
  const [results, profiles, eligibleStudents, advisorRecommendations] = await Promise.all([
    CourseResult.find({ student: studentId, status: { $in: FINAL } })
      .populate({ path: 'course', select: 'code name' })
      .lean(),
    PeerBridgeTutorProfile.find({ isVolunteering: true }).select('student preferredCourses').lean(),
    eligibilityService.listEligibleStudents(),
    student.studentProfile?.assignedAdvisor
      ? PeerBridgeAdvisorRecommendation.find({
          student: studentId,
          advisor: student.studentProfile.assignedAdvisor,
        })
          .populate({ path: 'course', select: 'code name' })
          .populate({ path: 'suggestedTutor', select: 'fullName studentProfile.studentId' })
          .lean()
      : [],
  ]);
  const eligibleByStudent = new Map(
    eligibleStudents.map((entry) => [
      String(entry.student._id),
      new Set(entry.eligibleCourses.map((course) => String(course._id))),
    ]),
  );
  const teachable = new Map();
  for (const profile of profiles) {
    const eligibleCourses = eligibleByStudent.get(String(profile.student)) ?? new Set();
    for (const courseId of profile.preferredCourses) {
      if (!eligibleCourses.has(String(courseId))) continue;
      const tutors = teachable.get(String(courseId)) ?? new Set();
      tutors.add(String(profile.student));
      teachable.set(String(courseId), tutors);
    }
  }
  const threshold = GRADE_POINTS[settings?.challengingCourseGrade ?? 'C'];
  const reasons = hasChallengingReason(results, threshold);
  const courseMap = new Map();
  for (const result of results) {
    const course = result.course;
    if (!course || !reasons.has(String(course._id)) || !teachable.has(String(course._id))) continue;
    const record = courseMap.get(String(course._id)) ?? {
      _id: course._id,
      code: course.code,
      name: course.name,
      reasons: reasons.get(String(course._id)).flags,
      tutorCount: teachable.get(String(course._id)).size,
    };
    courseMap.set(String(course._id), record);
  }
  for (const recommendation of advisorRecommendations) {
    const course = recommendation.course;
    if (!course || !teachable.has(String(course._id))) continue;
    const id = String(course._id);
    const record = courseMap.get(id) ?? {
      _id: course._id,
      code: course.code,
      name: course.name,
      reasons: [],
      tutorCount: teachable.get(id).size,
    };
    if (!record.reasons.includes('ADVISOR')) record.reasons.push('ADVISOR');
    record.advisorNote = recommendation.note;
    record.suggestedTutor = recommendation.suggestedTutor;
    courseMap.set(id, record);
  }
  return [...courseMap.values()].sort((a, b) => a.code.localeCompare(b.code));
}

function minuteOf(time) {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
}

async function academicBlocks(studentId, startDate, endDate) {
  const schedules = await StudentSchedule.find({ student: studentId })
    .populate({ path: 'term', select: 'startDate endDate' })
    .populate({ path: 'items.slots', select: 'meetings' })
    .lean();
  const blocks = [];
  for (const schedule of schedules) {
    const term = schedule.term;
    if (!term || new Date(term.endDate) < startDate || new Date(term.startDate) > endDate) continue;
    for (const item of schedule.items ?? []) {
      for (const slot of item.slots ?? []) {
        for (const meeting of slot.meetings ?? [])
          blocks.push({
            day: meeting.day,
            start: minuteOf(meeting.startTime),
            end: minuteOf(meeting.endTime),
            startDate: term.startDate,
            endDate: term.endDate,
          });
      }
    }
  }
  return blocks;
}

async function bookedIntervals(userIds, startDate, endDate, excludeSessionId) {
  const filter = {
    $or: [{ tutor: { $in: userIds } }, { student: { $in: userIds } }],
    status: { $in: BUSY_STATUSES },
    startsAt: { $lt: endDate },
    endsAt: { $gt: startDate },
  };
  if (excludeSessionId) filter._id = { $ne: excludeSessionId };
  const collection = sessionCollection();
  const found = await collection.find(filter).toArray();
  return found;
}

function slotOverlapsAcademic(blocks, startsAt, endsAt) {
  const date = dayjs(startsAt).tz(TIMEZONE);
  const day = DAY_CODES[date.day()];
  const start = date.hour() * 60 + date.minute();
  const endDate = dayjs(endsAt).tz(TIMEZONE);
  const end = endDate.hour() * 60 + endDate.minute();
  return blocks.some(
    (block) =>
      block.day === day &&
      startsAt < new Date(block.endDate) &&
      endsAt > new Date(block.startDate) &&
      start < block.end &&
      end > block.start,
  );
}

function overlapsBooked(slots, booked) {
  return slots.filter(
    (slot) =>
      !booked.some((session) => slot.startsAt < session.endsAt && slot.endsAt > session.startsAt),
  );
}

async function getTutorSlots(profile, studentId, duration, from, to, excludeSessionId) {
  const tutorId = profile.student;
  const [tutorBlocks, studentBlocks, booked] = await Promise.all([
    academicBlocks(tutorId, from, to),
    academicBlocks(studentId, from, to),
    bookedIntervals([tutorId, studentId], from, to, excludeSessionId),
  ]);
  const slots = [];
  const firstDay = dayjs(from).tz(TIMEZONE).startOf('day');
  const endDay = dayjs(to).tz(TIMEZONE).startOf('day');
  for (let day = firstDay; !day.isAfter(endDay); day = day.add(1, 'day')) {
    const dayCode = DAY_CODES[day.day()];
    for (const window of profile.availability.filter((entry) => entry.day === dayCode)) {
      const start = minuteOf(window.startTime);
      if (window.duration) {
        if (window.duration !== duration) continue;
        const endMinute = start + duration;
        if (endMinute > 24 * 60) continue;
        const startTime = `${String(Math.floor(start / 60)).padStart(2, '0')}:${String(start % 60).padStart(2, '0')}`;
        const endTime = `${String(Math.floor(endMinute / 60)).padStart(2, '0')}:${String(endMinute % 60).padStart(2, '0')}`;
        const startsAt = dayjs.tz(`${day.format('YYYY-MM-DD')} ${startTime}`, TIMEZONE).toDate();
        const endsAt = dayjs.tz(`${day.format('YYYY-MM-DD')} ${endTime}`, TIMEZONE).toDate();
        if (startsAt <= new Date()) continue;
        if (
          slotOverlapsAcademic(tutorBlocks, startsAt, endsAt) ||
          slotOverlapsAcademic(studentBlocks, startsAt, endsAt)
        ) continue;
        slots.push({ startsAt, endsAt });
        continue;
      }
      const end = minuteOf(window.endTime);
      for (let minute = start; minute + duration <= end; minute += 30) {
        const startTime = `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
        const endMinute = minute + duration;
        const endTime = `${String(Math.floor(endMinute / 60)).padStart(2, '0')}:${String(endMinute % 60).padStart(2, '0')}`;
        const startsAt = dayjs.tz(`${day.format('YYYY-MM-DD')} ${startTime}`, TIMEZONE).toDate();
        const endsAt = dayjs.tz(`${day.format('YYYY-MM-DD')} ${endTime}`, TIMEZONE).toDate();
        if (startsAt <= new Date()) continue;
        if (
          slotOverlapsAcademic(tutorBlocks, startsAt, endsAt) ||
          slotOverlapsAcademic(studentBlocks, startsAt, endsAt)
        )
          continue;
        slots.push({ startsAt, endsAt });
      }
    }
  }
  const nonOverlapping = overlapsBooked(slots, booked);
  const reservationKeys = nonOverlapping.flatMap((slot) =>
    [tutorId, studentId].flatMap((owner) => {
      const keys = [];
      for (let time = slot.startsAt.getTime(); time < slot.endsAt.getTime(); time += 30 * 60_000)
        keys.push(`${owner}:${time}`);
      return keys;
    }),
  );
  const held = reservationKeys.length
    ? await PeerBridgeBookingSlot.find({
        key: { $in: reservationKeys },
        ...(excludeSessionId ? { session: { $ne: excludeSessionId } } : {}),
      })
        .select('key')
        .lean()
    : [];
  const heldKeys = new Set(held.map((entry) => entry.key));
  return nonOverlapping
    .filter((slot) => {
      for (const owner of [tutorId, studentId])
        for (let time = slot.startsAt.getTime(); time < slot.endsAt.getTime(); time += 30 * 60_000)
          if (heldKeys.has(`${owner}:${time}`)) return false;
      return true;
    })
    .map((slot) => ({
    startsAt: slot.startsAt,
    endsAt: slot.endsAt,
    }));
}

export async function assertValidBookingSlot(
  studentId,
  tutorId,
  courseId,
  startsAt,
  duration,
  excludeSessionId,
) {
  const starts = new Date(startsAt);
  if (!Number.isFinite(starts.getTime()) || starts <= new Date())
    throw new AppError(400, 'Choose a future tutoring slot');
  if (![30, 60, 90].includes(Number(duration)))
    throw new AppError(400, 'Duration must be 30, 60, or 90 minutes');
  const recommendations = await recommendCourses(studentId);
  if (!recommendations.some((course) => String(course._id) === String(courseId)))
    throw new AppError(400, 'This course is not currently recommended for you');
  const profile = await PeerBridgeTutorProfile.findOne({
    student: tutorId,
    isVolunteering: true,
    preferredCourses: courseId,
  }).lean();
  if (!profile) throw new AppError(409, 'This tutor is no longer volunteering for the course');
  const eligibility = await eligibilityService.getMyEligibility(tutorId);
  if (!eligibility.eligibleCourses.some((course) => String(course._id) === String(courseId)))
    throw new AppError(409, 'This tutor is no longer eligible to teach the course');
  const end = new Date(starts.getTime() + Number(duration) * 60_000);
  const now = dayjs().tz(TIMEZONE);
  const horizon = now.add(14, 'day').endOf('day').toDate();
  if (end > horizon) throw new AppError(400, 'Choose a slot within the next 14 days');
  const slots = await getTutorSlots(
    profile,
    studentId,
    Number(duration),
    starts,
    end,
    excludeSessionId,
  );
  if (
    !slots.some(
      (slot) =>
        slot.startsAt.getTime() === starts.getTime() && slot.endsAt.getTime() === end.getTime(),
    )
  )
    throw new AppError(409, 'This slot is no longer available');
  return { startsAt: starts, endsAt: end };
}

export async function findTutorRescheduleSlots(
  studentId,
  tutorId,
  courseId,
  duration,
  excludeSessionId,
) {
  const recommendations = await recommendCourses(studentId);
  if (!recommendations.some((course) => String(course._id) === String(courseId)))
    throw new AppError(400, 'This course is not currently recommended for you');
  const profile = await PeerBridgeTutorProfile.findOne({
    student: tutorId,
    isVolunteering: true,
    preferredCourses: courseId,
  }).lean();
  if (!profile) throw new AppError(409, 'This tutor is no longer volunteering for the course');
  const eligibility = await eligibilityService.getMyEligibility(tutorId);
  if (!eligibility.eligibleCourses.some((course) => String(course._id) === String(courseId)))
    throw new AppError(409, 'This tutor is no longer eligible to teach the course');
  const now = dayjs().tz(TIMEZONE);
  const from = now.toDate();
  const to = now.add(14, 'day').endOf('day').toDate();
  const availableSlots = await getTutorSlots(profile, studentId, Number(duration), from, to, excludeSessionId);
  return { availableSlots, windowEnd: to };
}

async function tutorStats(tutorId) {
  const booked = await sessionCollection().find({ tutor: tutorId }).toArray();
  const active = booked.filter(
    (session) => session.status === 'ACCEPTED' && new Date(session.startsAt) > new Date(),
  ).length;
  const completed = booked.filter((session) => session.status === 'COMPLETED').length;
  const feedback = await feedbackCollection()
    .find({ tutor: tutorId, fromRole: 'STUDENT', rating: { $type: 'number' } })
    .toArray();
  const averageRating = feedback.length
    ? feedback.reduce((sum, entry) => sum + entry.rating, 0) / feedback.length
    : 3;
  return { active, completed, averageRating, ratingCount: feedback.length };
}

export async function findTutorMatches(studentId, courseId, duration) {
  const recommendations = await recommendCourses(studentId);
  const course = recommendations.find((entry) => String(entry._id) === String(courseId));
  if (!course) throw new AppError(404, 'This course is not currently recommended for you');
  const [settings, profiles] = await Promise.all([
    eligibilityService.getSettings(),
    PeerBridgeTutorProfile.find({ isVolunteering: true, preferredCourses: courseId })
      .populate({ path: 'student', select: 'fullName studentProfile.studentId' })
      .lean(),
  ]);
  const now = dayjs().tz(TIMEZONE);
  const from = now.toDate();
  const to = now.add(14, 'day').endOf('day').toDate();
  const maxSessions = settings?.maxConcurrentActiveSessions ?? 3;
  const matches = [];
  for (const profile of profiles) {
    if (!profile.student) continue;
    const eligibility = await eligibilityService.getMyEligibility(profile.student._id);
    if (!eligibility.eligibleCourses.some((entry) => String(entry._id) === String(courseId)))
      continue;
    const [availableSlots, stats] = await Promise.all([
      getTutorSlots(profile, studentId, duration, from, to),
      tutorStats(profile.student._id),
    ]);
    if (stats.active >= maxSessions || !availableSlots.length) continue;
    const breakdown = {
      courseCompatibility: 40,
      availabilityOverlap: 30,
      performance: Math.round((stats.averageRating / 5) * 20 * 100) / 100,
      workload: Math.round((1 - stats.active / maxSessions) * 10 * 100) / 100,
    };
    matches.push({
      tutor: profile.student,
      score:
        Math.round(Object.values(breakdown).reduce((sum, value) => sum + value, 0) * 100) / 100,
      breakdown,
      averageRating: stats.averageRating,
      ratingCount: stats.ratingCount,
      activeSessions: stats.active,
      completedSessions: stats.completed,
      volunteeredAt: profile.volunteeredAt,
      availableSlots,
    });
  }
  matches.sort(
    (a, b) =>
      b.score - a.score ||
      b.completedSessions - a.completedSessions ||
      new Date(a.volunteeredAt) - new Date(b.volunteeredAt),
  );
  return { course, duration, matches, windowEnd: to };
}
