import mongoose from 'mongoose';
import { ROLES, STUDENT_TYPES } from '../../constants/enums.js';
import { AppError } from '../../utils/AppError.js';
import { User } from '../../models/User.js';
import { PeerBridgeSession, PEER_BRIDGE_SESSION_STATUSES } from './models/PeerBridgeSession.js';

const STATUSES = Object.values(PEER_BRIDGE_SESSION_STATUSES);

function pipeline(match) {
  return [
    { $match: match },
    {
      $lookup: {
        from: 'peerbridgefeedbacks',
        let: { sessionId: '$_id' },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [{ $eq: ['$session', '$$sessionId'] }, { $eq: ['$fromRole', 'STUDENT'] }],
              },
            },
          },
          { $project: { rating: 1, _id: 0 } },
        ],
        as: 'studentFeedback',
      },
    },
    { $unwind: { path: '$studentFeedback', preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: 'academicterms',
        let: { sessionStart: '$startsAt' },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $lte: ['$startDate', '$$sessionStart'] },
                  { $gte: ['$endDate', '$$sessionStart'] },
                ],
              },
            },
          },
          { $project: { season: 1, academicYear: 1, _id: 1 } },
          { $limit: 1 },
        ],
        as: 'academicPeriod',
      },
    },
    { $unwind: { path: '$academicPeriod', preserveNullAndEmptyArrays: true } },
  ];
}

function groupPipeline(match, group, sort) {
  return [...pipeline(match), { $group: group }, ...(sort ? [{ $sort: sort }] : [])];
}

export async function getTutoringReport(filters = {}, tutorScope = null) {
  const match = {};
  if (filters.from || filters.to) {
    match.startsAt = {};
    if (filters.from) match.startsAt.$gte = filters.from;
    if (filters.to) {
      const inclusiveEnd = new Date(filters.to);
      inclusiveEnd.setUTCHours(23, 59, 59, 999);
      match.startsAt.$lte = inclusiveEnd;
    }
  }
  if (filters.courseId) match.course = new mongoose.Types.ObjectId(filters.courseId);
  if (filters.tutorId) match.tutor = new mongoose.Types.ObjectId(filters.tutorId);
  if (tutorScope) match.tutor = tutorScope;

  const [summaryRows, statusRows, courseRows, periodRows, tutorRows, availableUsers] =
    await Promise.all([
      PeerBridgeSession.aggregate(
        groupPipeline(match, {
          _id: null,
          requests: { $sum: 1 },
          accepted: {
            $sum: { $cond: [{ $in: ['$status', ['ACCEPTED', 'COMPLETED']] }, 1, 0] },
          },
          completed: { $sum: { $cond: [{ $eq: ['$status', 'COMPLETED'] }, 1, 0] } },
          cancelled: { $sum: { $cond: [{ $eq: ['$status', 'CANCELLED'] }, 1, 0] } },
          averageRating: { $avg: '$studentFeedback.rating' },
        }),
      ),
      PeerBridgeSession.aggregate(
        groupPipeline(match, { _id: '$status', count: { $sum: 1 } }, { _id: 1 }),
      ),
      PeerBridgeSession.aggregate(
        groupPipeline(
          match,
          {
            _id: '$course',
            requests: { $sum: 1 },
            accepted: {
              $sum: { $cond: [{ $in: ['$status', ['ACCEPTED', 'COMPLETED']] }, 1, 0] },
            },
            completed: { $sum: { $cond: [{ $eq: ['$status', 'COMPLETED'] }, 1, 0] } },
            cancelled: { $sum: { $cond: [{ $eq: ['$status', 'CANCELLED'] }, 1, 0] } },
          },
          { requests: -1, _id: 1 },
        ).concat([
          {
            $lookup: {
              from: 'courses',
              localField: '_id',
              foreignField: '_id',
              as: 'course',
            },
          },
          { $unwind: { path: '$course', preserveNullAndEmptyArrays: true } },
          {
            $project: {
              course: { _id: '$course._id', code: '$course.code', name: '$course.name' },
              requests: 1,
              accepted: 1,
              completed: 1,
              cancelled: 1,
            },
          },
        ]),
      ),
      PeerBridgeSession.aggregate(
        groupPipeline(
          match,
          {
            _id: '$academicPeriod._id',
            season: { $first: '$academicPeriod.season' },
            academicYear: { $first: '$academicPeriod.academicYear' },
            requests: { $sum: 1 },
            accepted: {
              $sum: { $cond: [{ $in: ['$status', ['ACCEPTED', 'COMPLETED']] }, 1, 0] },
            },
            completed: { $sum: { $cond: [{ $eq: ['$status', 'COMPLETED'] }, 1, 0] } },
            cancelled: { $sum: { $cond: [{ $eq: ['$status', 'CANCELLED'] }, 1, 0] } },
          },
          { academicYear: 1, season: 1 },
        ),
      ),
      PeerBridgeSession.aggregate(
        groupPipeline(
          match,
          {
            _id: '$tutor',
            sessionsCompleted: { $sum: { $cond: [{ $eq: ['$status', 'COMPLETED'] }, 1, 0] } },
            hoursTutored: {
              $sum: {
                $cond: [{ $eq: ['$status', 'COMPLETED'] }, { $divide: ['$duration', 60] }, 0],
              },
            },
            averageRating: { $avg: '$studentFeedback.rating' },
            students: {
              $addToSet: { $cond: [{ $eq: ['$status', 'COMPLETED'] }, '$student', null] },
            },
          },
          { sessionsCompleted: -1, _id: 1 },
        ).concat([
          { $set: { studentsHelped: { $size: { $setDifference: ['$students', [null]] } } } },
          {
            $lookup: {
              from: 'users',
              localField: '_id',
              foreignField: '_id',
              pipeline: [{ $project: { fullName: 1, email: 1 } }],
              as: 'tutor',
            },
          },
          { $unwind: { path: '$tutor', preserveNullAndEmptyArrays: true } },
          {
            $project: {
              tutor: 1,
              sessionsCompleted: 1,
              hoursTutored: 1,
              averageRating: 1,
              studentsHelped: 1,
            },
          },
        ]),
      ),
      User.find({
        role: ROLES.STUDENT,
        isActive: true,
        'studentProfile.studentType': STUDENT_TYPES.NORMAL,
      })
        .select('fullName email')
        .sort({ fullName: 1 })
        .lean(),
    ]);

  const summary = summaryRows[0] ?? {
    requests: 0,
    accepted: 0,
    completed: 0,
    cancelled: 0,
    averageRating: null,
  };
  const byStatus = Object.fromEntries(statusRows.map(({ _id, count }) => [_id, count]));
  const contributions = tutorRows
    .filter((row) => row.tutor)
    .map((row) => ({
      ...row,
      averageRating: row.averageRating ?? null,
      hoursTutored: Math.round(row.hoursTutored * 100) / 100,
    }));
  const availableTutors = availableUsers.map((tutor) => ({
    _id: tutor._id,
    fullName: tutor.fullName,
    email: tutor.email,
  }));

  return {
    filters: {
      from: filters.from ?? null,
      to: filters.to ?? null,
      courseId: filters.courseId ?? null,
      tutorId: filters.tutorId ?? tutorScope ?? null,
    },
    summary: {
      requests: summary.requests,
      accepted: summary.accepted,
      completed: summary.completed,
      cancelled: summary.cancelled,
      acceptanceRate: summary.requests ? (summary.accepted / summary.requests) * 100 : 0,
      completionRate: summary.requests ? (summary.completed / summary.requests) * 100 : 0,
      cancellationRate: summary.requests ? (summary.cancelled / summary.requests) * 100 : 0,
      averageRating: summary.averageRating ?? null,
    },
    byStatus: STATUSES.map((status) => ({ status, count: byStatus[status] ?? 0 })),
    byCourse: courseRows,
    byAcademicPeriod: periodRows.map((row) => ({
      ...row,
      period: row._id ? `${row.season} ${row.academicYear}` : 'Outside academic terms',
    })),
    tutorContributions: contributions,
    tutors: tutorScope ? [] : availableTutors,
  };
}

export async function getMyTutoringContributions(tutorId) {
  if (!tutorId) throw new AppError(403, 'Tutor access is required');
  const report = await getTutoringReport({}, tutorId);
  return (
    report.tutorContributions[0] ?? {
      tutor: { _id: tutorId },
      sessionsCompleted: 0,
      hoursTutored: 0,
      averageRating: null,
      studentsHelped: 0,
    }
  );
}
