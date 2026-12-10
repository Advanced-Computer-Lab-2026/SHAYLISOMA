import assert from 'node:assert/strict';
import test from 'node:test';
import {
  databaseOptions,
  expectStatus,
  models,
  startTestEnvironment,
} from './helpers/test-environment.js';

const { seeders } = await import('../seed/seeders.js');
const { loadTemplateSlots } = await import('../services/scheduleTemplate.service.js');

async function seifProbationSnapshot(stage) {
  const student = await models.User.findOne({ email: 'seif.nader.demo@student.guc.edu.eg' })
    .select('isActive studentProfile.academicStanding')
    .lean();
  const notifications = student
    ? await models.Notification.countDocuments({ user: student._id, type: 'ACADEMIC_STANDING' })
    : null;
  return {
    stage,
    isActive: student?.isActive ?? null,
    standing: student?.studentProfile?.academicStanding ?? null,
    notifications,
  };
}

async function runSeeders() {
  const context = { password: 'TeamScheduleTests2026!' };
  const snapshots = [];
  for (const seeder of seeders) {
    await seeder.run(context);
    if (['Users', 'Notifications', 'Demo scenarios'].includes(seeder.name)) {
      snapshots.push(await seifProbationSnapshot(seeder.name));
    }
  }
  return snapshots;
}

async function seedSummary() {
  const counts = {};
  for (const [name, model] of Object.entries(models)) counts[name] = await model.countDocuments();
  const schedules = await models.StudentSchedule.find()
    .populate('student', 'email')
    .populate('term', 'season academicYear')
    .populate('template', 'groupNumber')
    .populate('items.course', 'code')
    .lean();
  const fixtureKeys = new Set();
  return {
    counts,
    schedules: schedules
      .map((schedule) => {
        let { email } = schedule.student;
        if (email.startsWith('demand.demo.')) {
          const fixture =
            /^demand\.demo\.([a-f0-9]{24})\.(reserved\.[a-z0-9.]+)@student\.guc\.edu\.eg$/.exec(
              email,
            );
          assert.ok(fixture, `Unrecognized Demand reservation identity: ${email}`);
          assert.equal(fixture[1], String(schedule.term._id), email);
          assert.equal(schedule.source, 'ADVISING', email);
          email = `demand.demo.${schedule.term.season}.${schedule.term.academicYear}.${fixture[2]}`;
          assert.ok(!fixtureKeys.has(email), `Duplicate Demand reservation: ${email}`);
          fixtureKeys.add(email);
        }
        return {
          email,
          source: schedule.source,
          group: schedule.template?.groupNumber ?? null,
          courses: schedule.items.map((item) => item.course.code).sort(),
          hasProcessedAt: Boolean(schedule.processedAt),
          version: schedule.version,
        };
      })
      .sort((a, b) => a.email.localeCompare(b.email)),
  };
}

async function notificationCountsByIdentity() {
  const notifications = await models.Notification.find()
    .select('user type title')
    .populate('user', 'email')
    .lean();
  const counts = new Map();
  for (const { user, type, title } of notifications) {
    const identity = JSON.stringify({ recipient: user?.email ?? '(missing user)', type, title });
    counts.set(identity, (counts.get(identity) ?? 0) + 1);
  }
  return counts;
}

function notificationDifferences(first, second) {
  const identities = new Set([...first.keys(), ...second.keys()]);
  return [...identities].sort().flatMap((identity) => {
    const before = first.get(identity) ?? 0;
    const after = second.get(identity) ?? 0;
    return before === after ? [] : [{ ...JSON.parse(identity), first: before, second: after }];
  });
}

// AGENTS.md §11 / REQ-28–34: evaluation fixtures must work together on a fresh database.
test('Seeded schedules are ready for the whole team', databaseOptions, async (t) => {
  const { request, resetDatabase } = await startTestEnvironment(t, { empty: true });
  const firstSeedSnapshots = await runSeeders();

  await t.test(
    'Every published template has complete, published, clash-free components',
    async () => {
      const templates = await models.ScheduleTemplate.find({ isPublished: true });
      assert.ok(templates.length > 0);
      for (const template of templates) {
        const slots = await loadTemplateSlots(template.toObject());
        assert.ok(slots.length > 0, `${template.major} semester ${template.semester} is empty`);
      }
    },
  );

  await t.test(
    'At least ten Normal Students have identical courses across two tutorials',
    async () => {
      const schedules = await models.StudentSchedule.find({ source: 'TEMPLATE' })
        .populate('student', 'studentProfile')
        .populate('template', 'groupNumber tutorialNumber')
        .lean();
      const cohorts = new Map();
      for (const schedule of schedules) {
        const profile = schedule.student.studentProfile;
        const courses = schedule.items
          .map((item) => String(item.course))
          .sort()
          .join(',');
        const key = `${profile.major}:${profile.currentSemester}:${courses}`;
        if (!cohorts.has(key)) cohorts.set(key, { students: 0, groups: new Set() });
        const cohort = cohorts.get(key);
        cohort.students += 1;
        // A swap destination is another tutorial (any group), so count group + tutorial pairs
        cohort.groups.add(`${schedule.template.groupNumber}.${schedule.template.tutorialNumber}`);
        assert.equal(profile.studentType, 'NORMAL');
        // REQ-6: a seeded Swap status also comes after an assigned schedule
        assert.ok(
          profile.workflowStatus === 'SCHEDULE_ASSIGNED' ||
            profile.workflowStatus.startsWith('SWAP_'),
          profile.workflowStatus,
        );
        assert.ok(schedule.processedAt);
      }
      assert.ok(
        [...cohorts.values()].some((cohort) => cohort.students >= 10 && cohort.groups.size >= 2),
        'Swap demos need ten Normal Students with the same courses across at least two tutorials',
      );
    },
  );

  await t.test('Every seat count matches stored schedules, including advising drafts', async () => {
    const expected = new Map();
    const schedules = await models.StudentSchedule.find().lean();
    for (const schedule of schedules) {
      const slotIds = schedule.items.flatMap((item) => item.slots.map(String));
      assert.equal(new Set(slotIds).size, slotIds.length, 'A schedule reserves each slot once');
      for (const id of slotIds) expected.set(id, (expected.get(id) ?? 0) + 1);
    }
    const slots = await models.Slot.find().lean();
    const knownIds = new Set(slots.map((slot) => String(slot._id)));
    for (const id of expected.keys()) assert.ok(knownIds.has(id), 'A saved slot must exist');
    const term = await models.AcademicTerm.findOne({ isCurrent: true });
    const softwareArchitecture = await models.Course.findOne({ code: 'CSEN 9808' });
    assert.ok(term && softwareArchitecture);
    const overbooked = [];
    for (const slot of slots) {
      assert.equal(slot.assignedCount, expected.get(String(slot._id)) ?? 0, String(slot._id));
      assert.ok(slot.assignedCount >= 0);
      if (slot.assignedCount > slot.capacity) overbooked.push(slot);
    }
    assert.deepEqual(
      overbooked.map(({ course, term: slotTerm, type, groupNumber, capacity, assignedCount }) => [
        String(course),
        String(slotTerm),
        type,
        groupNumber,
        capacity,
        assignedCount,
      ]),
      [[String(softwareArchitecture._id), String(term._id), 'LECTURE', 1, 24, 27]],
    );
  });

  await t.test('Seeded student calendars obey normal and advising visibility rules', async () => {
    const students = await models.User.find({ role: 'STUDENT', isActive: true });
    for (const student of students) {
      const schedule = await models.StudentSchedule.findOne({ student: student._id });
      if (student.email.startsWith('demand.demo.') && schedule) {
        assert.equal(student.studentProfile.workflowStatus, 'DRAFT', student.email);
      }
      const hidden =
        schedule && ['DRAFT', 'REOPENED'].includes(student.studentProfile.workflowStatus);
      const response = await request('/schedules/mine', student);
      if (hidden) expectStatus(response, 403);
      else {
        const view = expectStatus(response, 200);
        assert.equal(Boolean(view.schedule), Boolean(schedule));
      }
    }
  });

  await t.test(
    'Rebuilding the owned test database twice produces the same evaluation scenario',
    async () => {
      const first = await seedSummary();
      const firstNotifications = await notificationCountsByIdentity();
      firstSeedSnapshots.push(await seifProbationSnapshot('Before reset'));
      await resetDatabase();
      const secondSeedSnapshots = await runSeeders();
      const second = await seedSummary();
      if (first.counts.Notification !== second.counts.Notification) {
        const differences = notificationDifferences(
          firstNotifications,
          await notificationCountsByIdentity(),
        );
        console.info('Seed rebuild notification differences:', JSON.stringify(differences));
        console.info(
          'Seif probation after seed stages:',
          JSON.stringify({ first: firstSeedSnapshots, second: secondSeedSnapshots }),
        );
      }
      assert.deepEqual(second, first);
    },
  );
});
