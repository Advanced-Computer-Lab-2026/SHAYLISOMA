import mongoose from 'mongoose';
import { env } from './env.js';

let closingOnPurpose = false;
let wasConnected = false;

// `mongodb+srv://` needs DNS SRV + TXT lookups. Some networks, VPNs and antivirus DNS proxies
// block them even though the browser works fine. Explain the fix instead of a cryptic error.
const SRV_DNS_ERROR = /query(Srv|Txt) (ECONNREFUSED|ETIMEOUT|ESERVFAIL|ENOTFOUND)/;
const SRV_HELP = `
💡 Your network is blocking the DNS lookups that "mongodb+srv://" connection strings need.
   Fix: Atlas → your cluster → Connect → Drivers → turn ON "Legacy URI String",
   copy that "mongodb://…" string (replace <db_password>, add your database name after the
   last "/"), and put it in MONGO_URI in server/.env. Or try another network / mobile hotspot.`;

// How long a request waits for a lost database before it fails with a clear 503 (see
// errorHandler). The browser gives up at 20s, so this must stay well below that.
const DB_WAIT_MS = 8000;

// Atlas is ~200ms away from Egypt and opening a connection costs several round trips (TLS).
// Keeping a few connections open means requests that arrive together don't each pay for one.
const CONNECTION_OPTIONS = { minPoolSize: 10, serverSelectionTimeoutMS: DB_WAIT_MS };
mongoose.set('bufferTimeoutMS', DB_WAIT_MS);

export async function connectDB() {
  mongoose.connection.on('disconnected', () => {
    if (wasConnected && !closingOnPurpose) {
      console.warn(
        '⚠️  MongoDB disconnected. Retrying by itself; check your internet if it lasts.',
      );
    }
  });
  mongoose.connection.on('reconnected', () => console.info('✅ MongoDB reconnected'));

  try {
    try {
      await mongoose.connect(env.MONGO_URI, CONNECTION_OPTIONS);
    } catch (error) {
      if (
        error.name !== 'MongooseServerSelectionError' ||
        error.reason?.type !== 'ReplicaSetNoPrimary'
      )
        throw error;
      // Retry initial discovery once without extending the driver's request timeout.
      console.warn('MongoDB primary was not reachable during startup. Retrying once.');
      await mongoose.connect(env.MONGO_URI, CONNECTION_OPTIONS);
    }
  } catch (error) {
    if (SRV_DNS_ERROR.test(error.message)) error.message += `\n${SRV_HELP}`;
    throw error;
  }

  wasConnected = true;
  const { host, name } = mongoose.connection;
  console.info(`✅ MongoDB connected: ${host}/${name}`);
  return mongoose.connection;
}

export async function disconnectDB() {
  closingOnPurpose = true;
  await mongoose.disconnect();
}
