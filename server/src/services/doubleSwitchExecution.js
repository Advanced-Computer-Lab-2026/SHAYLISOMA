import { SWAP_STATUSES } from '../constants/enums.js';
import { AcademicTerm } from '../models/AcademicTerm.js';
import { Course } from '../models/Course.js';
import { ScheduleTemplate } from '../models/ScheduleTemplate.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { SwapRequest } from '../models/SwapRequest.js';
import { AppError } from '../utils/AppError.js';
import { scheduleItemsForRotation } from './doubleSwitchSchedules.js';
import { lockSlotSources } from './scheduleTemplate.service.js';
import { recomputeWorkflowStatus } from './workflow.service.js';

function requireMatches(result, expected) {
  if (result.matchedCount !== expected) {
    throw new AppError(409, 'The swap changed while it was being confirmed. Refresh and try again');
  }
}

export async function executeDoubleSwitch(cycle, term, session) {
  const requests = cycle.map(({ participant }) => participant.request);
  requireMatches(
    await SwapRequest.updateMany(
      { _id: { $in: requests }, term: term._id, status: SWAP_STATUSES.OPEN },
      { $set: { status: SWAP_STATUSES.COMPLETED } },
      { session },
    ),
    3,
  );

  // The lookup used the transaction snapshot. Touch mutable source records to conflict with
  // simultaneous term, template, curriculum, offering or slot edits before committing.
  const templates = cycle.map(({ schedule }) => schedule.template._id);
  const courses = [
    ...new Set(
      cycle.flatMap(({ schedule }) => schedule.items.map(({ course }) => String(course._id))),
    ),
  ];
  requireMatches(
    await AcademicTerm.updateOne(
      { _id: term._id, isCurrent: true, swapDeadline: term.swapDeadline },
      { $inc: { __v: 1 } },
      { session, timestamps: false },
    ),
    1,
  );
  requireMatches(
    await ScheduleTemplate.updateMany(
      { _id: { $in: templates }, term: term._id, isPublished: true },
      { $inc: { __v: 1 } },
      { session, timestamps: false },
    ),
    3,
  );
  requireMatches(
    await Course.updateMany(
      { _id: { $in: courses } },
      { $inc: { __v: 1 } },
      { session, timestamps: false },
    ),
    courses.length,
  );
  // A rotation keeps the same occupants per slot in aggregate. Seat counts stay the same,
  // including at full capacity. Source locks still serialize with assignments and slot edits.
  const slots = [
    ...new Map(
      cycle.flatMap(({ slots }) => slots).map((slot) => [String(slot._id), slot]),
    ).values(),
  ];
  await lockSlotSources(slots, session);

  for (const [index, { schedule }] of cycle.entries()) {
    const destination = cycle[(index + 1) % cycle.length].schedule;
    requireMatches(
      await StudentSchedule.updateOne(
        {
          _id: schedule._id,
          student: schedule.student,
          term: term._id,
          version: schedule.version,
          template: schedule.template._id,
        },
        {
          $set: {
            template: destination.template._id,
            items: scheduleItemsForRotation(destination),
          },
          $inc: { version: 1 },
        },
        { session, runValidators: true },
      ),
      1,
    );
  }

  // This writes each participant's User record in the same transaction, so a concurrent role or
  // activation change conflicts. The completed proposal is the student-owned swap audit record.
  for (const { participant } of cycle) {
    await recomputeWorkflowStatus(participant.student, session);
  }
}
