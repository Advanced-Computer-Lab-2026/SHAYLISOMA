import assert from 'node:assert/strict';
import test from 'node:test';
import { planVisibility, assertPendingReview } from './graduationPlan.service.js';
import {
  planListQuery,
  planDecisionBody,
  listQuery,
} from '../validators/graduationPlan.validators.js';

test('REQ-110: visibility is creator-only for Advisors and submitted-only for Coordinators', () => {
  assert.deepEqual(
    planVisibility({
      _id: 'creator',
      role: 'ADVISOR',
      isActive: true,
      advisorProfile: { isInAdvisingSystem: true },
    }),
    { advisor: 'creator' },
  );
  assert.deepEqual(planVisibility({ role: 'COORDINATOR', isActive: true }), {
    status: { $in: ['SUBMITTED', 'ACCEPTED'] },
  });
  for (const viewer of [
    { role: 'STUDENT' },
    { role: 'ADMIN' },
    { role: 'COORDINATOR', isActive: false },
    { role: 'ADVISOR', isActive: true },
  ])
    assert.throws(() => planVisibility(viewer), { status: 403 });
});

test('REQ-111/112: combined filters validate dates, IDs, status and bounded search', () => {
  assert.ok(
    planListQuery.safeParse({
      status: 'SUBMITTED',
      advisor: 'a'.repeat(24),
      search: '  GUC  ',
      submittedFrom: '2026-11-05',
      submittedTo: '2026-11-05',
      page: '2',
      limit: '1',
    }).success,
  );
  for (const input of [
    { status: 'DRAFT' },
    { advisor: 'bad' },
    { submittedFrom: '2026-02-30' },
    { submittedFrom: '2026-11-06', submittedTo: '2026-11-05' },
    { search: 'a'.repeat(201) },
    { page: 0 },
    { unexpected: true },
  ])
    assert.equal(planListQuery.safeParse(input).success, false);
  assert.equal(
    listQuery.safeParse({ search: 'name' }).success,
    false,
    'exit-exam contract remains unchanged',
  );
});

test('REQ-113: decisions require a trimmed note, allowed decision and positive version', () => {
  assert.equal(
    planDecisionBody.parse({ decision: 'APPROVED', responseNote: '  Verified  ', version: 2 })
      .responseNote,
    'Verified',
  );
  for (const change of [
    { responseNote: '' },
    { responseNote: '  ' },
    { responseNote: 'a'.repeat(3001) },
    { decision: 'ACCEPTED' },
    { version: 0 },
    { version: 1.5 },
    { status: 'ACCEPTED' },
    { decidedBy: 'a'.repeat(24) },
  ])
    assert.equal(
      planDecisionBody.safeParse({
        decision: 'REJECTED',
        responseNote: 'Correct it',
        version: 2,
        ...change,
      }).success,
      false,
    );
});

test('REQ-113: only the matching, undecided current submission can receive a decision', () => {
  const snapshot = {
    submissionVersion: 2,
    submittedAt: new Date('2026-11-05T10:00:00Z'),
    terms: ['t'],
    items: [{ course: 'c', term: 't' }],
    exitExamRequest: null,
    decision: null,
  };
  const plan = { ...snapshot, version: 2, status: 'SUBMITTED', reviews: [snapshot] };
  assert.equal(assertPendingReview(plan, 2), 0);
  assert.throws(() => assertPendingReview(plan, 1), { status: 409 });
  for (const change of [
    { status: 'DRAFT' },
    { status: 'ACCEPTED' },
    { reviews: [] },
    { items: [] },
    { reviews: [{ ...snapshot, decision: 'REJECTED' }] },
    { reviews: [{ ...snapshot, submissionVersion: 1 }] },
    { reviews: [{ ...snapshot, submittedAt: new Date(0) }] },
  ])
    assert.throws(() => assertPendingReview({ ...plan, ...change }, 2), { status: 409 });
});
