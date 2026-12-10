// Owner: Person 6 (Course offerings) — Reqs 22–27
import mongoose from 'mongoose';
import { CourseOffering } from '../models/CourseOffering.js';
import { Slot } from '../models/Slot.js';
import { Course } from '../models/Course.js';
import { StudentSchedule } from '../models/StudentSchedule.js';
import { ScheduleTemplate } from '../models/ScheduleTemplate.js';
import { AcademicTerm } from '../models/AcademicTerm.js';
import { AppError } from '../utils/AppError.js';
import { paginate, searchFilter } from '../utils/query.js';
import { slotPopulation } from './scheduleTemplate.service.js';
import { validateScheduleSlots } from './scheduleValidation.js';
import { timelineDateErrors, timelineProblems } from './courseTimeline.js';

// "Lecture group 2"
const slotName = (slot) =>
  `${slot.type[0]}${slot.type.slice(1).toLowerCase()} group ${slot.groupNumber}`;

/**
 * Validates if a slot creates a room conflict.
 * Interpretation: Same room + Overlapping time = Conflict.
 * `field` is the form input to highlight (e.g. "slots.0.meetings.1.room"); `prefix` names the
 * slot being saved when the form holds several ("Lecture group 1: ").
 */
async function checkRoomConflict(slotId, meeting, termId, session = null, { field, prefix = '' } = {}) {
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
  })
    .populate('course', 'code')
    .session(session);

  if (conflict) {
    const taken = conflict.meetings.find(
      (m) => m.day === day && m.room === room && m.startTime < endTime && m.endTime > startTime,
    );
    const owner = `${conflict.course?.code ?? 'another course'} ${slotName(conflict).toLowerCase()}`;
    const message = `Room ${room} is already used by ${owner} on ${taken.day} ${taken.startTime}–${taken.endTime}`;
    throw new AppError(
      409,
      `${prefix}${message}`,
      field ? [{ field, message }] : undefined,
    );
  }
}

// Schedule groups (templates) that use any of these slots, e.g. "CS 5 group 2 tutorial 3"
async function templatesUsing(slotIds, session, extra = {}) {
  return ScheduleTemplate.find({ slots: { $in: slotIds }, ...extra })
    .select('major semester groupNumber tutorialNumber')
    .session(session);
}

const groupNames = (templates) =>
  templates
    .map((t) => `${t.major} ${t.semester} group ${t.groupNumber} tutorial ${t.tutorialNumber ?? 1}`)
    .join(', ');

// REQ-27: an offering can only be published once it has a group for every kind of session its
// course teaches, so students are never scheduled into a course with no lecture or tutorial
async function assertReadyToPublish(offering, session) {
  const [course, slots] = await Promise.all([
    Course.findById(offering.course).select('code lectureHours tutorialHours labHours').session(session),
    Slot.find({ offering: offering._id }).select('type').session(session),
  ]);
  const count = (type) => slots.filter((slot) => slot.type === type).length;
  const needed = [
    ['LECTURE', 'lecture', course?.lectureHours],
    ['TUTORIAL', 'tutorial', course?.tutorialHours],
    ['LAB', 'lab', course?.labHours],
  ].filter(([, , hours]) => Number(hours) > 0);
  const missing = needed.filter(([type]) => count(type) === 0).map(([, name]) => name);
  if (missing.length) {
    const message = `${course?.code ?? 'This offering'} can't be published yet: add at least one ${missing.join(' and one ')} group first.`;
    throw new AppError(409, message, [{ field: 'isPublished', message }]);
  }
  await assertTimelineReady(offering, session, course?.code);
}

// REQ-22 / REQ-25 · Sprint 3: incomplete timelines can be saved in a draft, within the term.
function assertTimelineDates(assessments, term) {
  const errors = timelineDateErrors(assessments, term);
  if (errors.length) throw new AppError(400, 'Some timeline dates are outside the academic term', errors);
}

// Sprint 3 · Survivability score: a published offering always has its timeline (at least the
// midterm and the final, every date inside the term), so a schedule built from published
// offerings can always be scored.
async function assertTimelineReady(offering, session, courseCode, { published = false } = {}) {
  const term = await AcademicTerm.findById(offering.term)
    .select('startDate endDate')
    .session(session);
  const problems = timelineProblems(offering.assessments ?? [], term);
  if (!problems.length) return;
  // already published: the edit is refused, the offering stays as it was
  const why = published ? 'is published, so its timeline must stay complete' : "can't be published yet";
  const message = `${courseCode ?? 'This offering'} ${why}: ${problems.join(', and ')}.`;
  throw new AppError(409, message, [{ field: 'assessments', message }]);
}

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

// REQ-25: a slot used by schedule groups or student schedules must keep every one of them
// valid: same type and group number, and its new meetings may not clash with the other slots
// of those schedules or leave a course without all its meetings (that would hide the schedule
// from its students, REQ-31/49).
async function assertSchedulesStayValid(slot, input) {
  const [templates, schedules] = await Promise.all([
    ScheduleTemplate.find({ slots: slot._id }).select('slots term major semester groupNumber'),
    StudentSchedule.find({ 'items.slots': slot._id }).select('items.slots term'),
  ]);
  if (!templates.length && !schedules.length) return;
  const changes = [];
  if (input.type !== undefined && input.type !== slot.type) changes.push('type');
  if (input.groupNumber !== undefined && input.groupNumber !== slot.groupNumber)
    changes.push('group number');
  if (changes.length) {
    throw new AppError(
      409,
      `This slot is used by ${templates.length} schedule group(s) and ${schedules.length} student schedule(s), so its ${changes.join(' and ')} can't change`,
    );
  }
  if (!input.meetings) return;
  const sets = [
    ...templates.map((t) => ({ ids: t.slots, term: t.term, where: `${t.major} ${t.semester} group ${t.groupNumber} tutorial ${t.tutorialNumber ?? 1}` })),
    ...schedules.map((s) => ({ ids: s.items.flatMap((item) => item.slots), term: s.term, where: 'a student schedule' })),
  ];
  const allIds = [...new Set(sets.flatMap((set) => set.ids.map(String)))];
  const loaded = new Map(
    (await Slot.find({ _id: { $in: allIds } }).populate(slotPopulation)).map((s) => [String(s._id), s]),
  );
  const edited = loaded.get(String(slot._id));
  if (edited) edited.meetings = input.meetings;
  for (const set of sets) {
    const slots = [...new Set(set.ids.map(String))].map((id) => loaded.get(id)).filter(Boolean);
    try {
      validateScheduleSlots(slots, { term: set.term, complete: true });
    } catch (error) {
      if (!(error instanceof AppError)) throw error;
      throw new AppError(409, `This change would break ${set.where}: ${error.message}`);
    }
  }
}

// Creates slots for an offering; the room check also covers the slots created just before.
// Errors name the slot and point at its input in the form ("slots.2.groupNumber").
async function createSlots(slots, offering, session) {
  for (const [index, s] of slots.entries()) {
    if (s._id) continue; // an existing slot sent back by the edit form
    for (const [meetingIndex, meeting] of s.meetings.entries()) {
      await checkRoomConflict(null, meeting, offering.term, session, {
        field: `slots.${index}.meetings.${meetingIndex}.room`,
        prefix: `${slotName(s)}: `,
      });
    }
    try {
      await Slot.create(
        [{ ...s, offering: offering._id, course: offering.course, term: offering.term }],
        { session },
      );
    } catch (error) {
      if (error.code === 11000) {
        throw new AppError(409, `${slotName(s)} already exists in this offering`, [
          { field: `slots.${index}.groupNumber`, message: `${slotName(s)} already exists` },
        ]);
      }
      throw error;
    }
  }
}

// REQ-22: one offering per course per term; the unique index catches simultaneous requests too
// (read outside the transaction: a failed write has already aborted it)
async function duplicateOfferingError(courseId, termId) {
  const [course, term] = await Promise.all([
    Course.findById(courseId).select('code'),
    AcademicTerm.findById(termId).select('season academicYear'),
  ]);
  const message = `${course?.code ?? 'This course'} already has an offering in ${term?.name ?? 'this term'}`;
  return new AppError(409, message, [{ field: 'term', message }]);
}

export async function createOffering(input) {
  return CourseOffering.db.transaction(async (session) => {
    // Verify references exist
    const courseExists = await Course.exists({ _id: input.course }).session(session);
    if (!courseExists) throw new AppError(404, 'Referenced course not found');

    const term = await AcademicTerm.findById(input.term).select('startDate endDate').session(session);
    if (!term) throw new AppError(404, 'Referenced academic term not found');
    if (input.assessments) assertTimelineDates(input.assessments, term);

    let createdOffering;
    try {
      [createdOffering] = await CourseOffering.create([input], { session });
    } catch (error) {
      if (error.code === 11000) throw await duplicateOfferingError(input.course, input.term);
      throw error;
    }

    if (input.slots) await createSlots(input.slots, createdOffering, session);
    if (input.isPublished) await assertReadyToPublish(createdOffering, session);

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
  // A malformed id in the URL is just an offering that doesn't exist
  if (!mongoose.isValidObjectId(id)) throw new AppError(404, 'Course offering not found');
  const offering = await CourseOffering.findById(id);
  if (!offering) throw new AppError(404, 'Course offering not found');

  const slots = await Slot.find({ offering: id }).sort({ type: 1, groupNumber: 1 });

  return {
    ...offering.toObject(),
    slots,
  };
}

export async function updateOffering(id, { slots, ...input }, { ifMatch } = {}) {
  return CourseOffering.db.transaction(async (session) => {
    const offering = await CourseOffering.findById(id).session(session);
    if (!offering) throw new AppError(404, 'Course offering not found');

    // The timeline is replaced as a whole. Recheck the editor's snapshot on transaction retries.
    if (input.assessments && ifMatch && ifMatch !== `"${offering.updatedAt?.toISOString()}"`) {
      throw new AppError(409, 'This offering changed while you were editing. Close the editor, reload the offering and reapply your changes');
    }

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
      const courseExists = input.course
        ? await Course.exists({ _id: input.course }).session(session)
        : true;
      if (!courseExists) throw new AppError(404, 'Referenced course not found');
    }

    if (input.term || input.assessments) {
      const term = await AcademicTerm.findById(input.term ?? offering.term)
        .select('startDate endDate')
        .session(session);
      if (!term) throw new AppError(404, 'Referenced academic term not found');
      assertTimelineDates(input.assessments ?? offering.assessments ?? [], term);
    }

    let updated = offering;
    if (Object.keys(input).length) {
      try {
        updated = await CourseOffering.findOneAndUpdate(
          { _id: id },
          { $set: input },
          { returnDocument: 'after', runValidators: true, session },
        );
      } catch (error) {
        if (error.code === 11000) {
          throw await duplicateOfferingError(input.course ?? offering.course, input.term ?? offering.term);
        }
        throw error;
      }
    }

    // REQ-25: slots with an _id already exist (they keep their own update endpoint and
    // assigned-student counts); only the ones without an _id are created
    for (const slot of slots ?? []) {
      if (slot._id && !(await Slot.exists({ _id: slot._id, offering: id }).session(session))) {
        throw new AppError(404, 'Slot not found in this offering');
      }
    }
    if (slots?.length) await createSlots(slots, updated, session);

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

    // Checked last, so groups added in this same save count
    if (input.isPublished === true && !offering.isPublished) {
      await assertReadyToPublish(updated, session);
    } else if (updated.isPublished && (input.assessments || input.term)) {
      // a published offering keeps a complete timeline when it is edited
      const course = await Course.findById(updated.course).select('code').session(session);
      await assertTimelineReady(updated, session, course?.code, { published: true });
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
    for (const [index, meeting] of input.meetings.entries()) {
      await checkRoomConflict(slotId, meeting, slot.term, null, { field: `meetings.${index}.room` });
    }
  }
  await assertSchedulesStayValid(slot, input);

  // REQ-25 / REQ-30: recheck reserved seats atomically; assignment may finish after our read.
  let updated;
  try {
    updated = await Slot.findOneAndUpdate(
      {
        _id: slotId,
        ...(input.capacity !== undefined && { assignedCount: { $lte: input.capacity } }),
      },
      { $set: input },
      { returnDocument: 'after', runValidators: true },
    );
  } catch (error) {
    if (error.code === 11000) {
      const type = (input.type ?? slot.type).toLowerCase();
      throw new AppError(409, 'Please fix the highlighted fields', [
        {
          field: 'groupNumber',
          message: `${type[0].toUpperCase()}${type.slice(1)} group ${input.groupNumber} already exists in this offering`,
        },
      ]);
    }
    throw error;
  }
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
  if (await StudentSchedule.exists({ 'items.slots': slot._id })) {
    throw new AppError(409, 'Cannot delete slot: it is part of a student schedule or advising draft');
  }

  // Recheck atomically: a student may have been assigned after the read above
  const deleted = await Slot.findOneAndDelete({ _id: slotId, assignedCount: 0 });
  if (!deleted) throw new AppError(409, 'Cannot delete slot: students are already assigned to it');
  return deleted;
}
