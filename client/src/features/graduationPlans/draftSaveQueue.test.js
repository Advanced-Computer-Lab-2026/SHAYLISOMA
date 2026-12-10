import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
import test from 'node:test';
import { createDraftSaveQueue } from './draftSaveQueue.js';

const initial = { version: 3, items: [], terms: ['winter'], exitExamRequest: null };
const edit = (course) => ({ ...initial, items: [{ course, term: 'winter' }] });

function fixture(save, delay) {
  let state;
  const queue = createDraftSaveQueue(initial, save, delay);
  const unsubscribe = queue.subscribe((value) => {
    state = value;
  });
  return { queue, unsubscribe, state: () => state };
}

test('autosave ignores initial render and coalesces rapid changes', async (t) => {
  const writes = [];
  const { queue, state, unsubscribe } = fixture(async (snapshot) => {
    writes.push(snapshot);
    return { data: { version: 4, updatedAt: '2026-12-08T12:00:00Z' } };
  }, 10);
  t.after(unsubscribe);
  queue.update(initial, true, true);
  await sleep(20);
  assert.equal(writes.length, 0);
  queue.update(edit('A'), true, true);
  queue.update(edit('B'), true, true);
  queue.update(edit('C'), true, true);
  assert.equal(state().dirty, true);
  await sleep(35);
  assert.deepEqual(
    writes.map(({ items, version }) => [items[0].course, version]),
    [['C', 3]],
  );
  assert.equal(state().dirty, false);
  assert.equal(state().savedAt, '2026-12-08T12:00:00Z');
});

test('flush waits for the active write and saves new edits using the acknowledged version', async (t) => {
  const writes = [];
  const resolvers = [];
  const { queue, unsubscribe } = fixture((snapshot) => {
    writes.push(snapshot);
    return new Promise((resolve) => resolvers.push(resolve));
  });
  t.after(unsubscribe);
  queue.update(edit('A'), true, false);
  const first = queue.flush();
  await Promise.resolve();
  queue.update(edit('B'), true, false);
  const latest = queue.flush();
  assert.equal(writes.length, 1);
  resolvers.shift()({ data: { version: 4 } });
  await sleep(0);
  assert.equal(writes.length, 2);
  assert.deepEqual(
    writes.map(({ items, version }) => [items[0].course, version]),
    [
      ['A', 3],
      ['B', 4],
    ],
  );
  resolvers.shift()({ data: { version: 5 } });
  assert.deepEqual(await Promise.all([first, latest]), [5, 5]);
});

test('failed and stale saves retain edits and retry the same acknowledged version', async (t) => {
  const calls = [];
  const failed = Object.assign(new Error('Disconnected'), { status: 503 });
  const stale = Object.assign(new Error('Reload before trying again'), { status: 409 });
  const { queue, state, unsubscribe } = fixture(async ({ version }) => {
    calls.push(version);
    if (calls.length === 1) throw failed;
    if (calls.length === 2) throw stale;
    return { data: { version: 4 } };
  });
  t.after(unsubscribe);
  queue.update(edit('A'), false, true);
  await assert.rejects(queue.flush(), /cannot be saved/);
  assert.equal(calls.length, 0);
  queue.update(edit('A'), true, false);
  await assert.rejects(queue.flush(), /Disconnected/);
  assert.equal(state().failure, failed);
  assert.equal(state().dirty, true);
  await assert.rejects(queue.flush(), /Reload/);
  assert.equal(state().failure, stale);
  assert.equal(state().version, 3);
  assert.equal(await queue.flush(), 4);
  assert.deepEqual(calls, [3, 3, 3]);
  assert.equal(state().dirty, false);
});
