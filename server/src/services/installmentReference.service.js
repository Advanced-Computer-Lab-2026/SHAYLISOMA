import { UniversityInstallment } from '../models/UniversityInstallment.js';
import { AppError } from '../utils/AppError.js';

// REQ-92: supplied UTC instants are compared strictly; Cairo is the display timezone.
// Never infer university billing dates, references, or amounts from an academic term.
export async function nextEligibleInstallment(studentId, now = new Date(), session = null) {
  const records = await UniversityInstallment.find({
    student: studentId,
    isEligibleForDeferral: true,
    dueAt: { $gt: now },
  })
    .sort({ dueAt: 1, _id: 1 })
    .limit(2)
    .session(session)
    .lean();
  if (!records.length)
    throw new AppError(
      409,
      'No eligible upcoming installment is available. Contact the Coordinator',
    );
  if (
    records.length > 1 &&
    new Date(records[0].dueAt).getTime() === new Date(records[1].dueAt).getTime()
  )
    throw new AppError(
      409,
      'The next installment cannot be determined uniquely. Contact the Coordinator',
    );
  return records[0];
}
