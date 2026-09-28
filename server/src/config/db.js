import mongoose from 'mongoose';
import { env } from './env.js';

let closingOnPurpose = false;

export async function connectDB() {
  mongoose.connection.on('disconnected', () => {
    if (!closingOnPurpose) console.warn('⚠️  MongoDB disconnected');
  });
  await mongoose.connect(env.MONGO_URI);
  const { host, name } = mongoose.connection;
  console.info(`✅ MongoDB connected: ${host}/${name}`);
  return mongoose.connection;
}

export async function disconnectDB() {
  closingOnPurpose = true;
  await mongoose.disconnect();
}
