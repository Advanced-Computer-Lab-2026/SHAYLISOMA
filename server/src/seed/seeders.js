// Seeder registry — runs top to bottom. Add ONE line for your seeder in dependency order.
// A seeder is `{ name, run(context) }`; `run` may add things to `context` for later seeders
// and may return a short summary string, e.g. "12 courses".
import { notificationsSeeder } from './data/notifications.js';
import { usersSeeder } from './data/users.js';
import { academicTermsSeeder } from './data/academicTerms.js';
import { walletTransactionsSeeder } from './data/walletTransactions.js';
import { advisorEmailsSeeder } from './data/advisorEmails.js';

export const seeders = [
  usersSeeder, // Person 1 — staff accounts + demo students
  academicTermsSeeder, // Person 5 — REQ-16
  // coursesSeeder,         // Person 5 (reuse the CSV import, Req 128)
  // offeringsSeeder,       // Person 6
  // templatesSeeder,       // Person 7
  // studentsSeeder,        // Person 3 — 10 advising + ≥10 normal students
  // courseResultsSeeder,   // Person 10
  notificationsSeeder, // Person 2 — Req 5
  walletTransactionsSeeder, // Person 2 — Req 89
  advisorEmailsSeeder, // Person 4 — REQ-13
];
