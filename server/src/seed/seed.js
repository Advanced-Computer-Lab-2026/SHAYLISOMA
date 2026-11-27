// `npm run seed` — WIPES your database and rebuilds the evaluation data (AGENTS.md §11).
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import '../models/index.js';
import { seeders } from './seeders.js';

if (!env.SEED_PASSWORD || env.SEED_PASSWORD.length < 8) {
  console.error('❌ Set SEED_PASSWORD (min 8 characters) in server/.env before seeding.');
  process.exit(1);
}

const started = Date.now();

try {
  await connectDB();
  const dbName = mongoose.connection.name;
  console.info(`🧹 Wiping database "${dbName}" …`);
  await mongoose.connection.dropDatabase();
  await mongoose.connection.syncIndexes();

  // Seeders share a context so later ones can use what earlier ones created.
  const context = { password: env.SEED_PASSWORD };
  if (process.env.SKIP_GRADUATION_SEED === '1')
    console.info('   ⏭ Graduation terms and exit exams seeder skipped (SKIP_GRADUATION_SEED=1)');
  for (const seeder of seeders) {
    const summary = await seeder.run(context);
    console.info(`   ✓ ${seeder.name}${summary ? ` — ${summary}` : ''}`);
  }

  console.info(`🌱 Seed complete in ${((Date.now() - started) / 1000).toFixed(1)}s`);
} catch (error) {
  console.error('❌ Seed failed:', error);
  process.exitCode = 1;
} finally {
  await disconnectDB();
}
