import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import mongoose from 'mongoose';

const uri = process.env.SCHEDULE_TEST_MONGO_URI;
const local = /^mongodb:\/\/127\.0\.0\.1:\d+\/\?replicaSet=[a-z0-9]+$/i.test(uri ?? '');
const PASSWORD = 'disposable-evaluation-test-only';
const BASE_ENV = {
  NODE_ENV: 'test',
  SEED_PASSWORD: PASSWORD,
  JWT_SECRET: 'evaluation-test-token-key-at-least-32-characters',
  SMTP_HOST: '',
  SMTP_PASS: '',
  SMTP_USER: '',
  EMAIL_FROM: '',
  EMAIL_OVERRIDE_TO: '',
  EMAIL_REAL_RECIPIENTS: '',
  LENA_LOGIN_EMAIL: '',
  ADAM_FINANCIAL_FIXTURE_AUTHORIZED: '',
  SEED_CONFIRM_RESET: '',
  STRIPE_SECRET_KEY: '',
  STRIPE_WEBHOOK_SECRET: '',
  GOOGLE_CLIENT_ID: '',
  GOOGLE_CLIENT_SECRET: '',
  SKIP_GRADUATION_SEED: '',
};

// AGENTS.md §11: `npm run seed` wipes the database and rebuilds every evaluation scenario.
test(
  'npm run seed resets an isolated database to the full evaluation data set',
  {
    skip: !local && 'Requires an isolated loopback replica set',
    timeout: 1_800_000,
  },
  async (t) => {
    const name = 'eval_seed_' + randomUUID().replaceAll('-', '').slice(0, 23);
    const target = uri.replace('/?', '/' + name + '?');
    const mongo = new mongoose.mongo.MongoClient(target);
    await mongo.connect();
    t.after(async () => {
      await mongo.db(name).dropDatabase();
      await mongo.close();
    });
    const db = mongo.db();
    assert.equal(db.databaseName, name);
    const users = db.collection('users');

    async function seed(extra = {}) {
      const windows = process.platform === 'win32';
      const child = spawn(
        windows ? (process.env.ComSpec ?? 'cmd.exe') : 'npm',
        windows ? ['/d', '/s', '/c', 'npm run seed'] : ['run', 'seed'],
        { env: { ...process.env, ...BASE_ENV, MONGO_URI: target, ...extra } },
      );
      const stdout = [],
        stderr = [];
      child.stdout.on('data', (chunk) => stdout.push(chunk));
      child.stderr.on('data', (chunk) => stderr.push(chunk));
      const [code] = await once(child, 'close');
      return {
        code,
        stdout: Buffer.concat(stdout).toString(),
        stderr: Buffer.concat(stderr).toString(),
      };
    }
    async function snapshot() {
      const collections = (await db.listCollections({}, { nameOnly: true }).toArray())
        .map(({ name: collection }) => collection)
        .sort();
      const docs = await Promise.all(
        collections.map(async (collection) => [
          collection,
          await db.collection(collection).find().sort({ _id: 1 }).toArray(),
        ]),
      );
      return mongoose.mongo.BSON.EJSON.stringify(docs);
    }
    const count = (collection, filter = {}) => db.collection(collection).countDocuments(filter);
    const byEmail = (email) => users.findOne({ email });
    const doubleSwitchCycle = [
      ['nour', 1, 2, 2, 2],
      ['ziad', 2, 2, 1, 3],
      ['dina', 1, 3, 1, 2],
    ];
    const doubleSwitchEmail = (login) => `double.${login}.demo@student.guc.edu.eg`;
    async function assertSeedInventory() {
      const terms = db.collection('academicterms');
      const current = await terms.findOne({ isCurrent: true });
      assert.ok(current);
      const forecastCourse = await db.collection('courses').findOne({ code: 'CSEN 9807' });
      assert.ok(forecastCourse);
      const futureOffering = await db.collection('courseofferings').findOne({
        course: forecastCourse._id,
        term: { $ne: current._id },
      });
      assert.ok(futureOffering);
      const future = await terms.findOne({ _id: futureOffering.term, isCurrent: false });
      assert.ok(future);
      const advisor = await byEmail('advisor1.demo@guc.edu.eg');
      const coordinator = await byEmail('coordinator.demo@guc.edu.eg');
      assert.ok(advisor && coordinator);
      const { buildDemandDemo } = await import('./data/demandAnalytics.js');
      const demand = buildDemandDemo({
        term: current,
        future,
        advisor: advisor._id,
        coordinator: coordinator._id,
        passwordHash: 'inventory-only',
        now: new Date(),
      });
      const doubleSwitchUsers = await users
        .find({ email: { $in: doubleSwitchCycle.map(([login]) => doubleSwitchEmail(login)) } })
        .project({ _id: 1 })
        .toArray();
      assert.equal(doubleSwitchUsers.length, 3, 'users: Double Switch fixtures');
      for (const [collection, records, demandCount, legacyCount] of [
        ['users', demand.students, 414, 98],
        ['courses', demand.courses, 10, 81],
        ['courseofferings', demand.offerings, 12, 164],
        ['slots', demand.slots, 23, 1784],
      ]) {
        const ids = records.map(({ _id }) => _id);
        assert.equal(ids.length, demandCount, `${collection}: Demand manifest size`);
        assert.equal(
          await count(collection, { _id: { $in: ids } }),
          demandCount,
          `${collection}: Demand fixtures`,
        );
        const extraIds =
          collection === 'users' ? [...ids, ...doubleSwitchUsers.map(({ _id }) => _id)] : ids;
        assert.equal(
          await count(collection, { _id: { $nin: extraIds } }),
          legacyCount,
          `${collection}: legacy fixtures`,
        );
      }
      for (const [collection, records] of [
        ['studentschedules', demand.schedules],
        ['enrollmentdemands', demand.observations],
        ['schedulingpreferences', demand.preferences],
        ['graduationplans', demand.plans],
      ]) {
        const stored = await db
          .collection(collection)
          .find({ _id: { $in: records.map(({ _id }) => _id) } })
          .toArray();
        const owners = new Map(stored.map(({ _id, student }) => [String(_id), String(student)]));
        assert.equal(stored.length, records.length, `${collection}: Demand fixtures`);
        for (const { _id, student } of records) {
          assert.equal(
            owners.get(String(_id)),
            String(student),
            `${collection}: fixture owner ${_id}`,
          );
        }
      }
    }

    // 1. Fresh database, synthetic teammate configuration (SMTP off).
    const first = await seed();
    assert.equal(first.code, 0, first.stderr + first.stdout);
    assert.match(first.stdout, /Wiping database/);
    assert.match(
      first.stdout,
      /Sprint 2 evaluation students — 67 records, original 12-student layout/,
    );
    await assertSeedInventory();
    assert.equal(await count('users', { email: /^sprint2\./ }), 12);
    assert.equal(await count('users', { email: /^p5\.fixture\.920[1-9]@student/ }), 9);
    assert.equal(await count('users', { email: /^p10\.fixture\./ }), 17);
    const lena = await users.findOne({ 'studentProfile.studentId': '99-8119' });
    assert.equal(lena.email, 'lena.fixture.98119@student.guc.edu.eg');
    assert.equal(lena.studentProfile.academicStanding, 'PROBATION');
    assert.equal(lena.studentProfile.consecutiveProbationSemesters, 2);
    assert.equal(await count('courseresults', { student: lena._id }), 55);
    assert.equal(await count('graduationplans', { student: lena._id }), 0, 'REQ-103 from scratch');
    const mona = await byEmail('advisor1.demo@guc.edu.eg');
    assert(lena.studentProfile.assignedAdvisor.equals(mona._id));
    const demoAdvisor = await byEmail('advisor.evaluation.demo@guc.edu.eg');
    assert.equal(demoAdvisor.fullName, 'Evaluation Demo Advisor');
    assert.equal(demoAdvisor.role, 'ADVISOR');
    assert.equal(demoAdvisor.isActive, true);
    assert.equal(demoAdvisor.advisorProfile.isInAdvisingSystem, true);
    assert.equal(await count('users', { 'studentProfile.assignedAdvisor': demoAdvisor._id }), 0);

    // Nothing external is ever seeded: no OAuth tokens, reset codes, email receipts or Stripe ids.
    assert.equal(await count('calendarconnections'), 0);
    assert.equal(await count('users', { resetOtpHash: { $exists: true, $ne: null } }), 0);
    assert.equal(await count('notificationdeliveries', { state: 'DELIVERED' }), 0);
    assert.equal(
      await count('payments', {
        $or: [
          { stripeSessionId: { $nin: [null] } },
          { stripePaymentIntentId: { $nin: [null] } },
          { checkoutUrl: { $nin: [null] } },
        ],
      }),
      0,
    );

    // Original 12-student layout: full slot, separate rejected slot change, non-matching cohort.
    const full = await db.collection('slots').findOne({ 'meetings.room': 'EVAL-FULL' });
    assert.equal(full.assignedCount, full.capacity);
    assert.equal(await count('studentschedules', { 'items.slots': full._id }), full.capacity);
    const occupant = await byEmail('sprint2.full.demo@student.guc.edu.eg');
    assert.equal(
      await count('studentschedules', { student: occupant._id, 'items.slots': full._id }),
      1,
    );
    assert.deepEqual((await db.collection('mandatoryremovalrequests').distinct('status')).sort(), [
      'APPROVED',
      'PENDING',
      'REJECTED',
    ]);
    const alternate = await db.collection('slots').findOne({ 'meetings.room': 'EVAL-ALTERNATE' });
    const approved = await byEmail('sprint2.slot-approved.demo@student.guc.edu.eg');
    const approvedRequests = await db
      .collection('slotchangerequests')
      .find({ student: approved._id })
      .toArray();
    assert.deepEqual(
      approvedRequests.map((request) => request.status),
      ['APPROVED'],
    );
    assert(approvedRequests[0].replacementSlot.equals(alternate._id));
    const rejected = await byEmail('sprint2.slot-rejected.demo@student.guc.edu.eg');
    assert.deepEqual(
      (await db.collection('slotchangerequests').find({ student: rejected._id }).toArray()).map(
        (request) => request.status,
      ),
      ['REJECTED'],
    );
    for (const student of [approved, rejected])
      assert.deepEqual(
        (await db.collection('scheduleactivities').find({ student: student._id }).toArray())
          .map((activity) => activity.action + activity.scheduleVersion)
          .sort(),
        ['processed1', 'reopened2'],
      );
    const nonmatch = await byEmail('sprint2.nonmatch.demo@student.guc.edu.eg');
    assert.equal(nonmatch.studentProfile.studentType, 'NORMAL');
    const cohortTemplate = await db
      .collection('scheduletemplates')
      .findOne({ major: 'DMET', semester: 5, groupNumber: 951, tutorialNumber: 1 });
    assert(cohortTemplate);
    assert.equal(
      await count('studentschedules', { student: nonmatch._id, template: cohortTemplate._id }),
      1,
    );
    const conflictSlot = await db.collection('slots').findOne({ 'meetings.room': 'EVAL-CONFLICT' });
    const fixed = await db.collection('slots').findOne({ 'meetings.room': 'EVAL-FIXED' });
    const { validateScheduleSlots } = await import('../services/scheduleValidation.js');
    const groups = await Promise.all(
      [conflictSlot, fixed].map(async (slot) => ({
        ...slot,
        course: await db.collection('courses').findOne({ _id: slot.course }),
        offering: await db.collection('courseofferings').findOne({ _id: slot.offering }),
      })),
    );
    assert.throws(() => validateScheduleSlots(groups, { term: groups[0].term }), /clash|overlap/i);
    const term = await db.collection('academicterms').findOne({ isCurrent: true });
    const coursesOf = async (email) => {
      const user = await byEmail(email);
      const schedule = await db
        .collection('studentschedules')
        .findOne({ student: user._id, term: term._id });
      return schedule.items.map((item) => String(item.course)).sort();
    };
    const rana = await coursesOf('schedule.student1.demo@student.guc.edu.eg');
    assert.deepEqual(rana, await coursesOf('schedule.student9.demo@student.guc.edu.eg'));
    assert.notDeepEqual(rana, await coursesOf('nourhan.khaled.demo@student.guc.edu.eg'));
    const reversals = await db
      .collection('extrahoursrequests')
      .find({ 'reversalRequest.status': { $exists: true } })
      .toArray();
    for (const request of reversals) {
      const payment = await db
        .collection('payments')
        .findOne({ _id: request.reversalRequest.record });
      assert(payment.request.equals(request._id));
      assert.equal(
        payment.status,
        request.reversalRequest.status === 'COMPLETED' ? 'REFUNDED' : 'PAID',
      );
    }
    assert.deepEqual(reversals.map((r) => r.reversalRequest.status).sort(), [
      'COMPLETED',
      'DECLINED',
      'PENDING',
    ]);
    const reem = await byEmail('reem.sami.demo@student.guc.edu.eg');
    assert.deepEqual(
      await db.collection('slotchangerequests').distinct('status', { student: reem._id }),
      ['PENDING'],
    );
    const omar = await byEmail('p10.fixture.94004@student.guc.edu.eg');
    assert.deepEqual(
      await db.collection('extrahoursrequests').distinct('settlementStatus', { student: omar._id }),
      ['AWAITING_PAYMENT_CHOICE'],
    );
    // Notifications depend on the run time (deadline wording), so repeat runs compare the rest.
    const counts = async () =>
      Object.fromEntries(
        await Promise.all(
          (await db.listCollections({}, { nameOnly: true }).toArray())
            .filter(({ name: c }) => !c.startsWith('notification'))
            .map(async ({ name: c }) => [c, await count(c)]),
        ),
      );
    const firstCounts = await counts();

    // Every demo shortcut logs in through the real login API; Tarek stays deactivated.
    Object.assign(process.env, BASE_ENV, { MONGO_URI: target });
    mongoose.set('autoCreate', false);
    mongoose.set('autoIndex', false);
    const { createApp } = await import('../app.js');
    mongoose.connection.setClient(mongo);
    const server = createApp().listen(0, '127.0.0.1');
    await once(server, 'listening');
    try {
      const selector = readFileSync('client/src/features/auth/components/DemoAccounts.jsx', 'utf8');
      const definitions = selector.slice(
        selector.indexOf('const student ='),
        selector.indexOf('const accountCount'),
      );
      const roles = runInNewContext(
        definitions
          .replaceAll('import.meta.env.DEV', 'true')
          .replaceAll('import.meta.env.VITE_LENA_LOGIN_EMAIL', 'undefined') + '\nROLES',
      );
      const guide = readFileSync('docs/testing/SPRINT2-EVALUATION-SEED.md', 'utf8');
      let tiles = 0;
      for (const role of roles) {
        for (const [section, group] of Object.entries(role).filter(([, value]) =>
          Array.isArray(value),
        )) {
          // Delegator demo identities are installed by their own transactional fixture command.
          // Keep the Sprint 2 seed assertions scoped to accounts created by that seed.
          if (section === 'delegatorTests') {
            assert.ok(group.every(({ email }) => /^delegator\.eval\./.test(email)));
            continue;
          }
          for (const row of group) {
            tiles += 1;
            assert.ok(guide.includes(row.email), 'Missing from evaluation guide: ' + row.email);
            const reply = await fetch(
              'http://127.0.0.1:' + server.address().port + '/api/auth/login',
              {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ email: row.email, password: row.password ?? PASSWORD }),
              },
            );
            assert.equal(reply.status, role.label === 'Deactivated' ? 403 : 200, row.email);
          }
        }
      }
      assert.equal(tiles, 78);
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }

    const { makeBatch, installEvaluationFixtures } = await import('./evaluationFixtures.js');
    const past = await db
      .collection('academicterms')
      .findOne({ endDate: { $lt: term.startDate } }, { sort: { endDate: -1 } });
    const batch = makeBatch(
      term,
      past,
      mona,
      await byEmail('advisor2.demo@guc.edu.eg'),
      await byEmail('coordinator.demo@guc.edu.eg'),
      lena.passwordHash,
      { legacy: true },
    );
    const missingTimelines = await db.collection('courseofferings').countDocuments({
      isPublished: true,
      $or: [{ 'assessments.type': { $ne: 'MIDTERM' } }, { 'assessments.type': { $ne: 'FINAL' } }],
    });
    assert.equal(missingTimelines, 0, 'All published offerings, including evaluation fixtures, have timelines');
    const complete = await snapshot();
    assert.deepEqual(await installEvaluationFixtures({ password: PASSWORD }), {
      status: 'READY',
      inserted: 0,
      layout: 'original',
    });
    assert.equal(await snapshot(), complete);

    // Remove only the batch from this disposable test database to exercise a standalone install.
    for (const [model, rows] of batch) {
      await db
        .collection(model.collection.name)
        .deleteMany({ _id: { $in: rows.map(({ _id }) => _id) } });
    }
    const baseline = await snapshot();
    assert.deepEqual(await installEvaluationFixtures({ password: PASSWORD, dryRun: true }), {
      status: 'MISSING',
      plannedInserts: 67,
    });
    assert.equal(await snapshot(), baseline);
    // Force a database-side failure after earlier collections have been written in the transaction.
    await db.command({ collMod: 'users', validator: { email: { $not: /^sprint2\./ } } });
    try {
      await assert.rejects(installEvaluationFixtures({ password: PASSWORD }), /validation/i);
      assert.equal(await snapshot(), baseline);
    } finally {
      await db.command({ collMod: 'users', validator: {} });
    }
    assert.deepEqual(await installEvaluationFixtures({ password: PASSWORD }), {
      status: 'READY',
      inserted: 67,
      layout: 'original',
    });
    const restored = await snapshot();
    assert.equal((await installEvaluationFixtures({ password: PASSWORD })).inserted, 0);
    assert.equal(await snapshot(), restored);
    assert.deepEqual(await byEmail(lena.email), lena);
    assert.deepEqual(await byEmail(demoAdvisor.email), demoAdvisor);

    // 2. A repeat run resets changed scenarios to their starting state.
    const adam = await users.findOne({ 'studentProfile.studentId': '55-2012' });
    await users.updateOne({ _id: adam._id }, { $set: { 'studentProfile.walletBalance': 701 } });
    const incomplete = await byEmail('sprint2.incomplete.demo@student.guc.edu.eg');
    await db.collection('studentschedules').deleteOne({ student: incomplete._id });
    const second = await seed();
    assert.equal(second.code, 0, second.stderr + second.stdout);
    assert.equal(
      (await users.findOne({ 'studentProfile.studentId': '55-2012' })).studentProfile.walletBalance,
      adam.studentProfile.walletBalance,
    );
    const reseededIncomplete = await byEmail('sprint2.incomplete.demo@student.guc.edu.eg');
    assert.equal(await count('studentschedules', { student: reseededIncomplete._id }), 1);
    assert.deepEqual(await counts(), firstCounts);

    // With only the ordinary seed in place, the production scan discovers the three-way cycle.
    const { scanDoubleSwitches, listDoubleSwitches } =
      await import('../services/doubleSwitch.service.js');
    assert.equal(await count('doubleswitchproposals'), 0);
    await scanDoubleSwitches();
    for (const [login, group, tutorial, nextGroup, nextTutorial] of doubleSwitchCycle) {
      const student = await byEmail(doubleSwitchEmail(login));
      const proposals = await listDoubleSwitches(student);
      assert.equal(proposals.length, 1);
      const [proposal] = proposals;
      assert.equal(proposal.status, 'PENDING');
      assert.equal(proposal.acceptedCount, 0);
      const { current, final } = proposal.participants[0];
      assert.deepEqual([current.groupNumber, current.tutorialNumber], [group, tutorial]);
      assert.deepEqual([final.groupNumber, final.tutorialNumber], [nextGroup, nextTutorial]);
    }

    // 3. Irreplaceable records block an unconfirmed reset and leave the database untouched.
    const lenaNow = await users.findOne({ 'studentProfile.studentId': '99-8119' });
    await db
      .collection('calendarconnections')
      .insertOne({ student: lenaNow._id, encryptedTokens: 'x' });
    const withCalendar = await snapshot();
    const production = await seed({ NODE_ENV: 'production', SEED_CONFIRM_RESET: name });
    assert.equal(production.code, 1);
    assert.match(production.stderr, /never runs with NODE_ENV=production/);
    assert.equal(await snapshot(), withCalendar);
    const refused = await seed({ SEED_CONFIRM_RESET: name + '_wrong' });
    assert.equal(refused.code, 1);
    assert.match(refused.stderr, /Not wiping .*1 Google Calendar connection/);
    assert.equal(await snapshot(), withCalendar);
    const confirmed = await seed({ SEED_CONFIRM_RESET: name });
    assert.equal(confirmed.code, 0, confirmed.stderr + confirmed.stdout);
    assert.equal(await count('calendarconnections'), 0);

    const adamNow = await users.findOne({ 'studentProfile.studentId': '55-2012' });
    await db.collection('notificationdeliveries').insertOne({
      recipient: adamNow._id,
      channel: 'EMAIL',
      eventType: 'PROBATION_WARNING',
      state: 'DELIVERED',
      deliveredAt: new Date(),
    });
    const withReceipt = await snapshot();
    const realInbox = await seed({ EMAIL_REAL_RECIPIENTS: adamNow.email });
    assert.equal(realInbox.code, 1);
    assert.match(realInbox.stderr, /1 email receipt\(s\) from real inboxes/);
    assert.equal(await snapshot(), withReceipt);

    // 4. Owner configuration: SMTP configured (to a closed local port), the owner's address in both
    //    LENA_LOGIN_EMAIL and EMAIL_REAL_RECIPIENTS. Lena is created at that address, not skipped.
    //    The override-inbox receipt above does not block the reset.
    const ownerEmail = 'lena.owner.test@student.guc.edu.eg';
    const owner = await seed({
      SMTP_HOST: '127.0.0.1',
      SMTP_PORT: '9',
      EMAIL_OVERRIDE_TO: 'override.inbox@example.com',
      EMAIL_REAL_RECIPIENTS: ownerEmail,
      LENA_LOGIN_EMAIL: ownerEmail,
    });
    assert.equal(owner.code, 0, owner.stderr + owner.stdout);
    assert.doesNotMatch(owner.stdout, /skipped/);
    const ownerLena = await users.findOne({ 'studentProfile.studentId': '99-8119' });
    assert.equal(ownerLena.email, ownerEmail);
    assert.equal(await count('courseresults', { student: ownerLena._id }), 55);
    await assertSeedInventory();

    // 5. A teammate with SMTP but no override would email the synthetic address: Lena is not
    //    created, and the seed says so with exit code 2 instead of passing silently.
    const unsafe = await seed({ SMTP_HOST: '127.0.0.1', SMTP_PORT: '9' });
    assert.equal(unsafe.code, 2, unsafe.stderr + unsafe.stdout);
    assert.match(unsafe.stderr + unsafe.stdout, /Lena and Adam test students skipped/);
  },
);
