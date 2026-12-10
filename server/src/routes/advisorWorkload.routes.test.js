import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import express from 'express';

process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:1/advisor-workload-test';
process.env.JWT_SECRET = 'isolated-advisor-workload-test-secret';

const { default: router } = await import('./advisorWorkload.routes.js');
const { signToken } = await import('../utils/token.js');
const { AdvisorWorkforceConfiguration } =
  await import('../models/AdvisorWorkforceConfiguration.js');
const { AdvisorCaseDelegation } = await import('../models/AdvisorCaseDelegation.js');
const { AdvisorAllocationFence } = await import('../models/AdvisorAllocationFence.js');
const { AcademicTerm } = await import('../models/AcademicTerm.js');
const { GraduationDelegationConsent } = await import('../models/GraduationDelegationConsent.js');
const { GraduationPlan } = await import('../models/GraduationPlan.js');
const { SlotChangeRequest } = await import('../models/SlotChangeRequest.js');
const { StudentSchedule } = await import('../models/StudentSchedule.js');
const { User } = await import('../models/User.js');
const { calculateAdvisorWorkload, previewAdvisorAllocation } =
  await import('../services/advisorWorkload.service.js');

const term = { _id: 'term', advisingDeadline: '2099-12-31' };
const advisor = (_id, options = {}) => ({
  _id,
  fullName: _id,
  isActive: options.isActive ?? true,
  advisorProfile: { isInAdvisingSystem: options.member ?? true },
});
const student = (_id, workflowStatus, assignedAdvisor = 'a') => ({
  _id,
  fullName: _id,
  isActive: true,
  studentProfile: { studentType: 'ADVISING', workflowStatus, assignedAdvisor },
});
const schedule = (student, changes = {}) => ({
  _id: student + '-schedule',
  student,
  term: term._id,
  source: 'ADVISING',
  items: [{ slots: ['slot'] }],
  ...changes,
});
const request = (student, changes = {}) => ({
  student,
  schedule: student + '-schedule',
  originalSlot: 'slot',
  term: term._id,
  status: 'PENDING',
  ...changes,
});
const plan = (_id, student, changes = {}) => ({
  _id,
  student,
  advisor: 'b',
  status: 'DRAFT',
  ...changes,
});

function fixture() {
  return {
    term,
    advisors: [
      advisor('a'),
      advisor('b'),
      advisor('c', { isActive: false }),
      advisor('d', { member: false }),
      advisor('Evaluation Demo Advisor'),
    ],
    students: [
      student('draft', 'DRAFT'),
      student('review', 'READY_FOR_STUDENT_REVIEW'),
      student('student', 'READY_FOR_STUDENT_REVIEW'),
      student('payment', 'AWAITING_PAYMENT_CHOICE'),
      student('coordinator', 'PENDING_APPROVAL'),
      student('done', 'PROCESSED'),
      student('new', 'NOT_STARTED', null),
      student('reopened', 'REOPENED', 'd'),
      student('locked', 'DRAFT'),
      student('edit', 'CHANGE_REQUEST_PENDING'),
      { ...student('inactive', 'DRAFT'), isActive: false },
    ],
    schedules: [
      schedule('draft'),
      schedule('review'),
      schedule('locked', { processedAt: '2026-01-01' }),
    ],
    requests: [
      request('review'),
      request('review', { _id: 'duplicate' }),
      request('review', { term: 'old' }),
      request('review', { originalSlot: 'stale' }),
      request('student', { status: 'APPROVED' }),
      request('payment'),
      request('inactive'),
    ],
    plans: [
      plan('plan1', 'draft'),
      plan('plan2', 'draft'),
      plan('plan3', 'review', { status: 'SUBMITTED' }),
    ],
  };
}

test('weights, deduplicates, preserves plan ownership and excludes blocked schedules', () => {
  const input = fixture();
  const result = calculateAdvisorWorkload(input);
  const counts = Object.fromEntries(result.advisors.map((row) => [row._id, row]));
  assert.equal(result.department.assignedStudentCount, 9);
  assert.equal(result.department.actionableCaseCount, 6);
  assert.equal(result.department.weightedWorkload, 20);
  assert.deepEqual(result.department.breakdown, {
    SLOT_CHANGE: { cases: 1, points: 2 },
    SCHEDULE_PREPARATION: { cases: 4, points: 12 },
    GRADUATION_DRAFT: { cases: 1, points: 6 },
  });
  assert.equal(result.unallocated.weightedWorkload, 6);
  assert.equal(counts.a.assignedStudentCount, 8);
  assert.equal(counts.a.weightedWorkload, 8);
  assert.equal(counts.b.weightedWorkload, 6);
  assert.equal(counts.c.eligible, false);
  assert.equal(counts.d.eligible, false);
  assert.equal(counts['Evaluation Demo Advisor'].loadStatus, 'Underutilized');
  assert.deepEqual(
    result.cases.map((entry) => entry._id),
    calculateAdvisorWorkload({
      ...input,
      requests: input.requests.reverse(),
      plans: input.plans.reverse(),
    }).cases.map((entry) => entry._id),
  );
  const afterDeadline = calculateAdvisorWorkload({
    ...input,
    term: { ...term, advisingDeadline: '2000-01-01' },
  });
  assert.equal(afterDeadline.department.breakdown.SCHEDULE_PREPARATION.cases, 0);
  const lateRequest = afterDeadline.cases.find((entry) => entry.kind === 'SLOT_CHANGE');
  const latePreview = previewAdvisorAllocation(afterDeadline, lateRequest._id);
  assert.ok(
    latePreview.recommendedAdvisorId,
    'Intake expiry does not invalidate an existing decision',
  );
  assert.equal(calculateAdvisorWorkload({ ...input, term: null }).department.weightedWorkload, 0);
});

test('ranks deterministically, respects capacity, and moves points only in the preview', () => {
  const input = fixture();
  const workload = calculateAdvisorWorkload(input);
  const entry = workload.cases.find((entry) => entry.kind === 'SLOT_CHANGE');
  const baseline = structuredClone(workload);
  const preview = previewAdvisorAllocation(workload, entry._id);
  assert.equal(preview.recommendedAdvisorId, 'Evaluation Demo Advisor');
  assert.deepEqual(
    preview.advisors
      .filter(({ _id }) => ['a', 'b'].includes(_id))
      .map(({ before, after }) => [before, after]),
    [
      [8, 6],
      [6, 6],
    ],
  );
  assert.deepEqual(workload, baseline);

  const overloaded = calculateAdvisorWorkload({
    ...input,
    students: [
      ...input.students,
      ...Array.from({ length: 5 }, (_, i) => student('extra' + i, 'DRAFT')),
    ],
  });
  assert.equal(overloaded.advisors.find(({ _id }) => _id === 'a').loadStatus, 'Overloaded');
  const fallback = previewAdvisorAllocation(overloaded, entry._id);
  assert.equal(fallback.recommendedAdvisorId, 'Evaluation Demo Advisor');
  assert.match(fallback.advisors.find(({ _id }) => _id === 'a').reasons[0], /capacity/);
  assert.match(fallback.advisors.find(({ _id }) => _id === 'c').reasons[0], /inactive/);
  assert.match(fallback.advisors.find(({ _id }) => _id === 'd').reasons[0], /outside/);
  const empty = previewAdvisorAllocation(
    { ...workload, advisors: workload.advisors.filter(({ eligible }) => !eligible) },
    entry._id,
  );
  assert.equal(empty.recommendedAdvisorId, null);
  assert.ok(empty.advisors.every(({ before, after }) => before === after));

  const atCapacity = {
    ...workload,
    advisors: workload.advisors.map((row) =>
      row._id === 'a' ? { ...row, weightedWorkload: 14 } : row,
    ),
  };
  assert.equal(
    previewAdvisorAllocation(atCapacity, entry._id).recommendedAdvisorId,
    'Evaluation Demo Advisor',
  );
});

test('protects both GET routes and repeated previews perform only reads', async (t) => {
  const fixtureData = fixture();
  const before = structuredClone(fixtureData);
  t.mock.method(GraduationDelegationConsent, 'find', () => ({ lean: async () => [] }));
  t.mock.method(AdvisorCaseDelegation, 'find', () => ({
    select: () => ({ lean: async () => [] }),
  }));
  const records = new Map([
    [AcademicTerm, ['findOne', fixtureData.term]],
    [User, ['find', fixtureData]],
    [GraduationPlan, ['find', fixtureData.plans]],
    [StudentSchedule, ['find', fixtureData.schedules]],
    [SlotChangeRequest, ['find', fixtureData.requests]],
  ]);
  const reads = [];
  t.mock.method(AdvisorWorkforceConfiguration, 'find', () => ({
    lean: async () => [{ _id: 'a', capacity: 7, availability: 'FULL', leaves: [], revision: 2 }],
  }));
  t.mock.method(AdvisorWorkforceConfiguration, 'findOneAndUpdate', () =>
    assert.fail('Preview attempted a configuration write'),
  );
  for (const [model, [method, rows]] of records) {
    t.mock.method(model, method, (filter) => {
      reads.push(model.modelName);
      const value =
        model === User ? (filter.role === 'ADVISOR' ? rows.advisors : rows.students) : rows;
      return { select: () => ({ lean: async () => structuredClone(value) }) };
    });
    for (const method of [
      'insertOne',
      'insertMany',
      'updateOne',
      'updateMany',
      'findOneAndUpdate',
      'findOneAndDelete',
      'deleteOne',
      'deleteMany',
      'bulkWrite',
      'replaceOne',
    ]) {
      t.mock.method(model.collection, method, () =>
        assert.fail('Database write attempted: ' + method),
      );
    }
  }
  const accounts = Object.fromEntries(
    ['COORDINATOR', 'ADVISOR', 'ADMIN', 'STUDENT'].map((role) => [
      role,
      { _id: role, role, isActive: true },
    ]),
  );
  t.mock.method(User, 'findById', async (id) => accounts[id]);
  const app = express();
  app.use('/api/advisor-workload', router);
  app.use((error, _req, res, _next) =>
    res.status(error.status ?? 500).json({ message: error.message }),
  );
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port + '/api/advisor-workload';
  const get = (path, role) =>
    fetch(base + path, {
      headers: role ? { Authorization: 'Bearer ' + signToken(accounts[role]) } : {},
    });
  for (const path of ['', '/allocation-preview', '/optimization-preview']) {
    assert.equal((await get(path)).status, 401);
    for (const role of ['ADVISOR', 'ADMIN', 'STUDENT'])
      assert.equal((await get(path, role)).status, 403);
  }
  assert.deepEqual(reads, []);
  assert.equal((await get('/allocation-preview?caseId=bad', 'COORDINATOR')).status, 400);
  const overviewResponse = await get('', 'COORDINATOR');
  assert.equal(overviewResponse.status, 200);
  assert.equal(overviewResponse.headers.get('cache-control'), 'no-store');
  const overview = (await overviewResponse.json()).data;
  const entry = overview.cases.find((entry) => entry.kind === 'GRADUATION_DRAFT');
  assert.equal(entry.label, 'Private graduation draft');
  assert.deepEqual(Object.keys(entry).sort(), ['_id', 'kind', 'label', 'number', 'points']);
  const path = '/allocation-preview?caseId=' + entry._id;
  const first = await get(path, 'COORDINATOR');
  assert.equal(first.status, 200);
  const preview = (await first.json()).data;
  assert.equal(preview.recommendedAdvisorId, null);
  assert.deepEqual(preview.advisors, []);
  const optimization = await get('/optimization-preview', 'COORDINATOR');
  assert.equal(optimization.status, 200);
  assert.equal(optimization.headers.get('cache-control'), 'no-store');
  const plan = (await optimization.json()).data;
  assert.equal(plan.simulation, true);
  assert.equal(plan.summary.currentWorkload, 20);
  const schedules = plan.recommendations.filter((entry) => entry.kind === 'SCHEDULE_PREPARATION');
  assert.equal(schedules.length, 3);
  assert.equal(plan.recommendations.length, schedules.length);
  assert.ok(schedules.some((entry) => entry.expected.sourceConfigurationRevision === 2));
  assert.ok(schedules.every((entry) => entry.recipientAfter - entry.recipientBefore === 3));
  assert.deepEqual((await (await get('/optimization-preview', 'COORDINATOR')).json()).data, plan);
  assert.deepEqual((await (await get(path, 'COORDINATOR')).json()).data, preview);
  assert.deepEqual((await (await get('', 'COORDINATOR')).json()).data, overview);
  assert.equal(
    (await get('/allocation-preview?caseId=' + 'f'.repeat(64), 'COORDINATOR')).status,
    404,
  );
  assert.deepEqual(fixtureData, before);
});

test('individual capacity, limited availability, and Cairo leave affect ranking without removing cases', () => {
  const input = fixture();
  const configurations = new Map([
    [
      'a',
      {
        capacity: 21,
        availability: 'LIMITED',
        leaves: [{ startDate: '2026-12-07', endDate: '2026-12-07', reason: 'Private' }],
      },
    ],
    [
      'b',
      { capacity: 50, availability: 'FULL', specializations: ['SCHEDULE_PREPARATION'], leaves: [] },
    ],
  ]);
  const rowsAt = (instant) =>
    calculateAdvisorWorkload({
      ...input,
      configurations,
      now: new Date(instant),
    });
  const before = rowsAt('2026-12-06T21:59:59Z');
  const active = rowsAt('2026-12-06T22:00:00Z');
  const expired = rowsAt('2026-12-07T22:00:00Z');
  const get = (data, id) => data.advisors.find((row) => row._id === id);
  assert.equal(get(before, 'a').effectiveCapacity, 10);
  assert.equal(get(before, 'a').loadStatus, 'Near capacity');
  assert.equal(get(active, 'a').isOnLeave, true);
  assert.equal(get(active, 'a').eligible, false);
  assert.equal(get(active, 'a').effectiveCapacity, 0);
  assert.equal(get(active, 'a').weightedWorkload, 8);
  assert.equal(get(active, 'a').loadStatus, 'Coverage Required');
  assert.equal(get(expired, 'a').eligible, true);
  assert.equal(get(expired, 'a').effectiveCapacity, 10);
  assert.equal(get(before, 'Evaluation Demo Advisor').maximumCapacity, 20);
  assert.equal(get(before, 'Evaluation Demo Advisor').configuredCapacity, null);
  assert.equal(before.department.weightedWorkload, active.department.weightedWorkload);
  const newCase = active.cases.find((entry) => entry.label === 'new');
  const preview = previewAdvisorAllocation(active, newCase._id);
  assert.equal(preview.recommendedAdvisorId, 'b');
  assert.match(
    preview.advisors.find((row) => row._id === 'b').reasons.join(' '),
    /matching specialization/,
  );
  assert.match(
    preview.advisors.find((row) => row._id === 'a').reasons.join(' '),
    /scheduled leave/,
  );
  assert.equal(JSON.stringify(active).includes('Private"'), false);
  const draft = before.cases.find((entry) => entry.kind === 'GRADUATION_DRAFT');
  assert.equal(previewAdvisorAllocation(before, draft._id).case.currentAdvisorName, null);
});

test('configuration persists, protects ownership, and validates capacity and leave', async (t) => {
  const advisorId = 'a'.repeat(24);
  const otherId = 'b'.repeat(24);
  const inactiveId = 'c'.repeat(24);
  const records = fixture();
  records.advisors = [
    advisor(advisorId),
    advisor(otherId),
    advisor(inactiveId, { isActive: false }),
  ];
  for (const row of records.students) {
    if (row.studentProfile.assignedAdvisor === 'a') row.studentProfile.assignedAdvisor = advisorId;
  }
  const snapshots = structuredClone(records);
  const accounts = {
    COORDINATOR: { _id: 'd'.repeat(24), isActive: true, role: 'COORDINATOR' },
    ADVISOR: { _id: advisorId, isActive: true, role: 'ADVISOR' },
    STUDENT: { _id: 'e'.repeat(24), isActive: true, role: 'STUDENT' },
  };
  const query = (value) => {
    const result = {
      select: () => result,
      session: () => result,
      lean: () => result,
      then: (resolve) => resolve(structuredClone(value)),
    };
    return result;
  };
  t.mock.method(User, 'findById', async (id) =>
    Object.values(accounts).find((row) => row._id === id),
  );
  t.mock.method(User, 'findOne', (filter) =>
    query(
      records.advisors.find(
        (row) => row._id === filter._id && row.isActive && row.advisorProfile.isInAdvisingSystem,
      ),
    ),
  );
  t.mock.method(User, 'find', (filter) =>
    query(filter.$or ? [] : filter.role === 'ADVISOR' ? records.advisors : records.students),
  );
  t.mock.method(AcademicTerm, 'findOne', () => query(records.term));
  t.mock.method(GraduationPlan, 'find', () => query(records.plans));
  t.mock.method(StudentSchedule, 'find', () => query(records.schedules));
  t.mock.method(SlotChangeRequest, 'find', () => query(records.requests));

  t.mock.method(GraduationDelegationConsent, 'find', () => query([]));
  t.mock.method(AdvisorCaseDelegation, 'find', () => query([]));
  t.mock.method(AdvisorAllocationFence, 'updateOne', async () => ({}));
  t.mock.method(AdvisorAllocationFence.db, 'transaction', async (work) => work({}));
  const stored = new Map();
  t.mock.method(AdvisorWorkforceConfiguration, 'find', () => query([...stored.values()]));
  t.mock.method(AdvisorWorkforceConfiguration, 'findById', (id) => query(stored.get(id)));
  t.mock.method(
    AdvisorWorkforceConfiguration,
    'findOneAndUpdate',
    async ({ _id, revision }, update, options) => {
      const prior = stored.get(_id);
      if ((prior?.revision ?? 0) !== revision || (!prior && !options.upsert)) return null;
      const row = {
        ...prior,
        ...update.$set,
        _id,
        revision: revision + update.$inc.revision,
        updatedAt: new Date(),
      };
      stored.set(_id, row);
      return row;
    },
  );

  const app = express();
  app.use(express.json());
  app.use('/api/advisor-workload', router);
  app.use((error, _req, res, _next) =>
    res.status(error.status ?? 500).json({ message: error.message, errors: error.errors }),
  );
  const server = app.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port + '/api/advisor-workload';
  const send = (path, role, body) =>
    fetch(base + path, {
      method: body ? 'PATCH' : 'GET',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + signToken(accounts[role]),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  const config = '/configurations/' + advisorId;
  const mine = '/me/configuration';
  const read = async (path, role) => {
    const response = await send(path, role);
    assert.equal(response.status, 200);
    return (await response.json()).data;
  };

  assert.equal((await read(config, 'COORDINATOR')).maximumCapacity, 20);
  const leave = { startDate: '2099-01-03', endDate: '2099-01-05', reason: 'Private reason' };
  for (const capacity of [0, 1.2, 501]) {
    assert.equal((await send(config, 'COORDINATOR', { revision: 0, capacity })).status, 400);
  }
  for (const leaves of [
    [{ ...leave, endDate: '2099-01-02' }],
    [leave, { startDate: '2099-01-05', endDate: '2099-01-06' }],
    [{ ...leave, startDate: '2099-02-30' }],
  ]) {
    assert.equal((await send(config, 'COORDINATOR', { revision: 0, leaves })).status, 400);
  }
  assert.equal((await send(config, 'ADVISOR', { revision: 0, capacity: 3 })).status, 403);
  assert.equal((await send('/configurations/' + otherId, 'ADVISOR')).status, 403);
  assert.equal((await send(mine, 'STUDENT')).status, 403);
  assert.equal(
    (await send('/configurations/' + inactiveId, 'COORDINATOR', { revision: 0, capacity: 3 }))
      .status,
    404,
  );
  for (const field of [
    { capacity: 3 },
    { specializations: ['SLOT_CHANGE'] },
    { advisorId: otherId },
  ]) {
    assert.equal((await send(mine, 'ADVISOR', { revision: 0, ...field })).status, 400);
  }
  assert.equal(stored.size, 0);
  assert.equal(
    (
      await send(config, 'COORDINATOR', {
        revision: 0,
        capacity: 3,
        availability: 'LIMITED',
        specializations: ['SLOT_CHANGE'],
        leaves: [leave],
      })
    ).status,
    200,
  );
  const saved = await read(config, 'COORDINATOR');
  assert.equal(saved.maximumCapacity, 3);
  assert.equal(saved.availability, 'LIMITED');
  assert.equal(saved.effectiveCapacity, 1);
  assert.deepEqual(saved.specializations, ['SLOT_CHANGE']);
  assert.equal(saved.loadStatus, 'Overloaded');
  assert.equal(saved.weightedWorkload, 8);
  assert.equal(saved.leaves[0].reason, 'Private reason');
  assert.equal(saved.updatedBy, accounts.COORDINATOR._id);
  assert.ok(saved.updatedAt);
  assert.equal((await read(mine, 'ADVISOR'))._id, advisorId);
  assert.equal(JSON.stringify(await read('', 'COORDINATOR')).includes('Private reason'), false);
  assert.equal((await send(mine, 'ADVISOR', { revision: 0, availability: 'LIMITED' })).status, 409);
  assert.equal((await send(mine, 'ADVISOR', { revision: 1, availability: 'FULL' })).status, 200);
  const personal = await read(mine, 'ADVISOR');
  assert.equal(personal.availability, 'FULL');
  assert.equal(personal.effectiveCapacity, 3);
  assert.deepEqual(personal.specializations, ['SLOT_CHANGE']);
  assert.equal(personal.updatedBy, advisorId);
  assert.equal(
    (await send(config, 'COORDINATOR', { revision: 2, capacity: null, leaves: [] })).status,
    200,
  );
  const restored = await read(config, 'COORDINATOR');
  assert.equal(restored.configuredCapacity, null);
  assert.equal(restored.maximumCapacity, 20);
  assert.equal(restored.effectiveCapacity, 20);
  assert.deepEqual(records, snapshots);
});
