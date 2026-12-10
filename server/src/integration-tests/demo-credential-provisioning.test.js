import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import {
  provisionDemoCredentials,
  validateDemoManifest,
} from '../scripts/provisionDemoCredentials.js';

const mongo = process.env.DELEGATOR_TEST_MONGO_URI;
const cli = 'server/src/scripts/provisionDemoCredentials.js';
const seed = randomBytes(24).toString('hex');
const dedicated = randomBytes(24).toString('hex');
const secondPassword = randomBytes(24).toString('hex');

test(
  'demo credentials are approved, atomic, enrollment-ready and stable at startup',
  {
    skip: !mongo && 'Use the disposable Delegator runner',
  },
  async (t) => {
    const targetUri = new URL(mongo);
    assert.equal(targetUri.hostname, '127.0.0.1');
    assert.equal(targetUri.searchParams.get('replicaSet'), 'delegator');
    const database = 'demo_credentials_' + randomBytes(6).toString('hex');
    targetUri.pathname = '/' + database;
    const client = new mongoose.mongo.MongoClient(targetUri.toString());
    await client.connect();
    const db = client.db();
    const users = db.collection('users');
    const temp = await mkdtemp(join(tmpdir(), 'advisa-credential-manifest-'));
    t.after(async () => {
      try {
        assert.equal(db.databaseName, database);
        await db.dropDatabase();
      } finally {
        await client.close();
        const { realpath } = await import('node:fs/promises');
        const { dirname } = await import('node:path');
        const resolved = await realpath(temp);
        if (dirname(resolved) === (await realpath(tmpdir()))) {
          await rm(resolved, { recursive: true, force: true, maxRetries: 3 });
        }
      }
    });

    const baseHash = await bcrypt.hash(seed, 4);
    const setup = (email, role, fields = {}) => ({
      _id: new mongoose.Types.ObjectId(),
      email,
      role,
      isActive: true,
      passwordHash: baseHash,
      sessionVersion: 0,
      resetOtpHash: 'disposable-reset-record',
      resetOtpAttempts: 2,
      ...fields,
    });
    const p5 = Array.from({ length: 9 }, (_, index) =>
      setup('p5.fixture.' + (9201 + index) + '@student.guc.edu.eg', 'STUDENT', {
        studentProfile: { studentId: '99-' + (9201 + index) },
      }),
    );
    const p10 = Array.from({ length: 17 }, (_, index) =>
      setup('p10.fixture.' + (94001 + index) + '@student.guc.edu.eg', 'STUDENT', {
        studentProfile: { studentId: '99-' + (94001 + index) },
      }),
    );
    const advisor = setup('advisor1.demo@guc.edu.eg', 'ADVISOR', {
      advisorProfile: { isInAdvisingSystem: true },
    });
    const coordinator = setup('coordinator.demo@guc.edu.eg', 'COORDINATOR');
    const administrator = setup('admin.demo@guc.edu.eg', 'ADMIN');
    const ordinary = setup('adam.elebiary@student.guc.edu.eg', 'STUDENT');
    const inactive = setup('normal.student.demo@student.guc.edu.eg', 'STUDENT', {
      isActive: false,
    });
    const numbered = setup('delegator.eval.r73.grad@guc.edu.eg', 'ADVISOR', {
      _id: new mongoose.Types.ObjectId(
        createHash('sha256')
          .update('advisa-delegator-evaluation-v2:73:grad')
          .digest('hex')
          .slice(0, 24),
      ),
      passwordHash: await bcrypt.hash(secondPassword, 4),
    });
    await users.insertMany([
      ...p5,
      ...p10,
      advisor,
      coordinator,
      administrator,
      ordinary,
      inactive,
      numbered,
    ]);
    const approvalFor = (row, approval = 'fixture-owner-approval') => ({
      userId: String(row._id),
      email: row.email,
      role: row.role,
      sessionVersion: 0,
      approval,
    });
    const manifestGroup = (accounts, extra) => ({
      database,
      groups: [{ id: 'demo', label: 'Demo', accounts, ...extra }],
    });
    const validate = (accounts, extra) =>
      validateDemoManifest(manifestGroup(accounts, extra), 'demo');
    const context = { client, target: targetUri.toString(), seedPassword: seed };
    const operate = (approved, mode, extra = {}) =>
      provisionDemoCredentials({
        ...context,
        ...approved,
        mode,
        ...extra,
      });

    await t.test(
      'ordinary, inactive, duplicate, mismatched numbered and mixed privilege are rejected',
      async () => {
        assert.throws(() => validate([approvalFor(ordinary)]), /outside the reviewed fixture/);
        assert.throws(
          () => validate([approvalFor(coordinator), approvalFor(p5[0])]),
          /separate groups/,
        );
        assert.throws(
          () => validate([approvalFor(coordinator), approvalFor(administrator)]),
          /own approval/,
        );
        assert.throws(
          () => validate([approvalFor(p5[0]), approvalFor(p5[0])]),
          /Duplicate account/,
        );
        assert.throws(
          () => validate([{ ...approvalFor(numbered), userId: String(advisor._id) }]),
          /installer/,
        );
        await assert.rejects(operate(validate([approvalFor(inactive)]), 'plan'), /active status/);
        assert.doesNotThrow(() =>
          validate([
            approvalFor(coordinator, 'coordinator-owner'),
            approvalFor(administrator, 'admin-owner'),
          ]),
        );
      },
    );

    await t.test('CLI plan is real and production is rejected before connecting', async () => {
      const path = join(temp, 'approved.json');
      await writeFile(path, JSON.stringify(manifestGroup([approvalFor(p5[0])])));
      const args = [cli, '--plan', '--manifest', path, '--group', 'demo'];
      const env = { ...process.env, MONGO_URI: targetUri.toString(), SEED_PASSWORD: seed };
      const plan = spawnSync(process.execPath, args, {
        env: { ...env, NODE_ENV: 'development' },
        encoding: 'utf8',
      });
      assert.equal(plan.status, 0, plan.stderr);
      assert.match(JSON.parse(plan.stdout).fingerprint, /^[a-f0-9]{64}$/);
      const production = spawnSync(process.execPath, args, {
        env: { ...env, NODE_ENV: 'production' },
        encoding: 'utf8',
      });
      assert.equal(production.status, 1);
      assert.match(production.stderr, /development-only/);
      const apply = spawnSync(
        process.execPath,
        [cli, '--apply', '--manifest', path, '--group', 'demo', '--confirm', 'test'],
        {
          env: { ...env, NODE_ENV: 'development' },
          encoding: 'utf8',
        },
      );
      assert.equal(apply.status, 1);
      assert.match(apply.stderr, /private interactive terminal/);
    });

    const selected = [p5[0], p10[0]];
    const approved = validate(selected.map((row) => approvalFor(row)));
    const { fingerprint } = await operate(approved, 'plan');
    const apply = (password = dedicated, confirm = fingerprint, retiredPasswords = []) =>
      operate(approved, 'apply', { password, confirm, retiredPasswords });

    await t.test(
      'rollback leaves both hashes and versions intact when second update fails',
      async () => {
        await assert.rejects(apply(seed), /seed or retired/);
        await assert.rejects(apply(dedicated, fingerprint, [dedicated]), /seed or retired/);
        await assert.rejects(apply(dedicated, 'wrong'), /fingerprint/);
        await db.command({
          collMod: 'users',
          validator: { $or: [{ _id: { $ne: p10[0]._id } }, { sessionVersion: 0 }] },
        });
        await assert.rejects(apply(), /validation/i);
        const rolledBack = await users
          .find({ _id: { $in: selected.map(({ _id }) => _id) } })
          .toArray();
        assert.equal(rolledBack.length, 2);
        assert.ok(
          rolledBack.every((row) => row.passwordHash === baseHash && row.sessionVersion === 0),
        );
        await db.command({ collMod: 'users', validator: {} });
      },
    );

    await t.test(
      'provisioning invalidates old credentials and emits exact enrollment only after verify',
      async () => {
        assert.deepEqual(await apply(), { count: 2 });
        await assert.rejects(apply(), /session version changed/);
        await assert.rejects(
          operate(approved, 'print-enrollment', { password: secondPassword }),
          /verification failed/,
        );
        assert.deepEqual(await operate(approved, 'verify', { password: dedicated }), { count: 2 });
        assert.deepEqual(await operate(approved, 'print-enrollment', { password: dedicated }), {
          id: 'demo',
          label: 'Demo',
          emails: selected.map(({ email }) => email),
        });
        for (const { _id } of selected) {
          const row = await users.findOne({ _id });
          assert.equal(row.sessionVersion, 1);
          assert.equal(row.resetOtpHash, undefined);
          assert.equal(row.resetOtpAttempts, undefined);
          assert.equal(await bcrypt.compare(seed, row.passwordHash), false);
        }
        assert.deepEqual(await users.findOne({ _id: ordinary._id }), ordinary);
        assert.deepEqual(await users.findOne({ _id: administrator._id }), administrator);
        const installed = validate([approvalFor(numbered)], { origin: 'numbered-install' });
        assert.deepEqual(
          await operate(installed, 'print-enrollment', { password: secondPassword }),
          {
            id: 'demo',
            label: 'Demo',
            emails: [numbered.email],
          },
        );
        await assert.rejects(
          operate(installed, 'apply', { password: dedicated }),
          /freshly installed/,
        );
      },
    );

    await t.test(
      'two new processes running the startup sync preserve provisioned credentials',
      async () => {
        await db.collection('academicterms').insertOne({ isCurrent: true, season: 'WINTER' });
        const script = [
          "import mongoose from 'mongoose';",
          "import { syncDemoFixtures } from './server/src/seed/demoFixtureSync.js';",
          'await mongoose.connect(process.env.MONGO_URI, { autoCreate: false, autoIndex: false });',
          'try { await syncDemoFixtures(process.env.SEED_PASSWORD); } catch (error) {',
          "  if (!error.message.startsWith('Test students:')) throw error;",
          '} finally { await mongoose.disconnect(); }',
        ].join('\n');
        const before = await users.find({ _id: { $in: selected.map(({ _id }) => _id) } }).toArray();
        for (let restart = 0; restart < 2; restart++) {
          const result = spawnSync(process.execPath, ['--input-type=module', '-'], {
            input: script,
            env: {
              ...process.env,
              NODE_ENV: 'development',
              MONGO_URI: targetUri.toString(),
              SEED_PASSWORD: seed,
              SMTP_HOST: '',
              STRIPE_SECRET_KEY: '',
              GOOGLE_CLIENT_ID: '',
              GOOGLE_CLIENT_SECRET: '',
              ADAM_FINANCIAL_FIXTURE_AUTHORIZED: '',
            },
            encoding: 'utf8',
          });
          assert.equal(result.status, 0, result.stderr);
          assert.match(result.stdout, /Person 5: 9 demo accounts verified/);
          assert.match(result.stdout, /Person 10: 17 demo accounts verified/);
        }
        assert.deepEqual(
          await users.find({ _id: { $in: selected.map(({ _id }) => _id) } }).toArray(),
          before,
        );
      },
    );
  },
);
