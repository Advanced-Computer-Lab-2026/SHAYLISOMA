import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

export const testUri = process.env.SCHEDULE_TEST_MONGO_URI;
export const databaseOptions = {
  skip: !testUri && 'Set SCHEDULE_TEST_MONGO_URI to a MongoDB replica set to run this test',
  timeout: 120_000,
};

// Set these before importing app/config. Test cookies and mail never use developer credentials.
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = testUri ?? 'mongodb://127.0.0.1:1/unused';
process.env.JWT_SECRET = 'team-schedule-tests-only-secret-at-least-32-characters';
process.env.SMTP_HOST = '';
const { createApp } = await import('../../app.js');
export const models = await import('../../models/index.js');
const { signToken } = await import('../../utils/token.js');
const { scheduleItems } = await import('../../services/scheduleValidation.js');

export function expectStatus(response, expected) {
  assert.equal(response.status, expected, response.message ?? 'Unexpected HTTP status');
  return response.data;
}

export async function startTestEnvironment(t, { empty = false } = {}) {
  assert.ok(testUri, 'A test MongoDB URI is required');
  const dbName = `team_schedule_tests_${randomUUID().replaceAll('-', '')}`;
  await mongoose.connect(testUri, { dbName });
  let server = null;
  async function resetDatabase() {
    // Never drop the URI's default database, even if a helper is accidentally misused.
    assert.equal(mongoose.connection.name, dbName);
    assert.match(dbName, /^team_schedule_tests_[a-f0-9]{32}$/);
    await mongoose.connection.dropDatabase();
    await mongoose.connection.syncIndexes();
  }
  t.after(async () => {
    if (server) await new Promise((resolve) => server.close(resolve));
    try {
      assert.equal(mongoose.connection.name, dbName);
      await mongoose.connection.dropDatabase();
    } finally {
      await mongoose.disconnect();
    }
  });
  await mongoose.connection.syncIndexes();
  server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const cookies = new Map();
  async function request(path, actor, method = 'GET', body, headers) {
    const actorId = actor && String(actor._id);
    if (actor && !cookies.has(actorId)) cookies.set(actorId, `token=${signToken(actor)}`);
    const response = await fetch(`${baseUrl}/api${path}`, {
      method,
      headers: {
        ...headers,
        ...(actor && { cookie: cookies.get(actorId) }),
        ...(body !== undefined && { 'content-type': 'application/json' }),
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(15_000),
    });
    return { status: response.status, ...(await response.json()) };
  }
  const environment = { request, resetDatabase, dbName, baseUrl };
  if (empty) return environment;

  const { User, AcademicTerm, CourseOffering, StudentSchedule, Slot } = models;
  const passwordHash = await bcrypt.hash('TeamScheduleTests2026!', 4);
  const [admin, coordinator, advisor, secondAdvisor, normal, secondNormal, advising] =
    await User.create([
      ...['ADMIN', 'COORDINATOR', 'ADVISOR', 'ADVISOR'].map((role, index) => ({
        fullName: `Test ${role} ${index}`,
        email: `staff${index}@guc.edu.eg`,
        role,
        passwordHash,
        ...(role === 'ADVISOR' && { advisorProfile: { isInAdvisingSystem: true } }),
      })),
      ...['NORMAL', 'NORMAL', 'ADVISING'].map((studentType, index) => ({
        fullName: `Test student ${index}`,
        email: `student${index}@student.guc.edu.eg`,
        role: 'STUDENT',
        passwordHash,
        studentProfile: {
          studentId: `65-${6101 + index}`,
          studentType,
          major: 'CS',
          currentSemester: 3,
        },
      })),
    ]);
  const term = await AcademicTerm.create({
    season: 'WINTER',
    academicYear: '2026/2027',
    startDate: '2026-09-01',
    endDate: '2027-02-01',
    teachingStartDate: '2026-09-01',
    teachingEndDate: '2027-01-01',
    advisingDeadline: '2026-10-12',
    swapDeadline: '2026-10-15',
    isCurrent: true,
  });
  async function createCourse(code, name, hours) {
    return expectStatus(
      await request('/courses', admin, 'POST', {
        code,
        name,
        creditHours: 6,
        ...hours,
        type: 'CORE',
        faculty: 'MET',
        majors: ['CS'],
        recommendedSemester: 3,
        offeringSeasons: ['WINTER'],
        prerequisites: [],
      }),
      201,
    );
  }
  const course = await createCourse('CSEN 301', 'Data Structures', {
    lectureHours: 4,
    tutorialHours: 2,
    labHours: 2,
  });
  const secondCourse = await createCourse('MATH 301', 'Discrete Mathematics', {
    lectureHours: 2,
    tutorialHours: 0,
    labHours: 0,
  });
  function meeting(day, startTime, endTime, room) {
    return { day, startTime, endTime, room };
  }
  function slot(type, groupNumber, meetings) {
    return { type, groupNumber, meetings, capacity: 25 };
  }
  async function createOffering(courseId, slots) {
    const created = expectStatus(
      await request('/course-offerings', admin, 'POST', {
        course: courseId,
        term: String(term._id),
        instructors: ['Test instructor'],
        eligibleGroups: [{ major: 'CS', semester: 3 }],
        isPublished: true,
        // Sprint 3: an offering is published with its midterm and final
        assessments: [
          {
            type: 'MIDTERM',
            title: 'Midterm',
            date: '2026-11-10',
            startTime: '09:00',
            endTime: '11:00',
          },
          {
            type: 'FINAL',
            title: 'Final',
            date: '2027-01-20',
            startTime: '09:00',
            endTime: '12:00',
          },
        ],
        slots,
      }),
      201,
    );
    return expectStatus(await request(`/course-offerings/${created._id}`, admin), 200);
  }
  const offering = await createOffering(course._id, [
    slot('LECTURE', 1, [
      meeting('SAT', '08:15', '09:45', 'H1'),
      meeting('MON', '08:15', '09:45', 'H1'),
    ]),
    slot('TUTORIAL', 1, [meeting('SAT', '10:00', '11:30', 'C1')]),
    slot('TUTORIAL', 2, [meeting('SUN', '10:00', '11:30', 'C2')]),
    slot('LAB', 1, [meeting('TUE', '10:00', '11:30', 'L1')]),
    slot('LAB', 2, [meeting('WED', '10:00', '11:30', 'L2')]),
  ]);
  const secondOffering = await createOffering(secondCourse._id, [
    slot('LECTURE', 1, [meeting('THU', '13:45', '15:15', 'H2')]),
  ]);
  const lecture = offering.slots.find((s) => s.type === 'LECTURE');
  const tutorial = offering.slots.find((s) => s.type === 'TUTORIAL' && s.groupNumber === 1);
  const alternativeTutorial = offering.slots.find(
    (s) => s.type === 'TUTORIAL' && s.groupNumber === 2,
  );
  const lab = offering.slots.find((s) => s.type === 'LAB' && s.groupNumber === 1);
  const alternativeLab = offering.slots.find((s) => s.type === 'LAB' && s.groupNumber === 2);
  const secondLecture = secondOffering.slots[0];
  const templates = [];
  for (const [index, selected] of [
    [lecture, tutorial, lab, secondLecture],
    [lecture, alternativeTutorial, alternativeLab, secondLecture],
  ].entries()) {
    const created = expectStatus(
      await request('/schedule-templates', coordinator, 'POST', {
        term: String(term._id),
        major: 'CS',
        semester: 3,
        groupNumber: index + 1,
        slots: selected.map((s) => s._id),
      }),
      201,
    );
    templates.push(
      expectStatus(
        await request(`/schedule-templates/${created._id}/publish`, coordinator, 'POST', {}),
        200,
      ),
    );
  }
  async function assign(student = normal, template = templates[0]) {
    return request('/schedules/assign', coordinator, 'POST', {
      studentId: String(student._id),
      templateId: template._id,
    });
  }
  async function storedSchedule(student = normal) {
    return StudentSchedule.findOne({ student: student._id, term: term._id }).lean();
  }
  async function seatCounts() {
    const slots = await Slot.find().sort({ _id: 1 }).lean();
    return slots.map((s) => ({ _id: String(s._id), assignedCount: s.assignedCount }));
  }
  async function createAdvisingSchedule() {
    // Fixtures stand in for the future advising writer, not a new public editing endpoint.
    return StudentSchedule.db.transaction(async (session) => {
      const selected = await Slot.find({ _id: { $in: templates[0].slots } }).session(session);
      for (const selectedSlot of selected) {
        const reserved = await Slot.findOneAndUpdate(
          { _id: selectedSlot._id, $expr: { $lt: ['$assignedCount', '$capacity'] } },
          { $inc: { assignedCount: 1 } },
          { returnDocument: 'after', session },
        );
        assert.ok(reserved);
      }
      await User.updateOne(
        { _id: advising._id },
        { $set: { 'studentProfile.workflowStatus': 'READY_FOR_STUDENT_REVIEW' } },
        { session },
      );
      await StudentSchedule.create(
        [
          {
            student: advising._id,
            term: term._id,
            source: 'ADVISING',
            items: scheduleItems(selected),
          },
        ],
        { session },
      );
    });
  }
  // Confirm the upstream API stored the same offering the schedule fixture uses.
  assert.ok(await CourseOffering.exists({ _id: offering._id }));
  return {
    ...environment,
    admin,
    coordinator,
    advisor,
    secondAdvisor,
    normal,
    secondNormal,
    advising,
    term,
    course,
    secondCourse,
    offering,
    secondOffering,
    lecture,
    tutorial,
    alternativeTutorial,
    lab,
    alternativeLab,
    secondLecture,
    templates,
    assign,
    storedSchedule,
    seatCounts,
    createAdvisingSchedule,
  };
}
