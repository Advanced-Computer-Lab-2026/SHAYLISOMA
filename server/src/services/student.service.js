import { ROLES } from '../constants/enums.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { escapeRegex, paginate, searchFilter } from '../utils/query.js';

const STUDENT_DIRECTORY_FIELDS = [
  'fullName',
  'email',
  'studentProfile.studentId',
  'studentProfile.studentType',
  'studentProfile.major',
  'studentProfile.currentSemester',
  'studentProfile.assignedAdvisor',
  'studentProfile.workflowStatus',
  'studentProfile.blockingStep',
  'studentProfile.workflowUpdatedAt',
].join(' ');

const STUDENT_DETAILS_FIELDS = [
  'fullName',
  'email',
  'studentProfile.studentId',
  'studentProfile.studentType',
  'studentProfile.major',
  'studentProfile.currentSemester',
  'studentProfile.academicStanding',
  'studentProfile.assignedAdvisor',
  'studentProfile.workflowStatus',
  'studentProfile.blockingStep',
  'studentProfile.workflowUpdatedAt',
  'studentProfile.advisorHistory',
  'isActive',
].join(' ');

export async function getStudent(id) {
  const student = await User.findOne({ _id: id, role: ROLES.STUDENT })
    .select(STUDENT_DETAILS_FIELDS)
    .populate({ path: 'studentProfile.assignedAdvisor', select: 'fullName email -_id' })
    // REQ-14: reassignment keeps the advisor history, so show it with the details
    .populate({ path: 'studentProfile.advisorHistory.advisor', select: 'fullName email' });

  if (!student) throw new AppError(404, 'Student not found');
  return student;
}

export async function listAdvisors() {
  const assignedAdvisorIds = await User.distinct('studentProfile.assignedAdvisor', {
    role: ROLES.STUDENT,
    'studentProfile.assignedAdvisor': { $ne: null },
  });

  return User.find({ _id: { $in: assignedAdvisorIds }, role: ROLES.ADVISOR })
    .select('_id fullName email')
    .sort({ fullName: 1 });
}

export async function listStudents(query) {
  const filter = {
    role: ROLES.STUDENT,
    ...searchFilter(query.search, ['studentProfile.studentId', 'fullName', 'email']),
  };

  if (query.studentType) filter['studentProfile.studentType'] = query.studentType;
  if (query.assignedAdvisor) filter['studentProfile.assignedAdvisor'] = query.assignedAdvisor;
  if (query.major) filter['studentProfile.major'] = query.major;
  if (query.currentSemester) filter['studentProfile.currentSemester'] = query.currentSemester;
  if (query.academicStanding) {
    filter['studentProfile.academicStanding'] = query.academicStanding;
  }
  if (query.workflowStatus) filter['studentProfile.workflowStatus'] = query.workflowStatus;
  // REQ-8: blocking steps are short phrases, so match any part of one, ignoring case
  if (query.blockingStep) {
    filter['studentProfile.blockingStep'] = new RegExp(escapeRegex(query.blockingStep), 'i');
  }
  if (query.accountStatus) filter.isActive = query.accountStatus === 'ACTIVE';

  return paginate(
    User,
    filter,
    {
      query,
      select: STUDENT_DIRECTORY_FIELDS,
      populate: { path: 'studentProfile.assignedAdvisor', select: 'fullName email -_id' },
    },
  );
}
