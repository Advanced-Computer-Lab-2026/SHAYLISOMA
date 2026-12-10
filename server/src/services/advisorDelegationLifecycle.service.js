import { AdvisorCaseDelegation } from '../models/AdvisorCaseDelegation.js';
import { NotificationDelivery } from '../models/NotificationDelivery.js';
import { withAllocationFence } from './advisorAllocationFence.service.js';
import { queueDelegationNotice } from './delegatorNotifications.service.js';

import { recordReliefGrant } from './workloadReliefAudit.service.js';

export async function expireDelegation(filter, now, session) {
  const row = await AdvisorCaseDelegation.findOneAndUpdate(
    { ...filter, status: 'ACTIVE', expiresAt: { $lte: now } },
    {
      $set: { status: 'EXPIRED' },
      $inc: { revision: 1 },
      $push: { history: { status: 'EXPIRED', at: now, outcome: 'RESPONSIBILITY_RETURNED' } },
    },
    { session, returnDocument: 'after' },
  );
  if (row) {
    await queueDelegationNotice('EXPIRED', row, session);
    await recordReliefGrant(row, null, 'DELEGATION_EXPIRED', now, session);
  }
  return row;
}

export async function expireDelegations(now, session) {
  const candidates = await AdvisorCaseDelegation.find({
    status: 'ACTIVE',
    expiresAt: { $lte: now },
  })
    .select('_id')
    .session(session)
    .lean();
  for (const row of candidates) await expireDelegation({ _id: row._id }, now, session);
}

// EF-48: remind within 24 hours of expiry, for grants lasting at least 48 hours.
export async function scanDelegationLifecycle(now = new Date()) {
  const day = 86_400_000;
  const filter = {
    status: 'ACTIVE',
    expiresAt: { $gt: now, $lte: new Date(+now + day) },
    $expr: { $gte: [{ $subtract: ['$expiresAt', '$startsAt'] }, 2 * day] },
  };
  const [expired, reminders] = await Promise.all([
    AdvisorCaseDelegation.exists({ status: 'ACTIVE', expiresAt: { $lte: now } }),
    AdvisorCaseDelegation.find(filter).select('recipient').lean(),
  ]);
  const pending = [];
  for (const row of reminders) {
    if (
      !(await NotificationDelivery.exists({
        eventKey: 'DELEGATOR:REMINDER:' + row._id,
        recipient: row.recipient,
      }))
    )
      pending.push(row._id);
  }
  if (!expired && !pending.length) return;
  await withAllocationFence(async (session) => {
    if (expired) await expireDelegations(now, session);
    if (!pending.length) return;
    const rows = await AdvisorCaseDelegation.find({ ...filter, _id: { $in: pending } })
      .session(session)
      .lean();
    for (const row of rows) await queueDelegationNotice('REMINDER', row, session);
  });
}
