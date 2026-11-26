import { randomBytes } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import {
  AcademicTerm,
  DeferredCharge,
  Payment,
  StudentSchedule,
  UniversityInstallment,
  User,
  WalletTransaction,
} from '../models/index.js';
import { ExtraHoursRequest } from '../models/ExtraHoursRequest.js';
import { createExtraHoursRequest, getExtraHoursOptions } from '../services/extraHours.service.js';
import {
  decideExtraHoursRequest,
  selectSettlementOption,
} from '../services/extraHoursReview.service.js';
import { moveAdvisingWorkflow } from '../services/workflow.service.js';
import { settlementContext } from '../services/paymentEligibility.service.js';
import { activateSettlement } from '../services/settlementActivation.service.js';
import { deferredChargeService } from '../services/deferredCharge.service.js';
import { reverseFinancialRecord } from '../services/financialReversal.service.js';
import {
  listFinancialRecords,
  listMyFinancialHistory,
} from '../services/financialRecord.service.js';

const database = 'shaylisoma_yara';
const credentialsPath = new URL('../../../.env.reqtest-financial.json', import.meta.url);
const postmanPath = new URL('../../../.env.reqtest-financial.postman.json', import.meta.url);
const baseUrl = 'http://localhost:5000/api';
const scenarios = [
  ['wallet-ready', 'PAY_NOW', null, 10000],
  ['defer-ready', 'NEXT_INSTALLMENT', null, 10000],
  ['wallet-low', 'PAY_NOW', null, 1],
  ['stripe-ready', 'PAY_NOW', null, 10000],
  ['defer-missing', 'NEXT_INSTALLMENT', null, 10000],
  ['wallet-receipt', 'PAY_NOW', 'wallet', 10000],
  ['stripe-receipt', 'PAY_NOW', 'stripe', 10000],
  ['defer-receipt', 'NEXT_INSTALLMENT', 'deferred', 10000],
  ['history', 'PAY_NOW', 'wallet', 10000],
  ['empty', null, null, 10000],
  ['refund-wallet', 'PAY_NOW', 'wallet', 10000],
  ['refund-stripe', 'PAY_NOW', 'stripe', 10000],
  ['cancel-defer', 'NEXT_INSTALLMENT', 'deferred', 10000],
  ['refund-processed', 'PAY_NOW', 'wallet', 10000],
  ['refund-edited', 'PAY_NOW', 'wallet', 10000],
  ['failed-history', 'PAY_NOW', null, 10000],
  ['cancelled-history', 'PAY_NOW', null, 10000],
  ['stripe-cancel-live', 'PAY_NOW', null, 10000],
  ['stripe-fail-live', 'PAY_NOW', null, 10000],
  ['stripe-pending-live', 'PAY_NOW', null, 10000],
  ['choice-retest', 'PAY_NOW', null, 10000],
];
const counts = {};
function count(model, created) {
  const totals = (counts[model] ??= { created: 0, reused: 0 });
  totals[created ? 'created' : 'reused'] += 1;
}
function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function localCredentials() {
  try {
    return JSON.parse(await readFile(credentialsPath, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    const result = { database, password: randomBytes(18).toString('base64url') };
    await writeFile(credentialsPath, JSON.stringify(result, null, 2), { flag: 'wx', mode: 0o600 });
    return result;
  }
}

async function account(key, fullName, role, profile = {}) {
  const domain = role === 'STUDENT' ? 'student.guc.edu.eg' : 'guc.edu.eg';
  const email = 'reqtest.financial.' + key + '@' + domain;
  let user = await User.findOne({ email }).select('+passwordHash');
  const created = !user;
  if (created) {
    user = new User({ email, fullName, role, ...profile });
    await user.setPassword(credentials.password);
    await user.save();
  }
  assert(
    user.role === role &&
      user.fullName === fullName &&
      user.isActive &&
      (await user.comparePassword(credentials.password)),
    'Unexpected account collision: ' + key,
  );
  count(role, created);
  return user;
}

const fixtureRef = (key, suffix) => 'REQTEST-FIN-' + key.toUpperCase() + '-' + suffix;
const clock = (day) => new Date('2026-11-' + day);
const installKey = (key) => fixtureRef(key, 'INSTALLMENT');

async function openingCredit(student, balance) {
  const filter = { student: student._id, reason: 'REQTEST opening balance' };
  let credit = await WalletTransaction.findOne(filter);
  const created = !credit;
  if (created)
    credit = await WalletTransaction.db.transaction(async (session) => {
      const result = await User.updateOne(
        { _id: student._id, 'studentProfile.walletBalance': 0 },
        { $inc: { 'studentProfile.walletBalance': balance } },
        { session },
      );
      assert(result.modifiedCount === 1, 'Unexpected opening wallet balance');
      const [entry] = await WalletTransaction.create(
        [{ ...filter, type: 'CREDIT', amount: balance, balanceAfter: balance }],
        { session },
      );
      return entry;
    });
  count('openingWalletCredit', created);
  return credit;
}

async function installmentFor(student, key) {
  const filter = { student: student._id, reference: installKey(key) };
  let installment = await UniversityInstallment.findOne(filter);
  const created = !installment;
  if (created)
    installment = await UniversityInstallment.create({
      ...filter,
      dueAt: new Date(Date.now() + 30 * 86400000),
      isEligibleForDeferral: true,
    });
  count('installment', created);
  return installment;
}

async function requestFor(student, advisor, coordinator, term, schedule) {
  let request = await ExtraHoursRequest.findOne({
    student: student._id,
    advisor: advisor._id,
    term: term._id,
    schedule: schedule._id,
  });
  const created = !request;
  if (created) {
    const options = await getExtraHoursOptions(advisor, student.studentProfile.studentId);
    const course = options.courses.find((item) => item.creditHours > 0);
    assert(course, 'No eligible published course for ' + student.fullName);
    request = await createExtraHoursRequest(advisor, {
      studentId: student.studentProfile.studentId,
      isGraduatingWithinOneYear: true,
      courses: [{ course: String(course._id), requestedHours: Math.min(course.creditHours, 2) }],
    });
  }
  if (request.decision === 'PENDING') {
    await decideExtraHoursRequest(coordinator, request._id, {
      decision: 'APPROVED',
      responseNote: 'REQTEST synthetic financial scenario',
    });
    request = await ExtraHoursRequest.findById(request._id);
  }
  count('request', created);
  return request;
}

function paymentFields(c, key, method, status, at, balance) {
  const paid = status === 'PAID';
  return {
    student: c.student._id,
    request: c.request._id,
    term: c.term._id,
    schedule: c.schedule._id,
    scheduleVersion: c.schedule.version,
    originalWorkflow: 'DRAFT',
    amount: c.request.totalCost,
    method,
    reference: fixtureRef(key, balance),
    ...(paid &&
      method === 'STRIPE' && {
        stripePaymentIntentId: fixtureRef(key, 'SYNTHETIC-NON-GATEWAY'),
      }),
    status,
    active: paid,
    inFlight: false,
    returnUrl: 'http://localhost:5173/approved-extra-hours/' + c.request._id,
    createdAt: at,
    paidAt: paid ? at : null,
    activatedAt: paid ? at : null,
    activatedHours: paid ? c.request.requestedHours : 0,
    addedCourses: paid ? c.missingIds : [],
    events: [{ type: status, at }, ...(paid ? [{ type: 'ACTIVATED', at }] : [])],
  };
}

async function historicalSettlement(student, request, key, kind, installment) {
  const Model = kind === 'deferred' ? DeferredCharge : Payment;
  const reference = fixtureRef(key, 'SETTLED');
  let record = await Model.findOne({ student: student._id, reference });
  const created = !record;
  if (created)
    record = await Model.db.transaction(async (session) => {
      const deferred = kind === 'deferred';
      const option = deferred ? 'NEXT_INSTALLMENT' : 'PAY_NOW';
      const c = await settlementContext(student._id, request._id, session, option);
      const at = clock('24T10:00:00.000Z');
      let fields;
      if (deferred) {
        assert(
          installment?.isEligibleForDeferral && installment.dueAt > new Date(),
          'Invalid installment',
        );
        fields = {
          student: student._id,
          request: request._id,
          term: c.term._id,
          schedule: c.schedule._id,
          scheduleVersion: c.schedule.version,
          amount: request.totalCost,
          reference,
          installment: installment._id,
          installmentReference: installment.reference,
          installmentDueAt: installment.dueAt,
          confirmedAt: at,
          activatedAt: at,
          activatedHours: request.requestedHours,
          addedCourses: c.missingIds,
          createdAt: at,
          events: [
            { type: 'CONFIRMED', at },
            { type: 'ACTIVATED', at },
          ],
        };
      } else {
        fields = paymentFields(
          c,
          key,
          kind === 'wallet' ? 'WALLET' : 'STRIPE',
          'PAID',
          at,
          'SETTLED',
        );
      }
      const [result] = await Model.create([fields], { session });
      if (kind === 'wallet') {
        const owner = await User.findOneAndUpdate(
          {
            _id: student._id,
            'studentProfile.walletBalance': { $gte: request.totalCost },
          },
          { $inc: { 'studentProfile.walletBalance': -request.totalCost } },
          {
            returnDocument: 'after',
            session,
          },
        );
        assert(owner, 'Synthetic wallet settlement requires sufficient funds');
        await WalletTransaction.create(
          [
            {
              student: student._id,
              type: 'DEBIT',
              amount: request.totalCost,
              reason: 'REQTEST historical extra-hours wallet payment',
              relatedModel: 'Payment',
              relatedId: result._id,
              balanceAfter: owner.studentProfile.walletBalance,
            },
          ],
          { session },
        );
      }
      await activateSettlement(
        c,
        {
          option,
          status: deferred ? 'DEFERRED_TO_NEXT_INSTALLMENT' : 'PAID',
          completeWorkflow: deferred ? 'DEFERRED_TO_NEXT_INSTALLMENT' : 'READY_TO_PROCESS',
        },
        session,
      );
      return result;
    });
  if (kind === 'stripe' && !record.stripePaymentIntentId) {
    const syntheticReference = fixtureRef(key, 'SYNTHETIC-NON-GATEWAY');
    await Payment.updateOne(
      {
        _id: record._id,
        student: student._id,
        reference,
        method: 'STRIPE',
        stripePaymentIntentId: null,
      },
      { $set: { stripePaymentIntentId: syntheticReference } },
      { runValidators: true },
    );
  }
  count(kind === 'deferred' ? 'deferredCharge' : 'payment', created);
  return record;
}

async function historyAttempts(c, key, total) {
  const records = [];
  for (let index = 1; index <= total; index += 1) {
    const suffix = 'ATTEMPT-' + String(index).padStart(2, '0');
    const status =
      key === 'cancelled-history' || (key === 'history' && index % 2 === 0)
        ? 'CANCELLED'
        : 'FAILED';
    const at = clock(
      index === 1 ? '23T21:59:59.000Z' : index === 2 ? '23T22:00:00.000Z' : '24T22:00:00.000Z',
    );
    let record = await Payment.findOne({
      reference: fixtureRef(key, suffix),
      student: c.student._id,
    });
    const created = !record;
    if (created) record = await Payment.create(paymentFields(c, key, 'STRIPE', status, at, suffix));
    count('payment', created);
    records.push({ id: record._id, reference: record.reference, status });
  }
  return records;
}

async function setupStudent(scenario, index, term, advisor, coordinator) {
  const [key, option, settled, balance] = scenario;
  const studentId = '99-' + (91001 + index);
  const student = await account(
    key,
    key === 'history' ? '=REQTEST("CSV, history")' : 'REQTEST Financial ' + key,
    'STUDENT',
    {
      studentProfile: {
        studentId,
        studentType: 'ADVISING',
        major: 'CS',
        currentSemester: 8,
        gpa: 2,
        academicStanding: 'GOOD_STANDING',
        advisingReason: 'TRANSFER',
        assignedAdvisor: advisor._id,
      },
    },
  );
  const credit = await openingCredit(student, balance);
  const data = {
    email: student.email,
    studentId,
    ownerId: student._id,
    openingCreditId: credit._id,
  };
  if (!option) return data;

  let schedule = await StudentSchedule.findOne({ student: student._id, term: term._id });
  const createdSchedule = !schedule;
  if (createdSchedule)
    schedule = await StudentSchedule.create({
      student: student._id,
      term: term._id,
      source: 'ADVISING',
      items: [],
    });
  count('schedule', createdSchedule);
  if (student.studentProfile.workflowStatus === 'NOT_STARTED') {
    await moveAdvisingWorkflow(student._id, {
      from: ['NOT_STARTED'],
      to: 'DRAFT',
      blockingStep: 'Advisor draft',
    });
  }
  const installment =
    option === 'NEXT_INSTALLMENT' && key !== 'defer-missing'
      ? await installmentFor(student, key)
      : null;
  let request = await requestFor(student, advisor, coordinator, term, schedule);
  if (!request.settlementOption && (settled || !['wallet-ready', 'defer-ready', 'choice-retest'].includes(key))) {
    await selectSettlementOption(student, request._id, { settlementOption: option });
    request = await ExtraHoursRequest.findById(request._id);
  }
  const existingOption = request.settlementOption;
  const isAwaiting = request.settlementStatus === 'AWAITING_PAYMENT_CHOICE';
  const attempts = key === 'history' ? 24 : key.endsWith('-history') ? 1 : 0;
  if (attempts)
    data.attempts = await historyAttempts({ student, term, schedule, request }, key, attempts);
  if (settled) {
    const record = await historicalSettlement(student, request, key, settled, installment);
    data.recordId = record._id;
    data.reference = record.reference;
    data.status = record.status;
    data.addedCourses = record.addedCourses;
    if (key === 'refund-processed' || key === 'refund-edited') {
      await StudentSchedule.updateOne(
        { _id: schedule._id, version: record.scheduleVersion + 1 },
        {
          $inc: { version: 1 },
          ...(key === 'refund-processed' && { $set: { processedAt: new Date() } }),
        },
      );
    }
  } else if (isAwaiting && existingOption) {
    await settlementContext(student._id, request._id, null, existingOption);
    if (option === 'NEXT_INSTALLMENT' && installment)
      await deferredChargeService.preview(student, request._id);
  }
  const fresh = await User.findById(student._id);
  const latest = await ExtraHoursRequest.findById(request._id);
  const ledger = await WalletTransaction.find({ student: student._id }).select(
    '_id type amount balanceAfter',
  );
  return {
    ...data,
    requestId: request._id,
    decision: latest.decision,
    settlementStatus: latest.settlementStatus,
    selection: latest.settlementOption,
    scheduleId: schedule._id,
    courses: request.courses.map((line) => ({ id: line.course, code: line.code })),
    requestedHours: request.requestedHours,
    amount: request.totalCost,
    walletBalance: fresh.studentProfile.walletBalance,
    ledger,
    ...(installment && {
      installmentId: installment._id,
      installmentReference: installment.reference,
      dueAt: installment.dueAt,
    }),
  };
}

function variableMap(directory, staff, password) {
  const primary = directory['wallet-ready'];
  const defer = directory['defer-ready'];
  const history = directory.history;
  const wallet = directory['wallet-receipt'];
  const deferred = directory['defer-receipt'];
  return {
    baseUrl,
    studentEmail: primary.email,
    studentPassword: password,
    actorEmail: staff.coordinator.email,
    actorPassword: password,
    staffEmail: staff.coordinator.email,
    staffPassword: password,
    coordinatorEmail: staff.coordinator.email,
    adminEmail: staff.admin.email,
    advisorEmail: staff.advisor.email,
    coordinatorPassword: password,
    adminPassword: password,
    advisorPassword: password,
    requestId: primary.requestId,
    installmentId: defer.installmentId,
    paymentId: wallet.recordId,
    deferredChargeId: deferred.recordId,
    sourcePaymentId: directory['failed-history'].attempts[0].id,
    ownerId: history.ownerId,
    otherStudentId: directory.empty.ownerId,
    recordId: wallet.recordId,
    studentMongoId: history.ownerId,
    studentId: history.studentId,
    transactionReference: wallet.reference,
    deferredChargeReference: deferred.reference,
    partialSearch: 'reqtest-fin-history-',
    absentSearch: 'REQTEST-ABSENT',
    search: 'reqtest-fin-history-',
    status: 'FAILED',
    settlementOption: 'PAY_NOW',
    fromDate: '2026-11-24',
    toDate: '2026-11-24',
    expectedTotal: 25,
    page: 1,
    missingId: new mongoose.Types.ObjectId(),
    token: '',
    checkoutUrl: '',
    retryPaymentId: '',
    previewVersion: '',
    expectedAmount: defer.amount,
    expectedInstallmentReference: defer.installmentReference,
    expectedDueAt: defer.dueAt,
    walletBalanceBefore: defer.walletBalance,
    documentId: wallet.recordId,
    documentResource: 'payments',
    incompletePaymentId: directory['failed-history'].attempts[0].id,
  };
}

async function verify(directory, coordinator) {
  const search = 'reqtest-fin-history-';
  const query = { search, page: 1, limit: 20 };
  const first = await listFinancialRecords(coordinator, query);
  const second = await listFinancialRecords(coordinator, { ...query, page: 2 });
  const cairo = await listFinancialRecords(coordinator, {
    ...query,
    fromDate: '2026-11-24',
    toDate: '2026-11-24',
  });
  assert(
    first.meta.total === 25 && first.data.length === 20 && second.data.length === 5,
    'Unexpected history pagination',
  );
  assert(cairo.meta.total === 2, 'Unexpected Cairo boundary result');
  const owner = await User.findById(directory.history.ownerId);
  const mine = await listMyFinancialHistory(owner, { page: 1, limit: 20 });
  assert(
    mine.meta.total === 25 &&
      mine.data.every((row) => String(row.student._id) === String(owner._id)),
    'Unexpected student history',
  );
  const filters = {};
  for (const [key, criteria] of Object.entries({
    all: {},
    synthetic: { search: 'REQTEST-FIN-' },
    history: { search },
    historyDay: { search, fromDate: '2026-11-24', toDate: '2026-11-24' },
    pending: { search: 'REQTEST-FIN-', status: 'PENDING' },
    paid: { search: 'REQTEST-FIN-', status: 'PAID' },
    failed: { search: 'REQTEST-FIN-', status: 'FAILED' },
    cancelled: { search: 'REQTEST-FIN-', status: 'CANCELLED' },
    payNow: { search: 'REQTEST-FIN-', settlementOption: 'PAY_NOW' },
    deferred: { search: 'REQTEST-FIN-', settlementOption: 'NEXT_INSTALLMENT' },
  }))
    filters[key] = (
      await listFinancialRecords(coordinator, { page: 1, limit: 20, ...criteria })
    ).meta.total;
  return filters;
}

let credentials;
try {
  assert(
    process.argv.includes('--database=' + database),
    'Pass --database=' + database + ' to confirm the target',
  );
  assert(env.NODE_ENV !== 'production', 'Fixture setup requires a development/test environment');
  await mongoose.connect(env.MONGO_URI, {
    serverSelectionTimeoutMS: 8000,
    autoIndex: false,
    autoCreate: false,
  });
  assert(mongoose.connection.name === database, 'Connected database is not the approved target');
  const term = await AcademicTerm.findOne({ isCurrent: true });
  assert(
    term?.advisingDeadline > new Date(),
    'The current term must have an open advising deadline',
  );
  assert(typeof reverseFinancialRecord === 'function', 'REQ-102 service unavailable');
  credentials = await localCredentials();
  assert(
    credentials.database === database && credentials.password?.length >= 16,
    'Local credential file does not match the approved setup',
  );
  const advisor = await account('advisor', 'REQTEST Financial Advisor', 'ADVISOR', {
    advisorProfile: { isInAdvisingSystem: true, addedAt: new Date() },
  });
  const coordinator = await account('coordinator', 'REQTEST Financial Coordinator', 'COORDINATOR');
  const admin = await account('admin', 'REQTEST Financial Administrator', 'ADMIN');
  const staff = Object.fromEntries(
    Object.entries({ advisor, coordinator, admin }).map(([key, user]) => [
      key,
      { id: user._id, email: user.email },
    ]),
  );
  const directory = { ...credentials.directory };
  const blocked = [];
  const scope = process.argv
    .find((arg) => arg.startsWith('--only='))
    ?.slice(7)
    .split(',');
  const targets = scenarios.filter(([key]) => !scope || scope.includes(key));
  assert(targets.length && (!scope || scope.length === targets.length), 'Unknown fixture key');
  for (const [index, scenario] of scenarios.entries()) {
    if (!targets.includes(scenario)) continue;
    try {
      directory[scenario[0]] = await setupStudent(scenario, index, term, advisor, coordinator);
    } catch (error) {
      blocked.push({
        scenario: scenario[0],
        message: error.name === 'AppError' || error.status ? error.message : error.name,
      });
    }
  }
  const isComplete = !blocked.length && scenarios.every(([key]) => directory[key]);
  const filters = isComplete ? await verify(directory, coordinator) : {};
  await writeFile(
    credentialsPath,
    JSON.stringify({ ...credentials, staff, directory, blocked, counts, filters }, null, 2),
    { mode: 0o600 },
  );
  if (isComplete) {
    const values = Object.entries(variableMap(directory, staff, credentials.password)).map(
      ([key, value]) => ({
        key,
        value: String(value),
        enabled: true,
        type: key.toLowerCase().endsWith('password') || key === 'token' ? 'secret' : 'default',
      }),
    );
    await writeFile(
      postmanPath,
      JSON.stringify(
        {
          id: '004fc2c2-f657-415f-9f49-885a2677f3c1',
          name: 'SHAYLISOMA local financial fixtures',
          values,
          _postman_variable_scope: 'environment',
        },
        null,
        2,
      ),
      { mode: 0o600 },
    );
  }
  console.info(JSON.stringify({ database, counts, staff, directory, blocked, filters }, null, 2));
  if (blocked.length) process.exitCode = 1;
} catch (error) {
  console.error(error.name === 'Error' ? error.message : error.name);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
