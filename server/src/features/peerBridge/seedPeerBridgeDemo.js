// Opt-in PeerBridge fixture setup. It creates only PeerBridge settings; existing project fixtures
// already provide CourseResult records, so this script never adds or changes academic results.
// Dry run: node server/src/features/peerBridge/seedPeerBridgeDemo.js
// Apply:    node server/src/features/peerBridge/seedPeerBridgeDemo.js --apply --expect-db <name>
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../../config/db.js';
import { env } from '../../config/env.js';
import { PEER_BRIDGE_SETTINGS_KEY } from './peerBridge.constants.js';
import { PeerBridgeSettings } from './models/PeerBridgeSettings.js';

async function run() {
  const apply = process.argv.includes('--apply');
  const expectDbIndex = process.argv.indexOf('--expect-db');
  const expectedDb = expectDbIndex >= 0 ? process.argv[expectDbIndex + 1] : null;

  if (!apply) {
    console.info(
      'Dry run: would create default PeerBridge settings only. Add --apply --expect-db <name> to write.',
    );
    return;
  }
  if (!expectedDb) throw new Error('Pass --expect-db with the exact target database name');
  if (env.isProduction) throw new Error('PeerBridge demo fixtures cannot run in production');

  await connectDB();
  try {
    if (mongoose.connection.name !== expectedDb) {
      throw new Error(`Connected to "${mongoose.connection.name}", expected "${expectedDb}"`);
    }
    const result = await PeerBridgeSettings.updateOne(
      { key: PEER_BRIDGE_SETTINGS_KEY },
      { $setOnInsert: { key: PEER_BRIDGE_SETTINGS_KEY } },
      { upsert: true, setDefaultsOnInsert: true, runValidators: true },
    );
    console.info(
      result.upsertedCount ? 'Default PeerBridge settings created' : 'Settings already exist',
    );
  } finally {
    await disconnectDB();
  }
}

const invokedDirectly =
  process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  run().catch(async (error) => {
    console.error(error.message);
    if (mongoose.connection.readyState !== 0) await disconnectDB();
    process.exitCode = 1;
  });
}
