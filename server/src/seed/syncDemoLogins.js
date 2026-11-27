import { connectDB, disconnectDB } from '../config/db.js';
import { env } from '../config/env.js';
import { syncDemoFixtures } from './demoFixtureSync.js';

try {
  await connectDB();
  await syncDemoFixtures(env.SEED_PASSWORD);
} catch (error) {
  console.error('Could not sync demo logins:', error.message);
  process.exitCode = 1;
} finally {
  await disconnectDB();
}
