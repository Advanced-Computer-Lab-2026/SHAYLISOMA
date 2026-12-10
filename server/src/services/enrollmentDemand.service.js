import { Slot } from '../models/Slot.js';
import { EnrollmentDemand } from '../models/EnrollmentDemand.js';
import { AppError } from '../utils/AppError.js';

export class EnrollmentCapacityError extends AppError {
  constructor(message, slots) {
    super(409, message);
    this.slots = slots;
  }
}

// The chosen group can be full while another group has seats. Capture only actual
// component exhaustion, and keep moves by students who already hold a seat out of the measure.
export async function captureEnrollmentDemand({
  slots,
  heldSlotIds,
  student,
  term,
  source,
  version,
}) {
  const observedAt = new Date();
  for (const slot of slots) {
    const offering = slot.offering?._id ?? slot.offering;
    const key = { term, offering, component: slot.type };
    const [stillFull, held, available] = await Promise.all([
      Slot.exists({
        _id: slot._id,
        term,
        offering,
        type: slot.type,
        $expr: { $gte: [{ $ifNull: ['$assignedCount', 0] }, '$capacity'] },
      }),
      Slot.exists({ term, offering, type: slot.type, _id: { $in: [...heldSlotIds] } }),
      Slot.exists({
        term,
        offering,
        type: slot.type,
        $expr: { $lt: [{ $ifNull: ['$assignedCount', 0] }, '$capacity'] },
      }),
    ]);
    if (!stillFull || held || available) continue;

    const identity = { ...key, student };
    const filter = {
      ...identity,
      $or: [
        { scheduleVersion: { $lt: version } },
        { scheduleVersion: version, observedAt: { $lte: observedAt } },
      ],
    };
    const update = { $set: { ...identity, source, scheduleVersion: version, observedAt } };
    try {
      await EnrollmentDemand.updateOne(filter, update, { upsert: true, runValidators: true });
    } catch (error) {
      if (error.code !== 11000) throw error;
      // A newer observation may have won a concurrent upsert. Apply this one only if still current.
      await EnrollmentDemand.updateOne(filter, update, { runValidators: true });
    }
  }
}

export async function observeCapacityFailure(context) {
  // Analytics must preserve the scheduling response even if its own write fails.
  if (Slot.db.readyState !== 1) return;
  try {
    await captureEnrollmentDemand(context);
  } catch {
    process.emitWarning('Enrollment demand observation could not be recorded');
  }
}
