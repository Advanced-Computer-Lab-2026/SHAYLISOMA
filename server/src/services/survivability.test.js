import assert from 'node:assert/strict';
import test from 'node:test';
import { BANDS, scoreSchedule } from './survivability.js';

// Term starts Sat 17 Oct 2026: week 8 starts 5 Dec, the exam weeks start 30 Jan
const term = { startDate: new Date('2026-10-17T00:00:00+02:00') };
const exam = (type, date, startTime = '09:00', endTime = '11:00') => ({
  type,
  title: type === 'FINAL' ? 'Final' : 'Midterm',
  date,
  startTime,
  endTime,
});
const course = (code, midterm, final, extra = []) => ({
  _id: code,
  code,
  name: code,
  assessments: [exam('MIDTERM', ...midterm), exam('FINAL', ...final), ...extra],
});
const quiz = (date) => ({ type: 'QUIZ', title: 'Quiz', date });
const kinds = (result) => result.reasons.map((reason) => reason.kind);

test('exams spread over the term score 100 with no reasons', () => {
  const result = scoreSchedule(term, [
    course('CSEN 501', ['2026-12-05'], ['2027-01-30']),
    course('CSEN 503', ['2026-12-08'], ['2027-02-02']),
    course('DMET 501', ['2026-12-12'], ['2027-02-06']),
  ]);
  assert.equal(result.score, 100);
  assert.equal(result.band, BANDS.COMFORTABLE);
  assert.equal(result.complete, true);
  assert.deepEqual(result.reasons, []);
});

test('two exams at the same time cap the score and name the pair', () => {
  const result = scoreSchedule(term, [
    course('CSEN 501', ['2026-12-05'], ['2027-01-30']),
    course('CSEN 301', ['2026-12-05', '10:00', '12:00'], ['2027-02-03']),
  ]);
  assert.equal(result.blocked, true);
  assert.equal(result.band, BANDS.NOT_POSSIBLE);
  assert.ok(result.score <= 40);
  assert.equal(result.reasons[0].kind, 'SAME_TIME');
  assert.match(result.reasons[0].text, /CSEN 501 midterm and CSEN 301 midterm/);
});

test('two exams on one day at different times lower the score without blocking', () => {
  const result = scoreSchedule(term, [
    course('CSEN 501', ['2026-12-05'], ['2027-01-30']),
    course('CSEN 301', ['2026-12-05', '12:00', '14:00'], ['2027-02-03']),
  ]);
  assert.equal(result.blocked, false);
  assert.deepEqual(kinds(result), ['SAME_DAY']);
  assert.ok(result.score < 100 && result.score > 40);
});

test('an exam the day after another is reported; a Friday in between is a rest day', () => {
  const backToBack = scoreSchedule(term, [
    course('A 1', ['2026-12-05'], ['2027-01-30']),
    course('B 2', ['2026-12-06'], ['2027-02-03']),
  ]);
  assert.deepEqual(kinds(backToBack), ['NO_REST']);
  const overFriday = scoreSchedule(term, [
    course('A 1', ['2026-12-10'], ['2027-01-30']), // Thursday
    course('B 2', ['2026-12-12'], ['2027-02-03']), // Saturday
  ]);
  assert.deepEqual(kinds(overFriday), []);
});

test('a week with more than 8 points is heavy and lists what is due', () => {
  const result = scoreSchedule(term, [
    course('A 1', ['2026-12-05'], ['2027-01-30'], [quiz('2026-12-07')]),
    course('B 2', ['2026-12-08'], ['2027-02-03']),
    course('C 3', ['2026-12-10'], ['2027-02-07']),
  ]);
  const heavy = result.reasons.find((reason) => reason.kind === 'HEAVY_WEEK');
  assert.equal(heavy.week, 8);
  assert.match(heavy.text, /A 1 midterm, A 1 quiz, B 2 midterm, C 3 midterm/);
  assert.equal(result.weeks.find((week) => week.week === 8).load, 13);
});

test('more courses never raise the score', () => {
  const pool = [
    course('A 1', ['2026-12-05'], ['2027-01-30']),
    course('B 2', ['2026-12-06'], ['2027-01-31']),
    course('C 3', ['2026-12-07'], ['2027-02-01']),
    course('D 4', ['2026-12-08'], ['2027-02-02']),
    course('E 5', ['2026-12-08', '12:00', '14:00'], ['2027-02-02', '12:00', '14:00']),
  ];
  const scores = [2, 3, 4, 5].map((count) => scoreSchedule(term, pool.slice(0, count)).score);
  for (let index = 1; index < scores.length; index += 1)
    assert.ok(scores[index] <= scores[index - 1], scores.join(' > '));
  assert.ok(scores.at(-1) > 0, 'a full load does not bottom out at zero');
});

test('adding a course never raises the score, whatever is already in the schedule', () => {
  const base = [
    course('A 1', ['2026-12-05'], ['2027-01-30']),
    course('B 2', ['2026-12-06'], ['2027-01-31']),
    course('C 3', ['2026-12-05', '12:00', '14:00'], ['2027-02-04']),
  ];
  const before = scoreSchedule(term, base).score;
  // a course whose exams are far from everything else
  const calm = course('Z 9', ['2026-11-21'], ['2027-02-20']);
  assert.ok(scoreSchedule(term, [...base, calm]).score <= before);
});

test('a course without a midterm or final makes the score incomplete', () => {
  const result = scoreSchedule(term, [
    course('A 1', ['2026-12-05'], ['2027-01-30']),
    { _id: 'B 2', code: 'B 2', name: 'No timeline', assessments: [] },
    { _id: 'C 3', code: 'C 3', name: 'No offering', assessments: null },
  ]);
  assert.equal(result.complete, false);
  assert.deepEqual(
    result.missing.map((entry) => entry.code),
    ['B 2', 'C 3'],
  );
});

test('announcements never count', () => {
  const plain = [course('A 1', ['2026-12-05'], ['2027-01-30'])];
  const noted = [
    course(
      'A 1',
      ['2026-12-05'],
      ['2027-01-30'],
      [{ type: 'ANNOUNCEMENT', title: 'Teams announced', date: '2026-12-05' }],
    ),
  ];
  assert.equal(scoreSchedule(term, noted).events.length, scoreSchedule(term, plain).events.length);
});

test('an empty schedule is complete and scores 100', () => {
  const result = scoreSchedule(term, []);
  assert.equal(result.score, 100);
  assert.equal(result.complete, true);
});
