// Owner: Person 9 (Advisor's student list) - Reqs 50-53.
import { ROLES, STUDENT_TYPES } from '../constants/enums.js';
import { PENDING_REQUEST_TYPES } from '../constants/advisorStudents.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { paginate, searchFilter } from '../utils/query.js';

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

// REQ-50/51/52: any Advisor sees and searches ALL advising students, including other
// advisors' students. Search and every filter are optional and combine with AND.
export async function listAdvisingStudents(query) {
  const filter = {
    role: ROLES.STUDENT,
    'studentProfile.studentType': STUDENT_TYPES.ADVISING,
    // REQ-51: student ID, full name or GUC email
    ...searchFilter(query.search, ['studentProfile.studentId', 'fullName', 'email']),
  };

  // REQ-52
  if (query.advisor) filter['studentProfile.assignedAdvisor'] = query.advisor;
  if (query.major) filter['studentProfile.major'] = query.major;
  if (query.advisingReason) filter['studentProfile.advisingReason'] = query.advisingReason;

  // Schedule status and pending-request type both read workflowStatus; when both are set,
  // only statuses allowed by BOTH match.
  const statusSets = [];
  if (query.scheduleStatus) statusSets.push([query.scheduleStatus]);
  if (query.pendingRequestType) statusSets.push(PENDING_REQUEST_TYPES[query.pendingRequestType]);
  if (statusSets.length) {
    const allowed = statusSets.reduce((acc, set) => acc.filter((status) => set.includes(status)));
    filter['studentProfile.workflowStatus'] = { $in: allowed };
  }

  return paginate(User, filter, {
    // newest workflow update first, unless the caller asks for another order
    query: { ...query, sort: query.sort ?? '-studentProfile.workflowUpdatedAt' },
    sortable: ['studentProfile.workflowUpdatedAt', 'fullName'],
    select: LIST_FIELDS,
    populate: { path: 'studentProfile.assignedAdvisor', select: 'fullName email' },
  });
}

// Options for the Advisor filter. `isMe` lets the page show "My assigned students".
// Only active advisors in the advising system (REQ-11/12): removed ones can't hold students.
export async function listAdvisorOptions(currentUserId) {
  const advisors = await User.find({
    role: ROLES.ADVISOR,
    isActive: true,
    'advisorProfile.isInAdvisingSystem': true,
  })
    .select('fullName')
    .sort({ fullName: 1 });

  return advisors.map((advisor) => ({
    _id: advisor._id,
    fullName: advisor.fullName,
    isMe: advisor._id.equals(currentUserId),
  }));
}

const DETAILS_FIELDS = [
  'fullName',
  'email',
  'isActive',
  'studentProfile.studentId',
  'studentProfile.studentType',
  'studentProfile.major',
  'studentProfile.currentSemester',
  'studentProfile.academicStanding',
  'studentProfile.advisingReason',
  'studentProfile.assignedAdvisor',
  'studentProfile.workflowStatus',
  'studentProfile.blockingStep',
  'studentProfile.workflowUpdatedAt',
].join(' ');

// REQ-53: any Advisor may open any advising student, including other advisors' students.
export async function getAdvisingStudent(id) {
  const student = await User.findOne({
    _id: id,
    role: ROLES.STUDENT,
    'studentProfile.studentType': STUDENT_TYPES.ADVISING,
  })
    .select(DETAILS_FIELDS)
    .populate({ path: 'studentProfile.assignedAdvisor', select: 'fullName email' });

  if (!student) throw new AppError(404, 'Student not found');
  return student;
}