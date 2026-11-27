import assert from 'node:assert/strict';
import test from 'node:test';
import { exitAcademicEvidence } from './exitAcademicEvidence.js';

const terms = [
  { _id: 'w', season: 'WINTER', startDate: '2026-10-01' },
  { _id: 's', season: 'SPRING', startDate: '2027-02-01' },
  { _id: 'u', season: 'SUMMER', startDate: '2027-07-01' },
];
const request = { course: { _id: 'c' }, terms, status: 'PENDING' };
const course = {
  _id: 'c',
  code: 'DMET 911',
  name: 'Elective',
  majors: ['DMET'],
  offeringSeasons: ['WINTER'],
};
const failed = { course, status: 'FAILED', grade: 'F', creditHours: 4 };

function evidence(results = [failed], options = {}, input = request) {
  return exitAcademicEvidence(
    input,
    {
      data: { student: { studentProfile: { major: 'DMET' } }, results },
    },
    options,
  );
}
const outcomes = (data) => data.availability.map(({ available }) => available);
const check = (data, label) => data.checks.find((entry) => entry.label.startsWith(label)).value;

test('verified published in-season repeat defeats the no-repeat condition', () => {
  const options = {
    data: { term: terms[0], slots: [{ course, offering: { term: 'w', isPublished: true } }] },
  };
  const data = evidence(undefined, options);
  assert.deepEqual(outcomes(data), [true, false, false]);
  assert.equal(check(data, 'No eligible published repeat'), false);
  assert.match(data.checks[0].detail, /DMET 911.*Elective.*Grade F.*4 credits/);
  assert.equal(request.status, 'PENDING');
});

test('filtered, missing or unpublished slots do not prove absence; loading and failure remain unverified', () => {
  for (const options of [
    {},
    { loading: true },
    { error: new Error('Failed lookup') },
    { data: { term: terms[0], slots: [] } },
    { data: { term: terms[0], slots: [{ course, offering: { term: 'w', isPublished: false } }] } },
    { data: { term: terms[0], slots: [{ course, offering: { term: 's', isPublished: true } }] } },
  ]) {
    const data = evidence(undefined, options);
    assert.deepEqual(outcomes(data), [null, false, false]);
    assert.equal(check(data, 'No eligible published repeat'), null);
  }
  assert.match(evidence(undefined, { loading: true }).availability[0].detail, /Checking/);
  assert.match(evidence(undefined, { error: new Error() }).availability[0].detail, /failed/);
});

test('known season exclusion can establish no eligible repeat across all three terms', () => {
  const data = evidence([{ ...failed, course: { ...course, offeringSeasons: [] } }]);
  assert.deepEqual(outcomes(data), [false, false, false]);
  assert.equal(check(data, 'No eligible published repeat'), true);
  const unknown = evidence([{ ...failed, course: { ...course, offeringSeasons: undefined } }]);
  assert.deepEqual(outcomes(unknown), [null, null, null]);
});

test('unresolved failures are distinct and exclude any course with a pass', () => {
  assert.equal(check(evidence([failed, failed]), 'Exactly one'), true);
  assert.equal(
    check(evidence([failed, { ...failed, course: { _id: 'other' } }]), 'Exactly one'),
    false,
  );
  assert.equal(check(evidence([failed, { ...failed, status: 'PASSED' }]), 'Exactly one'), false);
  assert.equal(check(evidence([failed, { ...failed, course: null }]), 'Exactly one'), null);
  assert.equal(
    check(evidence([failed, { ...failed, status: 'IN_PROGRESS' }]), 'No in-progress'),
    false,
  );
});

test('checks the requested planning dates and treats missing dates as unverified', () => {
  assert.equal(check(evidence(), 'Three requested'), true);
  assert.equal(
    check(evidence(undefined, {}, { ...request, terms: terms.slice(0, 2) }), 'Three requested'),
    false,
  );
  assert.equal(
    check(
      evidence(undefined, {}, { ...request, terms: [...terms.slice(0, 2), null] }),
      'Three requested',
    ),
    null,
  );
});
