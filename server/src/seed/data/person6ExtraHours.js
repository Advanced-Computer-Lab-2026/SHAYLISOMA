import { createHash } from 'node:crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import {
  Course,
  CourseOffering,
  CourseResult,
  DeferredCharge,
  GraduationPlan,
  Payment,
  StudentSchedule,
  UniversityInstallment,
  User,
  WalletTransaction,
} from '../../models/index.js';
import { ExtraHoursRequest } from '../../models/ExtraHoursRequest.js';
import { calculateExtraHours } from '../../services/extraHours.service.js';
import { academicIssues, curriculumCodes } from '../../services/graduationAcademic.service.js';
import { assertPendingReview } from '../../services/graduationPlan.service.js';
import { moveAdvisingWorkflow } from '../../services/workflow.service.js';

const PROBATION_STUDENT_ID = '55-2105';
const PLAN_COURSES = ['CSEN 1001', 'CSEN 1002', 'CSEN 1003'];
const STUDENTS = [
  ['55-2091', 'Mariam Ahmed', 'mariam.ahmed', 'mona', 'reem'],
  ['55-2092', 'Salma Hassan', 'salma.hassan', 'omar', 'reem'],
  ['55-2093', 'Menna Mohamed', 'menna.mohamed', 'mona', 'graduate'],
  ['55-2094', 'Nour Khaled', 'nour.khaled', 'omar', 'graduate'],
  ['55-2095', 'Omar Mahmoud', 'omar.mahmoud', 'mona', 'graduate'],
  ['55-2096', 'Hager Ibrahim', 'hager.ibrahim', 'omar', 'reem'],
  ['55-2097', 'Yara Adel', 'yara.adel', 'mona', 'reem'],
  ['55-2098', 'Nada Ibrahim', 'nada.ibrahim', 'mona', 'farida'],
  ['55-2101', 'Amira Nabil', 'amira.nabil', 'mona', 'graduate', true],
  ['55-2102', 'Youssef Khaled', 'youssef.khaled', 'mona', 'graduate', true],
  ['55-2103', 'Karim Adel', 'karim.adel', 'mona', 'graduate', true],
  ['55-2104', 'Nourhan Fathy', 'nourhan.fathy', 'mona', 'graduate', true],
  [PROBATION_STUDENT_ID, 'Nabila Ahmed', 'req83.probation', 'mona', 'amr'],
].map(([studentId, fullName, address, advisor, transcript, hasFixturePassword]) => ({
  studentId,
  fullName,
  email: `${address}.demo@student.guc.edu.eg`,
  advisor,
  transcript,
  hasFixturePassword,
}));

const REQUESTS = {
  '55-2091': [
    [
      'mixed',
      'mona',
      'PENDING',
      null,
      [
        ['COMM 401', 2],
        ['CSEN 501', 1],
      ],
    ],
  ],
  '55-2092': [['review', 'omar', 'PENDING', null, [['CSEN 501', 2]]]],
  '55-2096': [
    ['failed', 'omar', 'APPROVED', 'FAILED', [['CSEN 501', 1]]],
    ['cancelled', 'mona', 'APPROVED', 'CANCELLED', [['CSEN 501', 1]]],
    ['refunded', 'omar', 'APPROVED', 'REFUNDED', [['CSEN 501', 2]]],
    ['rejected', 'omar', 'REJECTED', null, [['COMM 401', 1]]],
  ],
  '55-2097': [
    ['withdraw', 'mona', 'PENDING', null, [['CSEN 501', 1]]],
    ['other-advisor', 'omar', 'PENDING', null, [['COMM 401', 1]]],
  ],
  '55-2098': [['withdrawn', 'mona', 'WITHDRAWN', null, [['CSEN 601', 3]]]],
  '55-2101': [['approved', 'mona', 'APPROVED', 'AWAITING_PAYMENT_CHOICE', [['CSEN 1001', 1]]]],
  '55-2102': [['rejected', 'mona', 'REJECTED', null, [['CSEN 1002', 1]]]],
  '55-2103': [['paid', 'mona', 'APPROVED', 'PAID', [['CSEN 1002', 2]]]],
  '55-2104': [['deferred', 'mona', 'APPROVED', 'DEFERRED_TO_NEXT_INSTALLMENT', [['CSEN 1003', 3]]]],
};

const fixtureId = (key) =>
  new mongoose.Types.ObjectId(
    createHash('sha256').update(`p6-evaluation-v1:${key}`).digest('hex').slice(0, 24),
  );
const sameId = (a, b) => String(a) === String(b);
const dateBefore = (term, days) => new Date(new Date(term.startDate).getTime() - days * 86400000);

function historyAndProfile(fixture, courses, priorHistories, term) {
  const major = fixture.transcript === 'farida' ? 'DMET' : 'CS';
  const currentSemester = { reem: 5, amr: 5, farida: 7, graduate: 10 }[fixture.transcript];
  const electives = courses.filter(
    (c) => c.type === 'ELECTIVE' && c.creditHours === 4 && c.majors.includes(major),
  );
  const required = curriculumCodes(major).filter((code) => !PLAN_COURSES.includes(code));
  const earlier = priorHistories[fixture.transcript];
  if (
    currentSemester === 10 &&
    (electives.length < 4 || required.some((code) => !courses.some((c) => c.code === code)))
  )
    throw new Error('Person 6 graduation curriculum is incomplete');
  const source =
    earlier?.results ??
    [...required.map((code) => courses.find((c) => c.code === code)), ...electives.slice(0, 4)].map(
      (course) => ({
        course: course._id,
        academicYear: `${Number(term.academicYear.slice(0, 4)) - 1}/${term.academicYear.slice(0, 4)}`,
        period: 'SPRING',
        grade: 'B',
        status: 'PASSED',
        creditHours: course.creditHours,
      }),
    );
  const results = source.map(
    ({ course, academicYear, period, grade, status, creditHours }, index) => ({
      _id: fixtureId(`${fixture.studentId}:result:${index}`),
      student: fixtureId(fixture.studentId),
      course,
      academicYear,
      period,
      status,
      creditHours,
      grade: fixture.transcript === 'farida' && status === 'PASSED' ? 'B' : grade,
    }),
  );
  const completedHours = [
    ...new Map(
      results.filter((r) => r.status === 'PASSED').map((r) => [String(r.course), r.creditHours]),
    ).values(),
  ].reduce((sum, hours) => sum + hours, 0);
  const graded = [
    ...new Map(results.filter((r) => r.grade).map((r) => [String(r.course), r])).values(),
  ];
  const gradedHours = graded.reduce((sum, row) => sum + row.creditHours, 0);
  const gpa = ['reem', 'amr'].includes(fixture.transcript)
    ? earlier.profile.gpa
    : Math.round(
        (100 *
          graded.reduce((sum, row) => sum + (row.grade === 'F' ? 5 : 2) * row.creditHours, 0)) /
          gradedHours,
      ) / 100;
  const isProbation = fixture.transcript === 'amr';
  if (!isProbation && !(gpa < 3.7))
    throw new Error(`Person 6 fixture ${fixture.studentId} requires good standing`);
  return {
    results,
    profile: {
      studentId: fixture.studentId,
      studentType: 'ADVISING',
      major,
      currentSemester,
      gpa,
      completedHours,
      academicStanding: isProbation ? 'PROBATION' : 'GOOD_STANDING',
      advisingReason: isProbation
        ? 'PROBATION'
        : fixture.transcript === 'reem'
          ? 'UNATTENDED_COURSES'
          : 'TRANSFER',
    },
  };
}

function graduationPlan(student, advisor, coordinator, term, courses, results, offerings) {
  const studentId = student.studentProfile.studentId;
  const accepted = studentId === '55-2095';
  const submittedAt = dateBefore(term, 2);
  const terms = [term._id];
  const items = PLAN_COURSES.map((code) => ({
    course: courses.find((c) => c.code === code)?._id,
    term: term._id,
  }));
  if (items.some((item) => !item.course)) throw new Error('Person 6 graduation course missing');
  const plan = {
    _id: fixtureId(`${studentId}:plan`),
    student: student._id,
    advisor: advisor._id,
    terms,
    items,
    exitExamRequest: null,
    status: accepted ? 'ACCEPTED' : 'SUBMITTED',
    version: accepted ? 3 : 2,
    submittedAt,
    reviews: [
      {
        submissionVersion: 2,
        terms,
        items,
        exitExamRequest: null,
        submittedAt,
        decision: accepted ? 'APPROVED' : null,
        ...(accepted && {
          decidedBy: coordinator._id,
          decidedAt: dateBefore(term, 1),
          responseNote: 'The remaining courses fit in the current term.',
        }),
      },
    ],
  };
  const issues = academicIssues(
    {
      student,
      courses: courses.filter((c) => c.majors.includes('CS')),
      results,
      terms: [term],
      offerings,
    },
    plan,
  );
  const deadline = new Date(term.startDate);
  deadline.setUTCFullYear(deadline.getUTCFullYear() + 1);
  if (issues.length || term.endDate > deadline)
    throw new Error(
      `Invalid Person 6 plan for ${studentId}: ${issues.join('; ') || 'term ends outside one year'}`,
    );
  if (!accepted) assertPendingReview(plan, 2);
  return plan;
}

function buildBatch(context, courses, offerings, priorHistories, passwordHashes) {
  const {
    term,
    users: { coordinator, advisors },
  } = context;
  const staff = {
    mona: advisors.find((u) => u.email === 'advisor1.demo@guc.edu.eg'),
    omar: advisors.find((u) => u.email === 'advisor2.demo@guc.edu.eg'),
  };
  if (
    !term?.isCurrent ||
    !coordinator ||
    Object.values(staff).some((u) => !u?.advisorProfile?.isInAdvisingSystem)
  )
    throw new Error('Person 6 requires the seeded current term, Coordinator, and advising staff');

  const batch = new Map();
  const add = (Model, doc) => {
    if (!batch.has(Model)) batch.set(Model, []);
    batch.get(Model).push(doc);
  };
  const workflows = [];
  const approvedAt = dateBefore(term, 2);
  const settledAt = dateBefore(term, 1);
  for (const fixture of STUDENTS) {
    const { studentId } = fixture;
    const studentKey = fixtureId(studentId);
    const advisor = staff[fixture.advisor];
    const { results, profile } = historyAndProfile(fixture, courses, priorHistories, term);
    const student = {
      _id: studentKey,
      fullName: fixture.fullName,
      email: fixture.email,
      role: 'STUDENT',
      passwordHash: passwordHashes[fixture.hasFixturePassword ? 1 : 0],
      studentProfile: {
        ...profile,
        assignedAdvisor: advisor._id,
        advisorHistory: [{ advisor: advisor._id, from: dateBefore(term, 10), to: null }],
        walletBalance: studentId === '55-2103' ? 1400 : studentId === '55-2096' ? 2000 : 0,
      },
    };
    add(User, student);
    results.forEach((row) => add(CourseResult, row));
    const schedule = {
      _id: fixtureId(`${studentId}:schedule`),
      student: studentKey,
      term: term._id,
      source: 'ADVISING',
      version: 1,
      items: [],
    };
    if (['55-2093', '55-2094', '55-2095'].includes(studentId))
      add(
        GraduationPlan,
        graduationPlan(student, advisor, coordinator, term, courses, results, offerings),
      );

    for (const [key, requester, decision, outcome, lines] of REQUESTS[studentId] ?? []) {
      const selected = lines.map(([code, requestedHours]) => {
        const course = courses.find((c) => c.code === code);
        if (
          !course ||
          !offerings.some(
            (offer) =>
              sameId(offer.course, course._id) &&
              offer.eligibleGroups.some(
                (group) =>
                  group.major === profile.major && group.semester <= profile.currentSemester,
              ),
          )
        )
          throw new Error(`Person 6 fixture course is unavailable: ${studentId}, ${code}`);
        return { course: String(course._id), requestedHours };
      });
      const calculation = calculateExtraHours(
        { student, schedule, courses, results },
        { isGraduatingWithinOneYear: false, courses: selected },
      );
      const request = {
        _id: fixtureId(`${studentId}:request:${key}`),
        student: studentKey,
        advisor: staff[requester]._id,
        term: term._id,
        schedule: schedule._id,
        scheduleVersion: 1,
        isGraduatingWithinOneYear: false,
        ...calculation,
        decision,
        settlementStatus: outcome ?? 'NOT_APPLICABLE',
        settlementOption:
          outcome === 'DEFERRED_TO_NEXT_INSTALLMENT'
            ? 'NEXT_INSTALLMENT'
            : outcome && outcome !== 'AWAITING_PAYMENT_CHOICE'
              ? 'PAY_NOW'
              : null,
        createdAt: dateBefore(term, 3),
        updatedAt: settledAt,
      };
      if (decision === 'WITHDRAWN') {
        request.history = [
          {
            action: 'WITHDRAWN',
            actor: request.advisor,
            occurredAt: approvedAt,
            decision,
            settlementStatus: 'NOT_APPLICABLE',
          },
        ];
      } else if (decision !== 'PENDING') {
        const responseNote =
          decision === 'APPROVED'
            ? 'Approved for the requested course and itemized hours.'
            : 'Use the available standard credit hours first.';
        Object.assign(request, {
          coordinator: coordinator._id,
          decidedAt: approvedAt,
          responseNote,
          history: [
            {
              action: 'COORDINATOR_DECISION',
              actor: coordinator._id,
              occurredAt: approvedAt,
              decision,
              settlementStatus:
                decision === 'APPROVED' ? 'AWAITING_PAYMENT_CHOICE' : 'NOT_APPLICABLE',
              responseNote,
            },
          ],
        });
      }
      add(ExtraHoursRequest, request);

      const paid = outcome === 'PAID';
      const deferred = outcome === 'DEFERRED_TO_NEXT_INSTALLMENT';
      const refunded = outcome === 'REFUNDED';
      const addedCourses = paid || deferred ? calculation.courses.map((line) => line.course) : [];
      if (addedCourses.length) {
        schedule.items = addedCourses.map((course) => ({ course, slots: [] }));
        schedule.version = 2;
      }
      const financial = {
        student: studentKey,
        request: request._id,
        term: term._id,
        schedule: schedule._id,
        scheduleVersion: 1,
        amount: request.totalCost,
        activatedAt: paid || deferred || refunded ? settledAt : null,
        activatedHours: paid || deferred ? request.requestedHours : 0,
        addedCourses,
      };
      const wallet = (id, type, amount, balanceAfter, reason, relatedModel, relatedId, at) =>
        add(WalletTransaction, {
          _id: fixtureId(`${studentId}:wallet:${id}`),
          student: studentKey,
          type,
          amount,
          balanceAfter,
          reason,
          relatedModel,
          relatedId,
          createdAt: at,
          updatedAt: at,
        });
      if (paid || refunded || ['FAILED', 'CANCELLED'].includes(outcome)) {
        const paymentId = fixtureId(`${studentId}:payment:${key}`);
        add(Payment, {
          ...financial,
          _id: paymentId,
          originalWorkflow: 'DRAFT',
          method: paid || refunded ? 'WALLET' : 'STRIPE',
          reference: `P6-${studentId}-${key}`,
          status: paid || refunded ? 'PAID' : outcome,
          active: paid,
          inFlight: false,
          paidAt: paid || refunded ? settledAt : null,
          returnUrl: `/approved-extra-hours/${request._id}`,
          events: [
            { type: 'STARTED', at: approvedAt },
            { type: paid || refunded ? 'ACTIVATED' : outcome, at: settledAt },
            ...(refunded ? [{ type: 'REFUNDED', at: term.startDate }] : []),
          ],
          createdAt: approvedAt,
          updatedAt: refunded ? term.startDate : settledAt,
        });
        if (paid || refunded) {
          const opening = paid ? 3000 : 2000;
          wallet(
            'opening',
            'CREDIT',
            opening,
            opening,
            'Opening demo wallet balance',
            null,
            null,
            approvedAt,
          );
          wallet(
            'payment',
            'DEBIT',
            request.totalCost,
            opening - request.totalCost,
            'Approved extra-hours payment',
            'Payment',
            paymentId,
            settledAt,
          );
          if (refunded)
            wallet(
              'refund',
              'CREDIT',
              request.totalCost,
              opening,
              'Refund for cancelled extra hours',
              'ExtraHoursRequest',
              request._id,
              term.startDate,
            );
        }
      }
      if (deferred) {
        const installment = {
          _id: fixtureId(`${studentId}:installment`),
          student: studentKey,
          isEligibleForDeferral: true,
          reference: `Next university installment · ${term.academicYear}`,
          dueAt: new Date(new Date(term.startDate).getTime() + 75 * 86400000),
        };
        add(UniversityInstallment, installment);
        add(DeferredCharge, {
          ...financial,
          _id: fixtureId(`${studentId}:charge`),
          installment: installment._id,
          installmentReference: installment.reference,
          installmentDueAt: installment.dueAt,
          reference: `P6-${studentId}-deferred`,
          status: 'OUTSTANDING',
          confirmedAt: settledAt,
          events: [
            { type: 'CONFIRMED', at: settledAt },
            { type: 'ACTIVATED', at: settledAt },
          ],
        });
      }
    }
    add(StudentSchedule, schedule);
    workflows.push({
      studentKey,
      blockingStep: schedule.version === 2 ? 'Assign missing course slots' : 'Advisor draft',
    });
  }
  return { batch, workflows };
}

export const person6ExtraHoursSeeder = {
  name: 'Person 6 extra-hours fixtures',

  async run(context) {
    const { term } = context;
    const [courses, offerings, ...sources] = await Promise.all([
      Course.find().sort({ code: 1 }).lean(),
      CourseOffering.find({ term: term._id, isPublished: true }).lean(),
      ...['55-2011', '55-2001', '55-2006'].map((studentId) =>
        User.findOne({ 'studentProfile.studentId': studentId }).select('studentProfile').lean(),
      ),
    ]);
    if (sources.some((source) => !source))
      throw new Error('Person 6 requires the seeded Reem, Farida and Amr transcripts');
    const [reem, farida, amr] = await Promise.all(
      sources.map(async (source) => ({
        profile: source.studentProfile,
        results: await CourseResult.find({ student: source._id }).sort({ _id: 1 }).lean(),
      })),
    );
    if (!reem.results.length || !farida.results.length || !amr.results.length)
      throw new Error('Person 6 base transcripts are empty');
    // Every demo login uses SEED_PASSWORD (README), including the former fixed-password accounts
    const seedHash = await bcrypt.hash(context.password, 10);
    const hashes = [seedHash, seedHash];
    const { batch, workflows } = buildBatch(
      context,
      courses,
      offerings,
      { reem, farida, amr },
      hashes,
    );
    return mongoose.connection.transaction(async (session) => {
      const users = batch.get(User);
      const collisions = await User.find({
        $or: [
          { _id: { $in: users.map((u) => u._id) } },
          { email: { $in: users.map((u) => u.email) } },
          { 'studentProfile.studentId': { $in: STUDENTS.map((u) => u.studentId) } },
        ],
      })
        .select('email studentProfile.studentId')
        .session(session)
        .lean();
      // REQ-83: allow the new fixture to be added to an intact earlier Person 6 batch.
      const probationId = fixtureId(PROBATION_STUDENT_ID);
      const isProbationDocument = (doc) => sameId(doc.student ?? doc._id, probationId);
      const isAddingProbation =
        collisions.length === users.length - 1 &&
        !collisions.some((row) => sameId(row._id, probationId));
      if (collisions.length) {
        if (
          (collisions.length !== users.length && !isAddingProbation) ||
          collisions.some(
            (row) =>
              !users.some(
                (u) =>
                  sameId(u._id, row._id) &&
                  u.email === row.email &&
                  u.studentProfile.studentId === row.studentProfile.studentId,
              ),
          )
        )
          throw new Error('Person 6 student identity collision; no fixtures inserted');
        for (const [Model, documents] of batch) {
          const existing = isAddingProbation
            ? documents.filter((doc) => !isProbationDocument(doc))
            : documents;
          const count = await Model.countDocuments({
            _id: { $in: existing.map((doc) => doc._id) },
          }).session(session);
          if (count !== existing.length)
            throw new Error('Incomplete Person 6 seed batch; no fixtures inserted');
        }
        if (!isAddingProbation)
          return `${users.length} existing fixture accounts; no records changed`;
      }
      for (const [Model, documents] of batch) {
        const toInsert = isAddingProbation ? documents.filter(isProbationDocument) : documents;
        if (toInsert.length) await Model.insertMany(toInsert, { session });
      }
      for (const { studentKey, blockingStep } of workflows) {
        if (isAddingProbation && !sameId(studentKey, probationId)) continue;
        const moved = await moveAdvisingWorkflow(
          studentKey,
          { from: ['NOT_STARTED'], to: 'DRAFT', blockingStep },
          session,
        );
        if (!moved) throw new Error('Person 6 fixture draft workflow could not be initialized');
      }
      return isAddingProbation
        ? 'Added Req 83 probation fixture to the existing Person 6 accounts'
        : '13 students, 13 requests, 3 graduation plans';
    });
  },
};
