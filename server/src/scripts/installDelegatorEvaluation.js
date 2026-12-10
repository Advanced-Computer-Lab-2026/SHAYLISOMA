import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { readMasked } from './provisionDemoCredentials.js';

const [mode = '--dry-run', runFlag, run, confirmation] = process.argv.slice(2);
if (
  (runFlag && (runFlag !== '--run' || !/^(?!00)\d{2}$/.test(run ?? ''))) ||
  (confirmation && (mode !== '--apply' || !/^[a-f\d]{16}$/.test(confirmation))) ||
  process.argv.length > 6
)
  throw Error(
    'Use --run NN (01 through 99) and supply the dry-run confirmation after NN for apply',
  );
if (
  !(
    run
      ? ['--inspect', '--dry-run', '--apply', '--verify']
      : ['--dry-run', '--apply', '--remove-unused']
  ).includes(mode)
) {
  throw Error(
    'Usage: node server/src/scripts/installDelegatorEvaluation.js [--inspect|--dry-run|--apply|--verify] --run NN [confirmation]',
  );
}
// End-to-end tests can invoke the CLI only in a strictly local, randomly named replica-set DB.
const testUri = process.env.DELEGATOR_FIXTURE_TEST_URI;
const isTest =
  process.env.NODE_ENV === 'test' &&
  /^mongodb:\/\/127\.0\.0\.1:\d+\/delegator_fixture_[a-f\d]{12}\?replicaSet=delegator$/.test(
    testUri ?? '',
  );
const config = isTest
  ? {
      NODE_ENV: 'test',
      MONGO_URI: testUri,
      JWT_SECRET: process.env.JWT_SECRET,
      SEED_PASSWORD: process.env.SEED_PASSWORD,
    }
  : parseEnv(readFileSync(new URL('../../.env', import.meta.url), 'utf8'));
if (testUri && !isTest) throw Error('Invalid disposable fixture test database');
if (!config.MONGO_URI || !config.JWT_SECRET || (config.SEED_PASSWORD?.length ?? 0) < 8) {
  throw Error('Original server/.env must configure MONGO_URI, JWT_SECRET, and SEED_PASSWORD');
}
if (
  !isTest &&
  [config.NODE_ENV, process.env.NODE_ENV].some((value) => value && value !== 'development')
)
  throw Error('This command is restricted to a development environment');
// Resolve the original worktree environment explicitly. This script never starts workers or servers.
Object.assign(process.env, {
  MONGO_URI: config.MONGO_URI,
  JWT_SECRET: config.JWT_SECRET,
  NODE_ENV: isTest ? 'test' : 'development',
  SMTP_HOST: '',
  STRIPE_SECRET_KEY: '',
  GOOGLE_CLIENT_ID: '',
  GOOGLE_CLIENT_SECRET: '',
});
mongoose.set('autoCreate', false);
mongoose.set('autoIndex', false);
const { AcademicTerm, User, Course, CourseOffering, Slot, StudentSchedule } =
  await import('../models/index.js');
const { SlotChangeRequest } = await import('../models/SlotChangeRequest.js');
const { AdvisorCaseDelegation } = await import('../models/AdvisorCaseDelegation.js');
const { AdvisorWorkforceConfiguration: Configuration } =
  await import('../models/AdvisorWorkforceConfiguration.js');
const { calculateAdvisorWorkload, loadAdvisorWorkload } =
  await import('../services/advisorWorkload.service.js');
const { optimizeAdvisorWorkload } =
  await import('../services/advisorWorkloadOptimization.service.js');
const { validateScheduleSlots } = await import('../services/scheduleValidation.js');
const { submissionLock, validateDelegatorEvaluationSubmission, compareSlotAlternative } =
  await import('../services/slotChangeRequest.service.js');
const { login } = await import('../services/auth.service.js');

const { CourseResult } = await import('../models/CourseResult.js');
const { GraduationPlan } = await import('../models/GraduationPlan.js');
const { GraduationDelegationConsent } = await import('../models/GraduationDelegationConsent.js');
const { WorkloadReliefRequest } = await import('../models/WorkloadReliefRequest.js');
const { academicIssues, curriculumCodes, key } =
  await import('../services/graduationAcademic.service.js');
const { validateSubmission } = await import('../services/graduationPlan.service.js');

const version = run ? 'advisa-delegator-evaluation-v2:' + run : 'advisa-delegator-evaluation-v1';
const code = run ? 'EVAL 95' + run : 'EVAL 946';
const day = 86_400_000;
const objectId = (key) =>
  new mongoose.Types.ObjectId(
    createHash('sha256')
      .update(version + ':' + key)
      .digest('hex')
      .slice(0, 24),
  );
const cairoDay = (date) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Africa/Cairo' }).format(date);
const ids = (records) => records.map((entry) => entry._id);

const graduationNames = [
  'Salma Fawzy',
  'Yassin Samir',
  'Menna Hatem',
  'Adham Ashraf',
  'Nadine Osama',
];
const slotNames = [
  'Aya Mahmoud',
  'Ziad Hossam',
  'Rana Tarek',
  'Mahmoud Nader',
  'Lina Wael',
  'Hana Ehab',
];
const runStudentEmail = (number) =>
  'delegator.eval.r' + run + '.student' + String(number).padStart(2, '0') + '@student.guc.edu.eg';
const planningSeasons = ['WINTER', 'SPRING', 'SUMMER'];

async function prepareGraduation(term, session) {
  const upcoming = await AcademicTerm.find({ startDate: { $gte: term.startDate } })
    .sort({ startDate: 1 })
    .session(session)
    .lean();
  const terms = planningSeasons.map((season) => upcoming.find((row) => row.season === season));
  const anniversary = new Date(term.startDate);
  anniversary.setUTCFullYear(anniversary.getUTCFullYear() + 1);
  if (terms.some((row) => !row || row.endDate > anniversary))
    throw Error('Graduation fixtures require the next Winter, Spring and Summer within one year');

  const courses = await Course.find({ majors: 'CS' }).sort({ code: 1 }).session(session).lean();
  const offerings = await CourseOffering.find({
    term: { $in: ids(terms) },
    isPublished: true,
  })
    .session(session)
    .lean();
  const required = curriculumCodes('CS');
  const core = required.map((code) => courses.find((course) => course.code === code));
  const electives = courses.filter(
    (course) =>
      course.type === 'ELECTIVE' &&
      course.creditHours === 4 &&
      !required.includes(course.code) &&
      (course.prerequisites ?? []).every((code) => required.includes(code)),
  );
  if (core.some((course) => !course) || electives.length < 4)
    throw Error('The catalogue does not contain the CS curriculum and four eligible electives');

  for (const remaining of [...core].sort(
    (a, b) => (b.recommendedSemester ?? 0) - (a.recommendedSemester ?? 0),
  )) {
    const passed = [
      ...core.filter((course) => course !== remaining),
      ...electives.filter((course) => !course.prerequisites?.includes(remaining.code)).slice(0, 4),
    ];
    const passedCodes = new Set(passed.map((course) => course.code));
    if (
      passed.length !== core.length + 3 ||
      passed.some((course) => (course.prerequisites ?? []).some((code) => !passedCodes.has(code)))
    )
      continue;
    const placements = terms.filter(
      (candidate) =>
        remaining.offeringSeasons.includes(candidate.season) &&
        offerings.some(
          (offering) =>
            key(offering.course) === key(remaining) && key(offering.term) === key(candidate),
        ),
    );
    const items = placements.map((candidate) => ({ course: remaining._id, term: candidate._id }));
    const results = passed.map((course) => ({ course: course._id, status: 'PASSED' }));
    const context = {
      student: { studentProfile: { major: 'CS' } },
      courses,
      results,
      terms,
      offerings,
    };
    const valid = items.filter(
      (item) => !academicIssues(context, { terms: ids(terms), items: [item] }).length,
    );
    if (valid.length)
      return {
        remaining,
        passed,
        terms,
        placements: valid,
        year: Number(term.academicYear.slice(0, 4)),
      };
  }
  throw Error('No genuine remaining CS course can be placed in the published planning terms');
}

function graduationRows(academic, passwordHash, now) {
  const { terms, passed, placements, year } = academic;
  const plans = [],
    students = [],
    results = [];
  const completedHours = passed.reduce((total, course) => total + course.creditHours, 0);
  for (const [index, fullName] of graduationNames.entries()) {
    const number = index + 7;
    const student = {
      _id: objectId('student-' + number),
      fullName,
      email: runStudentEmail(number),
      role: 'STUDENT',
      isActive: true,
      passwordHash,
      studentProfile: {
        studentId: '99-8' + run + String(number).padStart(2, '0'),
        studentType: 'ADVISING',
        major: 'CS',
        currentSemester: 10,
        assignedAdvisor: objectId('grad'),
        advisorHistory: [{ advisor: objectId('grad'), from: terms[0].startDate }],
        workflowStatus: 'NOT_STARTED',
        academicStanding: 'GOOD_STANDING',
        advisingReason: 'TRANSFER',
        gpa: 2,
        completedHours,
      },
    };
    students.push(student);
    for (const course of passed) {
      const semester = course.recommendedSemester ?? 7;
      const resultYear = year - 5 + Math.floor((semester - 1) / 2);
      results.push({
        _id: objectId('result-' + number + '-' + course.code),
        student: student._id,
        course: course._id,
        academicYear: resultYear + '/' + (resultYear + 1),
        period: course.offeringSeasons.includes(semester % 2 ? 'WINTER' : 'SPRING')
          ? semester % 2
            ? 'WINTER'
            : 'SPRING'
          : (course.offeringSeasons[0] ?? 'WINTER'),
        grade: 'B',
        status: 'PASSED',
        creditHours: course.creditHours,
      });
    }
    plans.push({
      _id: objectId('graduation-' + number),
      student: student._id,
      advisor: objectId('grad'),
      terms: ids(terms),
      items: index === 0 || index === 4 ? [] : [placements[0]],
      status: 'DRAFT',
      version: 1,
      createdAt: now,
      updatedAt: now,
    });
  }
  return { plans, students, results };
}

function build(term, coordinator, now, passwordHash, academic, existingRequests, installed) {
  const teaching = term.teachingStartDate.getTime();
  const slotWindowOpen = Boolean(term.advisingDeadline && now < term.advisingDeadline);
  const existingDates = new Map(existingRequests.map((row) => [String(row._id), row.createdAt]));
  const includeSlots = existingDates.size > 0 || (!installed && slotWindowOpen);
  if (!run && !includeSlots)
    throw Error('Slot-change intake is closed. Use a numbered run for graduation-only fixtures.');
  const advisors = (
    run
      ? [
          ['grad', 'Reem Magdy', 20],
          ['slot', 'Hassan Yasser', 4],
          ['leave', 'Dina Mostafa', 40],
          ['specialist', 'Laila Maher', 40],
          ['limited', 'Karim Adel', 40],
          ['excluded', 'Sherif Mahmoud', 40],
        ]
      : [
          ['source', 'Mariam Khaled', 3],
          ['receiver', 'Ahmed Nabil', 40],
          ['specialist', 'Nour Adel', 20],
          ['leave', 'Farah Samir', 40],
          ['ineligible', 'Mostafa Ibrahim', 40],
        ]
  ).map(([key, name, capacity]) => ({
    user: {
      _id: objectId(key),
      fullName: name,
      email: 'delegator.eval.' + (run ? 'r' + run + '.' : '') + key + '@guc.edu.eg',
      passwordHash,
      role: 'ADVISOR',
      isActive: true,
      advisorProfile: { isInAdvisingSystem: key !== 'ineligible' && key !== 'excluded' },
    },
    settings: {
      _id: objectId(key),
      capacity,
      availability: key === 'limited' ? 'LIMITED' : 'FULL',
      revision: 1,
      updatedBy: coordinator._id,
      specializations:
        key === 'specialist'
          ? run
            ? ['GRADUATION_DRAFT']
            : ['SLOT_CHANGE']
          : key === 'limited'
            ? ['GRADUATION_DRAFT']
            : [],
      leaves:
        key === 'leave'
          ? [
              {
                startDate: cairoDay(now),
                endDate: cairoDay(new Date(now.getTime() + 14 * day)),
                reason: 'Synthetic Delegator evaluation coverage',
              },
            ]
          : [],
    },
  }));
  const course = {
    _id: objectId('course'),
    code,
    name: 'Delegator Evaluation Timetable Lab',
    creditHours: 3,
    lectureHours: 2,
    tutorialHours: 0,
    labHours: 0,
    type: 'ELECTIVE',
    majors: [],
  };
  const offering = {
    _id: objectId('offering'),
    term: term._id,
    course: course._id,
    isPublished: true,
    eligibleGroups: [],
    instructors: ['Synthetic evaluation only'],
  };
  const slotCount = includeSlots ? (run ? slotNames.length : 4) : 0;
  const slots = (includeSlots ? ['SUN', 'MON'] : []).map((date, index) => ({
    _id: objectId('slot-' + index),
    term: term._id,
    course: course._id,
    offering: offering._id,
    type: 'LECTURE',
    groupNumber: index + 1,
    capacity: 8,
    assignedCount: index ? 0 : slotCount,
    meetings: [{ day: date, startTime: '08:15', endTime: '09:45', room: 'Delegator Evaluation' }],
  }));
  const students = [],
    schedules = [],
    requests = [];
  for (let number = 1; number <= slotCount; number++) {
    const requestId = objectId('request-' + number);
    const submittedAt = existingDates.get(String(requestId)) ?? now;
    const probation = number === 2;
    const owner = number === slotCount ? objectId('leave') : objectId(run ? 'slot' : 'source');
    const student = {
      _id: objectId('student-' + number),
      fullName: run
        ? slotNames[number - 1]
        : ['Jana Hassan', 'Youssef Tarek', 'Malak Ahmed', 'Farida Ashraf'][number - 1],
      email: run
        ? runStudentEmail(number)
        : 'delegator.eval.student' + number + '@student.guc.edu.eg',
      role: 'STUDENT',
      isActive: true,
      passwordHash,
      studentProfile: {
        studentId: run ? '99-8' + run + String(number).padStart(2, '0') : '99-9460' + number,
        studentType: 'ADVISING',
        major: 'CS',
        currentSemester: 3,
        assignedAdvisor: owner,
        advisorHistory: [{ advisor: owner, from: new Date(teaching) }],
        workflowStatus: 'READY_FOR_STUDENT_REVIEW',
        workflowUpdatedAt: submittedAt,
        academicStanding: probation ? 'PROBATION' : 'GOOD_STANDING',
        gpa: probation ? 3.8 : 2.1,
        consecutiveProbationSemesters: probation ? 1 : 0,
        advisingReason: probation ? 'PROBATION' : 'MORE_THAN_TWO_FAILED',
      },
    };
    const schedule = {
      _id: objectId('schedule-' + number),
      term: term._id,
      student: student._id,
      source: 'ADVISING',
      version: 2,
      items: [{ course: course._id, slots: [slots[0]._id] }],
    };
    const block = installed ? null : submissionLock(student, term, schedule, submittedAt);
    if (block) throw Error('Slot-change validation failed: ' + block);
    students.push(student);
    schedules.push(schedule);
    requests.push({
      _id: requestId,
      term: term._id,
      student: student._id,
      schedule: schedule._id,
      originalSlot: slots[0]._id,
      status: 'PENDING',
      createdAt: submittedAt,
      updatedAt: submittedAt,
      preferenceNote: 'Synthetic Delegator evaluation request.',
    });
  }
  const populated = slots.map((slot) => ({ ...slot, course, offering }));
  if (includeSlots) validateScheduleSlots([populated[0]], { term: term._id, complete: true });
  if (
    includeSlots &&
    !compareSlotAlternative([populated[0]], populated[0], populated[1], term._id).isFeasible
  ) {
    throw Error('Synthetic replacement group is not academically feasible');
  }
  const graduation = run ? graduationRows(academic, passwordHash, now) : null;
  const users = [...advisors.map(({ user }) => user), ...students, ...(graduation?.students ?? [])];
  const settings = advisors.map(({ settings }) => settings);
  const rows = new Map([
    [User, users],
    [Configuration, settings],
    [Course, includeSlots ? [course] : []],
    [CourseOffering, includeSlots ? [offering] : []],
    [Slot, slots],
    [StudentSchedule, schedules],
    [SlotChangeRequest, requests],
    ...(graduation
      ? [
          [CourseResult, graduation.results],
          [GraduationPlan, graduation.plans],
        ]
      : []),
  ]);
  const workforce = calculateAdvisorWorkload({
    term,
    advisors: advisors.map(({ user }) => user),
    students: users.filter((user) => user.role === 'STUDENT'),
    requests,
    schedules,
    plans: graduation?.plans ?? [],
    configurations: new Map(settings.map((row) => [String(row._id), row])),
    now,
  });
  return { rows, users, students, advisors, requests, workforce, course, academic };
}

async function inspect(session = null) {
  const current = await AcademicTerm.find({ isCurrent: true }).limit(2).session(session).lean();
  if (current.length !== 1) throw Error('Exactly one current academic term is required');
  const coordinator = await User.findOne({
    role: 'COORDINATOR',
    isActive: true,
    email: 'coordinator.demo@guc.edu.eg',
  })
    .session(session)
    .lean();
  if (!coordinator) throw Error('The existing Coordinator demo account is required');
  const now = new Date();
  const academic = run ? await prepareGraduation(current[0], session) : null;
  const requestKeys = Array.from({ length: run ? slotNames.length : 4 }, (_, i) =>
    objectId('request-' + (i + 1)),
  );
  const existingRequests = await SlotChangeRequest.find({ _id: { $in: requestKeys } })
    .select('createdAt')
    .session(session)
    .lean();
  const existingPlan =
    run && (await GraduationPlan.exists({ _id: objectId('graduation-7') }).session(session));
  const batch = build(
    current[0],
    coordinator,
    now,
    passwordHash,
    academic,
    existingRequests,
    Boolean(existingPlan || existingRequests.length),
  );

  if (run) {
    for (const [Model, rows] of batch.rows) for (const row of rows) await new Model(row).validate();
  }
  let present = 0;
  let total = 0;
  for (const [Model, rows] of batch.rows) {
    total += rows.length;
    present += await Model.countDocuments({ _id: { $in: ids(rows) } }).session(session);
  }
  if (present !== 0 && present !== total)
    throw Error('Partial fixture data detected. Existing records were preserved');
  const identities = await User.find({
    $or: [
      { email: { $in: batch.users.map((row) => row.email) } },
      {
        'studentProfile.studentId': {
          $in: batch.users
            .filter((row) => row.role === 'STUDENT')
            .map((row) => row.studentProfile.studentId),
        },
      },
    ],
  })
    .select('email')
    .session(session)
    .lean();
  for (const identity of identities) {
    if (
      !batch.users.some(
        (expected) =>
          expected.email === identity.email && String(expected._id) === String(identity._id),
      )
    )
      throw Error('A reserved evaluation identity collides with existing data');
  }
  if (present && identities.length !== batch.users.length)
    throw Error('Reserved evaluation identities were changed');
  const course = await Course.findOne({ code }).select('_id').session(session).lean();
  if (course && String(course._id) !== String(batch.course._id))
    throw Error('Reserved evaluation course code is already in use');
  const termMismatch = await StudentSchedule.exists({
    _id: { $in: ids(batch.rows.get(StudentSchedule)) },
    term: { $ne: current[0]._id },
  }).session(session);
  if (termMismatch) throw Error('Fixtures belong to another term. Existing data was preserved');
  return { batch, present, now, term: current[0] };
}

function fingerprint(term, batch) {
  return createHash('sha256')
    .update(
      JSON.stringify({
        database: mongoose.connection.name,
        term: key(term),
        deadline: term.advisingDeadline,
        identities: [...batch.rows].map(([model, rows]) => [model.modelName, ids(rows)]),
        course: batch.academic?.remaining.code,
        placements: batch.academic?.placements,
      }),
    )
    .digest('hex')
    .slice(0, 16);
}

async function existingEvaluationActivity(now) {
  const identities = await User.find({
    role: 'ADVISOR',
    email: /^delegator\.eval\./,
  })
    .select('email fullName')
    .lean();
  const { isDelegatorEvaluationEmail } = await import('../utils/delegatorEvaluationIdentity.js');
  const advisors = identities.filter(({ email }) => isDelegatorEvaluationEmail(email));
  const active = await AdvisorCaseDelegation.find({
    status: 'ACTIVE',
    expiresAt: { $gt: now },
    $or: [{ originalAdvisor: { $in: ids(advisors) } }, { recipient: { $in: ids(advisors) } }],
  })
    .select('kind originalAdvisor recipient expiresAt')
    .lean();
  return { advisors, active };
}

async function activity(batch) {
  const idsFor = (...models) => models.flatMap((model) => ids(batch.rows.get(model) ?? []));
  const cases = idsFor(SlotChangeRequest, GraduationPlan);
  const selections = { source: { $in: cases } };
  const advisors = ids(batch.advisors.map(({ user }) => user));
  const filter = {
    $or: [selections, { originalAdvisor: { $in: advisors } }, { recipient: { $in: advisors } }],
  };
  return {
    slots: await SlotChangeRequest.find({ _id: { $in: idsFor(SlotChangeRequest) } })
      .select('student status')
      .lean(),
    drafts: await GraduationPlan.find({ _id: { $in: idsFor(GraduationPlan) } })
      .select('student advisor status version exitExamRequest')
      .lean(),
    delegations: await AdvisorCaseDelegation.find(filter)
      .select('source originalAdvisor recipient status expiresAt')
      .lean(),
    consents: await GraduationDelegationConsent.find({ _id: { $in: cases } })
      .select('author recipient draftVersion expiresAt consumedAt withdrawnAt')
      .lean(),
    relief: await WorkloadReliefRequest.find({ advisor: { $in: advisors } })
      .select('advisor status')
      .lean(),
  };
}

function summary({ batch, present, now, term }, current) {
  const fixture = batch.workforce;
  const view = present
    ? current
    : {
        ...current,
        advisors: [...current.advisors, ...fixture.advisors],
        cases: [...current.cases, ...fixture.cases],
        configurations: new Map([
          ...current.configurations,
          ...batch.rows.get(Configuration).map((row) => [String(row._id), row]),
        ]),
        department: {
          weightedWorkload:
            current.department.weightedWorkload + fixture.department.weightedWorkload,
        },
      };
  const plan = optimizeAdvisorWorkload(view, now);
  const fixtureIds = new Set(fixture.advisors.map((row) => row._id));
  const requestIds = new Set(fixture.cases.map((row) => row._id));
  return {
    mode,
    run,
    confirmation: run ? fingerprint(term, batch) : undefined,
    status: present ? 'ALREADY_INSTALLED' : 'READY',
    term: {
      season: term.season,
      academicYear: term.academicYear,
      advisingDeadline: term.advisingDeadline,
    },
    recordsToInsert: present
      ? {}
      : Object.fromEntries(
          [...batch.rows].map(([model, rows]) => [model.collection.name, rows.length]),
        ),
    existingRecordsToModify: 0,
    accounts: batch.users.map(({ _id, fullName, email, studentProfile }) => ({
      _id,
      fullName,
      email,
      assignedAdvisor: studentProfile?.assignedAdvisor,
      studentId: studentProfile?.studentId,
    })),
    graduation: batch.academic && {
      course: batch.academic.remaining.code,
      acceptedPlacements: batch.academic.placements.map(
        (item) => batch.academic.terms.find((term) => key(term) === key(item.term)).season,
      ),
      drafts: batch.rows.get(GraduationPlan).map(({ _id, student, items }) => ({
        _id,
        student,
        needsCourseAssignment: !items.length,
      })),
    },
    writesNotificationsOrExternalServices: false,
    scenarios: {
      graduationCoverage: Boolean(batch.academic),
      slotChanges: batch.requests.length
        ? 'Available'
        : 'No new slot changes: intake is closed or this run was installed without slot changes.',
      waitingTimePriority: batch.requests.some(({ createdAt }) => now - createdAt >= 7 * day)
        ? 'May be available on existing pending cases'
        : 'Fresh requests must wait naturally; probation and real deadline priority still apply.',
    },
    slotRequests: batch.requests.map(({ createdAt }, index) => ({
      student: index + 1,
      submittedAt: createdAt,
    })),
    existingDepartmentPoints: current.department.weightedWorkload,
    expectedDepartmentPoints: view.department.weightedWorkload,
    fixtures: view.advisors
      .filter((row) => fixtureIds.has(row._id))
      .map(
        ({
          fullName,
          assignedStudentCount,
          weightedWorkload,
          effectiveCapacity,
          eligible,
          exclusions,
        }) => ({
          fullName,
          assignedStudentCount,
          weightedWorkload,
          effectiveCapacity,
          eligible,
          exclusions,
        }),
      ),
    optimization: plan.recommendations
      .filter((row) => requestIds.has(row.caseId))
      .map(({ label, priority, currentAdvisor, proposedAdvisor }) => ({
        label,
        priority,
        from: currentAdvisor?.name,
        to: proposedAdvisor.name,
      })),
  };
}

let passwordHash = 'unused-preview-password-hash';
let fixturePassword;
try {
  await mongoose.connect(config.MONGO_URI, {
    autoCreate: false,
    autoIndex: false,
    serverSelectionTimeoutMS: 8000,
  });
  if (/(?:prod(?:uction)?|live)/i.test(mongoose.connection.name))
    throw Error('This command refuses production-named databases');
  const topology = await mongoose.connection.db.admin().command({ hello: 1 });
  if (!topology.setName && topology.msg !== 'isdbgrid')
    throw Error('This installation requires a transaction-capable database');
  const checked = await inspect();
  const dryRun = summary(checked, await loadAdvisorWorkload(null, checked.now));
  console.info(
    JSON.stringify(
      {
        ...dryRun,
        previousEvaluationActivity: run ? await existingEvaluationActivity(checked.now) : undefined,
        ...(checked.present ? { activity: await activity(checked.batch) } : {}),
      },
      null,
      2,
    ),
  );
  if (mode === '--verify' && !checked.present) throw Error('This run is not installed');
  if (
    mode === '--apply' &&
    run &&
    !checked.present &&
    confirmation !== fingerprint(checked.term, checked.batch)
  )
    throw Error('Run the dry run first and pass its confirmation token to apply');
  if (['--apply', '--verify'].includes(mode)) {
    fixturePassword = run && !isTest ? await readMasked('Dedicated run password: ') : config.SEED_PASSWORD;
    if (run && !isTest && (
      fixturePassword.trim() !== fixturePassword || Buffer.byteLength(fixturePassword) < 16 ||
      Buffer.byteLength(fixturePassword) > 72 ||
      Buffer.from(config.SEED_PASSWORD).subarray(0, 72).equals(Buffer.from(fixturePassword))
    )) throw Error('Use a separate dedicated run password of 16 to 72 UTF-8 bytes.');
  }
  if (mode === '--apply' && !checked.present) {
    if (run && !isTest && fixturePassword !== await readMasked('Confirm dedicated run password: '))
      throw Error('The passwords differ');
    passwordHash = await bcrypt.hash(fixturePassword, 12);
    const eligibleRecipients = new Set(['Ahmed Nabil', 'Nour Adel']);
    const actualRecipients = new Set(dryRun.optimization.map((entry) => entry.to));
    if (
      run
        ? false
        : dryRun.optimization.length < 2 ||
          actualRecipients.size !== 2 ||
          [...actualRecipients].some((recipient) => !eligibleRecipients.has(recipient))
    )
      throw Error('Dry run could not produce multiple fixture transfers');
    await mongoose.connection.transaction(async (session) => {
      const state = await inspect(session);
      if (state.present) return;
      if (
        String(state.term._id) !== String(checked.term._id) ||
        +state.term.advisingDeadline !== +checked.term.advisingDeadline ||
        fingerprint(state.term, state.batch) !== fingerprint(checked.term, checked.batch)
      )
        throw Error('Current term changed after the dry run');
      const { rows, students, requests } = state.batch;
      for (const [Model, records] of rows) {
        if (!records.length) continue;
        if (Model === SlotChangeRequest) {
          for (const [index, request] of requests.entries()) {
            await validateDelegatorEvaluationSubmission(
              students[index],
              request.originalSlot,
              session,
            );
            request.createdAt = new Date();
            request.updatedAt = request.createdAt;
          }
        }
        if (Model === GraduationPlan) {
          const author = state.batch.advisors.find(
            ({ user }) => key(user) === key(records[0].advisor),
          ).user;
          for (const plan of records) {
            await validateSubmission(
              {
                ...plan,
                items: plan.items.length ? plan.items : [state.batch.academic.placements[0]],
              },
              author,
              session,
            );
          }
        }
        await Model.insertMany(records, { session, ordered: true });
      }
    });
    console.info('Additive Delegator fixture transaction committed.');
  }
  if (mode === '--apply' || mode === '--verify') {
    const state = await inspect();
    for (const { email } of state.batch.users) {
      const user = await login({ email, password: fixturePassword });
      if (user.email !== email) throw Error('Fixture login verification mismatch');
    }
    console.info('Normal login credentials verified for all accounts in the fixture scope.');
    console.info(
      JSON.stringify(summary(state, await loadAdvisorWorkload(null, state.now)), null, 2),
    );
  }
  if (mode === '--remove-unused') {
    await mongoose.connection.transaction(async (session) => {
      const { batch, present } = await inspect(session);
      if (!present) return;
      const requestIds = ids(batch.requests);
      const schedules = ids(batch.rows.get(StudentSchedule));
      const touched = await SlotChangeRequest.exists({
        _id: { $in: requestIds },
        status: { $ne: 'PENDING' },
      }).session(session);
      const history = await AdvisorCaseDelegation.exists({ source: { $in: requestIds } }).session(
        session,
      );
      const external = await StudentSchedule.exists({
        _id: { $nin: schedules },
        'items.course': batch.course._id,
      }).session(session);
      if (touched || history || external)
        throw Error('Fixture usage or history exists. No records were removed');
      for (const [Model, records] of [...batch.rows].reverse()) {
        await Model.deleteMany({ _id: { $in: ids(records) } }).session(session);
      }
    });
    console.info('Unused fixture records removed. Existing records were preserved.');
  }
} catch (error) {
  // MongoDB driver errors can include connection details. Print only controlled messages.
  console.error(
    error.name === 'Error' || error.name === 'AppError'
      ? error.message
      : 'Fixture operation failed: ' + error.name,
  );
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
