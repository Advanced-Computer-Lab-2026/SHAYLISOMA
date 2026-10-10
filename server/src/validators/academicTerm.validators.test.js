import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createAcademicTermSchema,
  listAcademicTermsQuery,
  updateAcademicTermSchema,
} from './academicTerm.validators.js';

const input = {
  season: 'WINTER',
  academicYear: '2026/2027',
  startDate: '2026-09-19T00:00:00+03:00',
  endDate: '2027-02-11T23:59:00+02:00',
  teachingStartDate: '2026-09-19T08:15:00+03:00',
  teachingEndDate: '2027-01-14T17:15:00+02:00',
  advisingDeadline: '2026-09-18T23:59:00+03:00',
  swapDeadline: '2026-10-15T23:59:00+03:00',
};

test('accepts deadlines before the term and preserves the UTC instant', () => {
  const term = createAcademicTermSchema.parse(input);
  assert.equal(term.startDate.toISOString(), '2026-09-18T21:00:00.000Z');
});

test('rejects missing, impossible, and timezone-free dates', () => {
  for (const value of [undefined, '', null, '2026-02-30T00:00:00Z', '2026-10-01T12:00:00']) {
    assert.equal(
      createAcademicTermSchema.safeParse({ ...input, advisingDeadline: value }).success,
      false,
    );
  }
});

test('rejects reversed and equal term or teaching intervals', () => {
  for (const [start, end] of [
    ['startDate', 'endDate'],
    ['teachingStartDate', 'teachingEndDate'],
  ]) {
    for (const date of [input[start], '2020-01-01T00:00:00Z']) {
      const result = createAcademicTermSchema.safeParse({ ...input, [end]: date });
      assert.equal(result.success, false);
      assert.ok(result.error.issues.some((issue) => issue.path[0] === end));
    }
  }
});

test('rejects unsupported fields, seasons, and academic-year formats', () => {
  for (const change of [{ isCurrent: true }, { season: 'AUTUMN' }, { academicYear: '2026' }]) {
    assert.equal(createAcademicTermSchema.safeParse({ ...input, ...change }).success, false);
  }
});

test('pagination validates bounds and converts query strings', () => {
  assert.deepEqual(listAcademicTermsQuery.parse({ page: '2', limit: '20' }), {
    page: 2,
    limit: 20,
  });
  for (const query of [{ page: '0' }, { limit: '101' }, { page: 'abc' }]) {
    assert.equal(listAcademicTermsQuery.safeParse(query).success, false);
  }
});

test('partial updates accept one date but reject empty and protected fields', () => {
  assert.equal(
    updateAcademicTermSchema.safeParse({ advisingDeadline: input.advisingDeadline }).success,
    true,
  );
  for (const change of [{}, { isCurrent: true }, { __v: 2 }, { startDate: null }]) {
    assert.equal(updateAcademicTermSchema.safeParse(change).success, false);
  }
});

test('REQ-16 academic year is two consecutive years and teaching stays inside the term', () => {
  for (const academicYear of ['2027/2026', '2026/2030', '2026/2026']) {
    const result = createAcademicTermSchema.safeParse({ ...input, academicYear });
    assert.equal(result.success, false);
    assert.ok(result.error.issues.some((issue) => issue.path[0] === 'academicYear'));
  }
  const early = createAcademicTermSchema.safeParse({
    ...input,
    teachingStartDate: '2020-01-01T08:00:00+02:00',
  });
  assert.ok(early.error.issues.some((issue) => issue.path[0] === 'teachingStartDate'));
});
