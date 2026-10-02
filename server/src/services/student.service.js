import { ROLES } from '../constants/enums.js';
import { User } from '../models/User.js';
import { paginate, searchFilter } from '../utils/query.js';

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

export async function listStudents(query) {
  const filter = {
    role: ROLES.STUDENT,
    ...searchFilter(query.search, ['studentProfile.studentId', 'fullName', 'email']),
  };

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
