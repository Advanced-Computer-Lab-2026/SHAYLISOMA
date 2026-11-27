import { createHash } from 'node:crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { Course } from '../../models/Course.js';
import { CourseOffering } from '../../models/CourseOffering.js';
import { CourseResult } from '../../models/CourseResult.js';
import { DeferredCharge } from '../../models/DeferredCharge.js';
import { ExtraHoursRequest } from '../../models/ExtraHoursRequest.js';
import { Payment } from '../../models/Payment.js';
import { Slot } from '../../models/Slot.js';
import { StudentSchedule } from '../../models/StudentSchedule.js';
import { UniversityInstallment } from '../../models/UniversityInstallment.js';
import { User } from '../../models/User.js';
import { WalletTransaction } from '../../models/WalletTransaction.js';
import { env } from '../../config/env.js';
import { calculateExtraHours } from '../../services/extraHours.service.js';
import { validateScheduleSlots } from '../../services/scheduleValidation.js';
import { moveAdvisingWorkflow } from '../../services/workflow.service.js';
import { daysAgo } from './calendar.js';

// These IDs are mirrored in the development-only Person 10 menu in DemoAccounts.jsx.
const students = [
  [94001, 'Ahmed Tarek', 'choice'], // REQ-90: select either option without settlement.
  [94002, 'Mariam Hassan', 'wallet-exact', 1600], // REQ-91: exact-balance wallet checkout.
  [94003, 'Nour Mohamed', 'wallet-short', 1599], // REQ-91: one pound short.
  [94004, 'Omar Samir', 'stripe'], // REQ-91: start a real Stripe sandbox session manually.
  [94005, 'Jana Adel', 'defer', 500], // REQ-92: two future installments.
  [94006, 'Habiba Fathy', 'defer-missing', 500], // REQ-92: no eligible installment.
  [94007, 'Seif Nabil', 'retry-cancelled'], // REQ-93: start, cancel and retry in the sandbox.
  [94008, 'Malak Sherif', 'retry-failed'], // REQ-93: decline and retry in the sandbox.
  [94009, 'Nour Abdelaziz', 'receipt', 400], // REQ-94: historical wallet receipt.
  [94010, 'Yasmin Mostafa', 'confirmation', 500], // REQ-94: historical installment confirmation.
  [94011, 'Farida Hossam', 'history', 500], // REQ-94/97–101/127: dated attempts and deferral.
  [94012, 'Layla Mahmoud', 'empty'], // REQ-97: empty and owner-only history.
  [94013, 'Karim Anwar', 'refund', 400], // REQ-102: eligible wallet refund.
  [94014, 'Hana Nasser', 'cancel-defer', 500], // REQ-102: eligible installment cancellation.
  [94015, 'Amina Fouad', 'refunded', 2000], // REQ-97/102: refunded history and repeat protection.
  [94016, 'Youssef Galal', 'manual-review', 400], // REQ-102: schedule changed after activation.
  [94017, 'Dina Khaled', 'failed-receipt'], // REQ-94: failed attempt with no downloadable receipt.
];

const PREFIX = 'P10-FIN';
const ref = (key, suffix) => [PREFIX, key.toUpperCase(), suffix].join('-');
const idFor = (key) =>
  new mongoose.Types.ObjectId(
    createHash('sha256').update(`p10-financial-v1:${key}`).digest('hex').slice(0, 24),
  );
const courseItem = (course) => ({ course: course._id, slots: [] });
const DAY = 24 * 60 * 60 * 1000;

function makeBatch({ term, advisor, coordinator, courses, passwordHash }) {
  const batch = new Map();
  const workflows = [];
  function add(Model, key, fields) {
    const row = { _id: idFor(Model.modelName + ':' + key), ...fields };
    if (!batch.has(Model)) batch.set(Model, []);
    batch.get(Model).push(row);
    return row;
  }
  const mandatory = courses.get('CPS 402');
  const unrelated = courses.get('RPW 401');
  const requested = courses.get('PHYSP 301');
  const second = courses.get('SM 101');
  const base = [mandatory, unrelated];
  const historical = daysAgo(2, '00:00');
  const approvedAt = daysAgo(3, '15:00');
  const adjacentDates = [new Date(historical.getTime() - 1000), historical, daysAgo(1, '00:00')];
  const dueAt = new Date(term.startDate.getTime() + 60 * DAY);
  const passed = [...courses.values()].filter(
    (course) => course.recommendedSemester <= 4 && ![...base, requested, second].includes(course),
  );

  for (const [number, fullName, key, balance = 0] of students) {
    const deferred = ['confirmation', 'cancel-defer'].includes(key);
    const paid = ['receipt', 'refund', 'manual-review'].includes(key);
    const refunded = key === 'refunded';
    const history = key === 'history';
    const student = add(User, key, {
      fullName,
      email: `p10.fixture.${number}@student.guc.edu.eg`,
      passwordHash,
      role: 'STUDENT',
      studentProfile: {
        studentId: `99-${number}`,
        studentType: 'ADVISING',
        major: 'CS',
        currentSemester: 5,
        gpa: 2.1,
        academicStanding: 'GOOD_STANDING',
        completedHours: passed.reduce((sum, course) => sum + course.creditHours, 0),
        advisingReason: 'TRANSFER',
        assignedAdvisor: advisor._id,
        advisorHistory: [{ advisor: advisor._id, from: approvedAt }],
        walletBalance: balance,
      },
    });
    if (key === 'empty') continue;
    const settled = deferred || history || paid || refunded;
    workflows.push({
      id: student._id,
      to: settled ? 'DRAFT' : 'AWAITING_PAYMENT_CHOICE',
      blockingStep: settled ? 'Assign missing course slots' : 'Complete extra-hours payment',
    });
    const evidence = [
      ...passed.map((course) => ({ course, status: 'PASSED', grade: 'B' })),
      { course: mandatory, status: 'FAILED', grade: 'F' },
    ].map(({ course, status, grade }) =>
      add(CourseResult, key + ':' + course.code, {
        student: student._id,
        course: course._id,
        status,
        grade,
        creditHours: course.creditHours,
        academicYear: term.academicYear
          .split('/')
          .map((year) => Number(year) - (course.recommendedSemester <= 2 ? 2 : 1))
          .join('/'),
        period: course.recommendedSemester % 2 ? 'WINTER' : 'SPRING',
      }),
    );
    const schedule = add(StudentSchedule, key, {
      student: student._id,
      term: term._id,
      source: 'ADVISING',
      version: history || refunded || key === 'manual-review' ? 3 : paid || deferred ? 2 : 1,
      items: [
        ...base.map(courseItem),
        ...(paid || deferred || history ? [courseItem(requested)] : []),
        ...(history ? [courseItem(second)] : []),
      ],
    });
    function requestFor(
      suffix,
      course,
      hours,
      option,
      status,
      version,
      currentCourses,
      activeHours,
    ) {
      const calculation = calculateExtraHours(
        {
          student,
          schedule: { items: currentCourses.map((entry) => ({ course: entry, slots: [] })) },
          courses: [course],
          results: evidence,
          activeHours,
        },
        {
          isGraduatingWithinOneYear: false,
          courses: [{ course: String(course._id), requestedHours: hours }],
        },
      );
      return add(ExtraHoursRequest, key + suffix, {
        student: student._id,
        advisor: advisor._id,
        coordinator: coordinator._id,
        schedule: schedule._id,
        term: term._id,
        scheduleVersion: version,
        createdAt: approvedAt,
        decidedAt: approvedAt,
        decision: 'APPROVED',
        settlementOption: option,
        settlementStatus: status,
        isGraduatingWithinOneYear: false,
        ...calculation,
        history: [
          {
            action: 'COORDINATOR_DECISION',
            actor: coordinator._id,
            occurredAt: approvedAt,
            decision: 'APPROVED',
            settlementStatus: 'AWAITING_PAYMENT_CHOICE',
          },
          ...(status === 'REFUNDED'
            ? [
                {
                  action: 'REFUNDED',
                  actor: coordinator._id,
                  occurredAt: adjacentDates[2],
                  decision: 'APPROVED',
                  settlementStatus: 'REFUNDED',
                  responseNote: 'Historical demo refund',
                },
              ]
            : []),
        ],
      });
    }
    const option =
      key === 'choice'
        ? null
        : deferred || key.startsWith('defer')
          ? 'NEXT_INSTALLMENT'
          : 'PAY_NOW';
    const status =
      paid || history
        ? 'PAID'
        : refunded
          ? 'REFUNDED'
          : deferred
            ? 'DEFERRED_TO_NEXT_INSTALLMENT'
            : 'AWAITING_PAYMENT_CHOICE';
    const request = requestFor('', requested, history ? 1 : 2, option, status, 1, base, 0);
    const needsInstallment = deferred || history || ['choice', 'defer'].includes(key);
    const installment = needsInstallment
      ? add(UniversityInstallment, key, {
          student: student._id,
          reference: ref(key, 'INSTALLMENT-01'),
          dueAt,
          isEligibleForDeferral: true,
        })
      : null;
    if (key === 'defer')
      add(UniversityInstallment, key + ':later', {
        student: student._id,
        reference: ref(key, 'INSTALLMENT-02'),
        dueAt: new Date(dueAt.getTime() + 30 * DAY),
        isEligibleForDeferral: true,
      });

    const settlementFields = (entry) => ({
      student: student._id,
      term: term._id,
      request: entry._id,
      schedule: schedule._id,
      scheduleVersion: entry.scheduleVersion,
      amount: entry.totalCost,
    });
    const ledger = (suffix, type, amount, balanceAfter, at, relatedId) =>
      add(WalletTransaction, key + suffix, {
        student: student._id,
        type,
        amount,
        balanceAfter,
        createdAt: at,
        reason: relatedId ? 'Person 10 historical wallet settlement' : 'Person 10 opening credit',
        ...(relatedId && { relatedModel: 'Payment', relatedId }),
      });
    const opening = refunded ? balance : balance + (paid || history ? request.totalCost : 0);
    if (opening) ledger(':opening', 'CREDIT', opening, opening, approvedAt);

    if (history || key === 'failed-receipt') {
      // Twenty-five unsuccessful attempts precede the historical successful wallet payment.
      // No provider IDs are fabricated. These attempts are display/export fixtures only.
      const attemptCount = history ? 25 : 1;
      for (let i = 1; i <= attemptCount; i += 1) {
        const at = history && i <= 2 ? adjacentDates[i - 1] : historical;
        const attemptStatus = i % 2 ? 'FAILED' : 'CANCELLED';
        add(Payment, key + ':attempt:' + i, {
          ...settlementFields(request),
          method: 'STRIPE',
          originalWorkflow: 'DRAFT',
          status: attemptStatus,
          reference: ref(key, 'ATTEMPT-' + String(i).padStart(2, '0')),
          active: false,
          inFlight: false,
          createdAt: at,
          returnUrl: new URL('/approved-extra-hours/' + request._id, env.CLIENT_URL).href,
          events: [{ type: attemptStatus, at }],
        });
      }
    }
    if (paid || refunded || history) {
      const paymentId = idFor('Payment:' + key);
      const debit = ledger(
        ':debit',
        'DEBIT',
        request.totalCost,
        opening - request.totalCost,
        historical,
        paymentId,
      );
      const credit = refunded
        ? ledger(':refund', 'CREDIT', request.totalCost, balance, adjacentDates[2], paymentId)
        : null;
      add(Payment, key, {
        ...settlementFields(request),
        method: 'WALLET',
        originalWorkflow: 'DRAFT',
        status: refunded ? 'REFUNDED' : 'PAID',
        reference: ref(key, 'PAYMENT'),
        active: !refunded,
        inFlight: false,
        paidAt: historical,
        activatedAt: historical,
        activatedHours: request.requestedHours,
        addedCourses: [requested._id],
        createdAt: historical,
        returnUrl: new URL('/approved-extra-hours/' + request._id, env.CLIENT_URL).href,
        events: [
          { type: 'PAID', at: historical, walletTransaction: debit._id },
          { type: 'ACTIVATED', at: historical },
          ...(credit
            ? [
                {
                  type: 'REFUNDED',
                  at: adjacentDates[2],
                  actor: coordinator._id,
                  reason: 'Historical demo refund',
                  walletTransaction: credit._id,
                },
              ]
            : []),
        ],
      });
    }
    if (deferred || history) {
      const entry = history
        ? requestFor(
            ':deferred',
            second,
            2,
            'NEXT_INSTALLMENT',
            'DEFERRED_TO_NEXT_INSTALLMENT',
            2,
            [...base, requested],
            1,
          )
        : request;
      const at = history ? adjacentDates[2] : historical;
      add(DeferredCharge, key, {
        ...settlementFields(entry),
        reference: ref(key, 'DEFERRED'),
        installment: installment._id,
        installmentReference: installment.reference,
        installmentDueAt: installment.dueAt,
        status: 'OUTSTANDING',
        confirmedAt: at,
        activatedAt: at,
        activatedHours: entry.requestedHours,
        addedCourses: [(history ? second : requested)._id],
        createdAt: at,
        events: [
          { type: 'CONFIRMED', at },
          { type: 'ACTIVATED', at },
        ],
      });
    }
  }
  return { batch, workflows };
}

// Payment-choice schedules are student-visible, so they need complete published groups.
async function reservePaymentChoiceGroups(schedules, courses, term, session) {
  if (!schedules.length) return;
  const [mandatory, unrelated] = ['CPS 402', 'RPW 401'].map((code) => courses.get(code));
  const groups = await Slot.find({
    term: term._id,
    course: { $in: [mandatory._id, unrelated._id] },
    type: 'LECTURE',
    $expr: { $gte: [{ $subtract: ['$capacity', '$assignedCount'] }, schedules.length] },
  })
    .sort({ assignedCount: 1, groupNumber: 1 })
    .populate('course')
    .populate('offering')
    .session(session)
    .lean();
  const available = (course) =>
    groups.filter(
      (group) =>
        String(group.course?._id) === String(course._id) &&
        group.offering?.isPublished &&
        group.offering.eligibleGroups.some(({ major }) => major === 'CS'),
    );
  const otherGroups = available(unrelated);
  for (const first of available(mandatory)) {
    const second = otherGroups.find((candidate) => {
      try {
        validateScheduleSlots([first, candidate], { term: term._id, complete: true });
        return true;
      } catch (error) {
        if (error.status !== 409) throw error;
        return false;
      }
    });
    if (!second) continue;
    for (const group of [first, second]) {
      const reserved = await Slot.updateOne(
        {
          _id: group._id,
          $expr: { $gte: [{ $subtract: ['$capacity', '$assignedCount'] }, schedules.length] },
        },
        { $inc: { assignedCount: schedules.length } },
        { session, timestamps: false },
      );
      if (!reserved.modifiedCount)
        throw new Error('Person 10 payment-choice group has insufficient seats');
    }
    for (const schedule of schedules) {
      schedule.items = [
        { course: mandatory._id, slots: [first._id] },
        { course: unrelated._id, slots: [second._id] },
      ];
    }
    return;
  }
  throw new Error('Person 10 needs clash-free CPS 402 and RPW 401 groups with available seats');
}

export const person10FinancialScenariosSeeder = {
  name: 'Person 10 extra-hours financial fixtures',
  async run(context) {
    const { term, users, password } = context;
    const advisor = users.advisors.find((entry) => entry.email === 'advisor1.demo@guc.edu.eg');
    if (!term?.isCurrent || !advisor || !users.coordinator)
      throw new Error(
        'Person 10 requires the current term, Mona Hassan and the seeded Coordinator',
      );
    const catalog = await Course.find({ majors: 'CS' }).lean();
    const courses = new Map(catalog.map((course) => [course.code, course]));
    const required = ['CPS 402', 'RPW 401', 'PHYSP 301', 'SM 101'].map((code) => courses.get(code));
    const published = await CourseOffering.find({
      term: term._id,
      isPublished: true,
      eligibleGroups: { $elemMatch: { major: 'CS', semester: { $lte: 5 } } },
    })
      .select('course')
      .lean();
    const offered = new Set(published.map((offering) => String(offering.course)));
    if (
      required.some(
        (course) =>
          !course ||
          !course.offeringSeasons.includes(term.season) ||
          !offered.has(String(course._id)),
      )
    )
      throw new Error(
        'Person 10 requires the published CS offerings for CPS 402, RPW 401, PHYSP 301 and SM 101',
      );
    const passwordHash = await bcrypt.hash(password, 10);
    const { batch, workflows } = makeBatch({
      term,
      advisor,
      coordinator: users.coordinator,
      courses,
      passwordHash,
    });
    const accounts = batch.get(User);
    return mongoose.connection.transaction(async (session) => {
      const existing = await User.find({
        $or: [
          { _id: { $in: accounts.map((account) => account._id) } },
          { email: { $in: accounts.map((account) => account.email) } },
          {
            'studentProfile.studentId': {
              $in: accounts.map((account) => account.studentProfile.studentId),
            },
          },
        ],
      })
        .select('email studentProfile.studentId')
        .session(session)
        .lean();
      if (existing.length) {
        if (
          existing.length !== accounts.length ||
          existing.some(
            (row) =>
              !accounts.some(
                (account) =>
                  String(account._id) === String(row._id) &&
                  account.email === row.email &&
                  account.studentProfile.studentId === row.studentProfile.studentId,
              ),
          )
        )
          throw new Error('Person 10 account identity conflict; no fixtures inserted');
        for (const [Model, rows] of batch) {
          if (
            (await Model.countDocuments({ _id: { $in: rows.map((row) => row._id) } }).session(
              session,
            )) !== rows.length
          )
            throw new Error('Incomplete Person 10 fixture batch; no records changed');
        }
        return `${accounts.length} existing students; no records changed`;
      }
      const paymentChoice = new Set(
        workflows.filter(({ to }) => to === 'AWAITING_PAYMENT_CHOICE').map(({ id }) => String(id)),
      );
      await reservePaymentChoiceGroups(
        batch.get(StudentSchedule).filter(({ student }) => paymentChoice.has(String(student))),
        courses,
        term,
        session,
      );
      for (const [Model, rows] of batch) {
        const references = rows.flatMap((row) => (row.reference ? [row.reference] : []));
        const match = [{ _id: { $in: rows.map((row) => row._id) } }];
        if (references.length) match.push({ reference: { $in: references } });
        if (await Model.exists({ $or: match }).session(session))
          throw new Error('Person 10 fixture conflict in ' + Model.modelName);
        await Model.insertMany(rows, { session });
      }
      for (const { id, ...workflow } of workflows) {
        if (!(await moveAdvisingWorkflow(id, { from: ['NOT_STARTED'], ...workflow }, session)))
          throw new Error('Person 10 fixture workflow could not be initialized');
      }
      return `${accounts.length} students with independent payment, deferral, history and reversal fixtures`;
    });
  },
};
