import { AdvisorAllocationFence } from '../models/AdvisorAllocationFence.js';

export async function withAllocationFence(work) {
  const key = 'advising-department';
  try {
    await AdvisorAllocationFence.updateOne(
      { _id: key },
      { $setOnInsert: { revision: 0 } },
      { upsert: true },
    );
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
  return AdvisorAllocationFence.db.transaction(async (session) => {
    // Write before reading the plan so competing approvals/configuration commits retry from a fresh snapshot.
    await AdvisorAllocationFence.updateOne({ _id: key }, { $inc: { revision: 1 } }, { session });
    return work(session);
  });
}
