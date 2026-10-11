// The demo term's calendar, built around the day you run `npm run seed`: no date in the seed is
// fixed, so the evaluation always happens just before the term, inside its advising window.
//
// A GUC week runs Saturday to Thursday. Week 1 is lectures only (no attendance) and holds the
// advising deadline; tutorials and labs start in week 2, which ends the swap window.
//
//   seeded on Sun 11 Oct 2026 → term starts Sat 17 Oct, advising deadline Thu 22 Oct,
//   tutorials start Sat 24 Oct, swap deadline Thu 29 Oct, classes end Thu 28 Jan
import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone.js';
import utc from 'dayjs/plugin/utc.js';
import { TIMEZONE } from '../../constants/rules.js';

dayjs.extend(utc);
dayjs.extend(timezone);

const SATURDAY = 6;
const TEACHING_WEEKS = 15;
const EXAM_WEEKS = 4;

/** The Winter term whose first week starts on the first Saturday on or after `today`. */
export function termCalendar(today = new Date()) {
  const now = dayjs(today).tz(TIMEZONE);
  const firstDay = now.startOf('day').add((SATURDAY - now.day() + 7) % 7, 'day');
  // Cairo wall-clock time `days` after the first Saturday (handles daylight saving)
  const at = (days, time) =>
    dayjs.tz(`${firstDay.add(days, 'day').format('YYYY-MM-DD')} ${time}`, TIMEZONE).toDate();

  // Winter terms start in the autumn, so a January start still belongs to the year before
  const startYear = firstDay.month() >= 7 ? firstDay.year() : firstDay.year() - 1;
  const academicYear = `${startYear}/${startYear + 1}`;

  return {
    season: 'WINTER',
    academicYear,
    startYear,
    name: `Winter ${academicYear}`,
    startDate: at(0, '00:00'),
    teachingStartDate: at(0, '08:15'), // week 1: lectures only
    advisingDeadline: at(5, '23:59'), // Thursday of the lecture week
    tutorialsStartDate: at(7, '08:15'), // week 2
    swapDeadline: at(12, '23:59'), // Thursday of the first tutorial week
    teachingEndDate: at((TEACHING_WEEKS - 1) * 7 + 5, '17:15'),
    endDate: at((TEACHING_WEEKS + EXAM_WEEKS - 1) * 7 + 5, '23:59'),
  };
}

// What happened before the seed day, in days ago. Notifications, advisor emails and advisor
// histories all read these, so they tell the same story.
export const HISTORY = Object.freeze({
  accountsCreated: 30,
  advisorsFirstAdded: 28, // every advisor joined the advising system
  termCreated: 21,
  advisorsLeft: 18, // the advisors still in the system left once and came back…
  termSetup: 14,
  advisorsBack: 12, // …here
  advisorsRemoved: 10, // the two advisors outside the system left for good
  advisorsAssigned: 10, // advising students got their Advisor (Farida moved from Youssef to Mona)
});

/** A moment `days` before now (optionally at a Cairo wall-clock time). */
export function daysAgo(days, time) {
  const day = dayjs().tz(TIMEZONE).subtract(days, 'day');
  return time ? dayjs.tz(`${day.format('YYYY-MM-DD')} ${time}`, TIMEZONE).toDate() : day.toDate();
}

/** "22 Oct", the app's short date, for notification texts */
export const shortDate = (date) => dayjs(date).tz(TIMEZONE).format('D MMM');

// One calendar for the whole seed run, so every seeder agrees on the term
export const demoTerm = termCalendar();
