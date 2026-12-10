// Seeder registry — runs top to bottom. Add ONE line for your seeder in dependency order.
// A seeder is `{ name, run(context) }`; `run` may add things to `context` for later seeders
// and may return a short summary string, e.g. "12 courses".
import { notificationsSeeder } from './data/notifications.js';
import { usersSeeder } from './data/users.js';
import { academicTermsSeeder } from './data/academicTerms.js';
import { coursesSeeder } from './data/courses.js';
import { offeringsSeeder } from './data/offerings.js';
import { walletTransactionsSeeder } from './data/walletTransactions.js';
import { advisorEmailsSeeder } from './data/advisorEmails.js';
import { scheduleTemplatesSeeder } from './data/scheduleTemplates.js';
import { eligibleSwapGroupsSeeder } from './data/eligibleSwapGroups.js';
import { courseResultsSeeder } from './data/courseResults.js';
import { schedulingPreferencesSeeder } from './data/schedulingPreferences.js';
import { demoScenariosSeeder } from './data/demoScenarios.js';
import { person6ExtraHoursSeeder } from './data/person6ExtraHours.js';
import { person10FinancialScenariosSeeder } from './data/person10FinancialScenarios.js';
import { graduationTermsSeeder } from './data/graduationTerms.js';
import { studentFixturesSeeder } from './studentFixtureInstall.js';
import { evaluationAdvisorsSeeder } from './data/evaluationAdvisors.js';
import { doubleSwitchSeeder } from './data/doubleSwitch.js';
import { demandAnalyticsSeeder } from './data/demandAnalytics.js';
import { courseTimelinesSeeder } from './data/courseTimelines.js';

export const seeders = [
  usersSeeder, // Person 1 — staff accounts + demo students
  academicTermsSeeder, // Person 5 — REQ-16
  coursesSeeder, // Person 5 — all CS/DMET courses + 10 electives, via the Req 128 import
  offeringsSeeder, // Person 6 — current Winter term offerings and slots (needs terms + courses)
  courseResultsSeeder, // Person 10 — REQ-54–56, 61 (before templates: advising drafts follow the results)
  scheduleTemplatesSeeder, // Person 7 — REQ-28–31 (uses offerings' studyGroups)
  eligibleSwapGroupsSeeder, // Person 8 — REQ-34 additive eligibility examples
  notificationsSeeder, // Person 2 — Req 5
  schedulingPreferencesSeeder, // Person 10 — REQ-57–58
  walletTransactionsSeeder, // Person 2 — Req 89
  advisorEmailsSeeder, // Person 4 — REQ-13
  demoScenariosSeeder, // Sprint 2 records behind the demo logins (runs last: uses the services)
  person6ExtraHoursSeeder, // Additional Person 6 evaluation fixtures
  person10FinancialScenariosSeeder, // Additional Person 10 financial evaluation fixtures
  ...(process.env.SKIP_GRADUATION_SEED === '1' ? [] : [graduationTermsSeeder]), // REQ-103–115 — Spring/Summer terms + exit exams
  studentFixturesSeeder, // Lena and Adam test students (docs/testing/LENA-ADAM-TEST-STUDENTS.md)
  evaluationAdvisorsSeeder, // Synthetic evaluation advisor with no students (REQ-11–15)
  doubleSwitchSeeder, // Add the three-way cycle after the existing direct-swap scenarios.
  demandAnalyticsSeeder,
  courseTimelinesSeeder, // Backfill assessment timelines after all published demo offerings exist.
];
