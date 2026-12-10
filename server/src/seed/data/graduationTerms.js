// REQ-103–115 evaluation data. Graduation plans and exit exams work over "the next Winter,
// Spring and Summer terms", so the seed needs a Spring and a Summer term after the current
// Winter, plus exit-exam examples. Runs last and only ADDS data: nothing seeded earlier changes.
//
// - Spring and Summer of the current academic year, after Winter and within one year of its start
//   (the graduation rules require that). Neither is current: every other feature keeps using Winter.
// - Spring offerings are the Winter offerings and groups copied in bulk, then published for
//   courses offered in Spring. No course is offered in Summer, so it has none.
// - DMET 911 and DMET 913 stay unpublished in Spring as in Winter, so a student who failed one of
//   them cannot repeat it before graduating: the exit-exam case (REQ-108).
// - Two final-year students, each with exactly one failed course. Their exit-exam requests are
//   created and decided through the real services, so every rule is checked:
//     Laila Hany   (55-2110): DMET 911, one request rejected and a newer one approved
//     Ziad Sherif  (55-2111): DMET 913, a request still pending for the Coordinator
import bcrypt from 'bcryptjs';
import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone.js';
import utc from 'dayjs/plugin/utc.js';
import { TIMEZONE } from '../../constants/rules.js';
import {
  AcademicTerm,
  Course,
  CourseOffering,
  CourseResult,
  Slot,
  User,
} from '../../models/index.js';
import { curriculumCodes } from '../../services/graduationAcademic.service.js';
import {
  createExitRequest,
  createPlan,
  decideExitRequest,
  decidePlan,
  submitPlan,
} from '../../services/graduationPlan.service.js';
import { demoTerm } from './calendar.js';
import { buildCourseTimeline } from './courseTimelines.js';

dayjs.extend(utc);
dayjs.extend(timezone);

const SATURDAY = 6;
const NOT_REPEATABLE = ['DMET 911', 'DMET 913'];
const PASSED_ELECTIVES = ['CSEN 905', 'CSEN 907', 'CSEN 909'];

// A term that starts on the Saturday one week after `previousEnd` (a one-week break), with the same
// week layout as the Winter term in calendar.js
function termAfter(previousEnd, season, teachingWeeks, examWeeks) {
  const dayAfter = dayjs(previousEnd).tz(TIMEZONE).add(1, 'day').startOf('day');
  const first = dayAfter.add(((SATURDAY - dayAfter.day() + 7) % 7) + 7, 'day');
  const at = (days, time) =>
    dayjs.tz(`${first.add(days, 'day').format('YYYY-MM-DD')} ${time}`, TIMEZONE).toDate();
  return {
    season,
    academicYear: demoTerm.academicYear,
    startDate: at(0, '00:00'),
    teachingStartDate: at(0, '08:15'),
    advisingDeadline: at(5, '23:59'),
    swapDeadline: at(12, '23:59'),
    teachingEndDate: at((teachingWeeks - 1) * 7 + 5, '17:15'),
    endDate: at((teachingWeeks + examWeeks - 1) * 7 + 5, '23:59'),
    isCurrent: false,
  };
}

// A graduating CS student: every curriculum course and three electives passed, one elective failed
async function graduatingStudent(fixture, { courses, advisor, passwordHash, previousYear }) {
  const byCode = new Map(courses.map((course) => [course.code, course]));
  const passedCodes = [...curriculumCodes('CS'), ...PASSED_ELECTIVES];
  const missing = [...passedCodes, fixture.failed].filter((code) => !byCode.has(code));
  if (missing.length) throw new Error(`Graduation fixture courses missing: ${missing.join(', ')}`);

  const passed = passedCodes.map((code) => byCode.get(code));
  const failed = byCode.get(fixture.failed);
  const gradedHours = [...passed, failed].reduce((sum, course) => sum + course.creditHours, 0);
  const points =
    passed.reduce((sum, course) => sum + 2.0 * course.creditHours, 0) + 5.0 * failed.creditHours;

  const student = await User.create({
    fullName: fixture.fullName,
    email: fixture.email ?? `${fixture.address}.demo@student.guc.edu.eg`,
    passwordHash,
    role: 'STUDENT',
    isActive: true,
    studentProfile: {
      studentId: fixture.studentId,
      studentType: 'ADVISING',
      major: 'CS',
      faculty: 'MET',
      currentSemester: 10,
      gpa: Math.round((points / gradedHours) * 100) / 100, // about 2.1: good standing
      completedHours: passed.reduce((sum, course) => sum + course.creditHours, 0),
      academicStanding: 'GOOD_STANDING',
      advisingReason: 'TRANSFER', // like the other graduating fixtures (person6ExtraHours.js)
      assignedAdvisor: advisor._id,
      workflowStatus: 'NOT_STARTED',
      blockingStep: 'Advisor draft',
      workflowUpdatedAt: new Date(),
    },
  });

  await CourseResult.insertMany([
    ...passed.map((course) => ({
      student: student._id,
      course: course._id,
      academicYear: previousYear,
      period: 'SPRING',
      grade: 'B',
      status: 'PASSED',
      creditHours: course.creditHours,
    })),
    {
      student: student._id,
      course: failed._id,
      academicYear: previousYear,
      period: 'SPRING',
      grade: 'F',
      status: 'FAILED',
      creditHours: failed.creditHours,
    },
  ]);
  return { student, failed };
}

// REQ-103–115: use the same identities shown in Demo Accounts.
const PLAN_FIXTURES = [
  [9201, 'Omar Hassan', 'new'],
  [9202, 'Mariam Adel', 'draft'],
  [9203, 'Youssef Ahmed', 'draft'],
  [9204, 'Salma Mostafa', 'incomplete'],
  [9205, 'Ahmed Tarek', 'draft'],
  [9206, 'Nour Khaled', 'exit-eligible'],
  [9207, 'Farah Nabil', 'submitted'],
  [9208, 'Hana Mohamed', 'accepted'],
  [9209, 'Karim Ali', 'exit-pending'],
];

async function seedPlanFixtures(shared, terms, coordinator) {
  for (const [id, fullName, scenario] of PLAN_FIXTURES) {
    const needsExitExam = scenario === 'exit-eligible' || scenario === 'exit-pending';
    const { student, failed } = await graduatingStudent(
      {
        studentId: '99-' + id,
        fullName,
        email: 'p5.fixture.' + id + '@student.guc.edu.eg',
        failed: needsExitExam ? 'DMET 911' : 'CSEN 913',
      },
      shared,
    );
    const studentId = String(student._id);
    const course = String(failed._id);
    if (scenario === 'exit-pending') {
      await createExitRequest(
        {
          student: studentId,
          course,
          terms,
          reason: 'The course cannot be repeated before graduation.',
        },
        shared.advisor,
      );
      continue;
    }
    if (scenario === 'new' || scenario === 'exit-eligible') continue;

    const plan = await createPlan(
      {
        student: studentId,
        terms,
        items: scenario === 'incomplete' ? [] : [{ course, term: terms[0] }],
      },
      shared.advisor,
    );
    if (scenario === 'submitted' || scenario === 'accepted') {
      const submitted = await submitPlan(String(plan._id), plan.version, shared.advisor);
      if (scenario === 'accepted') {
        await decidePlan(
          String(plan._id),
          {
            version: submitted.version,
            decision: 'APPROVED',
            responseNote: 'Graduation plan confirmed.',
          },
          coordinator,
        );
      }
    }
  }
}

// REQ-103-115: add the menu fixtures to a database that already has its planning terms.
export async function addGraduationPlanFixtures({ terms, advisor, coordinator, password }) {
  const winter = terms.find(({ season }) => season === 'WINTER');
  const startYear = Number(winter.academicYear.slice(0, 4));
  const shared = {
    courses: await Course.find().lean(),
    advisor,
    passwordHash: await bcrypt.hash(password, 10),
    previousYear: [startYear - 1, startYear].join('/'),
  };
  await seedPlanFixtures(
    shared,
    terms.map(({ _id }) => String(_id)),
    coordinator,
  );
}

export const graduationTermsSeeder = {
  name: 'Graduation terms and exit exams',

  async run(context) {
    const winter = await AcademicTerm.findOne({ isCurrent: true }).lean();
    if (!winter) throw new Error('Graduation terms need the current Winter term');

    // 1. Spring (15 teaching + 4 exam weeks, like Winter) and a short Summer (8 + 2)
    const springDates = termAfter(winter.endDate, 'SPRING', 15, 4);
    const spring = await AcademicTerm.create(springDates);
    const summer = await AcademicTerm.create(termAfter(springDates.endDate, 'SUMMER', 8, 2));
    const anniversary = dayjs(winter.startDate).add(1, 'year').toDate();
    if (summer.endDate >= anniversary)
      throw new Error('Spring and Summer must finish within one year of the Winter start');

    // 2. Spring offerings: Winter's offerings and groups copied with two bulk inserts (the same
    //    copy the REQ-24 duplication makes, without its single transaction: copying ~900 groups in
    //    one transaction can pass Atlas's 60-second limit on a slow connection, and a local
    //    MongoDB has no transactions at all). Published only for courses offered in Spring.
    const springCourses = await Course.find({
      offeringSeasons: 'SPRING',
      code: { $nin: NOT_REPEATABLE },
    })
      .select('_id')
      .lean();
    const springIds = new Set(springCourses.map((course) => String(course._id)));
    const winterOfferings = await CourseOffering.find({ term: winter._id }).lean();
    const coursesById = new Map(
      (await Course.find().lean()).map((course) => [String(course._id), course]),
    );
    const copies = await CourseOffering.insertMany(
      winterOfferings.map((offering) => ({
        course: offering.course,
        term: spring._id,
        instructors: offering.instructors,
        eligibleGroups: offering.eligibleGroups.map(({ major, semester }) => ({ major, semester })),
        isPublished: offering.isPublished && springIds.has(String(offering.course)),
        assessments:
          offering.isPublished && springIds.has(String(offering.course))
            ? buildCourseTimeline(
                coursesById.get(String(offering.course)),
                springDates,
                offering.eligibleGroups,
              )
            : [],
      })),
    );
    const copyOf = new Map(
      winterOfferings.map((offering, index) => [String(offering._id), copies[index]._id]),
    );
    const winterSlots = await Slot.find({
      offering: { $in: winterOfferings.map((o) => o._id) },
    }).lean();
    await Slot.insertMany(
      winterSlots.map((slot) => ({
        offering: copyOf.get(String(slot.offering)),
        course: slot.course,
        term: spring._id,
        type: slot.type,
        groupNumber: slot.groupNumber,
        meetings: slot.meetings.map(({ day, startTime, endTime, room }) => ({
          day,
          startTime,
          endTime,
          room,
        })),
        capacity: slot.capacity,
        assignedCount: 0,
      })),
    );
    const published = copies.filter((offering) => offering.isPublished).length;

    // 3. Exit-exam students and requests, through the real services
    const courses = await Course.find().lean();
    const advisor = await User.findOne({ email: 'advisor1.demo@guc.edu.eg' }).lean();
    const coordinator = await User.findOne({ email: 'coordinator.demo@guc.edu.eg' }).lean();
    if (!advisor?.advisorProfile?.isInAdvisingSystem || !coordinator)
      throw new Error('Exit-exam fixtures need advisor1 in the advising system and a Coordinator');
    const passwordHash = await bcrypt.hash(context.password, 10);
    const startYear = Number(winter.academicYear.slice(0, 4));
    const shared = {
      courses,
      advisor,
      passwordHash,
      previousYear: `${startYear - 1}/${startYear}`,
    };
    const terms = [winter._id, spring._id, summer._id].map(String);

    const laila = await graduatingStudent(
      { studentId: '55-2110', fullName: 'Laila Hany', address: 'laila.hany', failed: 'DMET 911' },
      shared,
    );
    const ziad = await graduatingStudent(
      { studentId: '55-2111', fullName: 'Ziad Sherif', address: 'ziad.sherif', failed: 'DMET 913' },
      shared,
    );

    const request = (fixture, reason) =>
      createExitRequest(
        { student: String(fixture.student._id), course: String(fixture.failed._id), terms, reason },
        advisor,
      );
    const decide = (created, decision, responseNote) =>
      decideExitRequest(
        String(created._id),
        { version: created.version, decision, responseNote },
        coordinator,
      );

    const summary = `Spring and Summer ${winter.academicYear}, ${published} Spring offerings published (${copies.length} copied, ${winterSlots.length} groups), 2 exit-exam students`;
    // The real services use transactions. Where that fails (e.g. a local MongoDB without them),
    // only the exit-exam examples are skipped: the rest of the seed stays usable
    try {
      const first = await request(
        laila,
        'DMET 911 is not offered in Winter or Spring and has no Summer offering, so it cannot be repeated before graduation.',
      );
      await decide(
        first,
        'REJECTED',
        'Please confirm with the DMET department that no Summer section is planned, then resubmit.',
      );
      const second = await request(
        laila,
        'Confirmed with the DMET department: no section of DMET 911 runs before Laila graduates.',
      );
      await decide(second, 'APPROVED', 'Approved: DMET 911 will be covered by an exit exam.');
      await request(
        ziad,
        'DMET 913 is not offered in the next Winter, Spring or Summer term, so it cannot be repeated before graduation.',
      );
    } catch (error) {
      return `${summary}; exit-exam requests skipped (${error.message})`;
    }
    await seedPlanFixtures(shared, terms, coordinator);
    return summary + ', 3 exit-exam requests, 9 graduation test accounts';
  },
};
