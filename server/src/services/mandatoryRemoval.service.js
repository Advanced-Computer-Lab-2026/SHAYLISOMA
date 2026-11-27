import { publishNotificationEvent } from './notificationPublisher.service.js';
import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone.js';
import utc from 'dayjs/plugin/utc.js';
import { MandatoryRemovalRequest } from '../models/MandatoryRemovalRequest.js';
import { REQUEST_STATUSES, ROLES, SCHEDULE_SOURCES, STUDENT_TYPES } from '../constants/enums.js';
import { TIMEZONE } from '../constants/rules.js';
import { AppError, notFound } from '../utils/AppError.js';
import { mandatoryCourseResults } from './advisingSchedule.service.js';
import { User } from '../models/User.js';
import { Course } from '../models/Course.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { removeApprovedMandatoryCourseFromDraft } from './advisingScheduleActions.service.js';
import { escapeRegex, paginate, parsePagination } from '../utils/query.js';

dayjs.extend(utc);
dayjs.extend(timezone);

function startOfCairoDay(date) {
  return dayjs.tz(`${date} 00:00`, TIMEZONE).toDate();
}

// REQ-67: retain filter choices for any Advisor who submitted a request, including past members.
export async function listMandatoryRemovalRequestAdvisors() {
  const advisorIds = await MandatoryRemovalRequest.distinct('advisor');
  if (!advisorIds.length) return [];

  return User.find({ _id: { $in: advisorIds }, role: ROLES.ADVISOR })
    .select('_id fullName email')
    .sort({ fullName: 1, _id: 1 })
    .lean();
}

export function mandatoryCandidateForRequest(candidates, courseId) {
  const candidate = candidates.find((result) => String(result.course?._id) === String(courseId));
  if (!candidate) {
    throw new AppError(409, 'Choose a course that is currently mandatory for this student');
  }
  return candidate;
}

// REQ-65: expose only the fields a Coordinator needs to review the request list.
export async function listMandatoryRemovalRequests(query) {
  let filter = {};
  const search = query.search?.trim();

  if (search) {
    const expression = new RegExp(escapeRegex(search), 'i');
    const [users, courses] = await Promise.all([
      User.find({
        $or: [
          { role: ROLES.STUDENT, 'studentProfile.studentId': expression },
          { role: ROLES.ADVISOR, fullName: expression },
          { role: ROLES.ADVISOR, email: expression },
        ],
      })
        .select('_id role')
        .lean(),
      Course.find({ code: expression }).select('_id').lean(),
    ]);
    const studentIds = users.filter((user) => user.role === ROLES.STUDENT).map(({ _id }) => _id);
    const advisorIds = users.filter((user) => user.role === ROLES.ADVISOR).map(({ _id }) => _id);
    const courseIds = courses.map(({ _id }) => _id);

    if (!studentIds.length && !advisorIds.length && !courseIds.length) {
      const { page, limit } = parsePagination(query);
      return { data: [], meta: { page, limit, total: 0 } };
    }

    filter = {
      $or: [
        ...(studentIds.length ? [{ student: { $in: studentIds } }] : []),
        ...(courseIds.length ? [{ course: { $in: courseIds } }] : []),
        ...(advisorIds.length ? [{ advisor: { $in: advisorIds } }] : []),
      ],
    };
  }

  if (query.advisor) filter.advisor = query.advisor;
  if (query.status) filter.status = query.status;
  if (query.fromDate || query.toDate) {
    filter.submittedAt = {};
    if (query.fromDate) filter.submittedAt.$gte = startOfCairoDay(query.fromDate);
    if (query.toDate) {
      const nextDate = dayjs
        .utc(`${query.toDate}T00:00:00.000Z`)
        .add(1, 'day')
        .format('YYYY-MM-DD');
      filter.submittedAt.$lt = startOfCairoDay(nextDate);
    }
  }

  return paginate(MandatoryRemovalRequest, filter, {
    query: { ...query, sort: '-submittedAt' },
    sortable: ['submittedAt', 'status'],
    select: '_id student course advisor submittedAt status',
    populate: [
      { path: 'student', select: 'fullName studentProfile.studentId' },
      { path: 'course', select: 'code name' },
      { path: 'advisor', select: 'fullName email' },
    ],
  });
}

// REQ-68: expose only information relevant to Coordinator review.
export async function getMandatoryRemovalRequest(id) {
  const request = await MandatoryRemovalRequest.findById(id)
    .select('_id student course advisor reason submittedAt status responseNote decidedBy decidedAt')
    .populate([
      { path: 'student', select: 'fullName studentProfile.studentId' },
      { path: 'course', select: 'code name' },
      { path: 'advisor', select: 'fullName email' },
      { path: 'decidedBy', select: 'fullName email' },
    ])
    .lean();
  if (!request) throw notFound('Mandatory-course removal request');
  return request;
}

// REQ-69: persist a decision and apply approval effects in the same transaction.
export async function decideMandatoryRemovalRequest(id, coordinator, { decision, responseNote }) {
  const current = await MandatoryRemovalRequest.findById(id).select('_id status version').lean();
  if (!current) throw notFound('Mandatory-course removal request');
  if (current.status !== REQUEST_STATUSES.PENDING) {
    throw new AppError(409, 'This request has already been decided');
  }
  if (decision === REQUEST_STATUSES.APPROVED) {
    return StudentSchedule.db.transaction(async (session) => {
      const pending = await MandatoryRemovalRequest.findById(id)
        .select('_id student course status version')
        .session(session)
        .lean();
      if (!pending) throw notFound('Mandatory-course removal request');
      if (pending.status !== REQUEST_STATUSES.PENDING) {
        throw new AppError(409, 'This request has already been decided');
      }

      const decidedAt = new Date();
      const updated = await MandatoryRemovalRequest.findOneAndUpdate(
        { _id: pending._id, status: REQUEST_STATUSES.PENDING, version: pending.version },
        {
          $set: {
            status: REQUEST_STATUSES.APPROVED,
            responseNote: responseNote.trim(),
            decidedBy: coordinator._id,
            decidedAt,
          },
          $inc: { version: 1 },
        },
        { session, returnDocument: 'after', runValidators: true },
      )
        .select('_id status responseNote decidedBy decidedAt version')
        .lean();
      if (!updated) {
        throw new AppError(
          409,
          'This request was decided by someone else. Reload it before continuing',
        );
      }

      const drafts = await StudentSchedule.find({
        student: pending.student,
        source: SCHEDULE_SOURCES.ADVISING,
        processedAt: null,
        'items.course': pending.course,
      })
        .select('_id student source items version processedAt')
        .session(session)
        .lean();
      for (const draft of drafts) {
        await removeApprovedMandatoryCourseFromDraft(
          draft,
          pending.student,
          pending.course,
          session,
        );
      }
      return updated;
    });
  }

  const updated = await MandatoryRemovalRequest.findOneAndUpdate(
    { _id: current._id, status: REQUEST_STATUSES.PENDING, version: current.version },
    {
      $set: {
        status: REQUEST_STATUSES.REJECTED,
        responseNote: responseNote.trim(),
        decidedBy: coordinator._id,
        decidedAt: new Date(),
      },
      $inc: { version: 1 },
    },
    { returnDocument: 'after', runValidators: true },
  )
    .select('_id status responseNote decidedBy decidedAt version')
    .lean();

  if (!updated) {
    throw new AppError(
      409,
      'This request was decided by someone else. Reload it before continuing',
    );
  }
  return updated;
}

// REQ-64: REQ-53 allows an active advising-system Advisor to open any advising student.
export async function submitMandatoryRemovalRequest(advisor, { studentId, courseId, reason }) {
  if (advisor?.role !== ROLES.ADVISOR || !advisor.advisorProfile?.isInAdvisingSystem) {
    throw new AppError(403, 'Only Advisors in the advising system can submit these requests');
  }

  const student = await User.findOne({
    _id: studentId,
    role: ROLES.STUDENT,
    'studentProfile.studentType': STUDENT_TYPES.ADVISING,
  })
    .select('_id')
    .lean();
  if (!student) throw new AppError(404, 'Advising student not found');

  const candidates = await mandatoryCourseResults(student._id);
  const candidate = mandatoryCandidateForRequest(candidates, courseId);

  try {
    return await MandatoryRemovalRequest.db.transaction(async (session) => {
      const [request] = await MandatoryRemovalRequest.create(
        [
          {
            student: student._id,
            course: candidate.course._id,
            advisor: advisor._id,
            reason,
            status: REQUEST_STATUSES.PENDING,
          },
        ],
        { session },
      );
      // REQ-120
      await publishNotificationEvent(
        {
          type: 'MANDATORY_REMOVAL_SUBMITTED',
          studentId: String(student._id),
          resourceId: String(request._id),
          transitionId: 'submitted',
        },
        { session },
      );
      return request;
    });
  } catch (error) {
    if (error?.code === 11000) {
      throw new AppError(
        409,
        'A pending removal request already exists for this student and course',
      );
    }
    throw error;
  }
}
