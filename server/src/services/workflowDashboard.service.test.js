import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ADVISING_WORKFLOW_STATUSES,
  NORMAL_WORKFLOW_STATUSES,
  ROLES,
  STUDENT_TYPES,
} from '../constants/enums.js';
import { User } from '../models/User.js';
import { AcademicTerm } from '../models/AcademicTerm.js';
import { getWorkflowDashboard } from './workflowDashboard.service.js';

test.beforeEach((t) => {
  t.mock.method(AcademicTerm, 'find', () => ({ lean: async () => [] }));
});

const query = (result) => {
  const q = {
    sort: () => q,
    skip: () => q,
    limit: () => q,
    populate: () => q,
    select: () => q,
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
  };
  return q;
};

test('REQ-122 returns stored workflow fields and groups them by derived work type', async (t) => {
  const students = [
    {
      _id: 'student-1',
      fullName: 'Noor Student',
      email: 'noor@student.guc.edu.eg',
      studentProfile: {
        studentId: '64-10001',
        studentType: STUDENT_TYPES.NORMAL,
        assignedAdvisor: null,
        workflowStatus: NORMAL_WORKFLOW_STATUSES.SWAP_REQUEST_OPEN,
        blockingStep: 'Swap response',
        workflowUpdatedAt: new Date('2026-10-01T10:00:00Z'),
      },
    },
    {
      _id: 'student-2',
      fullName: 'Omar Student',
      email: 'omar@student.guc.edu.eg',
      studentProfile: {
        studentId: '64-10002',
        studentType: STUDENT_TYPES.ADVISING,
        assignedAdvisor: { _id: 'advisor-1', fullName: 'Advisor One', email: 'advisor@guc.edu.eg' },
        workflowStatus: ADVISING_WORKFLOW_STATUSES.PENDING_APPROVAL,
        blockingStep: 'Coordinator approval',
        workflowUpdatedAt: new Date('2026-10-02T10:00:00Z'),
      },
    },
  ];
  let filter;
  t.mock.method(User, 'find', (nextFilter) => {
    filter = nextFilter;
    return query(students);
  });
  t.mock.method(User, 'countDocuments', async () => students.length);

  const result = await getWorkflowDashboard({});

  assert.equal(filter.role, ROLES.STUDENT);
  assert.deepEqual(
    result.data.map((student) => student.studentId),
    ['64-10001', '64-10002'],
  );
  assert.equal(result.data[0].requestType, 'OPEN_GROUP_SWAP');
  assert.equal(result.data[0].workflowStatus, NORMAL_WORKFLOW_STATUSES.SWAP_REQUEST_OPEN);
  assert.equal(result.data[0].blockingStep, 'Swap response');
  assert.deepEqual(result.data[0].awaitingActions, [
    { type: 'Group swap', waitingOn: { role: ROLES.STUDENT, label: 'Matching student' } },
  ]);
  assert.equal(result.data[1].requestType, 'APPROVAL');
  assert.equal(result.data[1].assignedAdvisor.fullName, 'Advisor One');
  assert.deepEqual(result.data[1].awaitingActions, [
    { type: 'Schedule approval', waitingOn: { role: ROLES.COORDINATOR } },
  ]);
});

test('REQ-122 derives advising change request action from the student and assigned Advisor', async (t) => {
  const student = {
    _id: 'student-change-request',
    fullName: 'Mariam Student',
    studentProfile: {
      studentId: '64-10003',
      studentType: STUDENT_TYPES.ADVISING,
      assignedAdvisor: {
        _id: 'advisor-1',
        fullName: 'Advisor One',
        email: 'advisor@guc.edu.eg',
      },
      workflowStatus: ADVISING_WORKFLOW_STATUSES.CHANGE_REQUEST_PENDING,
      blockingStep: 'Change request',
      workflowUpdatedAt: new Date('2026-10-03T10:00:00Z'),
    },
  };
  t.mock.method(User, 'find', () => query([student]));
  t.mock.method(User, 'countDocuments', async () => 1);

  const result = await getWorkflowDashboard({});

  assert.deepEqual(result.data[0].awaitingActions, [
    {
      type: 'Advising change request',
      waitingOn: { role: ROLES.ADVISOR, userId: 'advisor-1', fullName: 'Advisor One' },
    },
  ]);
});

test('REQ-122 completed normal group swaps have no awaiting action', async (t) => {
  const student = {
    _id: 'student-completed-swap',
    fullName: 'Noor Student',
    studentProfile: {
      studentId: '64-10004',
      studentType: STUDENT_TYPES.NORMAL,
      assignedAdvisor: null,
      workflowStatus: NORMAL_WORKFLOW_STATUSES.SWAP_COMPLETED,
      blockingStep: null,
      workflowUpdatedAt: new Date('2026-10-04T10:00:00Z'),
    },
  };
  t.mock.method(User, 'find', () => query([student]));
  t.mock.method(User, 'countDocuments', async () => 1);

  const result = await getWorkflowDashboard({});

  assert.deepEqual(result.data[0].awaitingActions, []);
});

test('REQ-122 filters by persisted request workflow type and advisor', async (t) => {
  t.mock.method(User, 'find', (filter) => {
    assert.deepEqual(filter['studentProfile.workflowStatus'], {
      $in: [ADVISING_WORKFLOW_STATUSES.CHANGE_REQUEST_PENDING],
    });
    assert.equal(filter['studentProfile.assignedAdvisor'], 'advisor-1');
    return query([]);
  });
  t.mock.method(User, 'countDocuments', async () => 0);

  const result = await getWorkflowDashboard({
    requestType: 'CHANGE_REQUEST',
    advisor: 'advisor-1',
  });
  assert.deepEqual(result.data, []);
});
