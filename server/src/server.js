import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';

try {
  await connectDB();
} catch (error) {
  console.error('❌ Could not connect to MongoDB. Check MONGO_URI in server/.env\n', error.message);
  process.exit(1);
}

const app = createApp();

app.listen(env.PORT, () => {
  console.info(`🚀 API ready on http://localhost:${env.PORT}/api`);
});
