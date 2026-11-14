import { SlotChangeRequest } from '../models/SlotChangeRequest.js';
import { REQUEST_STATUSES } from '../constants/enums.js';
import { processingBlockers } from './advisingScheduleActions.service.js';

// REQ-40, REQ-48: requests stay in review; Sprint 2 asks extensions before processing.
export async function pendingSlotChangeProcessingBlocker(student, schedule) {
  const pending = await SlotChangeRequest.exists({
    student: student._id,
    term: schedule.term,
    schedule: schedule._id,
    status: REQUEST_STATUSES.PENDING,
  });
  return pending
    ? 'A slot-change request is pending. Approve, reject or withdraw it before processing the schedule.'
    : null;
}

export function registerSlotChangeProcessingBlocker() {
  if (!processingBlockers.includes(pendingSlotChangeProcessingBlocker)) {
    processingBlockers.push(pendingSlotChangeProcessingBlocker);
  }
}
