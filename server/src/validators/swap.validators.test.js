import assert from 'node:assert/strict';
import test from 'node:test';
import { createSwapRequestSchema, withdrawSwapParamsSchema } from './swap.validators.js';

const groupId = '64a1b2c3d4e5f67890123456';

test('REQ-35 accepts one or more valid destination IDs and rejects extra fields', () => {
  assert.equal(createSwapRequestSchema.safeParse({ desiredGroupIds: [groupId] }).success, true);
  assert.equal(
    createSwapRequestSchema.safeParse({ desiredGroupIds: [groupId, '64a1b2c3d4e5f67890123457'] })
      .success,
    true,
  );
  assert.equal(
    createSwapRequestSchema.safeParse({ desiredGroupIds: [groupId], term: 'injected' }).success,
    false,
  );
});

test('REQ-35 rejects empty, malformed and duplicate destination IDs', () => {
  assert.equal(createSwapRequestSchema.safeParse({ desiredGroupIds: [] }).success, false);
  assert.equal(
    createSwapRequestSchema.safeParse({ desiredGroupIds: ['not-an-id'] }).success,
    false,
  );
  assert.equal(
    createSwapRequestSchema.safeParse({ desiredGroupIds: [groupId, groupId.toUpperCase()] })
      .success,
    false,
  );
});

test('REQ-39 validates the request ID and rejects extra route parameters', () => {
  assert.equal(withdrawSwapParamsSchema.safeParse({ id: groupId }).success, true);
  assert.equal(withdrawSwapParamsSchema.safeParse({ id: 'bad' }).success, false);
  assert.equal(
    withdrawSwapParamsSchema.safeParse({ id: groupId, studentId: groupId }).success,
    false,
  );
});
