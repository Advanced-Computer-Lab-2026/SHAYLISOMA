import assert from 'node:assert/strict';
import test from 'node:test';

process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://127.0.0.1:1/course-demand-tests-unused';
process.env.JWT_SECRET = 'course-demand-tests-only-secret-at-least-32-chars';

const { getCourseDemand, isCurrentPendingRequest, summarizeCourseDemand } =
  await import('./courseDemand.service.js');

const now = new Date('2026-10-01');
const term = { _id: 'winter', isCurrent: true, advisingDeadline: new Date('2026-10-10') };
const student = {
  _id: 'student',
  role: 'STUDENT',
  isActive: true,
  studentProfile: { studentType: 'ADVISING', workflowStatus: 'DRAFT' },
};
const schedule = {
  _id: 'draft',
  student: 'student',
  term: 'winter',
  source: 'ADVISING',
  version: 2,
};
const request = {
  student: 'student',
  term: 'winter',
  schedule: 'draft',
  scheduleVersion: 2,
  decision: 'PENDING',
  settlementStatus: 'NOT_APPLICABLE',
  settlementOption: null,
};

test('EF-10 requires a pending, unsettled request tied to the current editable draft', () => {
  assert.equal(isCurrentPendingRequest(request, term, student, schedule, now), true);
  for (const patch of [
    { term: 'spring' },
    { scheduleVersion: 1 },
    { schedule: 'other' },
    { decision: 'REJECTED' },
    { decision: 'WITHDRAWN' },
    { decision: 'APPROVED' },
    { settlementStatus: 'CANCELLED' },
    { settlementStatus: 'PAID' },
    { settlementOption: 'PAY_NOW' },
    { decidedAt: now },
  ]) {
    assert.equal(
      isCurrentPendingRequest({ ...request, ...patch }, term, student, schedule, now),
      false,
    );
  }
  for (const patch of [
    { processedAt: now },
    { term: 'spring' },
    { student: 'other' },
    { source: 'TEMPLATE' },
  ]) {
    assert.equal(
      isCurrentPendingRequest(request, term, student, { ...schedule, ...patch }, now),
      false,
    );
  }
  assert.equal(
    isCurrentPendingRequest(request, term, { ...student, isActive: false }, schedule, now),
    false,
  );
  assert.equal(
    isCurrentPendingRequest(request, { ...term, isCurrent: false }, student, schedule, now),
    false,
  );
  assert.equal(
    isCurrentPendingRequest(request, term, student, schedule, new Date('2026-10-11')),
    false,
  );
  assert.equal(isCurrentPendingRequest(request, term, student, null, now), false);
});

test('EF-10 deduplicates signals and distinguishes partial reservations, recorded zero and unavailable coverage', () => {
  const course = { _id: 'course', lectureHours: 2, tutorialHours: 2, labHours: 3 };
  const offering = { _id: 'offering', course, term: 'winter', isPublished: true };
  const offerings = [
    offering,
    { ...offering, _id: 'empty' },
    { ...offering, _id: 'past', term: 'fall' },
    { ...offering, _id: 'unpublished', isPublished: false },
    { ...offering, _id: 'missing', course: null },
  ];
  const slot = (id, type, meetings, overrides = {}) => ({
    _id: id,
    offering: 'offering',
    term: 'winter',
    course: 'course',
    type,
    meetings: Array.from({ length: meetings }, () => ({})),
    ...overrides,
  });
  const slots = [
    slot('lec', 'LECTURE', 1),
    slot('tut', 'TUTORIAL', 1),
    slot('lab', 'LAB', 2),
    slot('short-lab', 'LAB', 1),
    slot('other-lab', 'LAB', 2, { offering: 'past', term: 'fall' }),
  ];
  const signal = (studentId, reserved, overrides = {}) => ({
    studentId,
    source: 'pendingExtraHours',
    offeringId: 'offering',
    schedule: {
      student: studentId,
      term: 'winter',
      items: [{ course: 'course', slots: reserved }],
    },
    ...overrides,
  });
  const signals = [
    signal('unassigned', []),
    signal('unassigned', []),
    signal('partial', ['lec']),
    signal('complete', ['lec', 'tut', 'lab']),
    signal('short', ['lec', 'tut', 'short-lab']),
    signal('wrong-slot', ['lec', 'tut', 'other-lab']),
    signal('other-term', [], { schedule: { student: 'other-term', term: 'fall', items: [] } }),
    signal('unsupported', [], { source: 'schedulingPreferences' }),
  ];
  const report = summarizeCourseDemand({
    offerings,
    termsById: new Map(),
    term,
    now,
    slots,
    signals,
  });
  assert.equal(report.coverage, 'partial');
  assert.equal(report.sources.registrationAttempts.availability, 'unavailable');
  assert.equal(report.sources.schedulingPreferences.availability, 'insufficient');
  assert.deepEqual(
    report.offerings.map((row) => row.uniqueStudents),
    [4, 0, null, null, null],
  );
  assert.deepEqual(report.offerings[0].bySource, {
    pendingExtraHours: 4,
    registrationAttempts: null,
    schedulingPreferences: null,
  });
  const closed = summarizeCourseDemand({
    offerings,
    termsById: new Map(),
    term,
    now: new Date('2026-10-11'),
    slots,
    signals,
  });
  assert.equal(closed.offerings[0].uniqueStudents, null);
});

test('EF-10 evaluates pending requests with existing eligibility and pricing rules', async (t) => {
  const {
    AcademicTerm,
    Course,
    CourseOffering,
    CourseResult,
    GraduationPlan,
    Slot,
    StudentSchedule,
    User,
  } = await import('../models/index.js');
  const { ExtraHoursRequest } = await import('../models/ExtraHoursRequest.js');
  const openTerm = { ...term, season: 'WINTER', advisingDeadline: new Date('2099-12-31') };
  const course = {
    _id: '000000000000000000000010',
    code: 'CSEN 301',
    name: 'Course',
    lectureHours: 2,
    labHours: 2,
    creditHours: 3,
    offeringSeasons: ['WINTER'],
  };
  const offering = {
    _id: 'offering',
    course,
    term: term._id,
    isPublished: true,
    eligibleGroups: [{ major: 'CS', semester: 6 }],
  };
  const secondCourse = { ...course, _id: '000000000000000000000020', code: 'CSEN 302' };
  const secondOffering = { ...offering, _id: 'offering-two', course: secondCourse };
  const students = ['partial', 'additional', 'complete', 'repriced', 'probation'].map((_id) => ({
    ...student,
    _id,
    studentProfile: {
      ...student.studentProfile,
      studentId: '64-12345',
      currentSemester: 6,
      major: 'CS',
      gpa: _id === 'probation' ? 4 : 2,
    },
  }));
  const schedules = students.map(({ _id }) => ({
    ...schedule,
    _id: 'draft-' + _id,
    student: _id,
    items: [{ course, slots: _id === 'complete' ? ['lecture', 'lab'] : ['lecture'] }],
  }));
  const savedLine = (requestedCourse, requestedHours) => ({
    course: requestedCourse._id,
    code: requestedCourse.code,
    creditHours: requestedCourse.creditHours,
    requestedHours,
    isRepeated: false,
    pricePerHour: 800,
    subtotal: requestedHours * 800,
  });
  const requests = schedules.map((draft) => ({
    ...request,
    _id: draft.student,
    student: draft.student,
    schedule: draft._id,
    requestedHours: 3,
    totalCost: draft.student === 'repriced' ? 1 : 2400,
    courses:
      draft.student === 'partial'
        ? [savedLine(course, 2), savedLine(secondCourse, 1)]
        : [savedLine(course, 3)],
  }));
  requests.push({ ...requests[0], _id: 'duplicate-partial' });
  const slots = ['LECTURE', 'LAB'].map((type) => ({
    _id: type.toLowerCase(),
    offering: offering._id,
    course: course._id,
    type,
    term: term._id,
    meetings: [{}],
  }));
  function query(data) {
    return {
      select: () => query(data),
      populate: () => query(data),
      session: () => query(data),
      sort: () => query(data),
      lean: async () => data,
    };
  }
  t.mock.method(AcademicTerm, 'find', () => query([openTerm]));
  t.mock.method(AcademicTerm, 'findOne', () => ({ select: async () => openTerm }));
  t.mock.method(CourseOffering, 'find', () => query([offering, secondOffering]));
  t.mock.method(Course, 'find', () => query([course, secondCourse]));
  t.mock.method(CourseResult, 'find', () => query([]));
  t.mock.method(GraduationPlan, 'findOne', () => query(null));
  t.mock.method(ExtraHoursRequest, 'find', (filter) => query(filter.$or ? [] : requests));
  t.mock.method(User, 'find', () => query(students));
  t.mock.method(User, 'findOne', ({ _id }) => ({
    select: async () => students.find((account) => account._id === _id),
  }));
  t.mock.method(StudentSchedule, 'find', () => query(schedules));
  t.mock.method(Slot, 'find', (filter) => {
    assert.equal(filter.term, term._id);
    return query(slots);
  });

  const { offerings } = await getCourseDemand();
  assert.deepEqual(
    offerings.map((row) => row.uniqueStudents),
    [2, 1],
  );
  assert.deepEqual(
    offerings.map((row) => row.bySource.pendingExtraHours),
    [2, 1],
  );

  requests.find((entry) => entry._id === 'partial').decision = 'WITHDRAWN';
  const afterWithdrawal = await getCourseDemand();
  assert.deepEqual(
    afterWithdrawal.offerings.map((row) => row.uniqueStudents),
    [2, 1],
  );

  requests.find((entry) => entry._id === 'duplicate-partial').decision = 'REJECTED';
  const afterRejection = await getCourseDemand();
  assert.deepEqual(
    afterRejection.offerings.map((row) => row.uniqueStudents),
    [1, 0],
  );

  requests.find((entry) => entry._id === 'additional').decision = 'APPROVED';
  const afterApproval = await getCourseDemand();
  assert.deepEqual(
    afterApproval.offerings.map((row) => row.uniqueStudents),
    [0, 0],
  );
});
