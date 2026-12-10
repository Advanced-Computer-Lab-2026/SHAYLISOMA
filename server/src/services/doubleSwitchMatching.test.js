import assert from 'node:assert/strict';
import test from 'node:test';
import { DoubleSwitchProposal } from '../models/DoubleSwitchProposal.js';
import { findDoubleSwitchCycles } from './doubleSwitchMatching.js';

const now = new Date('2026-12-01T00:00:00Z');
const term = { _id: 'term', isCurrent: true, swapDeadline: new Date('2026-12-02T00:00:00Z') };

function entry(id, destinations, { group = id, code = 'CSEN 301' } = {}) {
  const course = { _id: code, code, creditHours: 4, tutorialHours: 2 };
  const slot = {
    _id: `slot-${group}`,
    term: term._id,
    type: 'TUTORIAL',
    groupNumber: group,
    capacity: 1,
    assignedCount: 1,
    course,
    offering: { term: term._id, course: course._id, isPublished: true },
    meetings: [{ day: 'SAT', startTime: '08:15', endTime: '09:45', room: 'C1' }],
  };
  return {
    student: {
      _id: `student-${id}`,
      isActive: true,
      role: 'STUDENT',
      studentProfile: { studentType: 'NORMAL' },
    },
    request: {
      _id: `request-${id}`,
      requester: `student-${id}`,
      term: term._id,
      status: 'OPEN',
      scheduleVersion: 1,
      requesterSchedule: { template: `template-${group}` },
      desiredGroups: destinations.map((destination) => ({ template: `template-${destination}` })),
    },
    schedule: {
      _id: `schedule-${id}`,
      student: `student-${id}`,
      term: term._id,
      version: 1,
      source: 'TEMPLATE',
      processedAt: now,
      template: {
        _id: `template-${group}`,
        term: term._id,
        groupNumber: 1,
        tutorialNumber: group,
        isPublished: true,
        slots: [slot._id],
      },
      items: [{ course, slots: [slot] }],
    },
  };
}

const basicEntries = () => [entry(1, [2]), entry(2, [3]), entry(3, [1])];
const match = (entries, date = now) => findDoubleSwitchCycles(entries, term, date);

test('a three-way cycle uses full groups and has stable ordering and identity', () => {
  const entries = basicEntries();
  const [cycle] = match(entries);
  assert.equal(match(entries).length, 1);
  assert.deepEqual(
    cycle.participants.map(({ original }) => original.tutorialNumber),
    [1, 2, 3],
  );
  assert.deepEqual(match([entries[2], entries[0], entries[1], entries[0]]), [cycle]);
});

test('two-way, four-way, one-way and self-matching requests never make a cycle', () => {
  for (const entries of [
    [entry(1, [2]), entry(2, [1])],
    [entry(1, [2]), entry(2, [3]), entry(3, [4]), entry(4, [1])],
    [entry(1, [2]), entry(2, [3]), entry(3, [4])],
    [entry(1, [1]), entry(2, [2]), entry(3, [3])],
  ])
    assert.deepEqual(match(entries), []);
});

test('oldest compatible requests win across alternate destinations, independent of input order', () => {
  const entries = [entry(1, [2, 4, 4]), entry(2, [3]), entry(3, [1]), entry(4, [3])];
  for (const [index, record] of entries.entries()) {
    record.request.createdAt = new Date(now.getTime() - index * 1000);
  }
  const cycles = match(entries);
  assert.equal(cycles.length, 1);
  assert.deepEqual(
    cycles[0].participants.map(({ request }) => request),
    ['request-1', 'request-4', 'request-3'],
  );
  assert.deepEqual(
    cycles.map(({ cycleKey }) => cycleKey),
    match(entries.reverse()).map(({ cycleKey }) => cycleKey),
  );
});

test('a reciprocal direct match takes priority over the three-way cycle', () => {
  assert.deepEqual(match([...basicEntries(), entry(4, [1], { group: 2 })]), []);
});

test('duplicate students and unchanged schedules are excluded', () => {
  const entries = basicEntries();
  entries[2].student._id = entries[0].student._id;
  entries[2].request.requester = entries[0].student._id;
  entries[2].schedule.student = entries[0].student._id;
  assert.deepEqual(match(entries), []);
  assert.deepEqual(match([entry(1, [1]), entry(2, [3], { group: 1 }), entry(3, [1])]), []);
});

test('eligibility filters stale requests, invalid assignments, course sets and student types', async (t) => {
  const cases = {
    'other term': ({ request }) => {
      request.term = 'different';
    },
    'different course set': (record) => Object.assign(record, entry(2, [3], { code: 'MATH 301' })),
    'closed request': ({ request }) => {
      request.status = 'COMPLETED';
    },
    'expired request': ({ request }) => {
      request.status = 'EXPIRED';
    },
    'withdrawn request': ({ request }) => {
      request.status = 'WITHDRAWN';
    },
    'stale request version': ({ schedule }) => {
      schedule.version += 1;
    },
    'unpublished destination': ({ schedule }) => {
      schedule.template.isPublished = false;
    },
    'invalid capacity': ({ schedule }) => {
      schedule.items[0].slots[0].capacity = 0;
    },
    'invalid destination ID': ({ request }) => {
      request.desiredGroups[0].template = 'missing';
    },
    'unprocessed schedule': ({ schedule }) => {
      schedule.processedAt = null;
    },
    'inactive student': ({ student }) => {
      student.isActive = false;
    },
    'Advising Student': ({ student }) => {
      student.studentProfile.studentType = 'ADVISING';
    },
  };
  for (const [name, change] of Object.entries(cases)) {
    await t.test(name, () => {
      const entries = basicEntries();
      change(entries[1]);
      assert.deepEqual(match(entries), []);
    });
  }
  assert.deepEqual(match(basicEntries(), term.swapDeadline), []);
});

test('proposal schema requires three distinct assignments, students and requests', async () => {
  const oid = (n) => n.toString(16).padStart(24, '0');
  const participants = [1, 2, 3].map((n) => ({
    student: oid(n),
    request: oid(n + 3),
    scheduleVersion: 1,
    fingerprint: 'hash',
    original: { template: oid(n + 6), groupNumber: 1, tutorialNumber: n },
  }));
  const proposal = new DoubleSwitchProposal({
    cycleKey: 'key',
    term: oid(10),
    expiresAt: term.swapDeadline,
    participants,
  });
  await proposal.validate();
  proposal.participants[2].student = proposal.participants[0].student;
  await assert.rejects(proposal.validate(), /three distinct/);
});

test('timetable edits invalidate the snapshot without reopening the same versioned cycle', () => {
  const entries = basicEntries();
  const [original] = match(entries);
  entries[0].schedule.items[0].slots[0].meetings[0].room = 'C2';
  const [changed] = match(entries);
  assert.equal(changed.cycleKey, original.cycleKey);
  assert.notEqual(changed.participants[0].fingerprint, original.participants[0].fingerprint);
});

test('a shared slot must account for every participant already assigned to it', () => {
  const entries = basicEntries();
  const sharedSlots = entries.map(({ schedule }) => {
    const item = schedule.items[0];
    const lecture = {
      ...item.slots[0],
      _id: 'shared-lecture',
      type: 'LECTURE',
      assignedCount: 2,
      capacity: 3,
      meetings: [{ day: 'MON', startTime: '08:15', endTime: '09:45', room: 'H1' }],
    };
    item.slots.push(lecture);
    schedule.template.slots.push(lecture._id);
    return lecture;
  });
  assert.deepEqual(match(entries), []);
  for (const lecture of sharedSlots) lecture.assignedCount = 3;
  assert.equal(match(entries).length, 1);
});
