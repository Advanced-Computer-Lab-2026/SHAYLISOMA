import { ROLES } from '../constants/enums.js';
import { requestTypeFor, WORK_ITEM_TYPES } from '../constants/workflowDashboard.js';
import { User } from '../models/User.js';
import { paginate, searchFilter } from '../utils/query.js';

const STUDENT_FIELDS = [
  'fullName',
  'email',
  'studentProfile.studentId',
  'studentProfile.studentType',
  'studentProfile.assignedAdvisor',
  'studentProfile.workflowStatus',
  'studentProfile.blockingStep',
  'studentProfile.workflowUpdatedAt',
].join(' ');

// REQ-122: workflow values remain sourced from User; no dashboard action writes statuses.
export async function getWorkflowDashboard(query) {
  const filter = {
    role: ROLES.STUDENT,
    ...searchFilter(query.search, ['studentProfile.studentId', 'fullName', 'email']),
  };
  if (query.studentType) filter['studentProfile.studentType'] = query.studentType;
  if (query.advisor) filter['studentProfile.assignedAdvisor'] = query.advisor;
  if (query.requestType) {
    const requestedType = WORK_ITEM_TYPES[query.requestType];
    filter['studentProfile.studentType'] = filter['studentProfile.studentType']
      ? filter['studentProfile.studentType']
      : { $in: requestedType.studentTypes };
    filter['studentProfile.workflowStatus'] = { $in: requestedType.statuses };
  }

  const result = await paginate(User, filter, {
    query: { ...query, sort: query.sort ?? 'fullName' },
    sortable: ['fullName', 'studentProfile.studentId', 'studentProfile.workflowUpdatedAt'],
    select: STUDENT_FIELDS,
    populate: { path: 'studentProfile.assignedAdvisor', select: 'fullName email' },
  });

  return {
    ...result,
    data: result.data.map((student) => {
      const profile = student.studentProfile;
      const [requestType, requestTypeInfo] = requestTypeFor(
        profile.studentType,
        profile.workflowStatus,
      );
      return {
        _id: student._id,
        fullName: student.fullName,
        email: student.email,
        studentId: profile.studentId,
        studentType: profile.studentType,
        assignedAdvisor: profile.assignedAdvisor,
        workflowStatus: profile.workflowStatus,
        blockingStep: profile.blockingStep,
        workflowUpdatedAt: profile.workflowUpdatedAt,
        requestType,
        requestTypeLabel: requestTypeInfo.label,
      };
    }),
  };
}
