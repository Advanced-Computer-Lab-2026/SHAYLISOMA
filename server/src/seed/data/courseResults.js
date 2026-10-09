// Owner: Person 10 — Transcript / REQ-54–56, 61
import { CourseResult } from '../../models/CourseResult.js';
import { Course } from '../../models/Course.js';
import { User } from '../../models/User.js';
import {
  RESULT_PERIODS,
  RESULT_STATUSES,
  ROLES,
} from '../../constants/enums.js';

const findStudent = async (studentId) =>
  User.findOne({
    role: ROLES.STUDENT,
    'studentProfile.studentId': studentId,
  });

const findCourse = async (code) =>
  Course.findOne({ code });

export const courseResultsSeeder = {
  name: 'Course results',

  async run() {
    // REQ-61: failed and unattended courses must exist in seed data
    // so mandatory-course candidates can be demonstrated immediately.

    const farida = await findStudent('55-2001');
    const hadeer = await findStudent('55-2002');
    const mostafa = await findStudent('55-2003');
    const rana = await findStudent('55-2004');
    const reem = await findStudent('55-2011');

    const csen102 = await findCourse('CSEN 102');
    const csen202 = await findCourse('CSEN 202');
    const csen301 = await findCourse('CSEN 301');
    const dmet501 = await findCourse('DMET 501');
    const dmet502 = await findCourse('DMET 502');

    const missing = [
      ['Farida', farida],
      ['Hadeer', hadeer],
      ['Mostafa', mostafa],
      ['Rana', rana],
      ['Reem', reem],
      ['CSEN 102', csen102],
      ['CSEN 202', csen202],
      ['CSEN 301', csen301],
      ['DMET 501', dmet501],
      ['DMET 502', dmet502],
    ].filter(([, value]) => !value);

    if (missing.length > 0) {
      throw new Error(
        `CourseResult seed data is missing: ${missing
          .map(([name]) => name)
          .join(', ')}`,
      );
    }

    const results = [
      // REQ-61: Reem can repeat CSEN 301 without bypassing prerequisites.
      {
        student: reem._id,
        course: csen102._id,
        academicYear: '2024/2025',
        period: RESULT_PERIODS.WINTER,
        grade: 'A',
        status: RESULT_STATUSES.PASSED,
        creditHours: csen102.creditHours,
      },
      {
        student: reem._id,
        course: csen202._id,
        academicYear: '2024/2025',
        period: RESULT_PERIODS.SPRING,
        grade: 'A',
        status: RESULT_STATUSES.PASSED,
        creditHours: csen202.creditHours,
      },
      {
        student: reem._id,
        course: csen301._id,
        academicYear: '2025/2026',
        period: RESULT_PERIODS.SPRING,
        grade: null,
        status: RESULT_STATUSES.UNATTENDED,
        creditHours: csen301.creditHours,
      },
      // Farida — Advising DMET student
      {
        student: farida._id,
        course: dmet501._id,
        academicYear: '2025/2026',
        period: RESULT_PERIODS.SPRING,
        grade: 'A',
        status: RESULT_STATUSES.PASSED,
        creditHours: dmet501.creditHours,
      },
      {
        student: farida._id,
        course: dmet502._id,
        academicYear: '2026/2027',
        period: RESULT_PERIODS.WINTER,
        grade: 'F',
        status: RESULT_STATUSES.FAILED,
        creditHours: dmet502.creditHours,
      },

      // Hadeer — Advising CS student with a failed course
      {
        student: hadeer._id,
        course: csen301._id,
        academicYear: '2025/2026',
        period: RESULT_PERIODS.SPRING,
        grade: 'F',
        status: RESULT_STATUSES.FAILED,
        creditHours: csen301.creditHours,
      },
      {
        student: hadeer._id,
        course: csen202._id,
        academicYear: '2026/2027',
        period: RESULT_PERIODS.WINTER,
        grade: null,
        status: RESULT_STATUSES.IN_PROGRESS,
        creditHours: csen202.creditHours,
      },

      // Mostafa — Advising DMET student with an unattended course
      {
        student: mostafa._id,
        course: dmet501._id,
        academicYear: '2025/2026',
        period: RESULT_PERIODS.SPRING,
        grade: null,
        status: RESULT_STATUSES.UNATTENDED,
        creditHours: dmet501.creditHours,
      },
      {
        student: mostafa._id,
        course: dmet502._id,
        academicYear: '2026/2027',
        period: RESULT_PERIODS.WINTER,
        grade: null,
        status: RESULT_STATUSES.IN_PROGRESS,
        creditHours: dmet502.creditHours,
      },

      // Rana — Advising CS student with both failed and unattended history
      {
        student: rana._id,
        course: csen202._id,
        academicYear: '2025/2026',
        period: RESULT_PERIODS.SPRING,
        grade: 'F',
        status: RESULT_STATUSES.FAILED,
        creditHours: csen202.creditHours,
      },
      {
        student: rana._id,
        course: csen301._id,
        academicYear: '2026/2027',
        period: RESULT_PERIODS.WINTER,
        grade: null,
        status: RESULT_STATUSES.UNATTENDED,
        creditHours: csen301.creditHours,
      },
    ];

    await CourseResult.deleteMany({});
    await CourseResult.insertMany(results);

    return `${results.length} course results`;
  },
};
