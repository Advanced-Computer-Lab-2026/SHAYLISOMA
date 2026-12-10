import { createHash } from 'node:crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import {
  AcademicTerm,
  Course,
  CourseOffering,
  GraduationPlan,
  SchedulingPreference,
  Slot,
  StudentSchedule,
  User,
} from '../../models/index.js';
import { EnrollmentDemand } from '../../models/EnrollmentDemand.js';
import { markAdvisingDraftSaved } from '../../services/workflow.service.js';
import {
  COURSE_TYPES,
  DAYS,
  GRADUATION_PLAN_STATUSES,
  MAJORS,
  PREFERENCE_KINDS,
  REQUEST_STATUSES,
  ROLES,
  SCHEDULE_SOURCES,
  SEASONS,
  SLOT_TYPES,
  STUDENT_TYPES,
} from '../../constants/enums.js';
import { DAY_SLOTS } from '../../constants/rules.js';
import { termCalendar } from './calendar.js';

const { LECTURE, TUTORIAL, LAB } = SLOT_TYPES;
const cohort = { major: MAJORS.CS, semester: 5 };
const group = (type, groupNumber, capacity, assignedCount, day = DAYS.MON, window = 1) => ({
  type,
  groupNumber,
  capacity,
  assignedCount,
  day,
  window,
});

export const DEMAND_DEMO_COURSES = [
  {
    code: 'CSEN 9801',
    legacyCode: 'DANA 9101',
    legacyName: 'Seat shortages across components',
    name: 'Applied Machine Learning',
    groups: [
      group(LECTURE, 1, 60, 60),
      group(TUTORIAL, 1, 28, 28, DAYS.TUE),
      group(LAB, 1, 24, 24, DAYS.WED),
      group(LAB, 2, 24, 24, DAYS.WED),
    ],
    unmet: { [LECTURE]: 12, [TUTORIAL]: 12, [LAB]: 12 },
  },
  {
    code: 'CSEN 9802',
    legacyCode: 'DANA 9102',
    legacyName: 'Full lecture with no recorded queue',
    name: 'Cloud Computing Foundations',
    groups: [group(LECTURE, 1, 32, 32, DAYS.SUN)],
  },
  {
    code: 'CSEN 9803',
    legacyCode: 'DANA 9103',
    legacyName: 'Consolidation candidate',
    name: 'Data Structures Workshop',
    groups: [group(TUTORIAL, 1, 20, 11, DAYS.SAT, 2), group(TUTORIAL, 2, 54, 36, DAYS.SAT, 2)],
    unmet: { [TUTORIAL]: 6 },
  },
  {
    code: 'CSEN 9804',
    legacyCode: 'DANA 9104',
    legacyName: 'Low use with different meeting times',
    name: 'Embedded Systems Laboratory',
    groups: [group(LAB, 1, 24, 3, DAYS.THU, 5), group(LAB, 2, 24, 4, DAYS.THU, 4)],
    unmet: { [LAB]: 2 },
  },
  {
    code: 'CSEN 9805',
    legacyCode: 'DANA 9105',
    legacyName: 'High pressure with seats remaining',
    name: 'Applied Data Engineering',
    groups: [group(LECTURE, 1, 32, 29, DAYS.MON, 3)],
    unmet: { [LECTURE]: 3 },
  },
  {
    code: 'CSEN 9806',
    legacyCode: 'DANA 9106',
    legacyName: 'Zero-capacity lab',
    name: 'Computer Vision Laboratory',
    groups: [group(LAB, 1, 24, 24, DAYS.WED, 4)],
    unmet: { [LAB]: 1 },
  },
  {
    code: 'CSEN 9807',
    legacyCode: 'DANA 9107',
    legacyName: 'Forecast with sufficient planned capacity',
    name: 'Distributed Systems Design',
    groups: [group(LECTURE, 1, 48, 0, DAYS.THU, 3)],
  },
  {
    code: 'CSEN 9808',
    legacyCode: 'DANA 9108',
    legacyName: 'Overbooked teaching period',
    name: 'Software Architecture',
    groups: [group(LECTURE, 1, 24, 27, DAYS.THU, 2)],
  },
  {
    code: 'CSEN 9809',
    legacyCode: 'DANA 9109',
    legacyName: 'Low demand with a feasible merge',
    name: 'Network Programming Laboratory',
    groups: [group(LAB, 1, 20, 3, DAYS.TUE, 3), group(LAB, 2, 20, 5, DAYS.TUE, 3)],
  },
  {
    code: 'CSEN 9810',
    legacyCode: 'DANA 9110',
    legacyName: 'Medium demand with a capacity-blocked merge',
    name: 'Database Systems Workshop',
    groups: [group(TUTORIAL, 1, 20, 13, DAYS.WED, 2), group(TUTORIAL, 2, 30, 25, DAYS.WED, 2)],
  },
];

const id = (...parts) =>
  new mongoose.Types.ObjectId(
    createHash('sha256')
      .update(['advisa-demand-demo-v1', ...parts].join(':'))
      .digest('hex')
      .slice(0, 24),
  );

function demoStudent(key, studentType, passwordHash, term) {
  return {
    _id: id('student', term, key),
    email: `demand.demo.${term}.${key}@student.guc.edu.eg`,
    fullName: `Demand Demo ${key.replaceAll('.', ' ')}`,
    role: ROLES.STUDENT,
    isActive: true,
    passwordHash,
    studentProfile: {
      studentType,
      major: cohort.major,
      currentSemester: cohort.semester,
      gpa: 2,
    },
  };
}

function offeringFor(course, term) {
  return {
    _id: id('offering', course._id, term._id),
    course: course._id,
    term: term._id,
    eligibleGroups: [cohort],
    isPublished: true,
  };
}

function slotFor(offering, { type, groupNumber, capacity, assignedCount, day, window }) {
  const { startTime, endTime } = DAY_SLOTS.find(({ index }) => index === window);
  return {
    _id: id('slot', offering._id, type, groupNumber),
    offering: offering._id,
    term: offering.term,
    course: offering.course,
    type,
    groupNumber,
    capacity,
    assignedCount,
    meetings: [{ day, startTime, endTime, room: 'Demo room' }],
  };
}

export function buildDemandDemo({ term, future, advisor, coordinator, passwordHash, now }) {
  const fixtures = {
    courses: [],
    offerings: [],
    slots: [],
    students: [],
    schedules: [],
    observations: [],
    preferences: [],
    plans: [],
  };
  const waitingCount = Math.max(
    ...DEMAND_DEMO_COURSES.flatMap(({ unmet }) => Object.values(unmet ?? {})),
  );
  const waiting = Array.from({ length: waitingCount }, (_, i) =>
    demoStudent(`waiting.${i + 1}`, STUDENT_TYPES.NORMAL, passwordHash, term._id),
  );
  fixtures.students.push(...waiting);
  for (const entry of DEMAND_DEMO_COURSES) {
    const types = new Set(entry.groups.map(({ type }) => type));
    const course = {
      _id: id('course', entry.legacyCode),
      code: entry.code,
      name: entry.name,
      creditHours: 4,
      type: COURSE_TYPES.ELECTIVE,
      majors: [cohort.major],
      recommendedSemester: cohort.semester,
      offeringSeasons: Object.values(SEASONS),
      lectureHours: types.has(LECTURE) ? 2 : 0,
      tutorialHours: types.has(TUTORIAL) ? 2 : 0,
      labHours: types.has(LAB) ? 2 : 0,
    };
    const offering = offeringFor(course, term);
    fixtures.courses.push(course);
    fixtures.offerings.push(offering);
    const groups = entry.groups.map((details) => slotFor(offering, details));
    fixtures.slots.push(...groups);
    for (const slot of groups) {
      for (let i = 0; i < slot.assignedCount; i++) {
        const key = `reserved.${entry.legacyCode.split(' ')[1]}.${slot.type.toLowerCase()}.${slot.groupNumber}.${i + 1}`;
        const student = demoStudent(key, STUDENT_TYPES.ADVISING, passwordHash, term._id);
        fixtures.students.push(student);
        fixtures.schedules.push({
          _id: id('schedule', term._id, student._id),
          student: student._id,
          term: term._id,
          source: SCHEDULE_SOURCES.ADVISING,
          version: 1,
          items: [{ course: course._id, slots: [slot._id] }],
        });
      }
    }
    for (const [component, count] of Object.entries(entry.unmet ?? {})) {
      for (const student of waiting.slice(0, count)) {
        fixtures.observations.push({
          _id: id('demand', offering._id, component, student._id),
          student: student._id,
          offering: offering._id,
          term: term._id,
          component,
          source: SCHEDULE_SOURCES.TEMPLATE,
          scheduleVersion: 0,
          observedAt: now,
        });
      }
    }
  }

  const futureCourses = fixtures.courses.filter(({ code }) =>
    ['CSEN 9801', 'CSEN 9807'].includes(code),
  );
  for (const course of futureCourses) {
    const offering = offeringFor(course, future);
    fixtures.offerings.push(offering);
    fixtures.slots.push(
      slotFor(offering, group(LECTURE, 1, course.code === 'CSEN 9801' ? 48 : 60, 0)),
    );
    if (course.labHours) {
      fixtures.slots.push(
        slotFor(offering, group(LAB, 1, 24, 0, DAYS.WED)),
        slotFor(offering, group(LAB, 2, 24, 0, DAYS.WED)),
        slotFor(offering, group(TUTORIAL, 1, 28, 0, DAYS.TUE)),
        slotFor(offering, group(TUTORIAL, 2, 28, 0, DAYS.TUE)),
      );
    }
  }
  for (let i = 0; i < 54; i++) {
    const items = futureCourses
      .filter(({ code }) => code === 'CSEN 9801' || i < 30)
      .map(({ _id }) => ({ course: _id, term: future._id }));
    const student = demoStudent(
      `forecast.${i + 1}`,
      STUDENT_TYPES.ADVISING,
      passwordHash,
      future._id,
    );
    fixtures.students.push(student);
    fixtures.plans.push({
      _id: id('plan', future._id, student._id),
      student: student._id,
      advisor,
      status: GRADUATION_PLAN_STATUSES.ACCEPTED,
      items,
      terms: [future._id],
      version: 3,
      submittedAt: now,
      reviews: [
        {
          submissionVersion: 2,
          submittedAt: now,
          items,
          terms: [future._id],
          decision: REQUEST_STATUSES.APPROVED,
          decidedBy: coordinator,
          decidedAt: now,
        },
      ],
    });
  }

  const preferredWindow = ({ startTime, endTime }) => `${startTime}-${endTime}`;
  const [early, morning, midday] = DAY_SLOTS;
  const preferenceExamples = [
    [DAYS.MON, morning],
    [DAYS.MON, morning],
    [DAYS.MON, midday],
    [DAYS.SAT, early],
    [DAYS.THU, null],
    [null, morning],
  ];
  // Keep the original preference respondents when adding new reserved demo seats.
  const preferenceStudents = fixtures.students.filter(({ email }) =>
    /\.reserved\.(?:9101\.(?:lecture\.1\.[12]|tutorial\.1\.[12]|lab\.1\.1)|9102\.lecture\.1\.1)@/.test(
      email,
    ),
  );
  for (const [index, [day, window]] of preferenceExamples.entries()) {
    const student = preferenceStudents[index];
    const items = [
      ...(day ? [{ kind: PREFERENCE_KINDS.PREFERRED_DAY, value: day, priority: 1 }] : []),
      ...(window
        ? [{ kind: PREFERENCE_KINDS.PREFERRED_TIME, value: preferredWindow(window), priority: 2 }]
        : []),
    ];
    fixtures.preferences.push({
      _id: id('preference', term._id, student._id),
      student: student._id,
      term: term._id,
      items,
    });
  }
  return fixtures;
}

const previousGroupSizes = {
  current: {
    'CSEN 9801': [
      [LECTURE, 1, 2, [2]],
      [TUTORIAL, 1, 2, [2]],
      [LAB, 1, 1, [1]],
      [LAB, 2, 1, [1]],
    ],
    'CSEN 9802': [[LECTURE, 1, 3, [3]]],
    'CSEN 9803': [
      [TUTORIAL, 1, 1, [8, 18]],
      [TUTORIAL, 1, 11, [26]],
      [TUTORIAL, 2, 2, [10, 24]],
      [TUTORIAL, 2, 13, [32]],
    ],
    'CSEN 9804': [
      [LAB, 1, 1, [4, 8]],
      [LAB, 2, 1, [4, 8]],
    ],
    'CSEN 9805': [[LECTURE, 1, 9, [10]]],
    'CSEN 9806': [[LAB, 1, 0, [0]]],
    'CSEN 9807': [[LECTURE, 1, 0, [7]]],
    'CSEN 9808': [[LECTURE, 1, 3, [2]]],
  },
  future: {
    'CSEN 9801': [
      [LECTURE, 1, 0, [1]],
      [LAB, 1, 0, [1]],
      [LAB, 2, 0, [1]],
    ],
    'CSEN 9807': [[LECTURE, 1, 0, [6]]],
  },
};

async function upgradeDemoGroupSizes(fixtures, currentTerm, session) {
  const existing = await Slot.find({ _id: { $in: fixtures.slots.map(({ _id }) => _id) } })
    .select('capacity assignedCount')
    .session(session)
    .lean();
  const byId = new Map(existing.map((slot) => [String(slot._id), slot]));
  const codes = new Map(fixtures.courses.map(({ _id, code }) => [String(_id), code]));
  const scheduleSlotIds = new Set();
  const updates = [];
  for (const slot of fixtures.slots) {
    const key = String(slot._id);
    const old = byId.get(key);
    if (!old || (old.capacity === slot.capacity && old.assignedCount === slot.assignedCount)) {
      scheduleSlotIds.add(key);
      continue;
    }
    const sizes =
      previousGroupSizes[String(slot.term) === String(currentTerm) ? 'current' : 'future'];
    const previous = sizes[codes.get(String(slot.course))]?.find(
      ([type, number, assignedCount, capacities]) =>
        slot.type === type &&
        slot.groupNumber === number &&
        old.assignedCount === assignedCount &&
        capacities.includes(old.capacity),
    );
    if (!previous) continue;
    updates.push({
      updateOne: {
        filter: { _id: slot._id, capacity: old.capacity, assignedCount: old.assignedCount },
        update: { $set: { capacity: slot.capacity, assignedCount: slot.assignedCount } },
      },
    });
    scheduleSlotIds.add(key);
  }
  if (updates.length) await Slot.bulkWrite(updates, { session });
  return fixtures.schedules.filter(({ items }) =>
    items.every(({ slots }) => slots.every((slot) => scheduleSlotIds.has(String(slot)))),
  );
}

// Only insert deterministic fixture IDs. A duplicate natural key on an unrelated record aborts
// the transaction, and existing fixture records retain their progress on a repeated install.
async function insertFixtures(Model, records, session, now) {
  if (!records.length) return;
  const models = records.map((record) => new Model(record));
  for (const document of models) await document.validate();
  await Model.bulkWrite(
    models.map((document) => {
      const { _id, ...fields } = document.toObject({ virtuals: false, transform: false });
      return {
        updateOne: {
          filter: { _id },
          update: { $setOnInsert: { ...fields, createdAt: now, updatedAt: now } },
          upsert: true,
          timestamps: false,
        },
      };
    }),
    { session, timestamps: false },
  );
}

function nextWinter(term, now) {
  const year = Math.max(Number(term.academicYear.slice(0, 4)) + 1, now.getUTCFullYear());
  const dates = termCalendar(new Date(Date.UTC(year, 8, 15)));
  if (dates.startDate <= now) return termCalendar(new Date(Date.UTC(year + 1, 8, 15)));
  return dates;
}

export async function installDemandDemo({ password, now = new Date() }) {
  const [term, existingFuture, advisor, coordinator] = await Promise.all([
    AcademicTerm.findOne({ isCurrent: true }).lean(),
    AcademicTerm.findOne({ isCurrent: false, startDate: { $gt: now } })
      .sort('startDate')
      .lean(),
    User.findOne({ role: ROLES.ADVISOR, isActive: true, 'advisorProfile.isInAdvisingSystem': true })
      .select('_id')
      .lean(),
    User.findOne({ role: ROLES.COORDINATOR, isActive: true }).select('_id').lean(),
  ]);
  if (!term || !advisor || !coordinator) {
    throw new Error(
      'Demand demo needs the standard portal seed: current term, active advisor, and coordinator',
    );
  }
  let future = existingFuture;
  let newTerm;
  if (!future) {
    const dates = nextWinter(term, now);
    newTerm = {
      ...dates,
      _id: id('future-term', dates.academicYear),
      season: SEASONS.WINTER,
      isCurrent: false,
    };
    future = newTerm;
  }
  const fixtures = buildDemandDemo({
    term,
    future,
    advisor: advisor._id,
    coordinator: coordinator._id,
    passwordHash: await bcrypt.hash(password, 10),
    now,
  });
  await Course.db.transaction(async (session) => {
    // Keep the original IDs so existing offerings, groups, reservations and forecasts stay linked.
    // Only rename courses whose identity and labels match the original seed.
    await Course.bulkWrite(
      DEMAND_DEMO_COURSES.map(({ legacyCode, legacyName, code, name }) => ({
        updateOne: {
          filter: {
            _id: id('course', legacyCode),
            code: legacyCode,
            name: `[Demand demo] ${legacyName}`,
          },
          update: { $set: { code, name } },
        },
      })),
      { session },
    );
    // Resize known fixtures and backfill their reservations in the same transaction.
    const schedules = await upgradeDemoGroupSizes(fixtures, term._id, session);
    if (newTerm) await insertFixtures(AcademicTerm, [newTerm], session, now);
    for (const [Model, records] of [
      [Course, fixtures.courses],
      [User, fixtures.students],
      [CourseOffering, fixtures.offerings],
      [Slot, fixtures.slots],
      [StudentSchedule, schedules],
      [EnrollmentDemand, fixtures.observations],
      [SchedulingPreference, fixtures.preferences],
      [GraduationPlan, fixtures.plans],
    ]) {
      await insertFixtures(Model, records, session, now);
    }
    const fixtureOwners = new Map(
      schedules.map(({ _id, student }) => [String(_id), String(student)]),
    );
    const drafts = await StudentSchedule.find({
      _id: { $in: schedules.map(({ _id }) => _id) },
      term: term._id,
      source: SCHEDULE_SOURCES.ADVISING,
      processedAt: null,
    })
      .select('student')
      .session(session)
      .lean();
    const draftOwners = drafts
      .filter(({ _id, student }) => fixtureOwners.get(String(_id)) === String(student))
      .map(({ student }) => student);
    await markAdvisingDraftSaved(draftOwners, session);
  });
  return `${fixtures.courses.length} courses, ${fixtures.observations.length} demand observations, ${fixtures.plans.length} accepted forecast snapshots`;
}

export const demandAnalyticsSeeder = {
  name: 'Demand Analytics demo scenarios',
  async run({ password }) {
    return installDemandDemo({ password });
  },
};
