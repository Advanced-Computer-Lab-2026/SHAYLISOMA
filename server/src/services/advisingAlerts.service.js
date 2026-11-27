import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';
import { User } from '../models/User.js';
import { AcademicTerm } from '../models/AcademicTerm.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { SCHEDULE_SOURCES } from '../constants/enums.js';
import { queueDelivery } from './notificationPublisher.service.js';

dayjs.extend(utc);
dayjs.extend(timezone);
const zone = 'Africa/Cairo';

export function reminderMilestone(deadline, now) {
  if (new Date(now) >= new Date(deadline)) return null;
  const date = dayjs(deadline).tz(zone).format('YYYY-MM-DD');
  // Date arithmetic is independent of DST; interpret 09:00 in Cairo after subtracting dates.
  for (const days of [1, 3]) {
    const dueDate = dayjs.utc(date).subtract(days, 'day').format('YYYY-MM-DD');
    if (dayjs(now).valueOf() >= dayjs.tz(`${dueDate} 09:00`, zone).valueOf()) return days;
  }
  return null;
}

export const openStudentFilter = {
  role: 'STUDENT',
  isActive: true,
  'studentProfile.studentType': 'ADVISING',
  'studentProfile.assignedAdvisor': { $ne: null },
  'studentProfile.workflowStatus': { $ne: 'PROCESSED' },
};

// REQ-121: count only active, assigned advising students with an unprocessed current-term schedule.
async function findOpenAdvisingStudents(termId, selectFields, advisorId = null) {
  const openSchedules = await StudentSchedule.find({
    term: termId,
    source: SCHEDULE_SOURCES.ADVISING,
    processedAt: null,
  }).select('student');
  if (!openSchedules.length) return [];
  const openStudentIds = openSchedules.map((schedule) => schedule.student);
  return User.find({
    ...openStudentFilter,
    _id: { $in: openStudentIds },
    ...(advisorId && { 'studentProfile.assignedAdvisor': advisorId }),
  }).select(selectFields);
}

export async function queueAdvisingAlerts(now = new Date()) {
  const term = await AcademicTerm.findOne({ isCurrent: true });
  if (!term) return;
  // REQ-118: the upstream academic-data process owns the counter; timers never increment it.
  const students = await User.find({
    role: 'STUDENT',
    isActive: true,
    'studentProfile.studentType': 'ADVISING',
    'studentProfile.academicStanding': 'PROBATION',
    'studentProfile.consecutiveProbationSemesters': 2,
  }).select('_id');
  for (const student of students) {
    await queueDelivery({
      eventKey: `PROBATION_WARNING:${term._id}`,
      recipient: student._id,
      channel: 'EMAIL',
      eventType: 'PROBATION_WARNING',
      payload: { termId: String(term._id) },
    });
  }
  // REQ-121: one summary per recipient, term, deadline revision and milestone.
  const milestone = reminderMilestone(term.advisingDeadline, now);
  if (!milestone) return;
  const open = await findOpenAdvisingStudents(term._id, 'studentProfile.assignedAdvisor');
  if (!open.length) return;
  const advisors = [
    ...new Set(open.map((student) => String(student.studentProfile.assignedAdvisor))),
  ];
  const recipients = await User.find({
    isActive: true,
    $or: [
      { role: 'COORDINATOR' },
      { role: 'ADVISOR', _id: { $in: advisors }, 'advisorProfile.isInAdvisingSystem': true },
    ],
  }).select('_id');
  for (const recipient of recipients) {
    await queueDelivery({
      eventKey: `ADVISING_DEADLINE:${term._id}:${term.advisingDeadline.toISOString()}:${milestone}`,
      recipient: recipient._id,
      channel: 'IN_APP',
      eventType: 'ADVISING_DEADLINE',
      payload: {
        termId: String(term._id),
        deadline: term.advisingDeadline.toISOString(),
        milestone,
      },
    });
  }
}

// The worker rechecks source data so stale queues cannot email or remind the wrong person.
export async function resolveAlert(delivery, recipient, now) {
  const term = await AcademicTerm.findOne({ _id: delivery.payload.termId, isCurrent: true });
  if (!term) return null;
  if (delivery.eventType === 'PROBATION_WARNING') {
    const profile = recipient.studentProfile;
    if (
      recipient.role !== 'STUDENT' ||
      profile?.studentType !== 'ADVISING' ||
      profile.academicStanding !== 'PROBATION' ||
      profile.consecutiveProbationSemesters !== 2
    )
      return null;
    return {
      to: recipient.email,
      subject: 'Academic probation warning — two consecutive semesters',
      text: `Dear ${recipient.fullName},\n\nYou have remained on academic probation for two consecutive semesters. If you do not leave probation in the following semester, you may be exposed to termination from the university. Please contact your Advisor to discuss your academic progress.\n\nAdvisa`,
    };
  }
  if (
    term.advisingDeadline.toISOString() !== delivery.payload.deadline ||
    reminderMilestone(term.advisingDeadline, now) !== delivery.payload.milestone
  )
    return null;
  if (!['ADVISOR', 'COORDINATOR'].includes(recipient.role)) return null;
  if (recipient.role === 'ADVISOR' && !recipient.advisorProfile?.isInAdvisingSystem) return null;
  const students = await findOpenAdvisingStudents(
    term._id,
    'fullName studentProfile.studentId studentProfile.assignedAdvisor',
    recipient.role === 'ADVISOR' ? recipient._id : null,
  );
  if (!students.length) return null;
  const names = students.map(
    (student) => `${student.fullName} (${student.studentProfile.studentId})`,
  );
  return {
    title: 'Advising deadline approaching',
    message: `${students.length} assigned advising schedule(s) remain open. Deadline: ${dayjs(term.advisingDeadline).tz(zone).format('D MMM YYYY, HH:mm')} (Cairo). ${names.join('; ')}.`,
    link: recipient.role === 'ADVISOR' ? '/advising-students' : '/students',
  };
}
