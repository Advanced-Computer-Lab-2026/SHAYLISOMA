// `npm run seed` — WIPES your database and rebuilds the evaluation data (AGENTS.md §11): every
// seeder in seeders.js, then the Sprint 2 evaluation students (original 12-student layout).
// Running it again resets every scenario to its starting state.
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import '../models/index.js';
import { seeders } from './seeders.js';
import { evaluationReadiness, installEvaluationFixtures } from './evaluationFixtures.js';

if (!env.SEED_PASSWORD || env.SEED_PASSWORD.length < 8) {
  console.error('❌ Set SEED_PASSWORD (min 8 characters) in server/.env before seeding.');
  process.exit(1);
}
if (env.isProduction) {
  console.error('❌ npm run seed wipes the database: it never runs with NODE_ENV=production.');
  process.exit(1);
}

// Records no seed can recreate: Google Calendar OAuth connections (REQ-116) and emails already
// delivered to a real inbox (EMAIL_REAL_RECIPIENTS, e.g. a REQ-118 receipt). A database holding
// them is someone's prepared data, so wiping it needs its exact name in SEED_CONFIRM_RESET.
async function irreplaceableRecords(db) {
  const realInboxes = (env.EMAIL_REAL_RECIPIENTS ?? '')
    .split(',')
    .map((address) => address.trim().toLowerCase())
    .filter(Boolean);
  const owners = realInboxes.length
    ? await db
        .collection('users')
        .find({ email: { $in: realInboxes } }, { projection: { _id: 1 } })
        .toArray()
    : [];
  const [calendarConnections, realEmailReceipts] = await Promise.all([
    db.collection('calendarconnections').countDocuments(),
    owners.length
      ? db.collection('notificationdeliveries').countDocuments({
          channel: 'EMAIL',
          state: 'DELIVERED',
          recipient: { $in: owners.map(({ _id }) => _id) },
        })
      : 0,
  ]);
  return { calendarConnections, realEmailReceipts };
}

const started = Date.now();
const warnings = [];

try {
  await connectDB();
  const dbName = mongoose.connection.name;
  const kept = await irreplaceableRecords(mongoose.connection.db);
  if (
    (kept.calendarConnections || kept.realEmailReceipts) &&
    process.env.SEED_CONFIRM_RESET !== dbName
  ) {
    console.error(
      `❌ Not wiping "${dbName}": it holds ${kept.calendarConnections} Google Calendar connection(s) ` +
        `and ${kept.realEmailReceipts} email receipt(s) from real inboxes, which a seed cannot recreate.\n` +
        `   Point MONGO_URI at another database, or back this one up and confirm with ` +
        `SEED_CONFIRM_RESET=${dbName}.`,
    );
    process.exitCode = 1;
  } else {
    console.info(`🧹 Wiping database "${dbName}" …`);
    await mongoose.connection.dropDatabase();
    await mongoose.connection.syncIndexes();

    // Seeders share a context so later ones can use what earlier ones created.
    const context = { password: env.SEED_PASSWORD };
    if (process.env.SKIP_GRADUATION_SEED === '1')
      console.info('   ⏭ Graduation terms and exit exams seeder skipped (SKIP_GRADUATION_SEED=1)');
    for (const seeder of seeders) {
      const summary = await seeder.run(context);
      if (typeof summary === 'string' && summary.startsWith('skipped:'))
        warnings.push(`${seeder.name} ${summary}`);
      console.info(`   ✓ ${seeder.name}${summary ? ` — ${summary}` : ''}`);
    }

    // Runs after the registry (not inside it): its non-matching swap student keeps an unprocessed
    // template schedule on purpose, which the registry's team schedule test does not allow.
    const batch = await installEvaluationFixtures({
      password: env.SEED_PASSWORD,
      layout: 'original',
    });
    if (batch.status !== 'READY') throw new Error(`Sprint 2 evaluation students: ${batch.reason}`);
    console.info(
      `   ✓ Sprint 2 evaluation students — ${batch.inserted} records, ${batch.layout} 12-student layout`,
    );

    // Item 10 (live SMTP, Stripe and Google OAuth) is never seeded on purpose.
    for (const check of await evaluationReadiness())
      if (check.item !== 10 && check.status !== 'READY')
        warnings.push(`Evaluation check ${check.item} ${check.status}: ${check.detail}`);

    for (const warning of warnings) console.warn(`   ⚠ ${warning}`);
    console.info(`🌱 Seed complete in ${((Date.now() - started) / 1000).toFixed(1)}s`);
    if (warnings.length) process.exitCode = 2;
  }
} catch (error) {
  console.error('❌ Seed failed:', error);
  process.exitCode = 1;
} finally {
  await disconnectDB();
}
