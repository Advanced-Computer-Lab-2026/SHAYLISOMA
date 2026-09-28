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

export async function connectDB() {
  mongoose.connection.on('disconnected', () => {
    if (wasConnected && !closingOnPurpose) console.warn('⚠️  MongoDB disconnected');
  });

  try {
    await mongoose.connect(env.MONGO_URI);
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
