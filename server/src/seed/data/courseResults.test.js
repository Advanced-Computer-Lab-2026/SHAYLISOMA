import assert from 'node:assert/strict';
import test from 'node:test';
import { ACADEMIC_STANDING, ROLES, STUDENT_TYPES } from '../../constants/enums.js';
import { creditHourAllowance, PROBATION_GPA_THRESHOLD } from '../../constants/rules.js';
import { AcademicTerm } from '../../models/AcademicTerm.js';
import { Course } from '../../models/Course.js';
import { CourseOffering } from '../../models/CourseOffering.js';
import { CourseResult } from '../../models/CourseResult.js';
import { GraduationPlan } from '../../models/GraduationPlan.js';
import { MandatoryRemovalRequest } from '../../models/MandatoryRemovalRequest.js';
import { StudentSchedule } from '../../models/StudentSchedule.js';
import { User } from '../../models/User.js';
import {
  createExtraHoursRequest,
  getExtraHoursOptions,
} from '../../services/extraHours.service.js';
import { getEligibleCourses } from '../../services/advisingEligibility.service.js';
import { mandatoryCandidates } from '../../services/transcript.service.js';
import { academicIssues } from '../../services/graduationAcademic.service.js';
import { courseResultsSeeder, EXTRA_HOURS_GRADUATION_REMAINING_COURSE } from './courseResults.js';
import { COURSES } from './courses.js';
import { planWinterOfferings } from './offerings.js';
import {
  EXTRA_HOURS_GRADUATION_STUDENT_ID,
  FULL_MANDATORY_ALLOWANCE_STUDENT_ID,
  usersSeeder,
} from './users.js';

function query(value, populated = value) {
  const chain = Promise.resolve(value);
  chain.select = () => chain;
  chain.sort = () => chain;
  chain.session = () => chain;
  chain.lean = () => chain;
  chain.populate = () => query(populated);
  return chain;
}

test('REQ-59 and REQ-83 seed fixtures keep the same transcripts and eligibility across new IDs', async (t) => {
  const courses = COURSES.map((course) => ({ ...course, _id: course.code }));
  const courseByCode = new Map(courses.map((course) => [course.code, course]));
  const { offerings } = planWinterOfferings();
  const term = {
    _id: 'winter',
    season: 'WINTER',
    academicYear: '2026/2027',
    startDate: new Date('2026-11-28'),
    endDate: new Date('2099-04-10'),
  };
  let users;
  let results;
  let run;

  t.mock.method(User, 'create', async (inputs) =>
    inputs.map((input) => {
      const user = { isActive: true, ...input, _id: `${run}-${users.length}` };
      users.push(user);
      return user;
    }),
  );
  t.mock.method(User, 'bulkWrite', async () => {});
  t.mock.method(User, 'find', async ({ role, 'studentProfile.studentType': studentType }) =>
    users.filter((user) => user.role === role && user.studentProfile?.studentType === studentType),
  );
  t.mock.method(User, 'updateOne', async ({ _id }, { $set }) => {
    const profile = users.find((user) => user._id === _id).studentProfile;
    for (const [path, value] of Object.entries($set)) {
      profile[path.slice('studentProfile.'.length)] = value;
    }
  });
  t.mock.method(Course, 'find', ({ majors }) =>
    query(courses.filter((course) => !majors || course.majors.includes(majors))),
  );
  t.mock.method(CourseResult, 'deleteMany', async () => {
    results = [];
  });
  t.mock.method(CourseResult, 'insertMany', async (records) => results.push(...records));

  async function generate(label) {
    run = label;
    users = [];
    const context = { password: 'local-regression-fixture-only' };
    await usersSeeder.run(context);
    const advising = context.users.demoStudents.filter(
      (user) => user.studentProfile.studentType === STUDENT_TYPES.ADVISING,
    );
    const intendedProbation = advising.filter(
      ({ studentProfile }) =>
        studentProfile.academicStanding === ACADEMIC_STANDING.PROBATION ||
        studentProfile.advisingReason === 'PROBATION',
    );
    await courseResultsSeeder.run();
    for (const { studentProfile } of intendedProbation) {
      assert.ok(studentProfile.gpa >= PROBATION_GPA_THRESHOLD, studentProfile.studentId);
      assert.equal(studentProfile.academicStanding, ACADEMIC_STANDING.PROBATION);
    }
    return advising.map(({ _id, studentProfile }) => ({
      studentId: studentProfile.studentId,
      gpa: studentProfile.gpa,
      standing: studentProfile.academicStanding,
      transcript: results
        .filter((row) => row.student === _id)
        .map(({ student: _student, ...row }) => row),
    }));
  }

  const first = await generate('first');
  assert.deepEqual(await generate('second'), first);
  const farida = users.find((user) => user.studentProfile?.studentId === '55-2001');
  const reem = users.find((user) => user.studentProfile?.studentId === '55-2011');
  const graduating = users.find(
    (user) => user.studentProfile?.studentId === EXTRA_HOURS_GRADUATION_STUDENT_ID,
  );
  const advisor = users.find(
    (user) => user.role === ROLES.ADVISOR && user.fullName === 'Mona Hassan',
  );
  const faridaTranscript = first.find((entry) => entry.studentId === '55-2001').transcript;
  const grades = { 'D+': 3.7, D: 4, F: 5 };
  const latest = [
    ...new Map(
      faridaTranscript.filter((row) => row.grade).map((row) => [row.course, row]),
    ).values(),
  ];
  const hours = latest.reduce((sum, row) => sum + row.creditHours, 0);
  const points = latest.reduce((sum, row) => sum + grades[row.grade] * row.creditHours, 0);
  assert.equal(farida.studentProfile.gpa, Math.round((points / hours) * 100) / 100);
  assert.equal(creditHourAllowance(farida.studentProfile.currentSemester, true), 21);

  t.mock.method(User, 'findOne', ({ _id, 'studentProfile.studentId': studentId }) =>
    query(
      users.find((user) => (_id ? user._id === _id : user.studentProfile?.studentId === studentId)),
    ),
  );
  t.mock.method(GraduationPlan, 'findOne', ({ student, status }) =>
    query(student === graduating._id && status === 'ACCEPTED' ? { terms: [term._id] } : null),
  );
  t.mock.method(AcademicTerm, 'findOne', () => query(term));
  t.mock.method(AcademicTerm, 'find', () => query([term]));
  t.mock.method(StudentSchedule, 'findOne', ({ student }) =>
    query(
      [farida._id, reem._id, graduating._id].includes(student)
        ? { items: [], version: 1, processedAt: null }
        : null,
    ),
  );
  t.mock.method(MandatoryRemovalRequest, 'find', () => query([]));
  t.mock.method(CourseResult, 'find', ({ student }) => {
    const rows = results.filter((row) => row.student === student);
    return query(
      rows,
      rows.map((row) => ({ ...row, course: courseByCode.get(row.course) })),
    );
  });
  t.mock.method(CourseOffering, 'find', ({ eligibleGroups }) => {
    const published = offerings
      .filter(
        (offering) =>
          offering.isPublished &&
          offering.eligibleGroups.some(({ major }) => major === eligibleGroups.$elemMatch.major),
      )
      .map(({ courseCode, ...offering }) => ({ ...offering, course: courseCode }));
    return query(
      published,
      published.map((offering) => ({ ...offering, course: courseByCode.get(offering.course) })),
    );
  });
  // REQ-63: the fixture must fill the allowance and still offer a course to try adding.
  const lavie = users.find(
    (user) => user.studentProfile?.studentId === FULL_MANDATORY_ALLOWANCE_STUDENT_ID,
  );
  const mandatory = mandatoryCandidates(
    results
      .filter((row) => row.student === lavie._id)
      .map((row) => ({ ...row, course: courseByCode.get(row.course) })),
  );
  assert.equal(lavie.studentProfile.workflowStatus, 'NOT_STARTED');
  assert.equal(lavie.studentProfile.academicStanding, ACADEMIC_STANDING.GOOD_STANDING);
  assert.equal(creditHourAllowance(lavie.studentProfile.currentSemester, false), 30);
  assert.equal(
    mandatory.reduce((sum, { course }) => sum + course.creditHours, 0),
    30,
  );
  for (const { course } of mandatory) {
    assert.ok(
      offerings.some(
        ({ courseCode, isPublished, eligibleGroups }) =>
          courseCode === course.code &&
          isPublished &&
          eligibleGroups.some(({ major }) => major === lavie.studentProfile.major),
      ),
      course.code,
    );
  }
  const { eligible } = await getEligibleCourses(lavie._id, advisor);
  assert.ok(eligible.some(({ code }) => code === 'CSEN 602'));

  await assert.rejects(
    createExtraHoursRequest(advisor, { studentId: farida.studentProfile.studentId }),
    { status: 409, message: 'Probation students cannot receive extra credit hours' },
  );
  const options = await getExtraHoursOptions(advisor, reem.studentProfile.studentId);
  assert.equal(reem.studentProfile.academicStanding, ACADEMIC_STANDING.GOOD_STANDING);
  assert.equal(options.standardAllowance, 30);
  assert.ok(options.courses.some((course) => course.isRepeated));
  assert.ok(options.courses.some((course) => !course.isRepeated));
  assert.equal(options.isGraduatingWithinOneYear, false);
  assert.equal(options.maximumExtraHours, 3);

  const graduationPlan = {
    terms: [term._id],
    items: [{ course: EXTRA_HOURS_GRADUATION_REMAINING_COURSE, term: term._id }],
  };
  assert.deepEqual(
    academicIssues(
      {
        student: graduating,
        courses,
        results: results.filter((row) => row.student === graduating._id),
        terms: [term],
        offerings: offerings.map(({ courseCode, isPublished }) => ({
          course: courseCode,
          term: term._id,
          isPublished,
        })),
      },
      graduationPlan,
    ),
    [],
  );
  const confirmed = await getExtraHoursOptions(advisor, EXTRA_HOURS_GRADUATION_STUDENT_ID);
  assert.equal(confirmed.isGraduatingWithinOneYear, true);
  assert.equal(confirmed.maximumExtraHours, 10);
  assert.ok(
    confirmed.courses.some(
      (course) =>
        course.code === EXTRA_HOURS_GRADUATION_REMAINING_COURSE && course.creditHours === 4,
    ),
  );
});
