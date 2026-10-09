// Owner: Person 6 (Course offerings) — Reqs 22–27
import { CourseOffering } from '../models/CourseOffering.js';
import { Slot } from '../models/Slot.js';
import { Course } from '../models/Course.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { ScheduleTemplate } from '../models/ScheduleTemplate.js';
import { AcademicTerm } from '../models/AcademicTerm.js';
import { AppError } from '../utils/AppError.js';
import { paginate, searchFilter } from '../utils/query.js';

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

// Schedule groups (templates) that use any of these slots, e.g. "CS 5 group 2"
async function templatesUsing(slotIds, session, extra = {}) {
  return ScheduleTemplate.find({ slots: { $in: slotIds }, ...extra })
    .select('major semester groupNumber')
    .session(session);
}

const groupNames = (templates) =>
  templates.map((t) => `${t.major} ${t.semester} group ${t.groupNumber}`).join(', ');

async function validatePublicationChange(offeringId, nextState, session) {
  // REQ-27 / REQ-30: schedules now exist; unpublishing must not invalidate them.
  if (nextState) return;
  const slots = await Slot.find({ offering: offeringId }).select('_id').session(session);
  const slotIds = slots.map((slot) => slot._id);
  if (await StudentSchedule.exists({ 'items.slots': { $in: slotIds } }).session(session)) {
    throw new AppError(
      409,
      'Move or remove the student schedule assignments before unpublishing this offering',
    );
  }
  // A published schedule group may only contain published offerings (REQ-28)
  const published = await templatesUsing(slotIds, session, { isPublished: true });
  if (published.length) {
    throw new AppError(
      409,
      `Unpublish or edit these schedule groups first: ${groupNames(published)}`,
    );
  }
}

// REQ-26: a slot inside a schedule group must not disappear from under it
async function assertNotInTemplates(slotIds, session) {
  const templates = await templatesUsing(slotIds, session);
  if (templates.length) {
    throw new AppError(
      409,
      `Remove this from these schedule groups first: ${groupNames(templates)}`,
    );
  }
}

const overlaps = (a, b) => a.day === b.day && a.startTime < b.endTime && b.startTime < a.endTime;

// REQ-25: new meeting times must not clash with the other slots of any schedule group or
// student schedule that contains this slot
async function assertNoTimetableClash(slot, meetings) {
  const [templates, schedules] = await Promise.all([
    ScheduleTemplate.find({ slots: slot._id }).select('slots major semester groupNumber'),
    StudentSchedule.find({ 'items.slots': slot._id }).select('items.slots'),
  ]);
  const otherIds = new Set();
  for (const template of templates) template.slots.forEach((id) => otherIds.add(String(id)));
  for (const schedule of schedules)
    schedule.items.forEach((item) => item.slots.forEach((id) => otherIds.add(String(id))));
  otherIds.delete(String(slot._id));
  if (!otherIds.size) return;
  const others = await Slot.find({ _id: { $in: [...otherIds] } })
    .select('meetings type groupNumber')
    .populate('course', 'code');
  for (const other of others) {
    const clash = other.meetings.find((m) => meetings.some((n) => overlaps(m, n)));
    if (clash) {
      throw new AppError(
        409,
        `This time clashes with ${other.course?.code ?? 'another course'} ${other.type.toLowerCase()} group ${other.groupNumber} (${clash.day} ${clash.startTime}) in a schedule that uses this slot`,
      );
    }
  }
}

// Creates slots for an offering; the room check also covers the slots created just before
async function createSlots(slots, offering, session) {
  for (const s of slots) {
    for (const meeting of s.meetings) {
      await checkRoomConflict(null, meeting, offering.term, session);
    }
    try {
      await Slot.create(
        [{ ...s, offering: offering._id, course: offering.course, term: offering.term }],
        { session },
      );
    } catch (error) {
      if (error.code === 11000) {
        throw new AppError(
          409,
          `${s.type.toLowerCase()} group ${s.groupNumber} already exists in this offering`,
        );
      }
      throw error;
    }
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

    if (input.slots) await createSlots(input.slots, createdOffering, session);

    return createdOffering;
  });
}

export async function listOfferings(query) {
  // Use the CourseOffering model for pagination.
  // Merge any provided query filters (like termId) into the MongoDB filter.
  const filter = {};
  if (query.term) filter.term = query.term;
  // REQ-23: the search box finds offerings by course code or name
  if (query.search) {
    const courses = await Course.find(searchFilter(query.search, ['code', 'name'])).select('_id');
    filter.course = { $in: courses.map((course) => course._id) };
  }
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

export async function updateOffering(id, { slots: newSlots, ...input }) {
  return CourseOffering.db.transaction(async (session) => {
    const offering = await CourseOffering.findById(id).session(session);
    if (!offering) throw new AppError(404, 'Course offering not found');

    // Moving an offering to another course or term would move its students' and schedule
    // groups' slots with it
    const movesOffering =
      (input.course && String(input.course) !== String(offering.course)) ||
      (input.term && String(input.term) !== String(offering.term));
    if (movesOffering) {
      const slotIds = (await Slot.find({ offering: id }).select('_id').session(session)).map(
        (slot) => slot._id,
      );
      if (
        (await Slot.exists({ offering: id, assignedCount: { $gt: 0 } }).session(session)) ||
        (await StudentSchedule.exists({ 'items.slots': { $in: slotIds } }).session(session))
      ) {
        throw new AppError(409, 'Students are assigned to this offering, so its course and term cannot change');
      }
      await assertNotInTemplates(slotIds, session);
    }

    if (input.isPublished !== undefined) {
      await validatePublicationChange(id, input.isPublished, session);
    }

    // Verify referenced entities if they are being changed
    if (input.course || input.term) {
      const courseExists = input.course ? await Course.exists({ _id: input.course }).session(session) : true;
      const termExists = input.term ? await AcademicTerm.exists({ _id: input.term }).session(session) : true;

      if (!courseExists) throw new AppError(404, 'Referenced course not found');
      if (!termExists) throw new AppError(404, 'Referenced academic term not found');
    }

    const updated = Object.keys(input).length
      ? await CourseOffering.findOneAndUpdate(
          { _id: id },
          { $set: input },
          { returnDocument: 'after', runValidators: true, session },
        )
      : offering;

    // REQ-25: "Add slot" in the edit form sends only the new slots
    if (newSlots?.length) await createSlots(newSlots, updated, session);

    // Sync denormalized fields in Slots if course or term changed
    if (input.course || input.term) {
      await Slot.updateMany(
        { offering: id },
        {
          $set: {
            course: input.course || offering.course,
            term: input.term || offering.term
          }
        },
        { session }
      );
    }

    return updated;
  });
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
    await assertNoTimetableClash(slot, input.meetings);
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

    const slotIds = (await Slot.find({ offering: id }).select('_id').session(session)).map(
      (slot) => slot._id,
    );
    if (await StudentSchedule.exists({ 'items.slots': { $in: slotIds } }).session(session)) {
      throw new AppError(409, 'Cannot delete offering: it is part of a student schedule');
    }
    await assertNotInTemplates(slotIds, session);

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
  await assertNotInTemplates([slot._id]);

  // Recheck atomically: a student may have been assigned after the read above
  const deleted = await Slot.findOneAndDelete({ _id: slotId, assignedCount: 0 });
  if (!deleted) throw new AppError(409, 'Cannot delete slot: students are already assigned to it');
  return deleted;
}
