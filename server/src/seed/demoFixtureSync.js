import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { ROLES, SEASONS } from '../constants/enums.js';
import { AcademicTerm, User } from '../models/index.js';
import { installDemandDemo } from './data/demandAnalytics.js';
import { addGraduationPlanFixtures, graduationTermsSeeder } from './data/graduationTerms.js';
import { person10FinancialScenariosSeeder } from './data/person10FinancialScenarios.js';

function expectedAccounts(group, firstId, total) {
  return Array.from({ length: total }, (_, offset) => {
    const fixtureId = firstId + offset;
    return {
      email: ['p' + group, 'fixture', fixtureId].join('.') + '@student.guc.edu.eg',
      studentId: '99-' + fixtureId,
    };
  });
}

async function findAccounts(expected) {
  const accounts = await User.find({
    $or: [
      { email: { $in: expected.map(({ email }) => email) } },
      { 'studentProfile.studentId': { $in: expected.map(({ studentId }) => studentId) } },
    ],
  })
    .select('email role isActive studentProfile.studentId +passwordHash')
    .lean();
  const byEmail = new Map(expected.map(({ email, studentId }) => [email, studentId]));
  if (
    accounts.some(
      (account) =>
        account.role !== ROLES.STUDENT ||
        byEmail.get(account.email) !== account.studentProfile?.studentId ||
        !account.studentProfile?.studentId,
    )
  ) {
    throw new Error('A demo email or student ID belongs to a different account.');
  }
  return accounts;
}

async function syncBatch(group, expected, install, password) {
  let accounts = await findAccounts(expected);
  if (accounts.length === 0) {
    await install();
    accounts = await findAccounts(expected);
  }
  if (accounts.length !== expected.length)
    throw new Error('This database has an incomplete fixture batch.');
  if (accounts.some(({ isActive }) => !isActive))
    throw new Error('One or more demo accounts are inactive.');

  const matches = await Promise.all(
    accounts.map(({ passwordHash }) => bcrypt.compare(password, passwordHash)),
  );
  const outdated = accounts.filter((_, index) => !matches[index]);
  if (outdated.length) {
    const passwordHash = await bcrypt.hash(password, 10);
    await User.bulkWrite(
      outdated.map((account) => ({
        updateOne: {
          filter: { _id: account._id, email: account.email, passwordHash: account.passwordHash },
          update: { $set: { passwordHash } },
        },
      })),
    );
  }
  const ready = await findAccounts(expected);
  const verified = await Promise.all(
    ready.map(({ passwordHash }) => bcrypt.compare(password, passwordHash)),
  );
  if (ready.length !== expected.length || verified.includes(false))
    throw new Error('Demo password verification failed.');
  console.info('Person ' + group + ': ' + ready.length + ' demo logins ready.');
}

export async function syncDemoFixtures(password) {
  if (!password || password.length < 8)
    throw new Error('Set SEED_PASSWORD (min 8 characters) in server/.env.');
  const [term, advisor, coordinator] = await Promise.all([
    AcademicTerm.findOne({ isCurrent: true }).lean(),
    User.findOne({ email: 'advisor1.demo@guc.edu.eg', role: ROLES.ADVISOR }).lean(),
    User.findOne({ email: 'coordinator.demo@guc.edu.eg', role: ROLES.COORDINATOR }).lean(),
  ]);
  if (!term || !advisor?.advisorProfile?.isInAdvisingSystem || !coordinator) {
    throw new Error(
      'Use a database with the demo advisor, coordinator and current term already seeded.',
    );
  }

  async function installGraduation() {
    if (term.season !== SEASONS.WINTER)
      throw new Error('Graduation fixtures need the seeded Winter term to be current.');
    const upcoming = await AcademicTerm.find({
      academicYear: term.academicYear,
      season: { $in: [SEASONS.SPRING, SEASONS.SUMMER] },
    })
      .sort('startDate')
      .lean();
    if (!upcoming.length) {
      await graduationTermsSeeder.run({ password });
      return;
    }
    if (upcoming.length !== 2) throw new Error('Both Spring and Summer planning terms must exist.');
    await addGraduationPlanFixtures({ terms: [term, ...upcoming], advisor, coordinator, password });
  }

  const failures = [];
  for (const [group, expected, install] of [
    [5, expectedAccounts(5, 9201, 9), installGraduation],
    [
      10,
      expectedAccounts(10, 94001, 17),
      () =>
        person10FinancialScenariosSeeder.run({
          term,
          users: { advisors: [advisor], coordinator },
          password,
        }),
    ],
  ]) {
    try {
      await syncBatch(group, expected, install, password);
    } catch (error) {
      failures.push('Person ' + group + ': ' + error.message);
    }
  }
  // Lena and Adam test students (docs/testing/LENA-ADAM-TEST-STUDENTS.md): add-only, never
  // changes an existing account, password or email, and never lets REQ-118 reach a real inbox.
  try {
    const { installStudentFixtures } = await import('./studentFixtureInstall.js');
    console.info(await installStudentFixtures({ env, password }));
  } catch (error) {
    failures.push('Test students: ' + error.message);
  }
  try {
    console.info(`Demand Analytics demo ready: ${await installDemandDemo({ password })}`);
  } catch (error) {
    failures.push('Demand Analytics demo: ' + error.message);
  }
  if (failures.length) throw new Error(failures.join('\n'));
}
