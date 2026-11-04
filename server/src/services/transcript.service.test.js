import assert from 'node:assert/strict';
import test from 'node:test';

import { Course } from '../models/Course.js';
import { CourseResult } from '../models/CourseResult.js';
import { MandatoryRemovalRequest } from '../models/MandatoryRemovalRequest.js';
import { User } from '../models/User.js';
import { getTranscript, mandatoryCandidates } from './transcript.service.js';

const studentId = '000000000000000000000001';

const student = {
  _id: studentId,
  fullName: 'Test Advising Student',
  email: 'test@student.guc.edu.eg',
  studentProfile: {
    studentId: '64-12345',
    studentType: 'ADVISING',
    major: 'CS',
    currentSemester: 5,
    gpa: 2.3,
    completedHours: 60,
    academicStanding: 'GOOD_STANDING',
    assignedAdvisor: {
      fullName: 'Test Advisor',
      email: 'advisor@guc.edu.eg',
    },
  },
};

const passedCourse = {
  _id: '000000000000000000000010',
  code: 'CSEN 201',
  name: 'Passed Course',
  creditHours: 6,
  type: 'CORE',
  faculty: 'MET',
  majors: ['CS'],
  recommendedSemester: 2,
  offeringSeasons: ['WINTER'],
  prerequisites: [],
};

const currentCourse = {
  _id: '000000000000000000000011',
  code: 'CSEN 301',
  name: 'Current Course',
  creditHours: 6,
  type: 'CORE',
  faculty: 'MET',
  majors: ['CS'],
  recommendedSemester: 3,
  offeringSeasons: ['SPRING'],
  prerequisites: ['CSEN 201'],
};

const remainingCourse = {
  _id: '000000000000000000000012',
  code: 'CSEN 401',
  name: 'Remaining Course',
  creditHours: 6,
  type: 'CORE',
  faculty: 'MET',
  majors: ['CS'],
  recommendedSemester: 4,
  offeringSeasons: ['SUMMER'],
  prerequisites: ['CSEN 301'],
};

const failedCourse = {
  _id: '000000000000000000000013',
  code: 'CSEN 402',
  name: 'Failed Course',
  creditHours: 6,
  type: 'CORE',
  faculty: 'MET',
  majors: ['CS'],
  recommendedSemester: 5,
  offeringSeasons: ['WINTER'],
  prerequisites: [],
};

const unattendedCourse = {
  _id: '000000000000000000000014',
  code: 'CSEN 403',
  name: 'Unattended Course',
  creditHours: 6,
  type: 'CORE',
  faculty: 'MET',
  majors: ['CS'],
  recommendedSemester: 5,
  offeringSeasons: ['SPRING'],
  prerequisites: [],
};

function chain(value) {
  return {
    select() {
      return this;
    },
    populate() {
      return this;
    },
    sort() {
      return this;
    },
    lean: async () => value,
  };
}

test(
  'REQ-54 returns academic history and computed remaining courses',
  async (t) => {
    t.mock.method(User, 'findOne', () => chain(student));

    t.mock.method(CourseResult, 'find', () =>
      chain([
        {
          _id: '000000000000000000000100',
          academicYear: '2025/2026',
          period: 'SPRING',
          grade: 'B',
          status: 'PASSED',
          creditHours: 6,
          course: passedCourse,
        },
        {
          _id: '000000000000000000000101',
          academicYear: '2026/2027',
          period: 'WINTER',
          grade: null,
          status: 'IN_PROGRESS',
          creditHours: 6,
          course: currentCourse,
        },
      ]),
    );

    t.mock.method(Course, 'find', () =>
      chain([passedCourse, currentCourse, remainingCourse]),
    );

    const advisor = {
      _id: '000000000000000000000099',
      role: 'ADVISOR',
    };

    const result = await getTranscript(studentId, advisor);

    assert.equal(result.student.fullName, 'Test Advising Student');
    assert.equal(result.completedCourses.length, 1);
    assert.equal(result.currentCourses.length, 1);
    assert.equal(result.results.length, 2);

    // The in-progress course is a current course, not a remaining one
    assert.equal(result.remainingCourses.length, 1);
    assert.equal(result.remainingCourses[0].code, 'CSEN 401');
  },
);

test(
  'REQ-55 filters results by academic year and keeps remaining-course calculation based on full history',
  async (t) => {
    t.mock.method(User, 'findOne', () => chain(student));

    const selectedYearResults = [
      {
        _id: '000000000000000000000100',
        academicYear: '2026/2027',
        period: 'WINTER',
        grade: 'B',
        status: 'PASSED',
        creditHours: 6,
        course: passedCourse,
      },
    ];

    const fullHistoryResults = [
      ...selectedYearResults,
      {
        _id: '000000000000000000000099',
        academicYear: '2025/2026',
        period: 'SPRING',
        grade: 'A',
        status: 'PASSED',
        creditHours: 6,
        course: currentCourse,
      },
    ];

    const capturedFilters = [];

    t.mock.method(CourseResult, 'find', (filter) => {
      capturedFilters.push(filter);

      if (filter.academicYear) {
        return chain(selectedYearResults);
      }

      return chain(fullHistoryResults);
    });

    t.mock.method(Course, 'find', () =>
      chain([passedCourse, currentCourse, remainingCourse]),
    );

    const coordinator = {
      _id: '000000000000000000000098',
      role: 'COORDINATOR',
    };

    const result = await getTranscript(
      studentId,
      coordinator,
      '2026/2027',
    );

    assert.equal(capturedFilters.length, 2);

    assert.deepEqual(capturedFilters[0], {
      student: studentId,
      academicYear: '2026/2027',
    });

    assert.deepEqual(capturedFilters[1], {
      student: studentId,
    });

    assert.equal(result.academicYear, '2026/2027');

    assert.equal(result.results.length, 1);
    assert.equal(result.results[0].academicYear, '2026/2027');

    assert.deepEqual(Object.keys(result.transcript), [
      'WINTER',
      'SPRING',
      'SUMMER',
      'FIRST_MAKEUP',
      'SECOND_MAKEUP',
    ]);

    // CSEN 201 and CSEN 301 were passed somewhere in the
    // student's full history, so only CSEN 401 remains.
    assert.equal(result.remainingCourses.length, 1);
    assert.equal(result.remainingCourses[0].code, 'CSEN 401');
  },
);

test(
  'REQ-54 prevents an Advisor from viewing a Normal Student',
  async (t) => {
    const normalStudent = {
      ...student,
      studentProfile: {
        ...student.studentProfile,
        studentType: 'NORMAL',
      },
    };

    t.mock.method(User, 'findOne', () => chain(normalStudent));

    const advisor = {
      _id: '000000000000000000000099',
      role: 'ADVISOR',
    };

    await assert.rejects(
      () => getTranscript(studentId, advisor),
      (error) => {
        assert.equal(error.statusCode ?? error.status, 403);
        return true;
      },
    );
  },
);

test(
  'REQ-54 prevents a student from viewing another student',
  async (t) => {
    t.mock.method(User, 'findOne', () => chain(student));

    const otherStudent = {
      _id: '000000000000000000000002',
      role: 'STUDENT',
    };

    await assert.rejects(
      () => getTranscript(studentId, otherStudent),
      (error) => {
        assert.equal(error.statusCode ?? error.status, 403);
        return true;
      },
    );
  },
);

test(
  'REQ-61 marks failed and unattended courses as mandatory-course candidates',
  async (t) => {
    t.mock.method(User, 'findOne', () => chain(student));

    t.mock.method(CourseResult, 'find', () =>
      chain([
        {
          _id: '000000000000000000000103',
          academicYear: '2026/2027',
          period: 'WINTER',
          grade: 'F',
          status: 'FAILED',
          creditHours: 6,
          course: failedCourse,
        },
        {
          _id: '000000000000000000000104',
          academicYear: '2026/2027',
          period: 'SPRING',
          grade: null,
          status: 'UNATTENDED',
          creditHours: 6,
          course: unattendedCourse,
        },
        {
          _id: '000000000000000000000105',
          academicYear: '2026/2027',
          period: 'SUMMER',
          grade: 'B',
          status: 'PASSED',
          creditHours: 6,
          course: passedCourse,
        },
      ]),
    );

    t.mock.method(Course, 'find', () =>
      chain([failedCourse, unattendedCourse, passedCourse]),
    );
    t.mock.method(MandatoryRemovalRequest, 'find', () =>
      chain([{ course: failedCourse._id }]),
    );

    const advisor = {
      _id: '000000000000000000000099',
      role: 'ADVISOR',
    };

    const result = await getTranscript(studentId, advisor);

    assert.equal(result.unsuccessfulCourses.length, 2);
    assert.equal(result.mandatoryCourseCandidates.length, 1);

    assert.deepEqual(
      result.mandatoryCourseCandidates.map((course) => course.status),
      ['UNATTENDED'],
    );

    assert.deepEqual(
      result.mandatoryCourseCandidates.map(
        (course) => course.course.code,
      ),
      ['CSEN 403'],
    );
  },
);
test('REQ-61 a course passed on a later attempt is no longer mandatory, and each course appears once', () => {
  const course = (id, code) => ({ _id: id, code });
  const csen601 = course('c1', 'CSEN 601');
  const dmet702 = course('c2', 'DMET 702');
  const result = (c, academicYear, period, status) => ({ course: c, academicYear, period, status });
  const candidates = mandatoryCandidates([
    result(csen601, '2024/2025', 'WINTER', 'FAILED'),
    result(csen601, '2024/2025', 'FIRST_MAKEUP', 'PASSED'),
    result(dmet702, '2024/2025', 'SPRING', 'UNATTENDED'),
    result(dmet702, '2025/2026', 'WINTER', 'FAILED'),
  ]);
  assert.equal(candidates.length, 1);
  assert.equal(candidates[0].course.code, 'DMET 702');
  assert.equal(candidates[0].status, 'FAILED'); // the latest attempt
});
