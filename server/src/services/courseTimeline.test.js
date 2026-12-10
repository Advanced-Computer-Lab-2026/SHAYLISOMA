import assert from 'node:assert/strict';
import test from 'node:test';
import { shiftTimeline, timelineDateErrors, timelineProblems } from './courseTimeline.js';
import {
  createOfferingSchema,
  updateOfferingSchema,
} from '../validators/courseOffering.validators.js';

const term = {
  startDate: new Date('2026-10-17T00:00:00+02:00'),
  endDate: new Date('2027-02-25T23:59:00+02:00'),
};
const midterm = {
  type: 'MIDTERM',
  title: 'Midterm',
  date: '2026-12-05',
  startTime: '09:00',
  endTime: '11:00',
};
const final = { ...midterm, type: 'FINAL', title: 'Final', date: '2027-02-06' };
const quiz = { type: 'QUIZ', title: 'Quiz 1', date: '2026-11-10' };

test('a timeline with a midterm and a final inside the term can be published', () => {
  assert.deepEqual(timelineProblems([quiz, midterm, final], term), []);
});

test('publishing names what is missing', () => {
  assert.match(timelineProblems([], term)[0], /midterm and the final/);
  assert.match(timelineProblems([midterm], term)[0], /add the final/);
  assert.match(timelineProblems([final, quiz], term)[0], /add the midterm/);
});

test('a date outside the term is refused, and the entry is named', () => {
  const late = { ...final, title: 'Late final', date: '2027-03-20' };
  const problems = timelineProblems([midterm, late], term);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /"Late final"/);
  // the first and last day of the term are inside it
  assert.deepEqual(
    timelineProblems(
      [
        { ...midterm, date: '2026-10-17' },
        { ...final, date: '2027-02-25' },
      ],
      term,
    ),
    [],
  );
});

const ID = 'a'.repeat(24);
const offering = (assessments) => ({ course: ID, term: ID, assessments });
const messages = (result) => result.error.issues.map((issue) => issue.message);

test('an exam needs its sitting times; a quiz may be a day only', () => {
  assert.equal(createOfferingSchema.safeParse(offering([quiz, midterm, final])).success, true);
  const noTimes = createOfferingSchema.safeParse(
    offering([{ type: 'FINAL', title: 'Final', date: '2027-02-06' }]),
  );
  assert.deepEqual(messages(noTimes), ['An exam needs a start time', 'An exam needs an end time']);
});

test('times are both or neither, and end after start', () => {
  const half = createOfferingSchema.safeParse(offering([{ ...quiz, startTime: '10:00' }]));
  assert.deepEqual(messages(half), ['Enter both times, or neither']);
  const backwards = createOfferingSchema.safeParse(
    offering([{ ...midterm, startTime: '11:00', endTime: '09:00' }]),
  );
  assert.deepEqual(messages(backwards), ['End time must be later than start time']);
  // the form sends an untouched time as ""
  assert.equal(
    createOfferingSchema.safeParse(offering([{ ...quiz, startTime: '', endTime: '' }])).success,
    true,
  );
});

test('type, title, date and weight are checked', () => {
  const bad = updateOfferingSchema.safeParse({
    assessments: [{ type: 'EXAM', title: ' ', date: '05/12/2026', weight: 140 }],
  });
  assert.equal(bad.success, false);
  assert.deepEqual(
    [...new Set(bad.error.issues.map((issue) => issue.path.at(-1)))],
    ['type', 'title', 'date', 'weight'],
  );
});

test('calendar dates reject rollover and the term check identifies the incorrect row', () => {
  const result = updateOfferingSchema.safeParse({
    assessments: [
      { ...quiz, date: '2027-02-29' },
      { ...quiz, date: '2028-02-29' },
    ],
  });
  assert.deepEqual(
    result.error.issues.map((issue) => issue.path),
    [['assessments', 0, 'date']],
  );
  assert.deepEqual(timelineDateErrors([midterm, { ...final, date: '2027-02-26' }], term), [
    {
      field: 'assessments.1.date',
      message: 'Choose a date for “Final” between 2026-10-17 and 2027-02-25',
    },
  ]);
});

test('an offering without a timeline is still a valid draft', () => {
  assert.equal(createOfferingSchema.safeParse({ course: ID, term: ID }).success, true);
});

test('shiftTimeline moves dates by whole Cairo days and marks copies tentative', () => {
  const source = { startDate: '2026-10-17', endDate: '2027-02-25' };
  const target = { startDate: '2027-02-20', endDate: '2027-07-01' };
  const result = shiftTimeline(
    [
      {
        _id: ID,
        type: 'MIDTERM',
        title: 'Midterm',
        date: '2026-11-07',
        startTime: '09:00',
        endTime: '11:00',
        weight: 25,
        isTentative: false,
      },
    ],
    source,
    target,
  );
  assert.equal(result.assessments[0].date, '2027-03-13');
  assert.equal(new Date(`${result.assessments[0].date}T00:00:00Z`).getUTCDay(), 6);
  assert.equal(result.assessments[0].isTentative, true);
  assert.equal('_id' in result.assessments[0], false);
});

test('shiftTimeline drops entries beyond the target term and handles empty timelines', () => {
  const source = { startDate: '2026-10-17', endDate: '2027-02-25' };
  const target = { startDate: '2027-02-20', endDate: '2027-03-01' };
  const result = shiftTimeline(
    [{ title: 'Late final', date: '2027-02-25', type: 'FINAL' }],
    source,
    target,
  );
  assert.deepEqual(result.assessments, []);
  assert.deepEqual(result.dropped, ['Late final']);
  assert.deepEqual(shiftTimeline([], source, target), { assessments: [], dropped: [] });
});
