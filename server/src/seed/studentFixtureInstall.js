// Teammate install for the Lena and Adam test students, run by the development demo-login sync
// (demoFixtureSync.js) on `npm run dev`. It only ever ADDS:
//   - Lena (99-8119) when she is missing, with a synthetic address and SEED_PASSWORD, and only
//     when the REQ-118 email she triggers cannot reach a real inbox;
//   - Adam's synthetic wallet credit and installment, once Adam has authorized them.
// An existing Lena, every password, every email and every other record are left untouched.
import bcrypt from 'bcryptjs';
import { assignAdvisor } from '../services/advisorAssignment.service.js';
import { setAccountActive } from '../services/user.service.js';
import { applyFixtures, loadFixtureState, planFixtures } from './data/studentFixtures.js';
import { verifyLena } from './studentFixtureChecks.js';

export async function installStudentFixtures({ env, password }) {
  const state = await loadFixtureState();
  const plan = planFixtures(state, {
    env,
    existingLena: false,
    // Not part of the env schema: read straight from the (owner's) environment
    lenaEmail: process.env.LENA_LOGIN_EMAIL,
  });
  if (plan.blocked.length) throw new Error(plan.blocked.join('; '));
  if (!plan.lena.length && !plan.adam.length) return 'Test students: nothing to add.';

  if (plan.lena.length) {
    const failed = (await verifyLena(state, plan.lenaHistory, null)).filter((check) => !check.ok);
    if (failed.length)
      throw new Error(`Lena not created: ${failed.map((check) => check.label).join('; ')}`);
  }
  await applyFixtures(state, plan, { password, assignAdvisor, setAccountActive, bcrypt });
  return [
    plan.lena.length && 'Lena El Otefy (99-8119) test student added',
    plan.adam.length && "Adam's synthetic wallet credit and installment added",
  ]
    .filter(Boolean)
    .join('; ')
    .concat('.');
}

// Seeder registry entry: `npm run seed` creates the test students too, so they exist after a
// reseed whether the app then starts with `npm run dev` or `npm start`. A blocked install (for
// example SMTP without EMAIL_OVERRIDE_TO) is reported, and the rest of the seed still succeeds.
export const studentFixturesSeeder = {
  name: 'Lena and Adam test students',
  async run(context) {
    const { env } = await import('../config/env.js');
    try {
      return await installStudentFixtures({ env, password: context.password });
    } catch (error) {
      return `skipped: ${error.message}`;
    }
  },
};
