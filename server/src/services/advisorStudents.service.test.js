import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { listAdvisorOptions } from './advisorStudents.service.js';

test('REQ-52 the Advisor filter only offers active advisors in the advising system', async (t) => {
  const me = new mongoose.Types.ObjectId();
  const other = new mongoose.Types.ObjectId();
  let sortBy;
  const find = t.mock.method(User, 'find', () => ({
    select: () => ({
      sort: async (order) => {
        sortBy = order;
        return [
          { _id: me, fullName: 'Mona Hassan' },
          { _id: other, fullName: 'Omar Khaled' },
        ];
      },
    }),
  }));

  const options = await listAdvisorOptions(me);

  assert.deepEqual(find.mock.calls[0].arguments[0], {
    role: 'ADVISOR',
    isActive: true,
    'advisorProfile.isInAdvisingSystem': true,
  });
  assert.deepEqual(sortBy, { fullName: 1 });
  assert.deepEqual(
    options.map((option) => [option.fullName, option.isMe]),
    [
      ['Mona Hassan', true],
      ['Omar Khaled', false],
    ],
  );
});
