import { env } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { installDemandDemo } from './data/demandAnalytics.js';

if (env.isProduction || !env.SEED_PASSWORD || env.SEED_PASSWORD.length < 8) {
  console.error(
    'Use a development demo database and configure SEED_PASSWORD (8 or more characters).',
  );
  process.exitCode = 1;
} else {
  try {
    await connectDB();
    console.info(
      `Demand Analytics demo ready: ${await installDemandDemo({ password: env.SEED_PASSWORD })}`,
    );
  } catch (error) {
    console.error('Could not install the Demand Analytics demo:', error.message);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
}
