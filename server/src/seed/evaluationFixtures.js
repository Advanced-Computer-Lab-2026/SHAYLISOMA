import { createHash } from 'node:crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import {
  AcademicTerm,
  Course,
  CourseOffering,
  CourseResult,
  MandatoryRemovalRequest,
  Payment,
  WalletTransaction,
  GraduationPlan,
  ScheduleActivity,
  ScheduleTemplate,
  Slot,
  StudentSchedule,
  User,
} from '../models/index.js';
import { SwapRequest } from '../models/SwapRequest.js';
import { SlotChangeRequest } from '../models/SlotChangeRequest.js';
import { ExtraHoursRequest } from '../models/ExtraHoursRequest.js';
import { validateScheduleSlots } from '../services/scheduleValidation.js';
import { buildCourseTimeline } from './data/courseTimelines.js';

const marker = 'Sprint 2 evaluation fixture';
const objectId = (key) =>
  new mongoose.Types.ObjectId(
    createHash('sha256')
      .update('sprint2-evaluation-v1:' + key)
      .digest('hex')
      .slice(0, 24),
  );
const email = (key) => 'sprint2.' + key + '.demo@student.guc.edu.eg';
const cases = [
  ['incomplete', 'Incomplete Draft'],
  ['complete', 'Complete Draft'],
  ['full', 'Full Slot Occupant'],
  ['removal-pending', 'Mandatory Removal Pending'],
  ['removal-approved', 'Mandatory Removal Approved'],
  ['removal-rejected', 'Mandatory Removal Rejected'],
  ['slot-approved', 'Slot Change Approved'],
  ['slot-rejected', 'Slot Change Rejected'],
  ['nonmatch', 'Nonmatching Swap Student'],
  ['reversal-pending', 'Financial Reversal Pending'],
  ['reversal-completed', 'Financial Reversal Completed'],
  ['reversal-declined', 'Financial Reversal Declined'],
];
const retired = new Set(['full', 'slot-rejected', 'nonmatch']);
const names = {
  incomplete: 'Salma Ahmed (Incomplete Schedule)',
  complete: 'Mariam Khaled (Complete Schedule, Timetable Clash)',
  'removal-pending': 'Nour Hassan (Mandatory Removal Pending)',
  'removal-approved': 'Hana Mahmoud (Mandatory Removal Approved)',
  'removal-rejected': 'Yara Mostafa (Mandatory Removal Rejected)',
  'slot-approved': 'Farah Adel (Approved Slot Change)',
  'reversal-pending': 'Omar Khaled (Wallet Reversal Pending)',
  'reversal-completed': 'Mariam Nader (Wallet Reversal Completed)',
  'reversal-declined': 'Ahmed Samir (Wallet Reversal Declined)',
};
const dayMs = 86400000;

export function makeBatch(
  term,
  past,
  advisor,
  otherAdvisor,
  coordinator,
  passwordHash,
  { legacy = false } = {},
) {
  const rows = new Map();
  function add(Model, key, fields) {
    const doc = { _id: objectId(key), ...fields };
    if (!rows.has(Model)) rows.set(Model, []);
    rows.get(Model).push(doc);
    return doc;
  }
  if (!past._id) past = add(AcademicTerm, 'previous-term', past);
  const course = add(Course, 'course', {
    code: 'EVAL 951',
    name: marker + ' — Timetable Lab',
    creditHours: 3,
    lectureHours: 2,
    tutorialHours: 2,
    type: 'ELECTIVE',
    majors: ['CS'],
    recommendedSemester: 5,
    offeringSeasons: [term.season, past.season],
  });
  const blocker = add(Course, 'blocker', {
    code: 'EVAL 952',
    name: marker + ' — Timetable Seminar',
    creditHours: 3,
    lectureHours: 2,
    type: 'ELECTIVE',
    majors: ['CS'],
    recommendedSemester: 5,
    offeringSeasons: [term.season],
  });
  const offering = (key, subject, semester) => {
    const eligibleGroups = [{ major: subject.majors[0], semester: 5 }];
    return add(CourseOffering, key, {
      course: subject._id,
      term: semester._id,
      instructors: [marker],
      eligibleGroups,
      isPublished: true,
      assessments: buildCourseTimeline(subject, semester, eligibleGroups),
    });
  };
  const current = offering('current', course, term);
  const historicalCourse = add(Course, 'previous-only-course', {
    code: 'EVAL 953',
    name: marker + ' — Historical Offering',
    creditHours: 3,
    lectureHours: 2,
    tutorialHours: 2,
    type: 'ELECTIVE',
    majors: ['CS'],
    recommendedSemester: 5,
    offeringSeasons: [past.season, term.season],
  });
  const older = offering('past', historicalCourse, past);
  const differentCourse = legacy
    ? add(Course, 'different-cohort-course', {
        code: 'EVAL 954',
        name: marker + ' — Nonmatching Cohort',
        creditHours: 3,
        lectureHours: 2,
        type: 'ELECTIVE',
        majors: ['DMET'],
        recommendedSemester: 5,
        offeringSeasons: [term.season],
      })
    : null;
  const differentOffering = legacy
    ? offering('different-cohort-offering', differentCourse, term)
    : null;
  const seminar = offering('seminar', blocker, term);
  const slot = (key, offer, type, groupNumber, startTime, endTime, capacity, assignedCount = 0) =>
    add(Slot, key, {
      offering: offer._id,
      term: offer.term,
      course: offer.course,
      type,
      groupNumber,
      capacity,
      assignedCount,
      meetings: [{ day: 'MON', startTime, endTime, room: 'EVAL-' + key.toUpperCase() }],
    });
  slot('past-lecture', older, 'LECTURE', 91, '08:15', '09:45', 12);
  slot('past-tutorial', older, 'TUTORIAL', 91, '10:00', '11:30', 12);
  const lecture = slot('lecture', current, 'LECTURE', 91, '08:15', '09:45', 20, legacy ? 4 : 2);
  const regular = slot('regular', current, 'TUTORIAL', 91, '10:00', '11:30', 12, legacy ? 2 : 1);
  const alternate = slot(
    'alternate',
    current,
    'TUTORIAL',
    92,
    '13:45',
    '15:15',
    12,
    legacy ? 1 : 0,
  );
  const full = slot('full', current, 'TUTORIAL', 93, '15:45', '17:15', 1, 1);
  slot('conflict', current, 'TUTORIAL', 94, '11:45', '13:15', 12);
  const differentSlot = legacy
    ? slot('different-cohort-lecture', differentOffering, 'LECTURE', 951, '08:15', '09:45', 20, 1)
    : null;
  const differentTemplate = legacy
    ? add(ScheduleTemplate, 'different-cohort-template', {
        term: term._id,
        major: 'DMET',
        semester: 5,
        groupNumber: 951,
        tutorialNumber: 1,
        slots: [differentSlot._id],
        isPublished: true,
      })
    : null;
  const fixed = slot('fixed', seminar, 'LECTURE', 91, '11:45', '13:15', 12, 1);
  const populated = (group) => ({
    ...group,
    course: group.course.equals(course._id) ? course : blocker,
    offering: group.offering.equals(current._id) ? current : seminar,
  });
  validateScheduleSlots([lecture, regular, fixed].map(populated), {
    term: term._id,
    complete: true,
  });
  const at = (offset) => new Date(Date.now() - offset * dayMs);
  const users = new Map();
  for (const [index, [key, label]] of cases.entries()) {
    if (!legacy && retired.has(key)) continue;
    const nonmatch = key === 'nonmatch';
    const assigned = index % 2 ? otherAdvisor : advisor;
    const user = add(User, 'user:' + key, {
      role: 'STUDENT',
      fullName: legacy ? 'Evaluation ' + label : names[key],
      email: email(key),
      passwordHash,
      isActive: true,
      studentProfile: {
        studentId: '99-' + (95001 + index),
        studentType: nonmatch ? 'NORMAL' : 'ADVISING',
        major: nonmatch ? 'DMET' : 'CS',
        currentSemester: 5,
        gpa: 2.5,
        ...(nonmatch
          ? {}
          : { assignedAdvisor: assigned._id, advisingReason: 'MORE_THAN_TWO_FAILED' }),
        workflowStatus: key.startsWith('slot-')
          ? 'READY_FOR_STUDENT_REVIEW'
          : nonmatch
            ? 'SCHEDULE_ASSIGNED'
            : 'DRAFT',
      },
    });
    users.set(key, user);
    if (nonmatch) {
      add(StudentSchedule, 'schedule:' + key, {
        student: user._id,
        term: term._id,
        source: 'TEMPLATE',
        template: differentTemplate._id,
        items: [{ course: differentCourse._id, slots: [differentSlot._id] }],
      });
      continue;
    }
    const mandatory = key.startsWith('removal-');
    if (mandatory) {
      add(CourseResult, 'failure:' + key, {
        student: user._id,
        course: course._id,
        academicYear: past.academicYear,
        period: past.season,
        status: 'FAILED',
        grade: 'F',
        creditHours: course.creditHours,
      });
    }
    const selected =
      {
        incomplete: [],
        complete: [lecture, regular],
        full: [lecture, full],
        'slot-approved': [lecture, legacy ? alternate : full],
        'slot-rejected': [lecture, regular],
      }[key] ?? [];
    const schedule = add(StudentSchedule, 'schedule:' + key, {
      student: user._id,
      term: term._id,
      source: 'ADVISING',
      items: [
        { course: course._id, slots: selected.map((group) => group._id) },
        ...(key === 'complete' ? [{ course: blocker._id, slots: [fixed._id] }] : []),
      ],
    });
    if (key === 'removal-approved') schedule.items = [];
    if (mandatory) {
      const status = key.split('-')[1].toUpperCase();
      add(MandatoryRemovalRequest, 'removal:' + key, {
        student: user._id,
        course: course._id,
        advisor: assigned._id,
        reason: marker,
        status,
        submittedAt: at(7 - index),
        ...(status === 'PENDING'
          ? {}
          : { decidedAt: at(1), decidedBy: coordinator._id, responseNote: marker, version: 2 }),
      });
    }
    if (key.startsWith('slot-')) {
      add(SlotChangeRequest, 'slot:' + key, {
        student: user._id,
        term: term._id,
        schedule: schedule._id,
        originalSlot: regular._id,
        preferenceNote: marker,
        status: key.split('-')[1].toUpperCase(),
        responseNote: marker,
        respondedBy: assigned._id,
        createdAt: at(9 - index),
        ...(key === 'slot-approved' ? { replacementSlot: (legacy ? alternate : full)._id } : {}),
      });
      if (!legacy) {
        schedule.version = 5;
        add(SlotChangeRequest, 'slot:slot-rejected', {
          student: user._id,
          term: term._id,
          schedule: schedule._id,
          originalSlot: regular._id,
          preferenceNote: marker,
          status: 'REJECTED',
          responseNote: marker,
          respondedBy: assigned._id,
          createdAt: at(10),
          updatedAt: at(9),
        });
      }
    }
  }
  for (const [index, key] of ['slot-approved', 'slot-rejected'].entries()) {
    const student = users.get(legacy ? key : 'slot-approved');
    const staff = index ? otherAdvisor : advisor;
    for (const [version, action] of [
      [1, 'processed'],
      [2, 'reopened'],
    ]) {
      add(ScheduleActivity, 'activity:' + key + ':' + action, {
        student: student._id,
        studentId: student.studentProfile.studentId,
        staff: staff._id,
        staffFullName: staff.fullName,
        staffEmail: staff.email,
        staffRole: staff.role,
        scheduleVersion: legacy ? version : index ? version : version + 2,
        action,
        occurredAt: at(8 - index * 2 - version),
        ...(action === 'reopened' ? { reason: marker } : {}),
      });
    }
  }
  for (const [key, status] of [
    ['reversal-pending', 'PENDING'],
    ['reversal-completed', 'COMPLETED'],
    ['reversal-declined', 'DECLINED'],
  ]) {
    const student = users.get(key);
    const assigned = student.studentProfile.assignedAdvisor;
    const completed = status === 'COMPLETED';
    student.studentProfile.walletBalance = completed ? 1600 : 0;
    const schedule = rows.get(StudentSchedule).find((item) => item.student.equals(student._id));
    schedule.version = completed ? 3 : 2;
    schedule.items = completed ? [] : [{ course: course._id, slots: [] }];
    const amount = 1600;
    const requestId = objectId('extra:' + key);
    const paymentId = objectId('payment:' + key);
    const settledAt = at(5);
    const decision = {
      decision: 'APPROVED',
      coordinator: coordinator._id,
      decidedAt: at(6),
      settlementOption: 'PAY_NOW',
      settlementStatus: completed ? 'REFUNDED' : 'PAID',
    };
    add(ExtraHoursRequest, 'extra:' + key, {
      student: student._id,
      advisor: assigned,
      term: term._id,
      schedule: schedule._id,
      scheduleVersion: 1,
      isGraduatingWithinOneYear: false,
      requestedHours: 2,
      totalCost: amount,
      eligibility: {
        standardAllowance: 30,
        maximumTotalHours: 33,
        scheduledHours: 0,
        proposedHours: 3,
        isOnProbation: false,
        hasBachelorProject: false,
        checkedAt: at(7),
      },
      courses: [
        {
          course: course._id,
          code: course.code,
          name: course.name,
          creditHours: 3,
          requestedHours: 2,
          isRepeated: false,
          pricePerHour: 800,
          subtotal: amount,
        },
      ],
      ...decision,
      createdAt: at(7),
      reversalRequest: {
        _id: objectId('reversal:' + key),
        resource: 'payments',
        record: paymentId,
        advisor: assigned,
        reason: marker,
        status,
        submittedAt: at(4),
        ...(status === 'PENDING'
          ? {}
          : { resolvedBy: coordinator._id, resolvedAt: at(3), resolutionReason: marker }),
      },
      history: [
        {
          action: 'COORDINATOR_DECISION',
          actor: coordinator._id,
          occurredAt: at(6),
          decision: 'APPROVED',
          settlementStatus: 'AWAITING_PAYMENT_CHOICE',
          responseNote: marker,
        },
        ...(completed
          ? [
              {
                action: 'REFUNDED',
                actor: coordinator._id,
                occurredAt: at(3),
                decision: 'APPROVED',
                settlementStatus: 'REFUNDED',
                responseNote: marker,
              },
            ]
          : []),
      ],
    });
    const ledger = (name, type, balanceAfter, date) =>
      add(WalletTransaction, name + ':' + key, {
        student: student._id,
        type,
        amount,
        balanceAfter,
        reason: marker,
        relatedModel: 'Payment',
        relatedId: paymentId,
        createdAt: date,
      });
    ledger('opening', 'CREDIT', amount, at(8));
    const debit = ledger('payment-debit', 'DEBIT', 0, settledAt);
    const refund = completed ? ledger('refund-credit', 'CREDIT', amount, at(3)) : null;
    add(Payment, 'payment:' + key, {
      student: student._id,
      request: requestId,
      term: term._id,
      schedule: schedule._id,
      scheduleVersion: 1,
      originalWorkflow: 'DRAFT',
      amount,
      method: 'WALLET',
      reference: 'S2-EVAL-' + key.toUpperCase(),
      status: completed ? 'REFUNDED' : 'PAID',
      active: !completed,
      inFlight: false,
      returnUrl: 'http://localhost:5173/approved-extra-hours/' + requestId,
      paidAt: settledAt,
      activatedAt: settledAt,
      activatedHours: 2,
      addedCourses: [course._id],
      createdAt: settledAt,
      events: [
        { type: 'PAID', at: settledAt, walletTransaction: debit._id },
        { type: 'ACTIVATED', at: settledAt },
        ...(refund
          ? [
              {
                type: 'REFUNDED',
                at: at(3),
                actor: coordinator._id,
                reason: marker,
                walletTransaction: refund._id,
              },
            ]
          : []),
      ],
    });
  }
  return rows;
}

// layout 'original' builds the 12-student layout (with the full-slot occupant, the separate
// rejected slot change and the non-matching DMET cohort) on a fresh database.
export async function installEvaluationFixtures({
  password,
  dryRun = false,
  layout = 'original',
} = {}) {
  async function setup(session) {
    const terms = await AcademicTerm.find({ isCurrent: true }).session(session).lean();
    const term = terms[0];
    if (terms.length !== 1)
      return { status: 'BLOCKED', reason: 'Exactly one current term is required.' };
    const staff = await User.find({
      isActive: true,
      email: {
        $in: [
          'advisor1.demo@guc.edu.eg',
          'advisor2.demo@guc.edu.eg',
          'coordinator.demo@guc.edu.eg',
        ],
      },
    })
      .session(session)
      .lean();
    const byEmail = new Map(staff.map((user) => [user.email, user]));
    const advisor = byEmail.get('advisor1.demo@guc.edu.eg');
    const otherAdvisor = byEmail.get('advisor2.demo@guc.edu.eg');
    const coordinator = byEmail.get('coordinator.demo@guc.edu.eg');
    if (
      !advisor?.advisorProfile?.isInAdvisingSystem ||
      !otherAdvisor?.advisorProfile?.isInAdvisingSystem ||
      coordinator?.role !== 'COORDINATOR'
    )
      return { status: 'BLOCKED', reason: 'Active demo staff are required.' };

    const year = Number(term.academicYear.slice(0, 4));
    const past = await AcademicTerm.findOne({ endDate: { $lt: term.startDate } })
      .sort({ endDate: -1 })
      .session(session)
      .lean();
    const relative = (days) => new Date(+term.startDate - days * dayMs);
    const fallback = {
      season: 'WINTER',
      academicYear: year - 1 + '/' + year,
      startDate: relative(365),
      teachingStartDate: relative(365),
      endDate: relative(224),
      teachingEndDate: relative(239),
      advisingDeadline: relative(360),
      swapDeadline: relative(353),
      isCurrent: false,
    };
    const legacy =
      layout === 'original' ||
      Boolean(
        (await User.exists({
          _id: { $in: [...retired].map((key) => objectId('user:' + key)) },
        }).session(session)) ||
        (await Course.exists({ _id: objectId('different-cohort-course') }).session(session)),
      );
    const rows = makeBatch(
      term,
      past ?? fallback,
      advisor,
      otherAdvisor,
      coordinator,
      await bcrypt.hash(password, 10),
      { legacy },
    );
    // Detect ownership by deterministic IDs, then verify identities and stable parents.
    const existing = await User.collection
      .find(
        {
          $or: [
            { _id: { $in: rows.get(User).map((row) => row._id) } },
            {
              email: {
                $in: rows
                  .get(User)
                  .map((row) => new RegExp('^' + row.email.replaceAll('.', '[.]') + '$', 'i')),
              },
            },
            {
              'studentProfile.studentId': {
                $in: rows.get(User).map((row) => row.studentProfile.studentId),
              },
            },
          ],
        },
        { session, projection: { email: 1, role: 1, 'studentProfile.studentId': 1 } },
      )
      .toArray();
    if (
      existing.some(
        (student) =>
          !rows
            .get(User)
            .some(
              (candidate) =>
                candidate._id.equals(student._id) &&
                candidate.email === student.email &&
                candidate.studentProfile.studentId === student.studentProfile?.studentId &&
                student.role === 'STUDENT',
            ),
      )
    ) {
      return { status: 'BLOCKED', reason: 'Evaluation student ID or email collision.' };
    }
    // Newly created previous term becomes our existing immutable dependency on retry.
    const existingRows = [];
    for (const [Model, documents] of rows) {
      const count = await Model.countDocuments({
        _id: { $in: documents.map((row) => row._id) },
      }).session(session);
      existingRows.push([count, documents.length]);
    }
    if (existingRows.every(([count, total]) => count === total)) {
      const expectedOfferings = rows.get(CourseOffering);
      const matchingOfferings = await CourseOffering.countDocuments({
        $or: expectedOfferings.map(({ _id, term, course }) => ({ _id, term, course })),
      }).session(session);
      if (matchingOfferings !== expectedOfferings.length)
        return { status: 'BLOCKED', reason: 'Evaluation offering dependencies changed.' };
      return { status: 'READY', inserted: 0, layout: legacy ? 'original' : 'optimized' };
    }
    if (existingRows.some(([count]) => count > 0))
      return {
        status: 'BLOCKED',
        reason: 'Partial evaluation batch or term changed. Existing data preserved.',
      };
    if (
      (await Course.exists({
        code: { $in: ['EVAL 951', 'EVAL 952', 'EVAL 953', 'EVAL 954'] },
      }).session(session)) ||
      (await ScheduleTemplate.exists({
        term: term._id,
        major: 'DMET',
        semester: 5,
        groupNumber: 951,
        tutorialNumber: 1,
      }).session(session)) ||
      (!past &&
        (await AcademicTerm.exists({
          season: fallback.season,
          academicYear: fallback.academicYear,
        }).session(session)))
    ) {
      return {
        status: 'BLOCKED',
        reason: 'Evaluation course or historical term key already exists.',
      };
    }
    for (const [Model, documents] of rows) {
      for (const doc of documents) await new Model(doc).validate();
    }
    const total = [...rows.values()].reduce((count, batch) => count + batch.length, 0);
    if (dryRun) return { status: 'MISSING', plannedInserts: total };
    for (const [Model, documents] of rows) await Model.insertMany(documents, { session });
    return { status: 'READY', inserted: total, layout: legacy ? 'original' : 'optimized' };
  }
  return dryRun ? setup(null) : mongoose.connection.transaction(setup);
}

async function dbExitRequestsReady() {
  return (
    (await mongoose.connection.db.collection('exitexamrequests').distinct('status')).length >= 3
  );
}

async function hasNonmatchingSwapFixture(term) {
  if (!term) return false;
  const identities = await User.find({
    role: 'STUDENT',
    isActive: true,
    'studentProfile.studentType': 'NORMAL',
    email: {
      $in: ['nourhan.khaled.demo@student.guc.edu.eg', 'schedule.student1.demo@student.guc.edu.eg'],
    },
  })
    .select('_id')
    .lean();
  const schedules = await StudentSchedule.find({
    term: term._id,
    source: 'TEMPLATE',
    student: { $in: identities.map((user) => user._id) },
    template: { $ne: null },
  })
    .select('items')
    .lean();
  if (schedules.length !== 2 || schedules.some((schedule) => !schedule.items.length)) return false;
  const [a, b] = schedules.map((schedule) =>
    [...new Set(schedule.items.map((item) => String(item.course)))].sort(),
  );
  return a.join(',') !== b.join(',');
}

export async function evaluationReadiness() {
  const term = await AcademicTerm.findOne({ isCurrent: true }).lean();
  const present = async (list) =>
    (await User.countDocuments({ email: { $in: list }, isActive: true })) === list.length;
  const seedFamily = (group, first, length) =>
    Array.from(
      { length },
      (_, i) => 'p' + group + '.fixture.' + (first + i) + '@student.guc.edu.eg',
    );
  const matrix = [
    [
      1,
      await present([
        'admin.demo@guc.edu.eg',
        'coordinator.demo@guc.edu.eg',
        'advisor1.demo@guc.edu.eg',
        'advisor2.demo@guc.edu.eg',
        'normal.student.demo@student.guc.edu.eg',
        'advising.student.demo@student.guc.edu.eg',
      ]),
      'Stakeholder accounts',
    ],
    [
      2,
      (await Slot.exists({ _id: objectId('full') })) &&
        (await Slot.exists({ _id: objectId('past-lecture') })),
      'Historical offering and fixture-owned capacity and clash cases',
    ],
    [
      3,
      Boolean(term?.swapDeadline > new Date()) &&
        (
          await SwapRequest.distinct('status', {
            term: term?._id,
            status: { $in: ['OPEN', 'COMPLETED', 'WITHDRAWN'] },
          })
        ).length === 3 &&
        ((await hasNonmatchingSwapFixture(term)) ||
          Boolean(await User.exists({ _id: objectId('user:nonmatch') }))),
      'Open, completed and withdrawn swaps with a nonparticipating student; requires an active swap window',
    ],
    [
      4,
      await present([
        'yassin.nassar.demo@student.guc.edu.eg',
        'lavie.mohamed.demo@student.guc.edu.eg',
        'ibrahim.ramy.demo@student.guc.edu.eg',
        'reem.sami.demo@student.guc.edu.eg',
        'p5.fixture.9206@student.guc.edu.eg',
      ]),
      'Academic eligibility fixture accounts',
    ],
    [
      5,
      (await StudentSchedule.exists({ _id: objectId('schedule:complete') })) &&
        (await StudentSchedule.exists({ _id: objectId('schedule:incomplete') })),
      'Saved fixture draft examples',
    ],
    [
      6,
      (await MandatoryRemovalRequest.distinct('status')).length >= 3 &&
        (await SlotChangeRequest.distinct('status', { term: term?._id })).length >= 4 &&
        (await ExtraHoursRequest.distinct('reversalRequest.status', { term: term?._id })).length >=
          3 &&
        Boolean(await dbExitRequestsReady()),
      'Mandatory-removal, slot-change, exit-exam and financial-reversal requests and decisions',
    ],
    [
      7,
      await present(seedFamily(10, 94001, 17)),
      'Person 10 financial accounts; verify installment dates before demonstration',
    ],
    [
      8,
      (await present(seedFamily(5, 9201, 9))) &&
        (
          await GraduationPlan.distinct('status', {
            status: { $in: ['DRAFT', 'SUBMITTED', 'ACCEPTED'] },
          })
        ).length === 3,
      'Person 5 accounts with draft, submitted and accepted plans',
    ],
    [
      9,
      (await ScheduleActivity.countDocuments({
        _id: {
          $in: [
            objectId('activity:slot-approved:processed'),
            objectId('activity:slot-rejected:reopened'),
          ],
        },
      })) === 2,
      'Dated schedule history',
    ],
    [10, false, 'Live SMTP, Stripe and OAuth are deliberately separate'],
  ];
  return matrix.map(([item, ready, detail]) => ({
    item,
    status: ready ? 'READY' : [3, 10].includes(item) ? 'BLOCKED' : 'MISSING',
    detail:
      item === 3 && term?.swapDeadline <= new Date() ? 'Current swap deadline has passed.' : detail,
  }));
}
