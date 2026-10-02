import { ROLES } from '../constants/enums.js';
import { User } from '../models/User.js';
import { paginate } from '../utils/query.js';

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
  return paginate(
    User,
    { role: ROLES.STUDENT },
    {
      query,
      select: STUDENT_DIRECTORY_FIELDS,
      populate: { path: 'studentProfile.assignedAdvisor', select: 'fullName email -_id' },
    },
  );
}
