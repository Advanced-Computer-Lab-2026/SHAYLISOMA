import { startTestEnvironment, models } from './graduationTestEnvironment.js';

// REQ-114/115: records are created only in the helper's random disposable database.
export async function studentEnvironment(t) {
  const env = await startTestEnvironment(t);
  const otherStudent = await models.User.create({
    fullName: 'Other Advising Student',
    email: 'other.graduation@student.guc.edu.eg',
    passwordHash: env.normal.passwordHash,
    role: 'STUDENT',
    studentProfile: {
      studentId: '65-7202',
      studentType: 'ADVISING',
      major: 'CS',
      currentSemester: 10,
      gpa: 2,
    },
  });
  const courses = await models.Course.insertMany(
    ['TEST 950', 'TEST 951'].map((code) => ({
      code,
      name: code === 'TEST 950' ? 'Accepted planned course' : 'PRIVATE REJECTED COURSE',
      creditHours: 4,
      lectureHours: 2,
      tutorialHours: 2,
      labHours: 0,
      type: 'CORE',
      faculty: 'MET',
      majors: ['CS'],
      recommendedSemester: 10,
      offeringSeasons: ['WINTER'],
      prerequisites: [],
    })),
  );
  return { ...env, otherStudent, course: courses[0], privateCourse: courses[1] };
}

export async function studentPlanFixtures(t) {
  const env = await studentEnvironment(t);
  const {
    advising,
    otherStudent,
    advisor,
    secondAdvisor,
    coordinator,
    term,
    course,
    privateCourse,
  } = env;
  const submittedAt = new Date('2026-11-05T10:00:00Z');
  const content = { terms: [term._id], items: [{ course: course._id, term: term._id }] };
  const [draft, submitted, accepted, other] = await models.GraduationPlan.create([
    { student: advising._id, advisor: secondAdvisor._id, status: 'DRAFT', ...content },
    {
      student: advising._id,
      advisor: secondAdvisor._id,
      status: 'SUBMITTED',
      submittedAt,
      ...content,
    },
    {
      student: advising._id,
      advisor: advisor._id,
      status: 'ACCEPTED',
      version: 5,
      submittedAt,
      ...content,
      reviews: [
        {
          submissionVersion: 2,
          submittedAt,
          terms: [term._id],
          items: [{ course: privateCourse._id, term: term._id }],
          decision: 'REJECTED',
          responseNote: 'PRIVATE REJECTION NOTE',
          decidedBy: coordinator._id,
          decidedAt: submittedAt,
        },
        {
          submissionVersion: 4,
          submittedAt,
          ...content,
          decision: 'APPROVED',
          responseNote: 'Confirmed completion within one year',
          decidedBy: coordinator._id,
          decidedAt: submittedAt,
        },
      ],
    },
    {
      student: otherStudent._id,
      advisor: secondAdvisor._id,
      status: 'ACCEPTED',
      submittedAt,
      ...content,
    },
  ]);
  return { ...env, draft, submitted, accepted, other };
}

export async function studentExitFixtures(t) {
  const env = await studentEnvironment(t);
  const { advising, otherStudent, advisor, coordinator, term, course } = env;
  const own = [];
  const other = [];
  for (const status of ['PENDING', 'APPROVED', 'REJECTED']) {
    const records = await models.ExitExamRequest.create(
      [advising, otherStudent].map((student) => ({
        student: student._id,
        advisor: advisor._id,
        course: course._id,
        terms: [term._id],
        reason: 'Advisor submitted this request',
        status,
        ...(status === 'PENDING'
          ? {}
          : {
              responseNote: `Coordinator ${status.toLowerCase()} response`,
              decidedBy: coordinator._id,
              decidedAt: new Date('2026-11-05T11:00:00Z'),
            }),
      })),
    );
    own.push(records[0]);
    other.push(records[1]);
  }
  return { ...env, own, other };
}
