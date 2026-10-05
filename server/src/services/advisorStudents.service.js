// Owner: Person 9 (Advisor's student list) - Reqs 50-53.
import { ROLES, STUDENT_TYPES } from '../constants/enums.js';
import { User } from '../models/User.js';
import { paginate } from '../utils/query.js';

const LIST_FIELDS = [
  'fullName',
  'email',
  'studentProfile.studentId',
  'studentProfile.studentType',
  'studentProfile.major',
  'studentProfile.currentSemester',
  'studentProfile.advisingReason',
  'studentProfile.assignedAdvisor',
  'studentProfile.workflowStatus',
  'studentProfile.blockingStep',
  'studentProfile.workflowUpdatedAt',
].join(' ');

// REQ-50: any Advisor sees ALL advising students, including other advisors' students.
export async function listAdvisingStudents(query) {
  const filter = {
    role: ROLES.STUDENT,
    'studentProfile.studentType': STUDENT_TYPES.ADVISING,
  };

  return paginate(User, filter, {
    // newest workflow update first, unless the caller asks for another order
    query: { ...query, sort: query.sort ?? '-studentProfile.workflowUpdatedAt' },
    sortable: ['studentProfile.workflowUpdatedAt', 'fullName'],
    select: LIST_FIELDS,
    populate: { path: 'studentProfile.assignedAdvisor', select: 'fullName email' },
  });
}