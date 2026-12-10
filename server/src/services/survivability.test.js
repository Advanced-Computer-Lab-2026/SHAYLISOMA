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
  assert.ok(result.score <= 20);
  assert.equal(result.reasons[0].kind, 'SAME_TIME');
  assert.match(result.reasons[0].text, /CSEN 501 midterm and CSEN 301 midterm/);
});

test('tentative assessments are flagged and reasons identify exact course ids', () => {
  const first = course('CSEN 101', ['2026-12-05'], ['2027-01-30']);
  const second = course('CSEN 1010', ['2026-12-05'], ['2027-02-08']);
  const unrelated = course('DMET 301', ['2026-12-08'], ['2027-02-13']);
  second.assessments[0].isTentative = true;
  const result = scoreSchedule(term, [first, second, unrelated]);
  assert.equal(result.hasTentative, true);
  assert.deepEqual(result.reasons[0].courseIds, [first._id, second._id]);
  assert.equal(scoreSchedule(term, [first, unrelated]).hasTentative, false);
});

test('two separate clashes on one day are two clashes, and their sittings are a same-day pair', () => {
  const result = scoreSchedule(term, [
    course('CSEN 401', ['2026-12-05', '09:00', '11:00'], ['2027-01-30']),
    course('CSEN 402', ['2026-12-05', '09:00', '11:00'], ['2027-02-06']),
    course('CSEN 403', ['2026-12-05', '14:00', '16:00'], ['2027-02-13']),
    course('CSEN 404', ['2026-12-05', '14:00', '16:00'], ['2027-02-20']),
  ]);
  assert.equal(result.band, BANDS.NOT_POSSIBLE);
  assert.equal(result.counts.sameTime, 2);
  assert.equal(result.counts.sameDay, 1);
  const clashes = result.reasons.filter((reason) => reason.kind === 'SAME_TIME');
  assert.deepEqual(
    clashes.map((reason) => reason.text),
    [
      'CSEN 401 midterm and CSEN 402 midterm are at the same time on Sat 5 Dec',
      'CSEN 403 midterm and CSEN 404 midterm are at the same time on Sat 5 Dec',
    ],
  );
  assert.deepEqual(
    kinds(result).filter((kind) => kind === 'SAME_DAY'),
    ['SAME_DAY'],
  );
});

test('a chain of overlaps names only the exams that really overlap', () => {
  const result = scoreSchedule(term, [
    course('CSEN 401', ['2026-12-05', '09:00', '11:00'], ['2027-01-30']),
    course('CSEN 402', ['2026-12-05', '10:00', '12:00'], ['2027-02-06']),
    course('CSEN 403', ['2026-12-05', '11:30', '13:00'], ['2027-02-13']),
  ]);
  assert.equal(result.band, BANDS.NOT_POSSIBLE);
  assert.equal(result.counts.sameTime, 2);
  assert.equal(result.counts.sameDay, 0);
  assert.deepEqual(kinds(result), ['SAME_TIME']);
  assert.equal(
    result.reasons[0].text,
    'CSEN 401 midterm and CSEN 402 midterm, CSEN 402 midterm and CSEN 403 midterm overlap on Sat 5 Dec',
  );
});

test('two exams on one day is very hard, even when nothing else is wrong', () => {
  const result = scoreSchedule(term, [
    course('CSEN 501', ['2026-12-05'], ['2027-01-30']),
    course('CSEN 301', ['2026-12-05', '12:00', '14:00'], ['2027-02-03']),
  ]);
  assert.equal(result.blocked, false);
  assert.deepEqual(kinds(result), ['SAME_DAY']);
  assert.equal(result.band, BANDS.VERY_TOUGH);
  assert.ok(result.score < 40 && result.score > 20);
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

// Week 8 runs Sat 5 Dec to Thu 10 Dec: `count` midterms in it, every final in a week of its own
const MIDTERM_DAYS = ['2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09'];
const FINAL_DAYS = ['2027-01-30', '2027-02-06', '2027-02-13', '2027-02-20', '2027-02-27'];
const week8 = (count, extra = []) =>
  MIDTERM_DAYS.slice(0, count).map((date, index) =>
    course(`C ${index + 1}`, [date], [FINAL_DAYS[index]], index ? [] : extra),
  );
const hardWeeks = (result) => result.reasons.filter((reason) => reason.kind === 'HEAVY_WEEK');

test('four exams in a week is not a hard week; five is', () => {
  assert.deepEqual(hardWeeks(scoreSchedule(term, week8(4))), []);
  const five = scoreSchedule(term, week8(5));
  assert.equal(hardWeeks(five).length, 1);
  assert.equal(hardWeeks(five)[0].week, 8);
  assert.match(hardWeeks(five)[0].text, /more than 4 exams/);
  assert.equal(five.weeks.find((week) => week.week === 8).load, 20);
});

test('four exams and a quiz in one week is over the line too', () => {
  const result = scoreSchedule(term, week8(4, [quiz('2026-12-10')]));
  assert.equal(hardWeeks(result).length, 1);
  assert.match(hardWeeks(result)[0].text, /C 1 quiz/);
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

test('weeks are teaching weeks, and a term without a start date is refused', () => {
  const later = {
    startDate: new Date('2026-10-10T00:00:00+02:00'),
    teachingStartDate: new Date('2026-10-17T08:15:00+02:00'),
  };
  const [first] = scoreSchedule(later, [course('A 1', ['2026-12-05'], ['2027-01-30'])]).weeks;
  assert.equal(first.week, 8);
  assert.equal(first.startsOn, '2026-12-05');
  assert.throws(() => scoreSchedule({}, []), /teachingStartDate/);
});

test('an empty schedule is complete and scores 100', () => {
  const result = scoreSchedule(term, []);
  assert.equal(result.score, 100);
  assert.equal(result.complete, true);
});

test('days before teaching starts are never called "Week 0"', () => {
  // The term starts a week before teaching: every midterm below falls in that first week
  const early = {
    startDate: new Date('2026-10-10T00:00:00+03:00'),
    teachingStartDate: term.startDate,
  };
  const days = ['2026-10-10', '2026-10-11', '2026-10-12', '2026-10-13', '2026-10-14'];
  const result = scoreSchedule(
    early,
    days.map((date, index) => course(`C ${index + 1}`, [date], [FINAL_DAYS[index]])),
  );
  assert.equal(result.weeks[0].week, 0);
  const [heavy] = hardWeeks(result);
  assert.match(heavy.text, /^The time before teaching starts is a hard week/);
  assert.ok(result.reasons.every((reason) => !reason.text.includes('Week 0')));
});
