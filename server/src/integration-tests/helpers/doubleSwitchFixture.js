import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { expectStatus, models, startTestEnvironment, testUri } from './test-environment.js';
import { scanDoubleSwitches } from '../../services/doubleSwitch.service.js';

const loopback = new Set(['localhost', '127.0.0.1', '[::1]']);

async function verifyReplicaSet() {
  const address = new URL(testUri);
  assert.equal(address.protocol, 'mongodb:');
  assert.ok(loopback.has(address.hostname));
  const replicaSet = address.searchParams.get('replicaSet');
  assert.ok(replicaSet, 'A local replica set is required');
  // Connect directly for the topology check before the fixture helper can write or follow peers.
  address.searchParams.set('directConnection', 'true');
  const client = new mongoose.mongo.MongoClient(address.href, { serverSelectionTimeoutMS: 5000 });
  try {
    const hello = await client.db('admin').command({ hello: 1 });
    assert.equal(hello.setName, replicaSet);
    assert.equal(hello.isWritablePrimary, true);
    const members = [...hello.hosts, ...(hello.passives ?? []), ...(hello.arbiters ?? [])];
    assert.ok(members.every((member) => loopback.has(new URL(`mongodb://${member}`).hostname)));
  } finally {
    await client.close();
  }
}

// All writes go through the randomized database owned by startTestEnvironment.
export async function doubleSwitchFixture(t) {
  await verifyReplicaSet();
  const fixture = await startTestEnvironment(t);
  assert.equal(mongoose.connection.name, fixture.dbName);
  assert.match(fixture.dbName, /^team_schedule_tests_[a-f0-9]{32}$/);
  const { request, coordinator, normal, secondNormal, templates, term } = fixture;
  const { AcademicTerm, ScheduleTemplate, Slot, User } = models;
  const cutoff = new Date(Date.now() + 86_400_000);
  await AcademicTerm.updateOne({ _id: term._id }, { swapDeadline: cutoff });
  const password = 'DoubleSwitchLocalOnly2026!';
  const passwordHash = await bcrypt.hash(password, 4);

  async function addStudent(index) {
    return User.create({
      fullName: `Double Switch Student ${index}`,
      email: `double-switch-${index}@student.guc.edu.eg`,
      passwordHash,
      role: 'STUDENT',
      studentProfile: {
        studentId: `65-${6200 + index}`,
        studentType: 'NORMAL',
        major: 'CS',
        currentSemester: 3,
      },
    });
  }

  await User.updateMany({ _id: { $in: [normal._id, secondNormal._id] } }, { passwordHash });
  const third = await addStudent(3);
  const outsider = await addStudent(4);
  const [tutorial, lab] = await Slot.create([
    {
      offering: fixture.offering._id,
      course: fixture.course._id,
      term: term._id,
      type: 'TUTORIAL',
      groupNumber: 3,
      capacity: 1,
      meetings: [{ day: 'MON', startTime: '10:00', endTime: '11:30', room: 'C3' }],
    },
    {
      offering: fixture.offering._id,
      course: fixture.course._id,
      term: term._id,
      type: 'LAB',
      groupNumber: 3,
      capacity: 1,
      meetings: [{ day: 'THU', startTime: '10:00', endTime: '11:30', room: 'L3' }],
    },
  ]);
  await ScheduleTemplate.updateOne({ _id: templates[1]._id }, { tutorialNumber: 2 });
  const thirdGroup = expectStatus(
    await request('/schedule-templates', coordinator, 'POST', {
      term: String(term._id),
      major: 'CS',
      semester: 3,
      groupNumber: 3,
      tutorialNumber: 3,
      slots: [
        fixture.lecture._id,
        String(tutorial._id),
        String(lab._id),
        fixture.secondLecture._id,
      ],
    }),
    201,
  );
  templates.push(
    expectStatus(
      await request(`/schedule-templates/${thirdGroup._id}/publish`, coordinator, 'POST', {}),
      200,
    ),
  );

  const students = [normal, secondNormal, third];
  for (const [index, student] of students.entries()) {
    expectStatus(await fixture.assign(student, templates[index]), 200);
  }

  const swapPath = '/double-switches';
  async function open(student, indices) {
    return expectStatus(
      await request('/swaps', student, 'POST', {
        desiredGroupIds: indices.map((index) => templates[index]._id),
      }),
      201,
    );
  }
  async function openCycle({ scan = true } = {}) {
    const requests = [];
    for (const [index, student] of students.entries()) {
      requests.push(await open(student, [(index + 1) % students.length]));
    }
    if (scan) await scanDoubleSwitches();
    return requests;
  }
  async function list(student = normal) {
    return expectStatus(await request(swapPath, student), 200);
  }
  const respond = (proposal, student, action = 'accept') =>
    request(`${swapPath}/${proposal._id}/${action}`, student, 'POST', {});
  const schedules = () => Promise.all(students.map((student) => fixture.storedSchedule(student)));
  const snapshots = [];
  for (const model of Object.values(mongoose.models)) {
    snapshots.push([model.collection, await model.collection.find({}).toArray()]);
  }

  async function reset() {
    // Reuse the isolated database and its indexes across scenarios.
    assert.equal(mongoose.connection.name, fixture.dbName);
    for (const [collection, documents] of snapshots) {
      await collection.deleteMany({});
      if (documents.length) await collection.insertMany(documents);
    }
  }

  return {
    ...fixture,
    reset,
    students,
    outsider,
    password,
    cutoff,
    addStudent,
    open,
    openCycle,
    list,
    respond,
    schedules,
    swapPath,
  };
}
