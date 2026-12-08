import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import mongoose from 'mongoose';
import { User } from '../../models/User.js';
import { Notification } from '../../models/Notification.js';
import { PeerBridgeSession } from './models/PeerBridgeSession.js';

const TARGET_DB = 'peerbridge_audit_test_20261208';
const API = process.env.PEERBRIDGE_AUDIT_BASE_URL ?? 'http://127.0.0.1:5000/api';
const report = [];
const actors = {};
const fixtures = [];
let currentRequest = null;
let seededCompleted;
let selectedCourseId;

class AuditAssertion extends Error {
  constructor(request, actual, expected, fieldPath = 'response.status') {
    super(`${request}: expected ${expected}; received ${actual}`);
    this.request = request;
    this.actual = actual;
    this.expected = expected;
    this.fieldPath = fieldPath;
  }
}

class AuditAssertionGroup extends Error {
  constructor(failures) {
    super(`${failures.length} report assertions failed`);
    this.failures = failures;
  }
}

function safeDiagnostic(value) {
  let text = typeof value === 'string' ? value : jsonText(value) ?? String(value);
  if (process.env.MONGO_URI) text = text.replaceAll(process.env.MONGO_URI, '[REDACTED_URI]');
  if (process.env.SEED_PASSWORD) text = text.replaceAll(process.env.SEED_PASSWORD, '[REDACTED_SECRET]');
  if (process.env.JWT_SECRET) text = text.replaceAll(process.env.JWT_SECRET, '[REDACTED_SECRET]');
  return text
    .replace(/mongodb(?:\+srv)?:\/\/[^\s"'<>]+/gi, '[REDACTED_URI]')
    .replace(/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]*/g, '[REDACTED_TOKEN]')
    .replace(/Bearer\s+[^\s,;"']+/gi, 'Bearer [REDACTED_TOKEN]')
    .replace(/("?(?:password|token|authorization|cookie|jwt_secret|seed_password)"?\s*:\s*)"[^"]*"/gi, '$1"[REDACTED]"');
}

function assertionFieldPath(error) {
  const frame = String(error?.stack ?? '').split('\n').find((line) => line.includes('peerBridge.audit.test.js:'));
  const lineNumber = Number(frame?.match(/peerBridge\.audit\.test\.js:(\d+):\d+/)?.[1]);
  if (!lineNumber) return 'assertion';
  const sourceLine = readFileSync(new URL(import.meta.url), 'utf8').split(/\r?\n/)[lineNumber - 1] ?? '';
  return sourceLine.match(/assert\.(?:equal|strictEqual|deepEqual|notEqual|ok|match|doesNotMatch)\s*\(\s*([^,\n]+)/)?.[1]?.trim() ?? 'assertion';
}

async function collectReportCheck(failures, requestText, fieldPath, expected, check) {
  try {
    const expectedValue = typeof expected === 'function' ? await expected() : expected;
    const actual = await check();
    if (jsonText(actual) !== jsonText(expectedValue))
      failures.push({ request: requestText, fieldPath, actual: safeDiagnostic(actual), expected: safeDiagnostic(expectedValue) });
    return actual;
  } catch (error) {
    failures.push({
      request: safeDiagnostic(error.request ?? requestText),
      fieldPath: error.fieldPath ?? fieldPath,
      actual: safeDiagnostic(Object.hasOwn(error, 'actual') ? error.actual : error.message ?? error.name),
      expected: safeDiagnostic(Object.hasOwn(error, 'expected') ? error.expected : typeof expected === 'function' ? 'value resolved from fixture data' : expected),
    });
    return undefined;
  }
}

function jsonText(value) {
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

async function readResponse(response) {
  const text = await response.text();
  let body = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = text.slice(0, 1000);
    }
  }
  return { status: response.status, body };
}

async function request(actor, method, route, body) {
  currentRequest = `${method} ${route}`;
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (actor?.cookie) headers.Cookie = actor.cookie;
  const response = await fetch(`${API}${route}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  return readResponse(response);
}

function expectStatus(response, status, method, route, body) {
  if (response.status !== status) {
    const requestText = `${method} ${route}${body === undefined ? '' : ` body=${jsonText(body)}`}`;
    throw new AuditAssertion(requestText, `HTTP ${response.status} ${jsonText(response.body)}`, `HTTP ${status}`);
  }
  return response.body?.data;
}

function expectValue(actual, expected, requestDescription) {
  if (jsonText(actual) !== jsonText(expected))
    throw new AuditAssertion(requestDescription, jsonText(actual), jsonText(expected), requestDescription.split(' after ')[1] ?? 'response.data');
}

async function login(email) {
  const response = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ email, password: process.env.SEED_PASSWORD }),
    signal: AbortSignal.timeout(15000),
  });
  const result = await readResponse(response);
  const setCookie = response.headers.get('set-cookie') ?? '';
  const cookie = setCookie.split(';', 1)[0];
  if (response.status !== 200 || !cookie) {
    throw new AuditAssertion(
      `POST /auth/login as ${email}`,
      `HTTP ${result.status} ${jsonText(result.body)}`,
      'HTTP 200 and an auth cookie',
    );
  }
  return { email, cookie };
}

async function loginActors() {
  const accounts = {
    coordinator: 'coordinator.demo@guc.edu.eg',
    admin: 'admin.demo@guc.edu.eg',
    advisor: 'peerbridge.advisor.demo@guc.edu.eg',
    tutor1: 'peerbridge.tutor1.demo@student.guc.edu.eg',
    tutor2: 'peerbridge.tutor2.demo@student.guc.edu.eg',
    notEligible: 'peerbridge.noteligible1.demo@student.guc.edu.eg',
    advisee1: 'peerbridge.advisee1.demo@student.guc.edu.eg',
    advisee2: 'peerbridge.advisee2.demo@student.guc.edu.eg',
    advisee3: 'peerbridge.advisee3.demo@student.guc.edu.eg',
  };
  for (const [key, email] of Object.entries(accounts)) actors[key] = await login(email);
}

function audit(name, action) {
  test(name, async () => {
    try {
      await action();
      report.push({ name, status: 'PASS' });
    } catch (error) {
      if (error instanceof AuditAssertionGroup) {
        for (const failure of error.failures)
          report.push({ name, status: 'FAIL', ...failure });
      } else {
        report.push({
          name,
          status: 'FAIL',
          request: safeDiagnostic(error.request ?? currentRequest ?? name),
          fieldPath: error.fieldPath ?? assertionFieldPath(error),
          actual: safeDiagnostic(Object.hasOwn(error, 'actual') ? error.actual : error.message ?? `${error.name ?? 'Error'} code=${error.code ?? 'undefined'}`),
          expected: safeDiagnostic(Object.hasOwn(error, 'expected') ? error.expected : 'request completes successfully'),
        });
      }
      throw error;
    }
  });
}

function data(response, expected, method, route, body) {
  return expectStatus(response, expected, method, route, body);
}

async function tutorMatches(student, courseId, duration = 30) {
  const route = `/tutor-matches?courseId=${encodeURIComponent(courseId)}&duration=${duration}`;
  return data(await request(student, 'GET', route), 200, 'GET', route);
}

async function tutor1Matches(student, courseId, duration = 30) {
  const tutor = await User.findOne({ email: actors.tutor1.email }).select('_id').lean();
  const matches = await tutorMatches(student, courseId, duration);
  const match = matches.matches.find((item) => String(item.tutor._id) === String(tutor._id));
  assert.ok(match, 'Tutor 1 should match the demo course');
  return { ...matches, matches: [match] };
}

function chooseSlot(matchList, excluded = new Set()) {
  for (const match of matchList.matches ?? []) {
    const slot = match.availableSlots?.find((item) => !excluded.has(new Date(item.startsAt).getTime()));
    if (slot) return { tutorId: String(match.tutor._id), slot };
  }
  return null;
}

async function createRequest(student, matchList, slotChoice, mode = 'ONLINE') {
  const body = {
    tutorId: slotChoice.tutorId,
    courseId: String(matchList.course._id),
    startsAt: slotChoice.slot.startsAt,
    duration: matchList.duration,
    mode,
    meetingLink: mode === 'ONLINE' ? 'https://meet.example.test/audit-session' : '',
    location: mode === 'IN_PERSON' ? 'Audit room' : '',
    note: 'PeerBridge audit fixture',
  };
  const response = await request(student, 'POST', '/tutoring-sessions', body);
  return { response, body };
}

async function findSeededCompletedSession() {
  const sessions = data(
    await request(actors.advisee1, 'GET', '/tutoring-sessions/me'),
    200,
    'GET',
    '/tutoring-sessions/me',
  );
  return sessions.find((session) => session.status === 'COMPLETED');
}

async function ensureTargetForFixtureWrite() {
  assert.equal(mongoose.connection.name, TARGET_DB, 'fixture writes are allowed only in the named audit DB');
}

async function makeSessionFixture({ tutor, student, startsAt, status }) {
  await ensureTargetForFixtureWrite();
  const start = new Date(startsAt);
  const item = await PeerBridgeSession.create({
    tutor,
    student,
    course: selectedCourseId,
    startsAt: start,
    endsAt: new Date(start.getTime() + 30 * 60_000),
    duration: 30,
    mode: 'ONLINE',
    meetingLink: 'https://meet.example.test/audit-fixture',
    status,
  });
  fixtures.push(item._id);
  return item;
}

before(async () => {
  try {
    assert.ok(process.env.MONGO_URI, 'runner must pass the target URI to the test process');
    assert.ok(process.env.SEED_PASSWORD, 'runner must pass its temporary seed password');
    await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 12000, minPoolSize: 0 });
    assert.equal(mongoose.connection.name, TARGET_DB, 'audit tests may connect only to the named target DB');
    await loginActors();
  } catch (error) {
    report.push({
      name: 'Audit setup and demo-account login',
      status: 'FAIL',
      request: error.request ?? 'connect only to the named audit DB; login seeded demo accounts',
      actual: error.actual ?? `${error.name ?? 'Error'} code=${error.code ?? 'undefined'}`,
      expected: error.expected ?? 'target DB connected and every demo account returns HTTP 200',
    });
    throw error;
  }
});

after(async () => {
  try {
    if (mongoose.connection.readyState === 1 && mongoose.connection.name === TARGET_DB && fixtures.length) {
      await PeerBridgeSession.deleteMany({ _id: { $in: fixtures } });
    }
  } catch (error) {
    report.push({
      name: 'Remove controlled session fixtures',
      status: 'FAIL',
      request: 'delete directly inserted audit session fixture IDs from the verified target DB',
      actual: `${error.name ?? 'Error'} code=${error.code ?? 'undefined'}`,
      expected: 'fixtures removed',
    });
  } finally {
    await mongoose.disconnect().catch(() => {});
    process.stdout.write(`PEERBRIDGE_AUDIT_RESULTS=${JSON.stringify(report)}\n`);
  }
});

audit('Demo accounts authenticate for every role', async () => {
  assert.equal(Object.keys(actors).length, 9);
});

audit('Coordinator defaults, settings save/reload, invalid input, and wrong role', async () => {
  const settings = data(await request(actors.coordinator, 'GET', '/tutoring-settings'), 200, 'GET', '/tutoring-settings');
  assert.equal(settings.minimumTutorGrade, 'B');
  assert.equal(settings.minimumCompletedPeriods, 2);
  assert.equal(settings.maxConcurrentActiveSessions, 3);
  assert.equal(settings.challengingCourseGrade, 'C');

  const invalid = await request(actors.coordinator, 'PATCH', '/tutoring-settings', { minimumCompletedPeriods: 0 });
  expectStatus(invalid, 400, 'PATCH', '/tutoring-settings', { minimumCompletedPeriods: 0 });

  const changed = { minimumCompletedPeriods: 3 };
  try {
    expectStatus(await request(actors.coordinator, 'PATCH', '/tutoring-settings', changed), 200, 'PATCH', '/tutoring-settings', changed);
    const reloaded = data(await request(actors.coordinator, 'GET', '/tutoring-settings'), 200, 'GET', '/tutoring-settings');
    expectValue(reloaded.minimumCompletedPeriods, 3, 'GET /tutoring-settings after saving minimumCompletedPeriods=3');
    expectStatus(await request(actors.tutor1, 'GET', '/tutoring-settings'), 403, 'GET', '/tutoring-settings');
  } finally {
    const restore = { minimumCompletedPeriods: settings.minimumCompletedPeriods };
    expectStatus(await request(actors.coordinator, 'PATCH', '/tutoring-settings', restore), 200, 'PATCH', '/tutoring-settings (restore)', restore);
  }
});

audit('Eligibility includes four demo tutors and enforces student type', async () => {
  const list = data(await request(actors.coordinator, 'GET', '/tutor-eligibility'), 200, 'GET', '/tutor-eligibility');
  const emails = new Set(list.map((item) => item.student.email));
  for (let index = 1; index <= 4; index += 1)
    assert.ok(emails.has(`peerbridge.tutor${index}.demo@student.guc.edu.eg`));
  const own = data(await request(actors.tutor1, 'GET', '/tutor-eligibility/me'), 200, 'GET', '/tutor-eligibility/me');
  assert.equal(own.eligible, true);
  expectStatus(await request(actors.advisee1, 'GET', '/tutor-eligibility/me'), 403, 'GET', '/tutor-eligibility/me');
  expectStatus(await request(actors.advisee1, 'GET', '/tutor-eligibility'), 403, 'GET', '/tutor-eligibility');
});

audit('Volunteer profile persists; overlapping/invalid windows and ineligible volunteer are rejected', async () => {
  const eligibility = data(await request(actors.tutor1, 'GET', '/tutor-eligibility/me'), 200, 'GET', '/tutor-eligibility/me');
  const courseIds = eligibility.eligibleCourses.map((course) => String(course._id));
  assert.ok(courseIds.length >= 1);
  selectedCourseId = courseIds[0];
  const profile = {
    preferredCourses: courseIds,
    availability: [
      { day: 'MON', startTime: '09:00', endTime: '12:00' },
      { day: 'WED', startTime: '13:00', endTime: '16:00' },
    ],
  };
  expectStatus(await request(actors.tutor1, 'PUT', '/tutor-profiles/me', profile), 201, 'PUT', '/tutor-profiles/me', profile);
  const saved = data(await request(actors.tutor1, 'GET', '/tutor-profiles/me'), 200, 'GET', '/tutor-profiles/me');
  assert.deepEqual(saved.preferredCourses.map((course) => String(course._id)), courseIds);
  const overlap = { ...profile, availability: [
    { day: 'MON', startTime: '09:00', endTime: '11:00' },
    { day: 'MON', startTime: '10:30', endTime: '12:00' },
  ] };
  expectStatus(await request(actors.tutor1, 'PUT', '/tutor-profiles/me', overlap), 400, 'PUT', '/tutor-profiles/me', overlap);
  const invalidStep = { ...profile, availability: [{ day: 'MON', startTime: '09:15', endTime: '10:00' }] };
  expectStatus(await request(actors.tutor1, 'PUT', '/tutor-profiles/me', invalidStep), 400, 'PUT', '/tutor-profiles/me', invalidStep);
  expectStatus(await request(actors.notEligible, 'PUT', '/tutor-profiles/me', profile), 403, 'PUT', '/tutor-profiles/me', profile);
  expectStatus(await request(actors.advisee1, 'GET', '/tutor-profiles/me'), 403, 'GET', '/tutor-profiles/me');
  expectStatus(await request(actors.tutor1, 'DELETE', '/tutor-profiles/me'), 200, 'DELETE', '/tutor-profiles/me');
  const stopped = data(await request(actors.tutor1, 'GET', '/tutor-profiles/me'), 200, 'GET', '/tutor-profiles/me');
  assert.equal(stopped, null);
  expectStatus(await request(actors.tutor1, 'PUT', '/tutor-profiles/me', profile), 201, 'PUT', '/tutor-profiles/me', profile);
});

audit('Recommendations, 30/60-minute matches, invalid duration, and non-recommended course', async () => {
  const recommendations = data(await request(actors.advisee1, 'GET', '/tutoring-recommendations'), 200, 'GET', '/tutoring-recommendations');
  assert.ok(recommendations.length > 0);
  selectedCourseId = String(recommendations[0]._id);
  assert.ok(recommendations.some((course) => course.reasons.includes('FAILED') || course.reasons.includes('REPEATED') || course.reasons.includes('LOW_GRADE') || course.reasons.includes('ADVISOR')));
  const matches30 = await tutorMatches(actors.advisee1, selectedCourseId, 30);
  assert.equal(matches30.duration, 30);
  assert.ok(matches30.matches.length > 0);
  assert.ok(matches30.matches[0].score <= 100);
  const matches60 = await tutorMatches(actors.advisee1, selectedCourseId, 60);
  assert.equal(matches60.duration, 60);
  const invalidDuration = `/tutor-matches?courseId=${selectedCourseId}&duration=45`;
  expectStatus(await request(actors.advisee1, 'GET', invalidDuration), 400, 'GET', invalidDuration);
  const unknownCourse = '/tutor-matches?courseId=000000000000000000000000&duration=30';
  expectStatus(await request(actors.advisee1, 'GET', unknownCourse), 404, 'GET', unknownCourse);
  const tutor = matches30.matches[0];
  const pastBody = {
    tutorId: String(tutor.tutor._id), courseId: selectedCourseId,
    startsAt: '2020-01-01T09:00:00.000Z', duration: 30,
    mode: 'ONLINE', meetingLink: 'https://meet.example.test/past-slot',
  };
  const beforeNotifications = await Notification.countDocuments({
    user: tutor.tutor._id, type: 'TUTORING_REQUEST_CREATED',
  });
  expectStatus(await request(actors.advisee1, 'POST', '/tutoring-sessions', pastBody), 400, 'POST', '/tutoring-sessions', pastBody);
  expectValue(
    await Notification.countDocuments({ user: tutor.tutor._id, type: 'TUTORING_REQUEST_CREATED' }),
    beforeNotifications,
    'POST /tutoring-sessions with a past start must not create a notification',
  );
  expectStatus(await request(actors.tutor1, 'GET', '/tutoring-recommendations'), 403, 'GET', '/tutoring-recommendations');
});

audit('Student creates ONLINE and IN_PERSON requests, reads them, reschedules, and cancels', async () => {
  const matches = await tutor1Matches(actors.advisee1, selectedCourseId, 30);
  const firstChoice = chooseSlot(matches);
  assert.ok(firstChoice, 'a future slot should be available in the seeded weekly windows');
  const first = await createRequest(actors.advisee1, matches, firstChoice, 'ONLINE');
  const firstData = data(first.response, 201, 'POST', '/tutoring-sessions', first.body);
  const firstId = String(firstData._id);
  const own = data(await request(actors.advisee1, 'GET', '/tutoring-sessions/me'), 200, 'GET', '/tutoring-sessions/me');
  assert.ok(own.some((item) => String(item._id) === firstId));

  const secondMatches = await tutor1Matches(actors.advisee1, selectedCourseId, 30);
  const secondChoice = chooseSlot(secondMatches, new Set([new Date(firstChoice.slot.startsAt).getTime()]));
  assert.ok(secondChoice);
  const inPerson = await createRequest(actors.advisee1, secondMatches, secondChoice, 'IN_PERSON');
  const inPersonData = data(inPerson.response, 201, 'POST', '/tutoring-sessions', inPerson.body);

  const refreshed = await tutor1Matches(actors.advisee1, selectedCourseId, 30);
  const replacement = chooseSlot(refreshed, new Set([
    new Date(firstChoice.slot.startsAt).getTime(),
    new Date(secondChoice.slot.startsAt).getTime(),
  ]));
  assert.ok(replacement);
  const rescheduleBody = { startsAt: replacement.slot.startsAt, duration: 30 };
  const rescheduleRoute = `/tutoring-sessions/${firstId}/reschedule`;
  const rescheduled = data(await request(actors.advisee1, 'PATCH', rescheduleRoute, rescheduleBody), 200, 'PATCH', rescheduleRoute, rescheduleBody);
  assert.equal(rescheduled.status, 'PENDING');
  const cancelRoute = `/tutoring-sessions/${inPersonData._id}/cancel`;
  expectStatus(await request(actors.advisee1, 'PATCH', cancelRoute, { reason: 'Audit cancellation' }), 200, 'PATCH', cancelRoute, { reason: 'Audit cancellation' });
  expectStatus(await request(actors.advisee2, 'GET', '/tutoring-sessions/me'), 200, 'GET', '/tutoring-sessions/me');
});

audit('Concurrent same-slot booking allows exactly one request', async () => {
  const firstMatches = await tutor1Matches(actors.advisee1, selectedCourseId, 30);
  const secondMatches = await tutor1Matches(actors.advisee2, selectedCourseId, 30);
  const secondByTutor = new Map(secondMatches.matches.map((match) => [String(match.tutor._id), match]));
  let shared;
  for (const match of firstMatches.matches) {
    const other = secondByTutor.get(String(match.tutor._id));
    if (!other) continue;
    for (const slot of match.availableSlots ?? []) {
      if (other.availableSlots?.some((candidate) => new Date(candidate.startsAt).getTime() === new Date(slot.startsAt).getTime())) {
        shared = { tutorId: String(match.tutor._id), slot };
        break;
      }
    }
    if (shared) break;
  }
  assert.ok(shared, 'the seeded advisees should share at least one available tutor slot');
  const requests = await Promise.all([
    createRequest(actors.advisee1, firstMatches, shared),
    createRequest(actors.advisee2, secondMatches, shared),
  ]);
  const statuses = requests.map((item) => item.response.status).sort((a, b) => a - b);
  assert.deepEqual(statuses, [201, 409], `POST /tutoring-sessions concurrent same slot actual=${statuses}`);
});

audit('Tutor request actions enforce ownership, transitions, and completion timing', async () => {
  const matches = await tutor1Matches(actors.advisee1, selectedCourseId, 30);
  const choice = chooseSlot(matches);
  assert.ok(choice);
  const created = await createRequest(actors.advisee1, matches, choice);
  const session = data(created.response, 201, 'POST', '/tutoring-sessions', created.body);
  const id = String(session._id);
  const acceptRoute = `/tutoring-sessions/${id}/accept`;
  expectStatus(await request(actors.tutor2, 'PATCH', acceptRoute), 404, 'PATCH', acceptRoute);
  const pendingFeedbackRoute = `/tutoring-sessions/${id}/feedback`;
  expectStatus(await request(actors.advisee1, 'POST', pendingFeedbackRoute, { rating: 5 }), 409, 'POST', pendingFeedbackRoute, { rating: 5 });
  const tutorSessions = data(await request(actors.tutor1, 'GET', '/tutoring-sessions/tutor/me'), 200, 'GET', '/tutoring-sessions/tutor/me');
  assert.ok(tutorSessions.some((item) => String(item._id) === id));
  const accepted = data(await request(actors.tutor1, 'PATCH', acceptRoute), 200, 'PATCH', acceptRoute);
  assert.equal(accepted.status, 'ACCEPTED');
  expectStatus(await request(actors.tutor1, 'PATCH', `/tutoring-sessions/${id}/decline`, { reason: 'wrong transition' }), 409, 'PATCH', `/tutoring-sessions/${id}/decline`, { reason: 'wrong transition' });
  expectStatus(await request(actors.tutor1, 'PATCH', `/tutoring-sessions/${id}/complete`), 409, 'PATCH', `/tutoring-sessions/${id}/complete`);
  expectStatus(await request(actors.tutor1, 'PATCH', `/tutoring-sessions/${id}/tutor-cancel`, { reason: 'Audit cleanup' }), 200, 'PATCH', `/tutoring-sessions/${id}/tutor-cancel`, { reason: 'Audit cleanup' });

  const nextMatches = await tutor1Matches(actors.advisee1, selectedCourseId, 30);
  const nextChoice = chooseSlot(nextMatches);
  assert.ok(nextChoice);
  const pending = await createRequest(actors.advisee1, nextMatches, nextChoice);
  const pendingSession = data(pending.response, 201, 'POST', '/tutoring-sessions', pending.body);
  const declineRoute = `/tutoring-sessions/${pendingSession._id}/decline`;
  expectStatus(await request(actors.tutor1, 'PATCH', declineRoute, { reason: 'Audit decline' }), 200, 'PATCH', declineRoute, { reason: 'Audit decline' });
  expectStatus(await request(actors.tutor1, 'PATCH', declineRoute, { reason: 'Repeat' }), 409, 'PATCH', declineRoute, { reason: 'Repeat' });

  const finalMatches = await tutor1Matches(actors.advisee1, selectedCourseId, 30);
  const finalChoice = chooseSlot(finalMatches);
  assert.ok(finalChoice);
  const studentCancelRequest = await createRequest(actors.advisee1, finalMatches, finalChoice);
  const studentCancelSession = data(studentCancelRequest.response, 201, 'POST', '/tutoring-sessions', studentCancelRequest.body);
  const studentAcceptRoute = `/tutoring-sessions/${studentCancelSession._id}/accept`;
  expectStatus(await request(actors.tutor1, 'PATCH', studentAcceptRoute), 200, 'PATCH', studentAcceptRoute);
  const studentCancelRoute = `/tutoring-sessions/${studentCancelSession._id}/cancel`;
  expectStatus(await request(actors.advisee1, 'PATCH', studentCancelRoute, { reason: 'Audit student cancellation' }), 200, 'PATCH', studentCancelRoute, { reason: 'Audit student cancellation' });
});

audit('Accept at concurrent-session limit is rejected', async () => {
  const tutor = await User.findOne({ email: actors.tutor1.email }).select('_id').lean();
  const student1 = await User.findOne({ email: actors.advisee1.email }).select('_id').lean();
  const student2 = await User.findOne({ email: actors.advisee2.email }).select('_id').lean();
  assert.ok(tutor && student1 && student2 && selectedCourseId);
  const base = Date.now() + 24 * 60 * 60_000;
  for (let index = 0; index < 3; index += 1) {
    await makeSessionFixture({ tutor: tutor._id, student: index % 2 ? student2._id : student1._id, startsAt: base + index * 24 * 60 * 60_000, status: 'ACCEPTED' });
  }
  const matches = await tutorMatches(actors.advisee1, selectedCourseId, 30);
  assert.ok(!matches.matches.some((item) => String(item.tutor._id) === String(tutor._id)), 'a tutor at the configured limit must not be matched');
  const pending = await makeSessionFixture({ tutor: tutor._id, student: student2._id, startsAt: base + 4 * 24 * 60 * 60_000, status: 'PENDING' });
  const route = `/tutoring-sessions/${pending._id}/accept`;
  expectStatus(await request(actors.tutor1, 'PATCH', route), 409, 'PATCH', route);
  await ensureTargetForFixtureWrite();
  await PeerBridgeSession.deleteMany({ _id: { $in: fixtures.splice(0) } });
});

audit('Two directly inserted overlapping pending fixtures allow at most one concurrent accept', async () => {
  const tutor = await User.findOne({ email: actors.tutor1.email }).select('_id').lean();
  const students = await User.find({ email: { $in: [actors.advisee1.email, actors.advisee2.email] } }).select('_id').lean();
  assert.equal(students.length, 2);
  const start = Date.now() + 6 * 24 * 60 * 60_000;
  const one = await makeSessionFixture({ tutor: tutor._id, student: students[0]._id, startsAt: start, status: 'PENDING' });
  const two = await makeSessionFixture({ tutor: tutor._id, student: students[1]._id, startsAt: start + 15 * 60_000, status: 'PENDING' });
  const routes = [one, two].map((item) => `/tutoring-sessions/${item._id}/accept`);
  const responses = await Promise.all(routes.map((route) => request(actors.tutor1, 'PATCH', route)));
  const statuses = responses.map((response) => response.status).sort((a, b) => a - b);
  assert.deepEqual(statuses, [200, 409], `PATCH ${routes.join(' and ')} concurrent accept actual=${statuses}`);
});

audit('Feedback is visible to participants, immutable, post-completion only, and private to participants', async () => {
  seededCompleted = await findSeededCompletedSession();
  assert.ok(seededCompleted, 'fixture must contain one completed session');
  const id = String(seededCompleted._id);
  assert.equal(seededCompleted.feedback?.length, 2);
  assert.equal(seededCompleted.myFeedbackSubmitted, true);
  const route = `/tutoring-sessions/${id}/feedback`;
  expectStatus(await request(actors.advisee1, 'POST', route, { rating: 4, comment: 'duplicate audit' }), 409, 'POST', route, { rating: 4, comment: 'duplicate audit' });
  expectStatus(await request(actors.tutor1, 'POST', route, { rating: 4, comment: 'duplicate audit' }), 409, 'POST', route, { rating: 4, comment: 'duplicate audit' });
  expectStatus(await request(actors.advisee2, 'POST', route, { rating: 5 }), 403, 'POST', route, { rating: 5 });
});

audit('Advisor sees assigned students only and recommendation writes notify once on retry', async () => {
  const monitoring = data(await request(actors.advisor, 'GET', '/tutoring-advising'), 200, 'GET', '/tutoring-advising');
  const emails = new Set(monitoring.students.map((entry) => entry.student.email));
  for (let index = 1; index <= 3; index += 1)
    assert.ok(emails.has(`peerbridge.advisee${index}.demo@student.guc.edu.eg`));
  expectStatus(await request(actors.coordinator, 'GET', '/tutoring-advising'), 403, 'GET', '/tutoring-advising');
  const courseId = selectedCourseId;
  const student = await User.findOne({ email: actors.advisee1.email }).select('_id').lean();
  const assignedAdvisor = await User.findOne({ email: actors.advisor.email }).select('_id').lean();
  const otherAdvisorUser = await User.findOne({
    _id: { $ne: assignedAdvisor._id },
    role: 'ADVISOR',
    isActive: true,
    'advisorProfile.isInAdvisingSystem': true,
  }).select('email').lean();
  assert.ok(otherAdvisorUser, 'normal project seed should provide another active Advisor');
  const otherAdvisor = await login(otherAdvisorUser.email);
  const notificationFilter = { user: student._id, type: 'ADVISOR_TUTORING_RECOMMENDATION' };
  const beforeCount = await Notification.countDocuments(notificationFilter);
  const body = { courseId, suggestedTutorId: null, note: 'Audit retry check' };
  const route = `/tutoring-advising/students/${student._id}/recommendations`;
  const firstResponse = await request(actors.advisor, 'POST', route, body);
  expectStatus(firstResponse, 201, 'POST', route, body);
  const retryResponse = await request(actors.advisor, 'POST', route, body);
  expectStatus(retryResponse, 201, 'POST', route, body);
  const afterCount = await Notification.countDocuments(notificationFilter);
  if (afterCount - beforeCount !== 1)
    throw new AuditAssertion(
      `POST ${route} twice (responses ${firstResponse.status}, ${retryResponse.status})`,
      `first=HTTP ${firstResponse.status} ${jsonText(firstResponse.body)}; retry=HTTP ${retryResponse.status} ${jsonText(retryResponse.body)}; notification count delta=${afterCount - beforeCount}`,
      'HTTP 201 then HTTP 201 with exactly one notification for the repeated recommendation',
    );
  expectStatus(await request(otherAdvisor, 'POST', route, body), 403, 'POST', route, body);
});

audit('Coordinator/Admin reports, inclusive filters, CSV source data, and tutor-only scope', async () => {
  const failures = [];
  await collectReportCheck(failures, 'GET /tutoring-sessions/me', 'completed seed fixture', true, async () => {
    const sessions = data(await request(actors.advisee1, 'GET', '/tutoring-sessions/me'), 200, 'GET', '/tutoring-sessions/me');
    seededCompleted ??= sessions.find((session) => session.status === 'COMPLETED');
    return Boolean(seededCompleted);
  });

  let reportRoute = '/tutoring-reports';
  if (seededCompleted) {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en', {
      timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(new Date(seededCompleted.startsAt)).map(({ type, value }) => [type, value]));
    const seedDate = `${parts.year}-${parts.month}-${parts.day}`;
    const seedTutor = String(seededCompleted.tutor._id ?? seededCompleted.tutor);
    const seedCourse = String(seededCompleted.course._id ?? seededCompleted.course);
    reportRoute = `/tutoring-reports?${new URLSearchParams({ from: seedDate, to: seedDate, tutorId: seedTutor, courseId: seedCourse })}`;
  }
  let reportData;
  await collectReportCheck(
    failures,
    `GET ${reportRoute}`,
    'response.data',
    true,
    async () => {
      reportData = data(await request(actors.coordinator, 'GET', reportRoute), 200, 'GET', reportRoute);
      return Boolean(reportData);
    },
  );
  if (seededCompleted) {
    for (const [fieldPath, expected, getValue] of [
      ['summary.requests', 1, () => reportData?.summary?.requests],
      ["byStatus[status='COMPLETED'].count", 1, () => reportData?.byStatus?.find((row) => row.status === 'COMPLETED')?.count],
      ['summary.acceptanceRate', 100, () => reportData?.summary?.acceptanceRate],
      ['summary.completionRate', 100, () => reportData?.summary?.completionRate],
      ['summary.averageRating', 5, () => reportData?.summary?.averageRating],
      ['tutorContributions[0].sessionsCompleted', 1, () => reportData?.tutorContributions?.[0]?.sessionsCompleted],
      ['tutorContributions[0].hoursTutored', 1, () => reportData?.tutorContributions?.[0]?.hoursTutored],
      ['tutorContributions[0].studentsHelped', 1, () => reportData?.tutorContributions?.[0]?.studentsHelped],
    ])
      await collectReportCheck(failures, `GET ${reportRoute}`, fieldPath, expected, getValue);
  }
  await collectReportCheck(failures, 'GET /tutoring-reports', 'response.status', 200, async () => (await request(actors.admin, 'GET', '/tutoring-reports')).status);
  await collectReportCheck(failures, 'GET /tutoring-reports', 'response.status', 403, async () => (await request(actors.tutor1, 'GET', '/tutoring-reports')).status);
  let mine;
  await collectReportCheck(
    failures,
    'GET /tutoring-reports/me',
    'response.data',
    true,
    async () => {
      mine = data(await request(actors.tutor1, 'GET', '/tutoring-reports/me'), 200, 'GET', '/tutoring-reports/me');
      return Boolean(mine);
    },
  );
  await collectReportCheck(
    failures,
    'GET /tutoring-reports/me',
    'tutor._id',
    async () => String((await User.findOne({ email: actors.tutor1.email }).select('_id').lean())?._id),
    async () => String(mine?.tutor?._id),
  );
  await collectReportCheck(failures, 'GET /tutoring-reports/me', 'response.status', 403, async () => (await request(actors.advisee1, 'GET', '/tutoring-reports/me')).status);
  const reversed = '/tutoring-reports?from=2026-12-31&to=2026-01-01';
  await collectReportCheck(failures, `GET ${reversed}`, 'response.status', 400, async () => (await request(actors.coordinator, 'GET', reversed)).status);
  const invalidCourse = '/tutoring-reports?courseId=bad';
  await collectReportCheck(failures, `GET ${invalidCourse}`, 'response.status', 400, async () => (await request(actors.coordinator, 'GET', invalidCourse)).status);
  if (failures.length) throw new AuditAssertionGroup(failures);
});

audit('API rejects logged-out requests', async () => {
  const response = await request(null, 'GET', '/tutor-eligibility');
  expectStatus(response, 401, 'GET', '/tutor-eligibility');
});
