import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone.js';
import utc from 'dayjs/plugin/utc.js';
import { ROLES, STUDENT_TYPES } from '../constants/enums.js';
import { TIMEZONE } from '../constants/rules.js';
import { SCHEDULE_ACTIVITY_ACTIONS } from '../constants/scheduleActivity.js';
import { ScheduleActivity } from '../models/ScheduleActivity.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { paginate, searchFilter } from '../utils/query.js';

const STAFF_ROLES = [ROLES.ADVISOR, ROLES.COORDINATOR, ROLES.ADMIN];
dayjs.extend(utc);
dayjs.extend(timezone);
const ACTIVITY_FIELDS = [
  'studentId',
  'action',
  'scheduleVersion',
  'staffFullName',
  'staffEmail',
  'staffRole',
  'occurredAt',
  'reason',
].join(' ');

function startOfCairoDay(date) {
  return dayjs.tz(`${date} 00:00`, TIMEZONE).toDate();
}

// REQ-123: call inside the process/reopen transaction when one is available.
export async function recordScheduleActivity({
  studentId,
  action,
  scheduleVersion,
  actor,
  reason,
  session = null,
}) {
  if (!Object.values(SCHEDULE_ACTIVITY_ACTIONS).includes(action)) {
    throw new AppError(400, 'Schedule activity action is invalid');
  }
  if (!Number.isInteger(scheduleVersion) || scheduleVersion < 1) {
    throw new AppError(400, 'Schedule version must be a positive whole number');
  }
  if (!actor || !STAFF_ROLES.includes(actor.role)) {
    throw new AppError(403, 'Schedule activity must be recorded by staff');
  }
  if (action === SCHEDULE_ACTIVITY_ACTIONS.REOPENED && !reason?.trim()) {
    throw new AppError(400, 'A reopening reason is required');
  }

  const student = await User.findOne({ _id: studentId, role: ROLES.STUDENT }).select(
    'studentProfile.studentId studentProfile.studentType',
  );
  if (!student || student.studentProfile?.studentType !== STUDENT_TYPES.ADVISING) {
    throw new AppError(404, 'Advising student not found');
  }
  if (!actor._id || !actor.fullName || !actor.email) {
    throw new AppError(400, 'Staff identity details are required to record schedule activity');
  }

  const record = {
    student: student._id,
    studentId: student.studentProfile.studentId,
    action,
    scheduleVersion,
    staff: actor._id,
    staffFullName: actor.fullName,
    staffEmail: actor.email,
    staffRole: actor.role,
    reason: action === SCHEDULE_ACTIVITY_ACTIONS.REOPENED ? reason.trim() : null,
  };
  const options = session ? { session } : undefined;
  const [created] = await ScheduleActivity.create([record], options);
  return created;
}

async function studentUserId(studentId) {
  const isObjectId = /^[a-f\d]{24}$/i.test(studentId);
  const filter = isObjectId
    ? { _id: studentId, role: ROLES.STUDENT }
    : { 'studentProfile.studentId': studentId, role: ROLES.STUDENT };
  const student = await User.findOne(filter).select('_id studentProfile.studentType');
  if (!student || student.studentProfile?.studentType !== STUDENT_TYPES.ADVISING) {
    throw new AppError(404, 'Advising student not found');
  }
  return student._id;
}

// REQ-123–125: only persisted audit records are returned; search uses captured identity snapshots.
export async function listScheduleActivities(query) {
  const filter = {
    ...searchFilter(query.search, ['studentId', 'staffFullName', 'staffEmail']),
  };
  if (query.studentId) filter.student = await studentUserId(query.studentId);
  if (query.action) filter.action = query.action;
  if (query.fromDate || query.toDate) {
    filter.occurredAt = {};
    // REQ-124 dates are inclusive calendar days in the app's configured timezone.
    if (query.fromDate) filter.occurredAt.$gte = startOfCairoDay(query.fromDate);
    if (query.toDate) {
      const nextDate = dayjs
        .utc(`${query.toDate}T00:00:00.000Z`)
        .add(1, 'day')
        .format('YYYY-MM-DD');
      filter.occurredAt.$lt = startOfCairoDay(nextDate);
    }
  }

  return paginate(ScheduleActivity, filter, {
    query: { ...query, sort: query.sort ?? '-occurredAt' },
    sortable: ['occurredAt', 'action', 'studentId', 'staffFullName'],
    select: ACTIVITY_FIELDS,
  });
}
