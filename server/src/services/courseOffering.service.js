// Owner: Person 6 (Course offerings) — Reqs 22–27
import { CourseOffering } from '../models/CourseOffering.js';
import { Slot } from '../models/Slot.js';
import { Course } from '../models/Course.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { AcademicTerm } from '../models/AcademicTerm.js';
import { AppError } from '../utils/AppError.js';
import { paginate } from '../utils/query.js';

/**
 * Validates if a slot creates a room conflict.
 * Interpretation: Same room + Overlapping time = Conflict.
 */
async function checkRoomConflict(slotId, meeting, termId, session = null) {
  const { day, startTime, endTime, room } = meeting;
  if (!room) return;

  const conflict = await Slot.findOne({
    _id: { $ne: slotId },
    term: termId,
    meetings: {
      $elemMatch: {
        day,
        room,
        startTime: { $lt: endTime },
        endTime: { $gt: startTime },
      },
    },
  }).session(session);

  if (conflict) {
    throw new AppError(409, `Room ${room} is already occupied during this time`);
  }
}

async function validatePublicationChange(offeringId, nextState, session) {
  // REQ-27 / REQ-30: schedules now exist; unpublishing must not invalidate them.
  if (nextState) return;
  const slots = await Slot.find({ offering: offeringId }).select('_id').session(session);
  if (
    await StudentSchedule.exists({ 'items.slots': { $in: slots.map((slot) => slot._id) } }).session(
      session,
    )
  ) {
    throw new AppError(
      409,
      'Move or remove the student schedule assignments before unpublishing this offering',
    );
  }
}

export async function createOffering(input) {
  return CourseOffering.db.transaction(async (session) => {
    // Verify references exist
    const courseExists = await Course.exists({ _id: input.course }).session(session);
    if (!courseExists) throw new AppError(404, 'Referenced course not found');

    const termExists = await AcademicTerm.exists({ _id: input.term }).session(session);
    if (!termExists) throw new AppError(404, 'Referenced academic term not found');

    const offering = await CourseOffering.create([input], { session });
    const createdOffering = offering[0];

    if (input.slots) {
      for (const s of input.slots) {
        // Check for conflicts with other slots in the DB AND within this request
        for (const meeting of s.meetings) {
          await checkRoomConflict(null, meeting, input.term, session);
        }

        await Slot.create([{
          ...s,
          offering: createdOffering._id,
          course: input.course,
          term: input.term,
        }], { session });
      }
    }

    return createdOffering;
  });
}

export async function listOfferings(query) {
  // Use the CourseOffering model for pagination.
  // Merge any provided query filters (like termId) into the MongoDB filter.
  const filter = {};
  if (query.term) filter.term = query.term;
  if (query.isPublished !== undefined) filter.isPublished = query.isPublished === 'true';

  return paginate(CourseOffering, filter, {
    query: query,
    sortable: ['isPublished'],
  });
}

export async function getOffering(id) {
  const offering = await CourseOffering.findById(id);
  if (!offering) throw new AppError(404, 'Course offering not found');

  const slots = await Slot.find({ offering: id }).sort({ type: 1, groupNumber: 1 });

  return {
    ...offering.toObject(),
    slots,
  };
}

export async function updateOffering(id, input) {
  try {
    return await CourseOffering.db.transaction(async (session) => {
      const { slots, ...offeringFields } = input;
      const offering = await CourseOffering.findById(id).session(session);
      if (!offering) throw new AppError(404, 'Course offering not found');

      if (input.isPublished !== undefined) {
        await validatePublicationChange(id, input.isPublished, session);
      }

      // Verify referenced entities if they are being changed
      if (input.course || input.term) {
        const courseExists = input.course
          ? await Course.exists({ _id: input.course }).session(session)
          : true;
        const termExists = input.term
          ? await AcademicTerm.exists({ _id: input.term }).session(session)
          : true;

        if (!courseExists) throw new AppError(404, 'Referenced course not found');
        if (!termExists) throw new AppError(404, 'Referenced academic term not found');
      }

      const updated = await CourseOffering.findOneAndUpdate(
        { _id: id },
        { $set: offeringFields },
        { returnDocument: 'after', runValidators: true, session },
      );

      // Sync denormalized fields in Slots if course or term changed
      if (input.course || input.term) {
        await Slot.updateMany(
          { offering: id },
          {
            $set: {
              course: input.course || offering.course,
              term: input.term || offering.term,
            },
          },
          { session },
        );
      }

      // REQ-25: slots are separate documents; create additions in the offering transaction.
      // Existing slots retain their dedicated update endpoint and assigned-student counts.
      for (const slot of slots ?? []) {
        if (slot._id) {
          if (!(await Slot.exists({ _id: slot._id, offering: id }).session(session))) {
            throw new AppError(404, 'Slot not found in this offering');
          }
          continue;
        }
        for (const meeting of slot.meetings) {
          await checkRoomConflict(null, meeting, updated.term, session);
        }
        await Slot.create(
          [
            {
              ...slot,
              offering: updated._id,
              course: updated.course,
              term: updated.term,
            },
          ],
          { session },
        );
      }
      return updated;
    });
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError(409, 'An offering or slot with these identifiers already exists');
    }
    throw error;
  }
}

export async function updateSlot(slotId, input) {
  const slot = await Slot.findById(slotId);
  if (!slot) throw new AppError(404, 'Slot not found');

  if (input.capacity !== undefined && slot.assignedCount > input.capacity) {
    throw new AppError(409, 'Capacity cannot be reduced below the number of assigned students');
  }

  if (input.meetings) {
    for (const meeting of input.meetings) {
      await checkRoomConflict(slotId, meeting, slot.term);
    }
  }

  // REQ-25 / REQ-30: recheck reserved seats atomically; assignment may finish after our read.
  const updated = await Slot.findOneAndUpdate(
    {
      _id: slotId,
      ...(input.capacity !== undefined && { assignedCount: { $lte: input.capacity } }),
    },
    { $set: input },
    { returnDocument: 'after', runValidators: true },
  );
  if (!updated) {
    throw new AppError(409, 'This slot changed. Reload before changing its capacity');
  }
  return updated;
}

export async function deleteOffering(id) {
  return CourseOffering.db.transaction(async (session) => {
    const offering = await CourseOffering.findById(id).session(session);
    if (!offering) throw new AppError(404, 'Course offering not found');

    const hasStudents = await Slot.exists({ offering: id, assignedCount: { $gt: 0 } }).session(session);
    if (hasStudents) {
      throw new AppError(409, 'Cannot delete offering: one or more slots have assigned students');
    }

    await Slot.deleteMany({ offering: id }, { session });
    const deleted = await CourseOffering.findOneAndDelete({ _id: id }, { session });

    return { _id: deleted._id };
  });
}

export async function deleteSlot(slotId) {
  const slot = await Slot.findById(slotId);
  if (!slot) throw new AppError(404, 'Slot not found');

  if (slot.assignedCount > 0) {
    throw new AppError(409, 'Cannot delete slot: students are already assigned to it');
  }

  return Slot.findOneAndDelete({ _id: slotId });
}
