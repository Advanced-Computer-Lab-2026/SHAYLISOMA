import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const TARGET_DB = 'peerbridge_audit_test_20261208';
const FEATURE_DIR = path.dirname(fileURLToPath(import.meta.url));
const SERVER_DIR = path.resolve(FEATURE_DIR, '../../..');
const REPO_DIR = path.resolve(SERVER_DIR, '..');
const inheritedEnv = { ...process.env };
const rows = [];
let targetUri;
let childEnv;
let apiProcess;
let apiWasStarted = false;
let apiStopped = false;
let destructiveWorkStarted = false;
let stoppingApi = false;
let apiExitedUnexpectedly = false;
const apiLogLines = [];
const apiLogBuffers = { stdout: '', stderr: '' };
const sensitiveStrings = [];

const VERIFY_DB_SCRIPT = `
import mongoose from 'mongoose';
const target = '${TARGET_DB}';
const codeOf = (error) => error?.code === undefined ? 'undefined' : String(error.code).replace(/[^A-Za-z0-9_.-]/g, '_');
try {
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 12000, minPoolSize: 0 });
  const name = mongoose.connection.name;
  await mongoose.disconnect();
  if (name !== target) {
    process.stdout.write('TARGET_DATABASE_MISMATCH=' + name + '\\n');
    process.exitCode = 2;
  } else {
    process.stdout.write('TARGET_DATABASE_VERIFIED\\n');
  }
} catch (error) {
  await mongoose.disconnect().catch(() => {});
  process.stdout.write('DATABASE_CHECK_ERROR=' + (error?.name ?? 'unknown') + ';code=' + codeOf(error) + '\\n');
  process.exitCode = 1;
}
`;

const DROP_DB_SCRIPT = `
import mongoose from 'mongoose';
const target = '${TARGET_DB}';
const codeOf = (error) => error?.code === undefined ? 'undefined' : String(error.code).replace(/[^A-Za-z0-9_.-]/g, '_');
try {
  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 12000, minPoolSize: 0 });
  if (mongoose.connection.name !== target) {
    process.stdout.write('TARGET_DATABASE_MISMATCH=' + mongoose.connection.name + '\\n');
    process.exitCode = 2;
  } else {
    const result = await mongoose.connection.dropDatabase();
    if (!result?.ok) throw Object.assign(new Error(), { name: 'DropDatabaseError', code: 'DROP_NOT_CONFIRMED' });
    let verification = 'database-listing';
    try {
      const listing = await mongoose.connection.db.admin().command({ listDatabases: 1, nameOnly: true, filter: { name: target } });
      if ((listing.databases ?? []).some((database) => database.name === target))
        throw Object.assign(new Error(), { name: 'DropDatabaseError', code: 'DATABASE_STILL_LISTED' });
    } catch (error) {
      if (
        ![13, 18].includes(error?.code) &&
        !['Unauthorized', 'CommandNotFound'].includes(error?.codeName) &&
        !/not authorized|not permitted/i.test(error?.message ?? '')
      )
        throw error;
      verification = 'empty-collections';
      const remaining = await mongoose.connection.db.listCollections().toArray();
      if (remaining.length) throw Object.assign(new Error(), { name: 'DropDatabaseError', code: 'COLLECTIONS_REMAIN' });
    }
    process.stdout.write('DROP_CONFIRMED=' + verification + '\\n');
  }
} catch (error) {
  process.stdout.write('DROP_ERROR=' + (error?.name ?? 'unknown') + ';code=' + codeOf(error) + '\\n');
  process.exitCode = 1;
} finally {
  await mongoose.disconnect().catch(() => {});
}
`;

class AuditFailure extends Error {
  constructor(step, actual, expected, request = step) {
    super(step);
    this.name = step;
    this.step = step;
    this.actual = actual;
    this.expected = expected;
    this.request = request;
  }
}

function addRow(name, status, details = {}) {
  rows.push({ name, status, ...details });
}

function progress(step) {
  process.stdout.write(`[${new Date().toISOString()}] ${step}\n`);
}

async function loadEnvValues() {
  const envPath = path.join(SERVER_DIR, '.env');
  const source = await readFile(envPath, 'utf8');
  try {
    const dotenv = await import('dotenv');
    return dotenv.parse(source);
  } catch (error) {
    if (error?.code !== 'ERR_MODULE_NOT_FOUND') throw error;
    // The server itself uses Node's dotenv-compatible loader; no package install is needed.
    const saved = new Map(Object.entries(process.env));
    for (const key of ['MONGO_URI', 'JWT_SECRET', 'SEED_PASSWORD']) delete process.env[key];
    try {
      process.loadEnvFile(envPath);
      return {
        MONGO_URI: process.env.MONGO_URI,
        JWT_SECRET: process.env.JWT_SECRET,
        SEED_PASSWORD: process.env.SEED_PASSWORD,
      };
    } finally {
      for (const key of Object.keys(process.env)) if (!saved.has(key)) delete process.env[key];
      for (const [key, value] of saved) process.env[key] = value;
    }
  }
}

function buildTargetUri(rawValue) {
  const base = String(rawValue ?? '').trim().replace(/^("|')(.*)\1$/s, '$2').trim();
  if (!/^mongodb(?:\+srv)?:\/\//i.test(base))
    throw new AuditFailure('Read server/.env', 'MONGO_URI is missing or has an unsupported scheme', 'mongodb:// or mongodb+srv:// URI');

  const match = /^(mongodb(?:\+srv)?:\/\/[^/?#]+)(?:\/([^?]*))?(\?[\s\S]*)?$/i.exec(base);
  if (!match)
    throw new AuditFailure('Build throwaway URI', 'URI structure was not recognized', 'scheme + authority + optional database path + options');

  const rebuilt = `${match[1]}/${TARGET_DB}${match[3] ?? ''}`;
  if (!rebuilt.startsWith(`${match[1]}/${TARGET_DB}`))
    throw new AuditFailure('Build throwaway URI', 'database-name replacement failed', TARGET_DB);
  return rebuilt;
}

function safeErrorCode(error) {
  const code = error?.code;
  return code === undefined ? 'undefined' : String(code).replace(/[^A-Za-z0-9_.-]/g, '_');
}

function captureApiChunk(stream, chunk) {
  const parts = `${apiLogBuffers[stream]}${chunk}`.split(/\r?\n/);
  apiLogBuffers[stream] = parts.pop() ?? '';
  apiLogLines.push(...parts);
  if (apiLogLines.length > 2000) apiLogLines.splice(0, apiLogLines.length - 2000);
}

function flushApiBuffers() {
  for (const stream of ['stdout', 'stderr']) {
    if (apiLogBuffers[stream]) apiLogLines.push(apiLogBuffers[stream]);
    apiLogBuffers[stream] = '';
  }
}

async function verifyTarget() {
  const result = await runChild(
    process.execPath,
    ['--input-type=module', '-e', VERIFY_DB_SCRIPT],
    { capture: true, step: 'Verify target database', timeoutMs: 30_000 },
  );
  if (result.code !== 0 || result.stdout.trim() !== 'TARGET_DATABASE_VERIFIED')
    throw new AuditFailure(
      'Verify target database',
      result.stdout.trim() || `child exit code ${result.code ?? result.signal}`,
      `connected database name equals ${TARGET_DB}`,
    );
}

function runChild(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const step = options.step ?? 'Child process';
    const timeoutMs = options.timeoutMs ?? 180_000;
    const child = spawn(command, args, {
      cwd: options.cwd ?? REPO_DIR,
      env: options.env ?? childEnv,
      windowsHide: true,
      shell: false,
      stdio: options.capture ? ['ignore', 'pipe', 'pipe'] : 'ignore',
    });
    let stdout = '';
    let stderr = '';
    let settled = false;
    let timedOut = false;
    const timeoutFailure = () => new AuditFailure(step, `child timed out after ${timeoutMs} ms`, 'child exits before the timeout');
    const settle = (callback, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutHandle);
      callback(value);
    };
    const timeoutHandle = setTimeout(async () => {
      timedOut = true;
      progress(`${step} timed out`);
      try {
        await killChildByPid(child);
      } catch {
        try {
          if (child.pid && child.exitCode === null && child.signalCode === null) process.kill(child.pid, 'SIGKILL');
        } catch {
          // The child may exit while the timeout handler is killing it.
        }
      }
      settle(reject, timeoutFailure());
    }, timeoutMs);
    if (options.capture) {
      child.stdout.setEncoding('utf8');
      child.stderr.setEncoding('utf8');
      child.stdout.on('data', (chunk) => (stdout += chunk));
      child.stderr.on('data', (chunk) => (stderr += chunk));
    }
    child.once('error', (error) => {
      progress(`${step} failed (${error.name ?? 'child process error'})`);
      settle(reject, error);
    });
    child.once('close', (code, signal) => {
      if (timedOut) settle(reject, timeoutFailure());
      else {
        progress(code === 0 ? `${step} completed` : `${step} exited with code ${code ?? signal}`);
        settle(resolve, { code, signal, stdout, stderr, child });
      }
    });
    if (options.onChild) options.onChild(child);
  });
}

async function killChildByPid(child) {
  if (!child.pid || child.exitCode !== null || child.signalCode !== null) return;
  if (process.platform === 'win32') {
    await new Promise((resolve) => {
      const killer = spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
        windowsHide: true,
        shell: false,
        stdio: 'ignore',
      });
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(() => {
        try {
          if (killer.exitCode === null && killer.signalCode === null) killer.kill('SIGKILL');
        } catch {
          // The taskkill process may exit between the state check and kill call.
        }
        finish();
      }, 10_000);
      killer.once('error', finish);
      killer.once('close', finish);
    });
  } else {
    try {
      process.kill(child.pid, 'SIGKILL');
    } catch {
      try {
        child.kill('SIGKILL');
      } catch {
        // The child may already have exited.
      }
    }
  }
  if (child.exitCode === null && child.signalCode === null) {
    try {
      child.kill('SIGKILL');
    } catch {
      // The child may already have exited.
    }
  }
}

async function freePort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const port = server.address().port;
  await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  return port;
}

async function waitForApi(baseUrl, child) {
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null || child.signalCode !== null) {
      apiExitedUnexpectedly = !stoppingApi;
      progress('API readiness check failed because the process exited');
      throw new AuditFailure(
        'Start API',
        `process exited ${child.exitCode ?? child.signalCode}`,
        'API ready on selected free port',
      );
    }
    try {
      const response = await fetch(`${baseUrl}/auth/me`, { signal: AbortSignal.timeout(1000) });
      if ([200, 401].includes(response.status)) {
        progress('API readiness check passed');
        return;
      }
    } catch {
      // Retry until ready or until the startup deadline.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  progress('API readiness check failed after 30 seconds');
  throw new AuditFailure('API readiness check', 'timed out after 30 seconds', 'API ready on selected free port');
}

async function stopApi() {
  if (!apiProcess) return;
  const child = apiProcess;
  if (child.exitCode !== null || child.signalCode !== null) {
    apiProcess = null;
    apiStopped = true;
    return;
  }
  stoppingApi = true;
  try {
    child.kill('SIGTERM');
    if (!(await waitForExit(child, 10000))) {
      if (process.platform === 'win32' && child.pid) {
        const killer = spawn('taskkill', ['/PID', String(child.pid), '/T', '/F'], {
          cwd: REPO_DIR,
          env: inheritedEnv,
          windowsHide: true,
          stdio: 'ignore',
          shell: false,
        });
        killer.on('error', () => {});
        await waitForExit(killer, 3000);
        if (killer.exitCode === null && killer.signalCode === null) {
          killer.kill('SIGKILL');
          await waitForExit(killer, 1000);
        }
      }
      if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
      await waitForExit(child, 2000);
    }
  } catch {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    await waitForExit(child, 2000).catch(() => false);
  } finally {
    apiProcess = null;
    apiStopped = child.exitCode !== null || child.signalCode !== null;
    stoppingApi = false;
  }
}

function waitForExit(child, timeoutMs) {
  if (child.exitCode !== null || child.signalCode !== null) return Promise.resolve(true);
  return new Promise((resolve) => {
    let settled = false;
    const finish = (exited) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      child.removeListener('exit', onExit);
      resolve(exited);
    };
    const onExit = () => finish(true);
    const timer = setTimeout(() => finish(false), timeoutMs);
    child.once('exit', onExit);
    if (child.exitCode !== null || child.signalCode !== null) finish(true);
  });
}

function printApiTail() {
  let lines = [...apiLogLines, ...Object.values(apiLogBuffers)].filter(Boolean);
  for (const secret of [...new Set(sensitiveStrings)].filter(Boolean).sort((a, b) => b.length - a.length))
    lines = lines.map((line) => line.split(secret).join('[REDACTED]'));
  lines = lines.map((line) =>
    line
      .replace(/mongodb(?:\+srv)?:\/\/[^\s"'<>]+/gi, '[REDACTED_URI]')
      .replace(/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]*/g, '[REDACTED_TOKEN]')
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[REDACTED_EMAIL]')
      .replace(/\b(?:[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?\.)+[A-Z]{2,}\b/gi, '[REDACTED_HOST]')
      .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, '[REDACTED_HOST]'),
  );
  for (const line of lines.slice(-20)) console.log(`API: ${line}`);
}

function renderReport() {
  const nameWidth = Math.max(24, ...rows.map((row) => row.name.length));
  console.log('STATUS       | CHECK'.padEnd(nameWidth + 15));
  console.log('-'.repeat(nameWidth + 15));
  for (const row of rows) console.log(`${row.status.padEnd(12)} | ${row.name}`);
  for (const row of rows.filter((item) => item.status === 'FAIL')) {
    console.log(`FAIL REQUEST: ${row.request ?? row.name}`);
    console.log(`FIELD: ${row.fieldPath ?? 'request/response'}`);
    console.log(`ACTUAL: ${row.actual ?? 'no response'}`);
    console.log(`EXPECTED: ${row.expected ?? 'success'}`);
  }
}

async function guardedSeedStep(name, command, args, options = {}) {
  await verifyTarget();
  destructiveWorkStarted = true;
  const result = await runChild(command, args, { ...options, step: name, timeoutMs: 180_000 });
  if (result.code !== 0)
    throw new AuditFailure(name, `child exit code ${result.code ?? result.signal}`, 'child exit code 0');
  addRow(name, 'PASS');
}

async function cleanupDatabase() {
  if (!destructiveWorkStarted) {
    progress('Database cleanup skipped because no destructive seed step ran');
    addRow('Throwaway database cleanup', '[not tested]', { actual: 'no destructive step started', expected: 'drop only the verified target database' });
    return;
  }
  const result = await runChild(
    process.execPath,
    ['--input-type=module', '-e', DROP_DB_SCRIPT],
    { capture: true, step: 'Drop and verify throwaway database', timeoutMs: 30_000 },
  );
  if (result.code !== 0 || !result.stdout.trim().startsWith('DROP_CONFIRMED='))
    throw new AuditFailure(
      'Drop and verify throwaway database',
      result.stdout.match(/DROP_ERROR=[^\r\n]+/)?.[0] ??
        result.stdout.match(/TARGET_DATABASE_MISMATCH=[^\r\n]+/)?.[0] ??
        `child exit code ${result.code ?? result.signal}`,
      `only ${TARGET_DB} dropped and absent from database listing`,
      'dropDatabase and post-drop verification',
    );
  addRow(`Drop and verify throwaway database (${result.stdout.trim().slice('DROP_CONFIRMED='.length)})`, 'PASS');
}

async function main() {
  const envValues = await loadEnvValues();
  progress('Environment loaded');
  targetUri = buildTargetUri(envValues.MONGO_URI);
  progress('Throwaway database URI built in memory');
  const jwtSecret = randomBytes(32).toString('hex');
  const seedPassword = randomBytes(24).toString('base64url');
  for (const value of Object.values(envValues))
    if (typeof value === 'string' && value) sensitiveStrings.push(value);
  sensitiveStrings.push(targetUri, jwtSecret, seedPassword);
  const authority = /^(?:mongodb(?:\+srv)?:\/\/)([^/?#]+)/i.exec(targetUri)?.[1] ?? '';
  const at = authority.lastIndexOf('@');
  if (at >= 0) sensitiveStrings.push(authority.slice(0, at));
  const hostAndPort = at >= 0 ? authority.slice(at + 1) : authority;
  sensitiveStrings.push(hostAndPort, hostAndPort.split(':')[0]);
  childEnv = {
    ...inheritedEnv,
    NODE_ENV: 'development',
    MONGO_URI: targetUri,
    JWT_SECRET: jwtSecret,
    SEED_PASSWORD: seedPassword,
    PORT: '5000',
  };

  await verifyTarget();
  addRow('Atlas target database verified', 'PASS');

  await guardedSeedStep(
    'Base project seed',
    process.execPath,
    [path.join(SERVER_DIR, 'src/seed/seed.js')],
    { cwd: SERVER_DIR },
  );
  await guardedSeedStep(
    'PeerBridge demo seed',
    process.execPath,
    [
      path.join(FEATURE_DIR, 'seedPeerBridgeDemo.js'),
      '--apply',
      '--expect-db',
      TARGET_DB,
      '--demo-data',
    ],
  );

  const port = await freePort();
  progress('Free API port selected');
  childEnv.PORT = String(port);
  childEnv.PEERBRIDGE_AUDIT_BASE_URL = `http://127.0.0.1:${port}/api`;
  apiProcess = spawn(process.execPath, ['src/server.js'], {
    cwd: SERVER_DIR,
    env: childEnv,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  apiProcess.stdout.setEncoding('utf8');
  apiProcess.stderr.setEncoding('utf8');
  apiProcess.stdout.on('data', (chunk) => captureApiChunk('stdout', chunk));
  apiProcess.stderr.on('data', (chunk) => captureApiChunk('stderr', chunk));
  apiProcess.once('exit', () => {
    flushApiBuffers();
    if (!stoppingApi) apiExitedUnexpectedly = true;
  });
  apiWasStarted = true;
  await new Promise((resolve, reject) => {
    apiProcess.once('spawn', () => {
      progress('API process spawned');
      resolve();
    });
    apiProcess.once('error', (error) => {
      progress(`API process failed to spawn (${error.name ?? 'error'})`);
      reject(error);
    });
  });
  await waitForApi(childEnv.PEERBRIDGE_AUDIT_BASE_URL, apiProcess);
  addRow(`API started on selected free port ${port}`, 'PASS');
  progress('API startup step completed');

  const testResult = await runChild(
    process.execPath,
    ['--test', '--test-timeout=60000', path.join(FEATURE_DIR, 'peerBridge.audit.test.js')],
    { capture: true, step: 'PeerBridge API audit tests', timeoutMs: 300_000 },
  );
  const marker = testResult.stdout.match(/PEERBRIDGE_AUDIT_RESULTS=(\[[^\r\n]*\])/);
  if (marker) {
    for (const testRow of JSON.parse(marker[1])) addRow(testRow.name, testRow.status, testRow);
  }
  if (testResult.code !== 0)
    throw new AuditFailure('PeerBridge API audit tests', `test process exit code ${testResult.code}`, 'all API audit tests pass');
  if (!marker) throw new AuditFailure('PeerBridge API audit report', 'structured test report missing', 'structured PASS/FAIL results');
}

async function runSafely() {
  try {
    await main();
  } catch (error) {
    progress(`Runner step failed (${error?.name ?? 'Error'})`);
    if (error instanceof AuditFailure) {
      addRow(error.step, 'FAIL', {
        request: error.request,
        actual: error.actual,
        expected: error.expected,
      });
    } else {
      addRow('Runner', 'FAIL', {
        request: 'run Phase 2 audit runner',
        actual: `${error?.name ?? 'Error'} code=${safeErrorCode(error)}`,
        expected: 'runner completes without error',
      });
    }
  } finally {
    try {
      await stopApi();
      progress('API shutdown step completed');
      if (apiWasStarted && apiStopped) addRow('API stopped', 'PASS');
      else if (!apiWasStarted) addRow('API shutdown', '[not tested]');
      else addRow('API stopped', 'FAIL', {
        request: 'stop API child process',
        actual: 'child still had no exit or signal code after termination attempts',
        expected: 'API child process exited',
      });
    } catch (error) {
      progress('API shutdown step failed');
      addRow('API stopped', 'FAIL', {
        request: 'stop API child process',
        actual: `${error?.name ?? 'Error'} code=${safeErrorCode(error)}`,
        expected: 'API child process exited',
      });
    }

    try {
      await cleanupDatabase();
      progress('Database cleanup step completed');
    } catch (error) {
      progress('Database cleanup step failed');
      addRow('Drop and verify throwaway database', 'FAIL', {
        request: 'verify target database name, drop it, and confirm it is absent',
        actual: error?.actual ?? `${error?.name ?? 'Error'} code=${safeErrorCode(error)}`,
        expected: `only ${TARGET_DB} dropped and absent`,
      });
    }

    addRow('Standalone MongoDB fallback', '[not tested]', {
      actual: 'Phase 2 target is Atlas, which supports transactions',
      expected: 'standalone-only fallback is explicitly not tested',
    });
    if (rows.some((row) => row.status === 'FAIL')) process.exitCode = 1;
    try {
      renderReport();
      progress('Audit report rendered');
    } catch {
      process.stdout.write('FAIL | report rendering\n');
      process.exitCode = 1;
    }
    if (apiExitedUnexpectedly || rows.some((row) => row.status === 'FAIL')) {
      try {
        printApiTail();
      } catch {
        process.stdout.write('API log tail unavailable\n');
      }
    }
  }
}

runSafely().catch((error) => {
  addRow('Runner unexpected rejection', 'FAIL', {
    request: 'complete cleanup and print the audit report',
    actual: `${error?.name ?? 'Error'} code=${safeErrorCode(error)}`,
    expected: 'cleanup attempted and report printed',
  });
  process.exitCode = 1;
  try {
    renderReport();
    if (apiExitedUnexpectedly || apiLogLines.length || Object.values(apiLogBuffers).some(Boolean)) printApiTail();
  } catch {
    process.stdout.write('FAIL | report rendering\n');
  }
});
