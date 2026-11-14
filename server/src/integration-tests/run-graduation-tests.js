// REQ-103–115: a disposable local replica set, never the application's MongoDB URI.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import mongoose from 'mongoose';

const repo = fileURLToPath(new URL('../../../', import.meta.url));
const mongoExecutable = process.env.GRADUATION_TEST_MONGOD ?? 'mongod';
const portReservation = createServer();
portReservation.listen(0, '127.0.0.1');
await once(portReservation, 'listening');
const port = portReservation.address().port;
await new Promise((resolve) => portReservation.close(resolve));
const directory = await mkdtemp(path.join(tmpdir(), 'p5-graduation-tests-'));
const uri = `mongodb://127.0.0.1:${port}/?replicaSet=p5graduation`;
const mongo = spawn(
  mongoExecutable,
  [
    '--dbpath',
    directory,
    '--port',
    String(port),
    '--bind_ip',
    '127.0.0.1',
    '--replSet',
    'p5graduation',
    '--logpath',
    path.join(directory, 'mongod.log'),
  ],
  { windowsHide: true, stdio: 'ignore' },
);
let spawnError;
mongo.on('error', (error) => {
  spawnError = error;
});
let connection;
try {
  for (let attempt = 0; attempt < 80; attempt++) {
    if (spawnError) throw spawnError;
    if (mongo.exitCode !== null) throw new Error(`Disposable mongod exited; inspect ${directory}`);
    try {
      connection = await mongoose
        .createConnection(`mongodb://127.0.0.1:${port}/admin?directConnection=true`, {
          serverSelectionTimeoutMS: 500,
        })
        .asPromise();
      break;
    } catch {
      await delay(250);
    }
  }
  if (!connection) throw new Error('Disposable MongoDB did not start');
  await connection.db.admin().command({
    replSetInitiate: { _id: 'p5graduation', members: [{ _id: 0, host: `127.0.0.1:${port}` }] },
  });
  let isPrimary = false;
  for (let attempt = 0; attempt < 80; attempt++) {
    if ((await connection.db.admin().command({ hello: 1 })).isWritablePrimary) {
      isPrimary = true;
      break;
    }
    await delay(250);
  }
  if (!isPrimary) throw new Error('Disposable replica set did not elect a primary');
  await connection.close();
  connection = null;
  console.info(`Graduation tests use disposable localhost port ${port}; logs: ${directory}`);
  const tests = spawn(
    process.execPath,
    [
      '--test',
      'server/src/models/graduationModels.test.js',
      'server/src/services/graduationAcademic.service.test.js',
      'server/src/services/graduationReview.service.test.js',
      'server/src/integration-tests/graduation-plans.test.js',
      'server/src/integration-tests/graduation-review.test.js',
      'server/src/integration-tests/graduation-student-plans.test.js',
      'server/src/integration-tests/graduation-student-exits.test.js',
      'server/src/integration-tests/graduation-student-ui.test.js',
    ],
    {
      cwd: repo,
      windowsHide: true,
      stdio: 'inherit',
      env: { ...process.env, NODE_ENV: 'test', SCHEDULE_TEST_MONGO_URI: uri, MONGO_URI: uri },
    },
  );
  const [code] = await once(tests, 'exit');
  process.exitCode = code ?? 1;
} finally {
  if (connection) await connection.close();
  // Only terminate the child created above; existing MongoDB processes are untouched.
  if (mongo.pid && mongo.exitCode === null) {
    const stopped = once(mongo, 'exit');
    mongo.kill();
    await stopped;
  }
}
