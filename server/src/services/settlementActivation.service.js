import { ExtraHoursRequest } from '../models/ExtraHoursRequest.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { moveAdvisingWorkflow } from './workflow.service.js';
import { AppError } from '../utils/AppError.js';

// REQ-91, REQ-92: existing activation writes shared inside the caller's transaction.
// The context must already pass academic validation; preserve every unrelated schedule field.
export async function activateSettlement(c, { option, status, completeWorkflow }, session) {
  const request = await ExtraHoursRequest.findOneAndUpdate(
    {
      _id: c.request._id,
      student: c.student._id,
      decision: 'APPROVED',
      settlementOption: option,
      settlementStatus: 'AWAITING_PAYMENT_CHOICE',
      __v: c.request.__v,
    },
    { $set: { settlementStatus: status }, $inc: { __v: 1 } },
    { session, returnDocument: 'after' },
  );
  if (!request) throw new AppError(409, 'The settlement choice changed');
  const updated = await StudentSchedule.findOneAndUpdate(
    { _id: c.schedule._id, version: c.schedule.version, processedAt: null },
    {
      $set: {
        items: c.proposed.items.map((item) => ({
          course: item.course._id ?? item.course,
          slots: item.slots.map((slot) => slot._id ?? slot),
        })),
      },
      $inc: { version: 1 },
    },
    { session, returnDocument: 'after', runValidators: true },
  );
  if (!updated) throw new AppError(409, 'The schedule changed during activation');
  const next = c.incomplete ? 'DRAFT' : completeWorkflow;
  const moved = await moveAdvisingWorkflow(
    c.student._id,
    {
      from: [c.student.studentProfile.workflowStatus],
      to: next,
      blockingStep: c.incomplete ? 'Assign missing course slots' : null,
    },
    session,
  );
  if (!moved) throw new AppError(409, 'The advising workflow changed');
}
