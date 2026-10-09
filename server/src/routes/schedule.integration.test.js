import assert from 'node:assert/strict';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import mongoose from 'mongoose';

const testUri = process.env.SCHEDULE_TEST_MONGO_URI;
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = testUri ?? 'mongodb://127.0.0.1:1/unused';
process.env.JWT_SECRET = 'schedule-tests-only-secret-with-at-least-32-characters';
process.env.SMTP_HOST = '';
const { createApp } = await import('../app.js');
const { User } = await import('../models/User.js');
const { AcademicTerm } = await import('../models/AcademicTerm.js');
const { Course } = await import('../models/Course.js');
const { CourseOffering } = await import('../models/CourseOffering.js');
const { Slot } = await import('../models/Slot.js');
const { StudentSchedule } = await import('../models/StudentSchedule.js');
const { ScheduleTemplate } = await import('../models/ScheduleTemplate.js');
const { signToken } = await import('../utils/token.js');

// A disposable, uniquely named database. Never wipes the URI's default database.
test(
  'REQ-28–31 real MongoDB transactions and HTTP authorization',
  { skip: !testUri },
  async (t) => {
    const dbName = `req28_schedule_tests_${randomUUID().replaceAll('-', '')}`;
    await mongoose.connect(testUri, { dbName });
    t.after(async () => {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    });
    await mongoose.connection.syncIndexes();
    const actors = await User.create([
      {
        fullName: 'Coordinator Test',
        email: 'schedule.coordinator@guc.edu.eg',
        role: 'COORDINATOR',
        passwordHash: 'unused',
      },
      {
        fullName: 'Administrator Test',
        email: 'schedule.admin@guc.edu.eg',
        role: 'ADMIN',
        passwordHash: 'unused',
      },
      {
        fullName: 'Advisor Test',
        email: 'schedule.advisor@guc.edu.eg',
        role: 'ADVISOR',
        passwordHash: 'unused',
        advisorProfile: { isInAdvisingSystem: true }, // REQ-12: advising data needs membership
      },
      ...['NORMAL', 'NORMAL', 'ADVISING'].map((studentType, i) => ({
        fullName: `Student ${i}`,
        email: `schedule.student${i}@student.guc.edu.eg`,
        role: 'STUDENT',
        passwordHash: 'unused',
        studentProfile: {
          studentId: `65-${5101 + i}`,
          studentType,
          major: 'CS',
          currentSemester: 3,
          workflowStatus: 'DRAFT',
        },
      })),
    ]);
    const [coordinator, admin, advisor, normal, other, advising] = actors;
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
    const course = await Course.create({
      code: 'CSEN 301',
      name: 'Data Structures',
      creditHours: 6,
      lectureHours: 4,
      tutorialHours: 2,
      labHours: 0,
      type: 'CORE',
      majors: ['CS'],
      recommendedSemester: 3,
    });
    const offering = await CourseOffering.create({
      course: course._id,
      term: term._id,
      isPublished: true,
      eligibleGroups: [{ major: 'CS', semester: 3 }],
    });
    const slots = await Slot.create(
      [
        {
          type: 'LECTURE',
          groupNumber: 1,
          meetings: [
            { day: 'SAT', startTime: '08:15', endTime: '09:45', room: 'H1' },
            { day: 'MON', startTime: '08:15', endTime: '09:45', room: 'H1' },
          ],
        },
        {
          type: 'TUTORIAL',
          groupNumber: 1,
          meetings: [{ day: 'SAT', startTime: '10:00', endTime: '11:30', room: 'C1' }],
        },
        {
          type: 'TUTORIAL',
          groupNumber: 2,
          meetings: [{ day: 'SUN', startTime: '10:00', endTime: '11:30', room: 'C2' }],
        },
      ].map((slot) => ({
        ...slot,
        offering: offering._id,
        course: course._id,
        term: term._id,
        capacity: 25,
      })),
    );
    const [lecture, tutorial, alternative] = slots;
    const server = createApp().listen(0, '127.0.0.1');
    t.after(() => new Promise((resolve) => server.close(resolve)));
    await once(server, 'listening');
    async function request(path, actor, method = 'GET', body) {
      const response = await fetch(`http://127.0.0.1:${server.address().port}/api${path}`, {
        method,
        headers: {
          ...(actor && { cookie: `token=${signToken(actor)}` }),
          ...(body && { 'content-type': 'application/json' }),
        },
        ...(body && { body: JSON.stringify(body) }),
      });
      return { status: response.status, ...(await response.json()) };
    }
    const input = {
      term: String(term._id),
      major: 'CS',
      semester: 3,
      groupNumber: 1,
      slots: [String(lecture._id), String(tutorial._id)],
    };
    let template;
    await t.test(
      'Coordinator-only strict create/edit/publish, duplicates and incomplete templates',
      async () => {
        for (const actor of [null, admin, advisor, normal])
          assert.equal(
            (await request('/schedule-templates', actor, 'POST', input)).status,
            actor ? 403 : 401,
          );
        assert.equal(
          (
            await request('/schedule-templates', coordinator, 'POST', {
              ...input,
              isPublished: true,
            })
          ).status,
          400,
        );
        const created = await request('/schedule-templates', coordinator, 'POST', input);
        assert.equal(created.status, 201);
        template = created.data;
        assert.equal(
          (await request('/schedule-templates', coordinator, 'POST', input)).status,
          409,
        );
        assert.equal(
          (
            await request(`/schedule-templates/${template._id}`, coordinator, 'PATCH', {
              slots: [String(lecture._id)],
            })
          ).status,
          200,
        );
        assert.equal(
          (await request(`/schedule-templates/${template._id}/publish`, coordinator, 'POST', {}))
            .status,
          409,
        );
        assert.equal(
          (
            await request(`/schedule-templates/${template._id}`, coordinator, 'PATCH', {
              slots: input.slots,
            })
          ).status,
          200,
        );
        assert.equal(
          (await request(`/schedule-templates/${template._id}/publish`, coordinator, 'POST', {}))
            .status,
          200,
        );
        assert.equal(
          (await request('/schedule-templates/options?term=bad', coordinator)).status,
          400,
        );
      },
    );
    const assignment = { studentId: String(normal._id), templateId: template._id };
    await t.test(
      'Assignment persists and repeated assignment does not consume shared seats twice',
      async () => {
        for (const actor of [null, admin, advisor, normal])
          assert.equal(
            (await request('/schedules/assign', actor, 'POST', assignment)).status,
            actor ? 403 : 401,
          );
        assert.equal(
          (
            await request('/schedules/assign', coordinator, 'POST', {
              ...assignment,
              workflowStatus: 'PROCESSED',
            })
          ).status,
          400,
        );
        assert.equal(
          (
            await request('/schedules/assign', coordinator, 'POST', {
              ...assignment,
              studentId: String(advising._id),
            })
          ).status,
          409,
        );
        assert.equal(
          (await request('/schedules/assign', coordinator, 'POST', assignment)).status,
          200,
        );
        assert.equal(
          (await request('/schedules/assign', coordinator, 'POST', assignment)).status,
          200,
        );
        assert.equal((await Slot.findById(lecture._id)).assignedCount, 1);
        assert.equal((await Slot.findById(tutorial._id)).assignedCount, 1);
        assert.equal((await StudentSchedule.findOne({ student: normal._id })).version, 2);
        assert.equal(
          (await User.findById(normal._id)).studentProfile.workflowStatus,
          'SCHEDULE_ASSIGNED',
        );
        assert.equal(
          (
            await request(`/schedule-templates/${template._id}`, coordinator, 'PATCH', {
              groupNumber: 8,
            })
          ).status,
          409,
        );
        assert.equal(
          (
            await request(`/course-offerings/${offering._id}`, admin, 'PATCH', {
              isPublished: false,
            })
          ).status,
          409,
        );
      },
    );
    let replacement;
    await t.test(
      'Template edits preserve processed items; reassignment moves only changed seats',
      async () => {
        replacement = (
          await request('/schedule-templates', coordinator, 'POST', {
            ...input,
            groupNumber: 2,
            slots: [String(lecture._id), String(alternative._id)],
          })
        ).data;
        await request(`/schedule-templates/${replacement._id}/publish`, coordinator, 'POST', {});
        assert.equal(
          (
            await request(`/schedule-templates/${template._id}`, coordinator, 'PATCH', {
              slots: [String(lecture._id), String(alternative._id)],
            })
          ).status,
          200,
        );
        assert.deepEqual(
          (await StudentSchedule.findOne({ student: normal._id })).items[0].slots.map(String),
          input.slots,
        );
        assert.equal(
          (
            await request('/schedules/assign', coordinator, 'POST', {
              ...assignment,
              templateId: replacement._id,
            })
          ).status,
          200,
        );
        assert.equal((await Slot.findById(lecture._id)).assignedCount, 1);
        assert.equal((await Slot.findById(tutorial._id)).assignedCount, 0);
        assert.equal((await Slot.findById(alternative._id)).assignedCount, 1);
      },
    );
    await t.test(
      'Concurrent last-seat assignment succeeds once; failure rolls back seats and schedule',
      async () => {
        await Slot.updateOne({ _id: alternative._id }, { $set: { capacity: 2 } });
        const extra = await User.create({
          fullName: 'Extra Student',
          email: 'schedule.extra@student.guc.edu.eg',
          role: 'STUDENT',
          passwordHash: 'unused',
          studentProfile: {
            studentId: '65-5109',
            studentType: 'NORMAL',
            major: 'CS',
            currentSemester: 3,
          },
        });
        const results = await Promise.all(
          [other, extra].map((student) =>
            request('/schedules/assign', coordinator, 'POST', {
              studentId: String(student._id),
              templateId: replacement._id,
            }),
          ),
        );
        assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
        assert.equal((await Slot.findById(alternative._id)).assignedCount, 2);
        assert.equal((await Slot.findById(lecture._id)).assignedCount, 2);
        assert.equal(await StudentSchedule.countDocuments({ source: 'TEMPLATE' }), 2);
        // A failed reassignment also preserves the old assignment and its tutorial seat.
        await request(`/schedule-templates/${template._id}`, coordinator, 'PATCH', {
          slots: input.slots,
        });
        const loser = results[0].status === 409 ? other : extra;
        assert.equal(
          (
            await request('/schedules/assign', coordinator, 'POST', {
              studentId: String(loser._id),
              templateId: template._id,
            })
          ).status,
          200,
        );
        assert.equal(
          (
            await request('/schedules/assign', coordinator, 'POST', {
              studentId: String(loser._id),
              templateId: replacement._id,
            })
          ).status,
          409,
        );
        assert.equal((await Slot.findById(tutorial._id)).assignedCount, 1);
        assert.equal(
          String((await StudentSchedule.findOne({ student: loser._id })).template),
          template._id,
        );
      },
    );
    await t.test(
      'Own schedule, staff permissions, empty state and hidden/incomplete advising drafts',
      async () => {
        const own = await request('/schedules/mine', normal);
        assert.equal(own.status, 200);
        assert.equal(own.data.schedule.items[0].course.name, 'Data Structures');
        assert.equal(own.data.schedule.items[0].slots[0].meetings.length, 2);
        assert.equal(own.data.student.passwordHash, undefined);
        assert.equal((await request(`/schedules/students/${normal._id}`, advising)).status, 403);
        assert.equal((await request(`/schedules/students/${normal._id}`, advisor)).status, 403);
        assert.equal((await request(`/schedules/students/${normal._id}`, admin)).status, 200);
        assert.equal((await request('/schedules/students/bad', admin)).status, 400);
        const blank = await request('/schedules/mine', advising);
        assert.equal(blank.status, 200);
        assert.equal(blank.data.schedule, null);
        await StudentSchedule.create({
          student: advising._id,
          term: term._id,
          source: 'ADVISING',
          items: [{ course: course._id, slots: [lecture._id] }],
        });
        assert.equal((await request('/schedules/mine', advising)).status, 403);
        assert.equal((await request(`/schedules/students/${advising._id}`, advisor)).status, 200);
        await User.updateOne(
          { _id: advising._id },
          { $set: { 'studentProfile.workflowStatus': 'READY_FOR_STUDENT_REVIEW' } },
        );
        assert.equal((await request('/schedules/mine', advising)).status, 403); // Missing tutorial despite stale status.
        await StudentSchedule.updateOne(
          { student: advising._id },
          { $set: { 'items.0.slots': [lecture._id, tutorial._id] } },
        );
        assert.equal((await request('/schedules/mine', advising)).status, 200);
        await User.updateOne(
          { _id: advising._id },
          { $set: { 'studentProfile.workflowStatus': 'REOPENED' } },
        );
        assert.equal((await request('/schedules/mine', advising)).status, 403);
        await User.updateOne(
          { _id: advising._id },
          { $set: { 'studentProfile.workflowStatus': 'PROCESSED' } },
        );
        await StudentSchedule.updateOne(
          { student: advising._id },
          { $set: { processedAt: new Date() } },
        );
        assert.equal((await request('/schedules/mine', advising)).status, 200);
        await User.updateOne({ _id: normal._id }, { $set: { isActive: false } });
        assert.equal((await request('/schedules/mine', normal)).status, 401);
      },
    );
    await t.test(
      'Unpublished templates cannot receive new assignments; existing schedule stays visible',
      async () => {
        assert.equal(
          (
            await request(
              `/schedule-templates/${replacement._id}/unpublish`,
              coordinator,
              'POST',
              {},
            )
          ).status,
          200,
        );
        assert.equal(
          (
            await request('/schedules/assign', coordinator, 'POST', {
              ...assignment,
              templateId: replacement._id,
            })
          ).status,
          409,
        );
        assert.equal((await request(`/schedules/students/${normal._id}`, admin)).status, 200);
        assert.equal((await ScheduleTemplate.findById(replacement._id)).isPublished, false);
      },
    );
  },
);
