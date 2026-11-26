import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';

const testUri = process.env.SCHEDULE_TEST_MONGO_URI;
export const databaseOptions = {
  skip: !testUri && 'Set SCHEDULE_TEST_MONGO_URI to a MongoDB replica set',
  timeout: 120_000,
};
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = testUri ?? 'mongodb://127.0.0.1:1/unused';
process.env.JWT_SECRET = 'graduation-fixtures-only-at-least-32-characters';
process.env.SMTP_HOST = '';
const { createApp } = await import('../../app.js');
export const models = await import('../../models/index.js');
const { signToken } = await import('../../utils/token.js');

export function expectStatus(response, status) {
  assert.equal(response.status, status, JSON.stringify(response));
  return response.data;
}

// REQ-103–109: short random names support Atlas's 38-byte limit. Cleanup is
// guarded by both the exact generated name and its fixture-only prefix.
export async function startTestEnvironment(t) {
  assert.ok(testUri);
  const dbName = `p5_grad_${randomBytes(12).toString('hex')}`;
  await mongoose.connect(testUri, { dbName });
  const runtime = { server: null };
  t.after(async () => {
    if (runtime.server) await new Promise((resolve) => runtime.server.close(resolve));
    try {
      assert.equal(mongoose.connection.name, dbName);
      assert.match(dbName, /^p5_grad_[a-f0-9]{24}$/);
      await mongoose.connection.dropDatabase();
    } finally {
      await mongoose.disconnect();
    }
  });
  await mongoose.connection.syncIndexes();
  const server = createApp().listen(0, '127.0.0.1');
  runtime.server = server;
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const request = async (path, actor, method = 'GET', body) => {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: {
        ...(actor && { authorization: `Bearer ${signToken(actor)}` }),
        ...(body !== undefined && { 'content-type': 'application/json' }),
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(15_000),
    });
    return { status: response.status, ...(await response.json()) };
  };
  const passwordHash = await bcrypt.hash('GraduationFixture2026!', 4);
  const [admin, coordinator, advisor, secondAdvisor, normal, advising] = await models.User.create([
    ...['ADMIN', 'COORDINATOR', 'ADVISOR', 'ADVISOR'].map((role, i) => ({
      fullName: `P5 ${role} ${i}`,
      email: `p5staff${i}@guc.edu.eg`,
      role,
      passwordHash,
      ...(role === 'ADVISOR' && { advisorProfile: { isInAdvisingSystem: true } }),
    })),
    ...['NORMAL', 'ADVISING'].map((studentType, i) => ({
      fullName: `P5 student ${i}`,
      email: `p5student${i}@student.guc.edu.eg`,
      role: 'STUDENT',
      passwordHash,
      studentProfile: {
        studentId: `65-${7101 + i}`,
        studentType,
        major: 'CS',
        currentSemester: 10,
        gpa: 2,
      },
    })),
  ]);
  const term = await models.AcademicTerm.create({
    season: 'WINTER',
    academicYear: '2026/2027',
    startDate: '2026-09-01',
    endDate: '2027-02-01',
    teachingStartDate: '2026-09-01',
    teachingEndDate: '2027-01-31',
    advisingDeadline: '2026-10-01',
    swapDeadline: '2026-10-01',
    isCurrent: true,
  });
  return { request, admin, coordinator, advisor, secondAdvisor, normal, advising, term };
}
