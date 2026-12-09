import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { pathToFileURL } from 'node:url';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { z } from 'zod';
import { evaluationScope } from '../utils/delegatorEvaluationIdentity.js';
import { demoFixtureRoles } from './demoCredentialFixtures.js';

class ProvisioningError extends Error {}

function demand(condition, message) {
  if (!condition) throw new ProvisioningError(message);
}

const accountSchema = z.strictObject({
  email: z.email().refine((email) => email === email.toLowerCase()),
  userId: z.string().regex(/^[a-f0-9]{24}$/),
  role: z.enum(['STUDENT', 'ADVISOR', 'COORDINATOR', 'ADMIN']),
  sessionVersion: z.int().nonnegative(),
  approval: z.string().trim().min(1),
});
const groupSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
  label: z.string().trim().min(1),
  origin: z.enum(['rotation', 'numbered-install']).default('rotation'),
  accounts: z.array(accountSchema).min(1).max(100),
});
const manifestSchema = z.strictObject({
  database: z.string().trim().min(1),
  groups: z.array(groupSchema).min(1),
});

function digest(value) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

function fixtureTrust(account) {
  const { email, role, userId } = account;
  const scope = evaluationScope(email);
  if (scope) {
    const [run, key] =
      scope === 'numbered'
        ? /^delegator\.eval\.r(\d{2})\.([^@]+)@/.exec(email).slice(1)
        : [null, /^delegator\.eval\.([^@]+)@/.exec(email)[1]];
    const student = key.startsWith('student');
    const fixtureKey = student ? 'student-' + Number(key.slice(7)) : key;
    const installerVersion = run
      ? 'advisa-delegator-evaluation-v2:' + run
      : 'advisa-delegator-evaluation-v1';
    const expectedId = createHash('sha256')
      .update(installerVersion + ':' + fixtureKey)
      .digest('hex')
      .slice(0, 24);
    demand(
      userId === expectedId && role === (student ? 'STUDENT' : 'ADVISOR'),
      'Delegator manifest identity does not match the installer.',
    );
    return run ? 'delegator-' + run : 'delegator-legacy';
  }
  demand(
    Object.hasOwn(demoFixtureRoles, email) && demoFixtureRoles[email] === role,
    'An account is outside the reviewed fixture catalog.',
  );
  return role === 'ADMIN' || role === 'COORDINATOR' ? 'privileged' : 'fixture';
}

export function validateDemoManifest(input, groupId) {
  const parsed = manifestSchema.safeParse(input);
  demand(
    parsed.success,
    'Invalid manifest shape. Check database, groups and account approval fields.',
  );
  const { database, groups } = parsed.data;
  const names = new Set();
  const emails = new Set();
  const ids = new Set();
  for (const group of groups) {
    demand(!names.has(group.id), 'Duplicate group ID.');
    names.add(group.id);
    const scopes = new Set();
    for (const account of group.accounts) {
      demand(
        !emails.has(account.email) && !ids.has(account.userId),
        'Duplicate account enrollment.',
      );
      emails.add(account.email);
      ids.add(account.userId);
      scopes.add(fixtureTrust(account));
    }
    demand(
      scopes.size === 1,
      'Keep privileged fixtures and each Delegator run in separate groups.',
    );
    if (group.origin === 'numbered-install') {
      demand(
        /^delegator-\d{2}$/.test([...scopes][0]),
        'Install verification is limited to a single numbered run.',
      );
    }
    if (scopes.has('privileged')) {
      const approvals = new Set(group.accounts.map(({ approval }) => approval));
      demand(
        approvals.size === group.accounts.length,
        'Each privileged account needs its own approval reference.',
      );
    }
  }
  const group = groups.find(({ id }) => id === groupId);
  demand(group, 'Group not found.');
  return { database, group };
}

async function snapshots(users, group, increment, session) {
  const byId = new Map(
    (
      await users
        .find(
          { _id: { $in: group.accounts.map(({ userId }) => new mongoose.Types.ObjectId(userId)) } },
          {
            projection: { email: 1, role: 1, isActive: 1, sessionVersion: 1, passwordHash: 1 },
            session,
          },
        )
        .toArray()
    ).map((row) => [String(row._id), row]),
  );
  return group.accounts.map((account) => {
    const row = byId.get(account.userId);
    demand(
      row &&
        row.email === account.email &&
        row.role === account.role &&
        row.isActive === true &&
        (row.sessionVersion ?? 0) === account.sessionVersion + increment &&
        typeof row.passwordHash === 'string',
      'Approved account identity, active status or session version changed: ' + account.email,
    );
    return row;
  });
}

function planFingerprint(target, group, rows) {
  return digest([target, group, rows.map(({ passwordHash }) => passwordHash)]);
}

export async function provisionDemoCredentials({
  mode,
  client,
  database,
  group,
  target,
  confirm,
  password,
  seedPassword,
  retiredPasswords = [],
}) {
  demand(['plan', 'apply', 'verify', 'print-enrollment'].includes(mode), 'Unknown operation.');
  demand(!/(?:prod(?:uction)?|live)/i.test(database), 'Production-named databases are excluded.');
  demand(
    client.db().databaseName === database,
    'The configured database does not match the approved manifest.',
  );
  demand(
    mode !== 'apply' || group.origin !== 'numbered-install',
    'Use verify for freshly installed groups.',
  );
  const users = client.db().collection('users');
  if (mode === 'plan') {
    return {
      fingerprint: planFingerprint(target, group, await snapshots(users, group, 0)),
      count: group.accounts.length,
    };
  }
  demand(
    typeof seedPassword === 'string' && seedPassword.length > 0,
    'Configured seed credential must be available for the reuse check.',
  );
  demand(
    typeof password === 'string' &&
      password.trim() === password &&
      Buffer.byteLength(password) >= 16 &&
      Buffer.byteLength(password) <= 72,
    'Use a dedicated password of 16 to 72 UTF-8 bytes without surrounding whitespace.',
  );
  demand(
    ![seedPassword, ...retiredPasswords].some((value) =>
      Buffer.from(value).subarray(0, 72).equals(Buffer.from(password)),
    ),
    'The dedicated password matches a seed or retired credential.',
  );
  if (mode !== 'apply') {
    const rows = await snapshots(users, group, group.origin === 'numbered-install' ? 0 : 1);
    for (const row of rows) {
      demand(
        await bcrypt.compare(password, row.passwordHash),
        'Dedicated credential verification failed.',
      );
    }
    return mode === 'print-enrollment'
      ? { id: group.id, label: group.label, emails: group.accounts.map(({ email }) => email) }
      : { count: rows.length };
  }
  const replacement = await bcrypt.hash(password, 12);
  return client.withSession((session) =>
    session.withTransaction(async () => {
      const rows = await snapshots(users, group, 0, session);
      demand(
        confirm === planFingerprint(target, group, rows),
        'Approval fingerprint does not match the current credential plan.',
      );
      for (const row of rows) {
        demand(
          !(await bcrypt.compare(password, row.passwordHash)),
          'The dedicated password already authenticates a target account.',
        );
      }
      for (const row of rows) {
        const result = await users.updateOne(
          {
            _id: row._id,
            email: row.email,
            role: row.role,
            isActive: true,
            sessionVersion: row.sessionVersion ?? { $in: [null, 0] },
            passwordHash: row.passwordHash,
          },
          {
            $set: {
              passwordHash: replacement,
              sessionVersion: (row.sessionVersion ?? 0) + 1,
              updatedAt: new Date(),
            },
            $unset: { resetOtpHash: '', resetOtpExpiresAt: '', resetOtpAttempts: '' },
          },
          { session },
        );
        demand(result.modifiedCount === 1, 'An approved account changed during provisioning.');
      }
      return { count: rows.length };
    }),
  );
}

export async function readMasked(label) {
  demand(
    process.stdin.isTTY && process.stderr.isTTY,
    'A private interactive terminal is required for password input.',
  );
  process.stderr.write(label);
  const silent = new Writable({
    write(_chunk, _encoding, callback) {
      callback();
    },
  });
  const reader = createInterface({
    input: process.stdin,
    output: silent,
    terminal: true,
    historySize: 0,
  });
  const signal = new AbortController();
  reader.on('SIGINT', () => signal.abort());
  try {
    return await reader.question('', { signal: signal.signal });
  } finally {
    reader.close();
    process.stderr.write('\n');
  }
}

async function main() {
  try {
    process.loadEnvFile(new URL('../../.env', import.meta.url));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  demand(
    (process.env.NODE_ENV ?? 'development') === 'development',
    'Credential provisioning is development-only.',
  );
  const [operation, ...args] = process.argv.slice(2);
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      manifest: { type: 'string' },
      group: { type: 'string' },
      confirm: { type: 'string' },
    },
  });
  const mode = operation?.replace(/^--/, '');
  demand(
    positionals.length === 0 &&
      ['plan', 'apply', 'verify', 'print-enrollment'].includes(mode) &&
      values.manifest &&
      values.group &&
      (mode === 'apply') === Boolean(values.confirm),
    'Usage: provisionDemoCredentials.js <plan|apply|verify|print-enrollment> --manifest FILE --group GROUP [--confirm PLAN]',
  );
  const { database, group } = validateDemoManifest(
    JSON.parse(await readFile(values.manifest, 'utf8')),
    values.group,
  );
  const uri = process.env.MONGO_URI;
  demand(uri, 'MONGO_URI is required.');
  const client = new mongoose.mongo.MongoClient(uri, {
    serverSelectionTimeoutMS: 8000,
    maxPoolSize: 2,
  });
  try {
    await client.connect();
    demand(
      client.db().databaseName === database,
      'The configured database does not match the approved manifest.',
    );
    const password = mode === 'plan' ? undefined : await readMasked('Dedicated group password: ');
    const retiredPasswords = [];
    if (mode === 'apply') {
      demand(
        password === (await readMasked('Confirm dedicated group password: ')),
        'The passwords differ.',
      );
      for (;;) {
        const retired = await readMasked('Retired password to reject (Enter when done): ');
        if (!retired) break;
        retiredPasswords.push(retired);
      }
    }
    const result = await provisionDemoCredentials({
      mode,
      client,
      database,
      group,
      target: digest(uri),
      confirm: values.confirm,
      password,
      seedPassword: process.env.SEED_PASSWORD,
      retiredPasswords,
    });
    console.info(JSON.stringify(result, null, 2));
  } finally {
    await client.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(
      error instanceof ProvisioningError
        ? error.message
        : 'Credential operation failed (' + error.name + ').',
    );
    process.exitCode = 1;
  });
}
