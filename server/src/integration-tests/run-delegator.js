import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import mongoose from 'mongoose';

const demo = process.argv[2] === '--demo';
if (process.argv.length > (demo ? 3 : 2))
  throw Error('Usage: node server/src/integration-tests/run-delegator.js [--demo]');
const reservation = createServer().listen(0, '127.0.0.1');
await once(reservation, 'listening');
const port = reservation.address().port;
await new Promise((resolve) => reservation.close(resolve));
const path = await mkdtemp(join(tmpdir(), 'advisa-delegator-'));
const set = 'delegator';
const address = '127.0.0.1:' + port;
const uri = 'mongodb://' + address + '/?replicaSet=' + set;
const mongo = spawn(
  process.env.DELEGATOR_TEST_MONGOD ?? 'mongod',
  [
    '--dbpath',
    path,
    '--bind_ip',
    '127.0.0.1',
    '--port',
    String(port),
    '--replSet',
    set,
    '--logpath',
    join(path, 'mongod.log'),
  ],
  { stdio: 'ignore', windowsHide: true },
);
let spawnError;
mongo.on('error', (error) => {
  spawnError = error;
});

try {
  let connection;
  for (let attempt = 0; attempt < 25 && !connection; attempt++) {
    if (spawnError) throw spawnError;
    if (mongo.exitCode !== null) throw Error('Disposable MongoDB stopped. Inspect ' + path);
    try {
      connection = await mongoose
        .createConnection('mongodb://' + address + '/admin?directConnection=true', {
          serverSelectionTimeoutMS: 500,
        })
        .asPromise();
    } catch {
      await delay(250);
    }
  }
  if (!connection) throw Error('Disposable MongoDB did not start');
  try {
    await connection.db
      .admin()
      .command({ replSetInitiate: { _id: set, members: [{ _id: 0, host: address }] } });
  } finally {
    await connection.close();
  }
  if (!demo) {
    const child = spawn(
      process.execPath,
      [
        '--test',
        'server/src/integration-tests/delegator-execution.test.js',
        'server/src/integration-tests/delegator-evaluation.test.js',
        'server/src/integration-tests/delegator-schedule-coverage.test.js',
        'server/src/integration-tests/workflow-notifications.test.js',
        'server/src/integration-tests/demo-credential-provisioning.test.js',
        'server/src/integration-tests/notification-delivery-regressions.test.js',
      ],
      {
        stdio: 'inherit',
        env: {
          ...process.env,
          DELEGATOR_TEST_MONGO_URI: uri,
          SCHEDULE_TEST_MONGO_URI: uri,
          MONGO_URI: uri,
          SMTP_HOST: '',
        },
      },
    );
    const [code] = await once(child, 'exit');
    process.exitCode = code ?? 1;
  } else {
    Object.assign(process.env, {
      NODE_ENV: 'production',
      MONGO_URI: uri,
      JWT_SECRET: randomBytes(32).toString('hex'),
      SMTP_HOST: '',
      STRIPE_SECRET_KEY: '',
      STRIPE_WEBHOOK_SECRET: '',
      GOOGLE_CLIENT_ID: '',
      GOOGLE_CLIENT_SECRET: '',
      CALENDAR_ENCRYPTION_KEY: '',
    });
    const { createApp } = await import('../app.js');
    const { createDelegatorScenario } = await import('./helpers/delegatorScenario.js');
    const dbName = 'delegator_' + randomBytes(6).toString('hex');
    await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 15000 });
    await mongoose.connection.syncIndexes();
    await createDelegatorScenario();
    const app = createApp().listen(0, '127.0.0.1');
    await once(app, 'listening');
    console.info(
      'Open http://127.0.0.1:' +
        app.address().port +
        '/login. Press Ctrl+C to stop the disposable demo.',
    );
    await new Promise((resolve) => process.once('SIGINT', resolve));
    await new Promise((resolve) => app.close(resolve));
    if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
  }
} finally {
  await mongoose.disconnect();
  if (mongo.pid && mongo.exitCode === null && !mongo.killed) {
    mongo.kill();
    await once(mongo, 'exit');
  }
}
