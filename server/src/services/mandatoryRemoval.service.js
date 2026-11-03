import { MandatoryRemovalRequest } from '../models/MandatoryRemovalRequest.js';
import { REQUEST_STATUSES, ROLES, STUDENT_TYPES } from '../constants/enums.js';
import { AppError } from '../utils/AppError.js';
import { mandatoryCourseResults } from './advisingSchedule.service.js';
import { User } from '../models/User.js';
import { paginate } from '../utils/query.js';

export function mandatoryCandidateForRequest(candidates, courseId) {
  const candidate = candidates.find((result) => String(result.course?._id) === String(courseId));
  if (!candidate) {
    throw new AppError(409, 'Choose a course that is currently mandatory for this student');
  }
  return candidate;
}

// REQ-65: expose only the fields a Coordinator needs to review the request list.
export async function listMandatoryRemovalRequests(query) {
  return paginate(
    MandatoryRemovalRequest,
    {},
    {
      query: { ...query, sort: '-submittedAt' },
      sortable: ['submittedAt', 'status'],
      select: '_id student course advisor submittedAt status',
      populate: [
        { path: 'student', select: 'fullName studentProfile.studentId' },
        { path: 'course', select: 'code name' },
        { path: 'advisor', select: 'fullName email' },
      ],
    },
  );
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
    const request = await MandatoryRemovalRequest.create({
      student: student._id,
      course: candidate.course._id,
      advisor: advisor._id,
      reason,
      status: REQUEST_STATUSES.PENDING,
    });
    return request;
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
