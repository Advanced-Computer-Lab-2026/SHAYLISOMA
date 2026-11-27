import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { dropLegacyGroupIndex } from './models/ScheduleTemplate.js';
import { createApp } from './app.js';
import { checkEmailSetup } from './utils/email.js';
import { startAlertWorker } from './services/alertWorker.js';

try {
  await connectDB();
  await dropLegacyGroupIndex();
} catch (error) {
  console.error('❌ Could not connect to MongoDB. Check MONGO_URI in server/.env\n', error.message);
  process.exit(1);
}

// npm sets this for the workspace's dev script. Keep normal starts and builds read-only here.
if (
  env.NODE_ENV === 'development' &&
  process.env.npm_lifecycle_event === 'dev' &&
  env.SEED_PASSWORD
) {
  console.info('Checking Person 5 and Person 10 demo logins...');
  try {
    const { syncDemoFixtures } = await import('./seed/demoFixtureSync.js');
    await syncDemoFixtures(env.SEED_PASSWORD);
  } catch (error) {
    console.warn('Demo login sync incomplete:', error.message);
  }
}

const app = createApp();

app.listen(env.PORT, () => {
  console.info(
    env.isProduction
      ? `🚀 Advisa (final build) ready on http://localhost:${env.PORT}`
      : `🚀 API ready on http://localhost:${env.PORT}/api`,
  );
  checkEmailSetup(); // logs whether password-reset emails are really sent (never blocks startup)
  startAlertWorker(); // REQ-117–121: run only in the server process, never in seed/tests importing app.
});
