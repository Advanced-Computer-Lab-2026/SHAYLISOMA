// Person 8 (Sprint 2): REQ-71, 72, 75–82 end to end over HTTP on a real replica set.
// An advisor builds an advising student's schedule one action at a time, sends it for review,
// processes it and reopens it; the student's access and the seat counts are checked at each step.
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  databaseOptions,
  expectStatus,
  models,
  startTestEnvironment,
} from './helpers/test-environment.js';

test(
  'Advisors build, validate, process and reopen an advising schedule',
  databaseOptions,
  async (t) => {
    const env = await startTestEnvironment(t);
    const { request, coordinator, advisor, admin, advising, course, secondCourse, term } = env;
    const { AcademicTerm, User, Slot, StudentSchedule, ScheduleActivity } = models;
    // The fixture's deadline has passed; advising edits are allowed until it
    await AcademicTerm.updateOne({ _id: term._id }, { advisingDeadline: new Date('2027-01-15') });

    const base = `/advising-schedules/${advising._id}`;
    const seats = async (slot) => (await Slot.findById(slot._id).lean()).assignedCount;
    let version;
    const remember = (data) => {
      version = data.schedule.version;
      return data;
    };

    await t.test('REQ-62 (P7): the advisor opens an empty draft', async () => {
      remember(expectStatus(await request(base, advisor, 'POST', {}), 201));
    });

    await t.test('REQ-71: an eligible course is added once, a second time is refused', async () => {
      const data = remember(
        expectStatus(
          await request(`${base}/courses`, advisor, 'POST', {
            courseId: String(course._id),
            version,
          }),
          201,
        ),
      );
      assert.equal(data.schedule.items.length, 1);
      assert.deepEqual(data.schedule.items[0].slots, []);
      const again = await request(`${base}/courses`, advisor, 'POST', {
        courseId: String(course._id),
        version,
      });
      assert.equal(again.status, 409);
      assert.match(again.message, /already in the draft/);
    });

    await t.test('REQ-31/70: scores follow schedule visibility and preview only eligible courses', async () => {
      const scoreUrl = `${base}/survivability`;
      const staffUrl = `/schedules/students/${advising._id}/survivability`;
      const unavailable = '000000000000000000000000';
      const query = `${scoreUrl}?add=${course._id},${secondCourse._id},${unavailable}`;
      assert.equal((await request(scoreUrl)).status, 401);
      assert.equal((await request(scoreUrl, advising)).status, 403);
      assert.equal((await request(scoreUrl, admin)).status, 403);
      assert.equal((await request(staffUrl, advising)).status, 403);
      assert.equal((await request('/schedules/mine/survivability', advising)).status, 403);
      assert.equal((await request(`${scoreUrl}?add=invalid`, advisor)).status, 400);
      const score = expectStatus(await request(query, advisor), 200);
      assert.equal(score.version, version);
      assert.equal(score.complete, true);
      assert.equal(score.counts.courses, 1);
      assert.equal(score.whatIf.length, 1);
      assert.equal(score.whatIf[0].course, String(secondCourse._id));
      assert.equal(score.whatIf[0].blocked, true);
      assert.ok(score.whatIf[0].newReasons.length);
      const readOnly = expectStatus(await request(staffUrl, admin), 200);
      assert.equal(readOnly.version, version);
      assert.equal(readOnly.score, score.score);
    });

    await t.test('An action on an outdated version is refused', async () => {
      const stale = await request(`${base}/courses`, advisor, 'POST', {
        courseId: String(secondCourse._id),
        version: version - 1,
      });
      assert.equal(stale.status, 409);
      assert.match(stale.message, /updated by someone else/);
    });

    await t.test(
      'REQ-79/80: missing groups are listed and block Ready for Student Review',
      async () => {
        const validation = expectStatus(await request(`${base}/validation`, advisor), 200);
        assert.equal(validation.canMarkReady, false);
        assert.deepEqual(validation.issues.map((issue) => issue.code).sort(), [
          'MISSING_SLOT',
          'MISSING_SLOT',
          'MISSING_SLOT',
        ]);
        const ready = await request(`${base}/ready`, advisor, 'POST', { version });
        assert.equal(ready.status, 409);
        assert.equal(ready.errors.length, 3);
      },
    );

    await t.test('REQ-75: the chosen course lists its groups with remaining seats', async () => {
      const data = expectStatus(await request(`${base}/courses/${course._id}/slots`, advisor), 200);
      assert.deepEqual(
        data.components.map((component) => component.type),
        ['LECTURE', 'TUTORIAL', 'LAB'],
      );
      const tutorial = data.components.find((component) => component.type === 'TUTORIAL');
      assert.equal(tutorial.groups.length, 2);
      assert.equal(tutorial.groups[0].remainingCapacity, 25);
      assert.equal(tutorial.groups[0].held, false);
    });

    await t.test('REQ-76: assigning each group takes one seat', async () => {
      for (const [type, slot] of [
        ['LECTURE', env.lecture],
        ['TUTORIAL', env.tutorial],
        ['LAB', env.lab],
      ]) {
        const before = await seats(slot);
        const data = remember(
          expectStatus(
            await request(`${base}/courses/${course._id}/slots/${type}`, advisor, 'PUT', {
              slotId: slot._id,
              version,
            }),
            200,
          ),
        );
        assert.equal(data.changed, false);
        assert.equal(await seats(slot), before + 1);
      }
    });

    await t.test('REQ-77: changing a group moves the seat in one step', async () => {
      const [oldBefore, newBefore] = [
        await seats(env.tutorial),
        await seats(env.alternativeTutorial),
      ];
      const data = remember(
        expectStatus(
          await request(`${base}/courses/${course._id}/slots/TUTORIAL`, advisor, 'PUT', {
            slotId: env.alternativeTutorial._id,
            version,
          }),
          200,
        ),
      );
      assert.equal(data.changed, true);
      assert.equal(await seats(env.tutorial), oldBefore - 1);
      assert.equal(await seats(env.alternativeTutorial), newBefore + 1);
    });

    await t.test('REQ-76: an overlapping group is refused with the clash', async () => {
      // A third course whose only lecture meets at the same time as CSEN 301's lecture
      const clashing = expectStatus(
        await request('/courses', admin, 'POST', {
          code: 'CSEN 302',
          name: 'Clashing Course',
          creditHours: 4,
          lectureHours: 2,
          tutorialHours: 0,
          labHours: 0,
          type: 'CORE',
          faculty: 'MET',
          majors: ['CS'],
          recommendedSemester: 3,
          offeringSeasons: ['WINTER'],
          prerequisites: [],
        }),
        201,
      );
      const offering = expectStatus(
        await request('/course-offerings', admin, 'POST', {
          course: clashing._id,
          term: String(term._id),
          instructors: ['Test instructor'],
          eligibleGroups: [{ major: 'CS', semester: 3 }],
          isPublished: true,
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
          slots: [
            {
              type: 'LECTURE',
              groupNumber: 1,
              capacity: 25,
              meetings: [{ day: 'SAT', startTime: '08:15', endTime: '09:45', room: 'H3' }],
            },
          ],
        }),
        201,
      );
      const [clashLecture] = expectStatus(
        await request(`/course-offerings/${offering._id}`, admin),
        200,
      ).slots;
      remember(
        expectStatus(
          await request(`${base}/courses`, advisor, 'POST', { courseId: clashing._id, version }),
          201,
        ),
      );
      const listed = expectStatus(
        await request(`${base}/courses/${clashing._id}/slots`, advisor),
        200,
      );
      assert.match(
        listed.components[0].groups[0].clashesWith,
        /CSEN 301 lecture group 1 on Saturday at 08:15/,
      );
      const refused = await request(
        `${base}/courses/${clashing._id}/slots/LECTURE`,
        advisor,
        'PUT',
        {
          slotId: clashLecture._id,
          version,
        },
      );
      assert.equal(refused.status, 409);
      assert.match(refused.message, /clashes with/);
      assert.equal(await seats(clashLecture), 0);

      // REQ-72: the course is removed again
      remember(
        expectStatus(
          await request(`${base}/courses/${clashing._id}?version=${version}`, advisor, 'DELETE'),
          200,
        ),
      );
    });

    await t.test('REQ-78: removing a group gives its seat back', async () => {
      const before = await seats(env.lab);
      remember(
        expectStatus(
          await request(
            `${base}/courses/${course._id}/slots/LAB?version=${version}`,
            advisor,
            'DELETE',
          ),
          200,
        ),
      );
      assert.equal(await seats(env.lab), before - 1);
      remember(
        expectStatus(
          await request(`${base}/courses/${course._id}/slots/LAB`, advisor, 'PUT', {
            slotId: env.lab._id,
            version,
          }),
          200,
        ),
      );
    });

    await t.test('REQ-76: two users can never take the same last seat', async () => {
      // A second advising student with their own draft competes for the lab's last seat
      const rival = await User.create({
        fullName: 'Rival student',
        email: 'rival@student.guc.edu.eg',
        role: 'STUDENT',
        passwordHash: 'x',
        studentProfile: {
          studentId: '65-7001',
          studentType: 'ADVISING',
          major: 'CS',
          currentSemester: 3,
        },
      });
      const rivalBase = `/advising-schedules/${rival._id}`;
      let rivalVersion = expectStatus(await request(rivalBase, coordinator, 'POST', {}), 201)
        .schedule.version;
      rivalVersion = expectStatus(
        await request(`${rivalBase}/courses`, coordinator, 'POST', {
          courseId: String(course._id),
          version: rivalVersion,
        }),
        201,
      ).schedule.version;
      // Free the advising student's lab so both race for alternativeLab's single seat
      remember(
        expectStatus(
          await request(
            `${base}/courses/${course._id}/slots/LAB?version=${version}`,
            advisor,
            'DELETE',
          ),
          200,
        ),
      );
      await Slot.updateOne(
        { _id: env.alternativeLab._id },
        { capacity: (await seats(env.alternativeLab)) + 1 },
      );
      const [first, second] = await Promise.all([
        request(`${base}/courses/${course._id}/slots/LAB`, advisor, 'PUT', {
          slotId: env.alternativeLab._id,
          version,
        }),
        request(`${rivalBase}/courses/${course._id}/slots/LAB`, coordinator, 'PUT', {
          slotId: env.alternativeLab._id,
          version: rivalVersion,
        }),
      ]);
      const statuses = [first.status, second.status].sort();
      assert.deepEqual(statuses, [200, 409]);
      const slot = await Slot.findById(env.alternativeLab._id).lean();
      assert.equal(slot.assignedCount, slot.capacity);
      // The advising student ends up with a lab either way
      version = expectStatus(await request(base, advisor), 200).schedule.version;
      if (first.status !== 200) {
        remember(
          expectStatus(
            await request(`${base}/courses/${course._id}/slots/LAB`, advisor, 'PUT', {
              slotId: env.lab._id,
              version,
            }),
            200,
          ),
        );
      }
    });

    await t.test('REQ-80: a valid draft goes to the student read-only', async () => {
      const validation = expectStatus(await request(`${base}/validation`, advisor), 200);
      assert.deepEqual(validation.issues, []);
      assert.equal(validation.canMarkReady, true);
      expectStatus(await request('/schedules/mine', advising), 403); // hidden while a draft
      expectStatus(await request(`${base}/ready`, advisor, 'POST', { version }), 200);
      const student = await User.findById(advising._id).lean();
      assert.equal(student.studentProfile.workflowStatus, 'READY_FOR_STUDENT_REVIEW');
      const seen = expectStatus(await request('/schedules/mine', advising), 200);
      assert.equal(seen.schedule.items.length, 1);
      // Read-only for staff too until it moves on
      const locked = await request(
        `${base}/courses/${course._id}/slots/LAB?version=${version}`,
        advisor,
        'DELETE',
      );
      assert.equal(locked.status, 409);
    });

    await t.test('REQ-81: processing waits for pending requests and approvals', async () => {
      for (const status of [
        'CHANGE_REQUEST_PENDING',
        'PENDING_APPROVAL',
        'AWAITING_PAYMENT_CHOICE',
      ]) {
        await User.updateOne({ _id: advising._id }, { 'studentProfile.workflowStatus': status });
        const refused = await request(`${base}/process`, advisor, 'POST', { version });
        assert.equal(refused.status, 409, status);
      }
      await User.updateOne(
        { _id: advising._id },
        { 'studentProfile.workflowStatus': 'READY_FOR_STUDENT_REVIEW' },
      );
    });

    await t.test('REQ-81: processing finalises the schedule and logs it', async () => {
      remember(
        expectStatus(await request(`${base}/process`, coordinator, 'POST', { version }), 200),
      );
      const stored = await StudentSchedule.findOne({
        student: advising._id,
        term: term._id,
      }).lean();
      assert.ok(stored.processedAt);
      assert.equal(
        (await User.findById(advising._id).lean()).studentProfile.workflowStatus,
        'PROCESSED',
      );
      const log = await ScheduleActivity.findOne({
        student: advising._id,
        action: 'processed',
      }).lean();
      assert.equal(log.staffRole, 'COORDINATOR');
      expectStatus(await request('/schedules/mine', advising), 200);
      expectStatus(await request('/registrations/mine/processed-schedule', advising), 200);
      const again = await request(`${base}/process`, coordinator, 'POST', { version });
      assert.equal(again.status, 409);
    });

    await t.test('REQ-82: reopening needs a reason and hides the schedule again', async () => {
      const noReason = await request(`${base}/reopen`, advisor, 'POST', { version, reason: '  ' });
      assert.equal(noReason.status, 400);
      remember(
        expectStatus(
          await request(`${base}/reopen`, advisor, 'POST', { version, reason: 'Wrong lab group' }),
          200,
        ),
      );
      const stored = await StudentSchedule.findOne({
        student: advising._id,
        term: term._id,
      }).lean();
      assert.equal(stored.processedAt, null);
      assert.equal(
        (await User.findById(advising._id).lean()).studentProfile.workflowStatus,
        'REOPENED',
      );
      const log = await ScheduleActivity.findOne({
        student: advising._id,
        action: 'reopened',
      }).lean();
      assert.equal(log.reason, 'Wrong lab group');
      expectStatus(await request('/schedules/mine', advising), 403);
      // Editable again, but processing needs Ready for Student Review first
      const process = await request(`${base}/process`, advisor, 'POST', { version });
      assert.equal(process.status, 409);
      const reopenAgain = await request(`${base}/reopen`, advisor, 'POST', {
        version,
        reason: 'x',
      });
      assert.equal(reopenAgain.status, 409);
    });

    await t.test('REQ-72: removing a course frees all its seats', async () => {
      const lectureBefore = await seats(env.lecture);
      remember(
        expectStatus(
          await request(`${base}/courses/${course._id}?version=${version}`, advisor, 'DELETE'),
          200,
        ),
      );
      assert.equal(await seats(env.lecture), lectureBefore - 1);
    });

    await t.test('Only Advisors and Coordinators may act', async () => {
      for (const actor of [advising, admin]) {
        const refused = await request(`${base}/validation`, actor);
        assert.equal(refused.status, 403);
      }
    });
  },
);

test('Mandatory courses come first and stay in the draft', databaseOptions, async (t) => {
  const env = await startTestEnvironment(t);
  const { request, advisor, advising, course, secondCourse, term } = env;
  const { AcademicTerm, CourseResult } = models;
  await AcademicTerm.updateOne({ _id: term._id }, { advisingDeadline: new Date('2027-01-15') });
  // The student failed MATH 301 last year, so it is mandatory this term (REQ-61)
  await CourseResult.create({
    student: advising._id,
    course: secondCourse._id,
    academicYear: '2025/2026',
    period: 'WINTER',
    status: 'FAILED',
    grade: 'F',
    creditHours: 6,
  });
  const base = `/advising-schedules/${advising._id}`;
  let version = expectStatus(await request(base, advisor, 'POST', {}), 201).schedule.version;

  await t.test('REQ-71: other courses wait for the mandatory ones', async () => {
    const refused = await request(`${base}/courses`, advisor, 'POST', {
      courseId: String(course._id),
      version,
    });
    assert.equal(refused.status, 409);
    assert.match(refused.message, /mandatory courses first \(MATH 301\)/);
    const asOther = await request(`${base}/courses`, advisor, 'POST', {
      courseId: String(secondCourse._id),
      version,
    });
    assert.equal(asOther.status, 409);
    assert.match(asOther.message, /mandatory course/);
  });

  await t.test('REQ-79: the missing mandatory course is listed', async () => {
    const { issues } = expectStatus(await request(`${base}/validation`, advisor), 200);
    assert.ok(issues.some((found) => found.code === 'MISSING_MANDATORY'));
  });

  await t.test('REQ-72: a mandatory course is never removed here', async () => {
    // REQ-63 (P7): the advisor ticks the mandatory course into the draft
    version = expectStatus(
      await request(base, advisor, 'PUT', {
        slotIds: [],
        courseIds: [String(secondCourse._id)],
        version,
      }),
      200,
    ).schedule.version;
    const refused = await request(
      `${base}/courses/${secondCourse._id}?version=${version}`,
      advisor,
      'DELETE',
    );
    assert.equal(refused.status, 409);
    assert.match(refused.message, /mandatory-course removal request/);
    // Now other courses may follow
    expectStatus(
      await request(`${base}/courses`, advisor, 'POST', { courseId: String(course._id), version }),
      201,
    );
  });
});
