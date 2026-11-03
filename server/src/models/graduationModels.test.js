import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import { GRADUATION_PLAN_STATUSES } from '../constants/enums.js';
import { GRADUATION_PLAN_STATUSES as clientStatuses } from '../../../client/src/constants/enums.js';
import { ExitExamRequest, GraduationPlan } from './index.js';

const student = new mongoose.Types.ObjectId();
const advisor = new mongoose.Types.ObjectId();
const course = new mongoose.Types.ObjectId();
const term = new mongoose.Types.ObjectId();
const submittedAt = new Date('2026-11-03T10:00:00Z');

test('REQ-106 unfinished drafts allow empty and partially assigned course sets', async () => {
  const plan = new GraduationPlan({ student, advisor });
  await plan.validate();
  assert.equal(plan.status, 'DRAFT');
  assert.equal(plan.version, 1);
  assert.equal(plan.exitExamRequest, null);
  assert.equal(plan.submittedAt, null);
  assert.deepEqual(plan.items.toObject(), []);
  assert.deepEqual(plan.reviews.toObject(), []);
  plan.terms = [term, new mongoose.Types.ObjectId()];
  plan.items = [{ course, term }];
  await plan.validate();
  assert.equal(plan.items[0]._id, undefined);
});

test('REQ-103–115 reviews retain independent submitted snapshots and decision metadata', async () => {
  const plan = new GraduationPlan({
    student,
    advisor,
    terms: [term],
    items: [{ course, term }],
    reviews: [{ submissionVersion: 1, submittedAt, terms: [term], items: [{ course, term }] }],
  });
  await plan.validate();
  const review = plan.reviews[0];
  assert.equal(review._id, undefined);
  assert.equal(review.items[0]._id, undefined);
  for (const field of ['decision', 'responseNote', 'decidedBy', 'decidedAt', 'exitExamRequest']) {
    assert.equal(review[field], null);
  }
  plan.items = [];
  plan.terms = [];
  assert.equal(review.items[0].course.toString(), course.toString());
  assert.equal(review.terms[0].toString(), term.toString());
  for (const decision of ['APPROVED', 'REJECTED']) {
    review.set({
      decision,
      responseNote: '  Reviewed  ',
      decidedBy: advisor,
      decidedAt: submittedAt,
    });
    await plan.validate();
    assert.equal(review.responseNote, 'Reviewed');
  }
  review.decision = 'PENDING';
  await assert.rejects(plan.validate(), /decision/);
});

test('REQ-103–115 required references and nested snapshot fields are validated', async () => {
  await assert.rejects(new GraduationPlan().validate(), /student/);
  await assert.rejects(new GraduationPlan({ student }).validate(), /advisor/);
  for (const items of [[{ course }], [{ term }]]) {
    await assert.rejects(new GraduationPlan({ student, advisor, items }).validate());
  }
  for (const review of [{ submittedAt }, { submissionVersion: 1 }]) {
    await assert.rejects(new GraduationPlan({ student, advisor, reviews: [review] }).validate());
  }
  await assert.rejects(
    new GraduationPlan({
      student,
      advisor,
      reviews: [{ submissionVersion: 1, submittedAt, items: [{}] }],
    }).validate(),
  );
});

test('REQ-103–115 lifecycle enums match the approved values and client mirror', async () => {
  assert.deepEqual(GRADUATION_PLAN_STATUSES, clientStatuses);
  assert.ok(Object.isFrozen(GRADUATION_PLAN_STATUSES));
  for (const status of ['DRAFT', 'SUBMITTED', 'ACCEPTED']) {
    await new GraduationPlan({ student, advisor, status }).validate();
  }
  await assert.rejects(new GraduationPlan({ student, advisor, status: 'REJECTED' }).validate());
  for (const status of ['PENDING', 'APPROVED', 'REJECTED']) {
    await new ExitExamRequest({ student, advisor, course, reason: 'Reason', status }).validate();
  }
  await assert.rejects(
    new ExitExamRequest({
      student,
      advisor,
      course,
      reason: 'Reason',
      status: 'WITHDRAWN',
    }).validate(),
  );
});

test('REQ-103–115 exit requests require references and a trimmed nonempty reason', async () => {
  const input = { student, advisor, course, reason: '  Justification  ' };
  const request = new ExitExamRequest(input);
  await request.validate();
  assert.equal(request.reason, 'Justification');
  assert.equal(request.status, 'PENDING');
  assert.equal(request.version, 1);
  for (const field of ['responseNote', 'decidedBy', 'decidedAt']) {
    assert.equal(request[field], null);
  }
  for (const field of ['student', 'advisor', 'course', 'reason']) {
    const invalid = { ...input };
    delete invalid[field];
    await assert.rejects(new ExitExamRequest(invalid).validate());
  }
  await assert.rejects(new ExitExamRequest({ ...input, reason: '   ' }).validate());
  request.responseNote = '  Approved  ';
  assert.equal(request.responseNote, 'Approved');
});

test('REQ-103–115 versions must be positive integers', async () => {
  for (const version of [0, -1, 1.5]) {
    await assert.rejects(new GraduationPlan({ student, advisor, version }).validate());
    await assert.rejects(
      new ExitExamRequest({ student, advisor, course, reason: 'Reason', version }).validate(),
    );
    await assert.rejects(
      new GraduationPlan({
        student,
        advisor,
        reviews: [{ submissionVersion: version, submittedAt }],
      }).validate(),
    );
  }
});

test('REQ-103–115 models expose only the approved nonunique indexes and shared schema options', () => {
  const expectedIndexes = [
    [
      GraduationPlan,
      [
        { advisor: 1, status: 1, updatedAt: -1 },
        { status: 1, submittedAt: -1 },
        { student: 1, status: 1 },
      ],
    ],
    [
      ExitExamRequest,
      [
        { student: 1, createdAt: -1 },
        { advisor: 1, createdAt: -1 },
        { status: 1, createdAt: -1 },
      ],
    ],
  ];
  for (const [Model, expected] of expectedIndexes) {
    const indexes = Model.schema.indexes();
    assert.deepEqual(
      indexes.map(([fields]) => fields),
      expected,
    );
    for (const [, options] of indexes) {
      assert.ok(!options.unique);
      assert.equal(options.partialFilterExpression, undefined);
    }
    assert.equal(Model.schema.options.timestamps, true);
    const json = new Model({ student, advisor }).toJSON();
    assert.equal(json.id, undefined);
    assert.equal(json.__v, undefined);
  }
});
