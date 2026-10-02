import assert from 'node:assert/strict';
import test from 'node:test';
import { accountActionSchema, listUsersQuery } from './user.validators.js';

test('REQ-10 actions reject profile, password, and arbitrary account fields', () => {
  assert.equal(accountActionSchema.safeParse({}).success, true);
  for (const body of [
    { isActive: false },
    { role: 'ADMIN' },
    { passwordHash: 'changed' },
    { studentProfile: { workflowStatus: 'PROCESSED' } },
  ]) {
    assert.equal(accountActionSchema.safeParse(body).success, false);
  }
});

test('REQ-10 list validates filters and pagination', () => {
  assert.deepEqual(
    listUsersQuery.parse({ page: '2', limit: '20', search: ' Ali ', role: 'STUDENT' }),
    { page: 2, limit: 20, search: 'Ali', role: 'STUDENT' },
  );
  for (const query of [
    { page: '0' },
    { limit: '101' },
    { role: 'SUPER_ADMIN' },
    { accountStatus: 'false' },
    { passwordHash: 'secret' },
  ]) {
    assert.equal(listUsersQuery.safeParse(query).success, false);
  }
});
