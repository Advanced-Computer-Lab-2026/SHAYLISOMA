import { AcademicTerm } from '../models/AcademicTerm.js';
import { CourseOffering } from '../models/CourseOffering.js';
import { Slot } from '../models/Slot.js';
import { AppError } from '../utils/AppError.js';

const timeOverlaps = (left, right) =>
  left.day === right.day && left.startTime < right.endTime && right.startTime < left.endTime;

const slotLabel = (slot) => `${slot.type.toLowerCase()} group ${slot.groupNumber}`;
const courseCode = (slot, courseCodes) =>
  slot.course?.code ?? courseCodes.get(String(slot.course)) ?? 'Unknown course';
const instructorKeys = (offering) =>
  new Map(
    (offering?.instructors ?? [])
      .filter(Boolean)
      .map((name) => [name.trim().toLowerCase(), name.trim()]),
  );

function describeClash(
  type,
  sourceSlot,
  sourceMeeting,
  otherSlot,
  otherOffering,
  otherMeeting,
  courseCodes,
  instructor,
) {
  return {
    type,
    course: courseCode(sourceSlot, courseCodes),
    slot: slotLabel(sourceSlot),
    meeting: sourceMeeting,
    instructor: instructor ?? null,
    clashesWith: {
      course: courseCode(otherSlot, courseCodes),
      slot: slotLabel(otherSlot),
      meeting: otherMeeting,
      offeringId: String(otherOffering._id),
    },
  };
}

function findConflicts(copySlots, targetSlots, offeringById, courseCodes) {
  const conflicts = [];
  const allSlots = [...targetSlots, ...copySlots];
  const copyIds = new Set(copySlots.map((slot) => String(slot._id)));

  for (let index = 0; index < copySlots.length; index++) {
    const slot = copySlots[index];
    const offering = offeringById.get(String(slot.offering));
    for (const other of allSlots) {
      if (String(slot._id) === String(other._id)) continue;
      // Check a copied/copied pair once; target slots are always checked against each copy.
      if (copyIds.has(String(other._id)) && String(other._id) < String(slot._id)) continue;
      const otherOffering = offeringById.get(String(other.offering));
      if (!otherOffering) continue;
      const sharedInstructors = [...instructorKeys(offering).entries()].filter(([key]) =>
        instructorKeys(otherOffering).has(key),
      );

      for (const meeting of slot.meetings) {
        for (const otherMeeting of other.meetings) {
          if (!timeOverlaps(meeting, otherMeeting)) continue;
          if (meeting.room && meeting.room === otherMeeting.room) {
            conflicts.push(
              describeClash(
                'ROOM',
                slot,
                meeting,
                other,
                otherOffering,
                otherMeeting,
                courseCodes,
              ),
            );
          }
          for (const [, instructor] of sharedInstructors) {
            conflicts.push(
              describeClash(
                'INSTRUCTOR',
                slot,
                meeting,
                other,
                otherOffering,
                otherMeeting,
                courseCodes,
                instructor,
              ),
            );
          }
        }
      }
    }
  }

  return conflicts;
}

async function duplicateOnce({ sourceTermId, targetTermId }) {
  return CourseOffering.db.transaction(async (session) => {
    const [sourceTerm, targetTerm] = await Promise.all([
      AcademicTerm.findById(sourceTermId).session(session),
      AcademicTerm.findById(targetTermId).session(session),
    ]);
    if (!sourceTerm) throw new AppError(404, 'Source academic term not found');
    if (!targetTerm) throw new AppError(404, 'Target academic term not found');
    if (String(sourceTerm._id) === String(targetTerm._id)) {
      throw new AppError(400, 'Source and target terms must be different');
    }
    if (new Date(sourceTerm.endDate) >= new Date(targetTerm.startDate)) {
      throw new AppError(400, 'The source term must be earlier than the target term');
    }

    const sourceOfferings = await CourseOffering.find({ term: sourceTerm._id })
      .populate('course', 'code name')
      .session(session);
    const targetOfferings = await CourseOffering.find({ term: targetTerm._id })
      .populate('course', 'code name')
      .session(session);
    const courseCodes = new Map(
      [...sourceOfferings, ...targetOfferings].map((offering) => [
        String(offering.course._id ?? offering.course),
        offering.course.code,
      ]),
    );
    const targetCourseIds = new Set(targetOfferings.map((offering) => String(offering.course._id)));
    const sourceIds = sourceOfferings.map((offering) => offering._id);
    const sourceSlots = await Slot.find({ offering: { $in: sourceIds } })
      .populate('course', 'code')
      .session(session);
    const slotsByOffering = new Map();
    for (const slot of sourceSlots) {
      const key = String(slot.offering);
      slotsByOffering.set(key, [...(slotsByOffering.get(key) ?? []), slot]);
    }

    const copied = [];
    const skipped = [];
    const copiedSlots = [];
    const offeringById = new Map();

    for (const source of sourceOfferings) {
      const courseId = String(source.course._id);
      if (targetCourseIds.has(courseId)) {
        skipped.push({
          course: source.course.code,
          reason: 'Offering already exists in target term',
        });
        continue;
      }

      const [created] = await CourseOffering.create(
        [
          {
            course: source.course._id,
            term: targetTerm._id,
            instructors: source.instructors,
            eligibleGroups: source.eligibleGroups.map(({ major, semester }) => ({
              major,
              semester,
            })),
            isPublished: false,
          },
        ],
        { session },
      );
      offeringById.set(String(created._id), created);

      const newSlots = (slotsByOffering.get(String(source._id)) ?? []).map((slot) => ({
        offering: created._id,
        course: source.course._id,
        term: targetTerm._id,
        type: slot.type,
        groupNumber: slot.groupNumber,
        meetings: slot.meetings.map(({ day, startTime, endTime, room }) => ({
          day,
          startTime,
          endTime,
          room,
        })),
        capacity: slot.capacity,
        assignedCount: 0,
      }));
      const createdSlots = newSlots.length ? await Slot.create(newSlots, { session }) : [];
      copiedSlots.push(...createdSlots);
      copied.push({
        offeringId: String(created._id),
        course: source.course.code,
        slots: createdSlots.length,
      });
      targetCourseIds.add(courseId);
    }

    const targetSlotRecords = targetOfferings.length
      ? await Slot.find({ offering: { $in: targetOfferings.map((offering) => offering._id) } })
          .populate('course', 'code')
          .session(session)
      : [];
    const allOfferings = [...targetOfferings, ...offeringById.values()];
    const conflictOfferingById = new Map(
      allOfferings.map((offering) => [String(offering._id), offering]),
    );
    const conflicts = findConflicts(
      copiedSlots,
      targetSlotRecords,
      conflictOfferingById,
      courseCodes,
    );

    return {
      sourceTerm: { season: sourceTerm.season, academicYear: sourceTerm.academicYear },
      targetTerm: { season: targetTerm.season, academicYear: targetTerm.academicYear },
      summary: { copied: copied.length, skipped: skipped.length, conflicts: conflicts.length },
      copied,
      skipped,
      conflicts,
    };
  });
}

// REQ-24: after a concurrent duplicate-key race, retry to observe and skip the winner's offerings.
export async function duplicateCourseOfferings(input) {
  try {
    return await duplicateOnce(input);
  } catch (error) {
    if (error.code !== 11000) throw error;
    return duplicateOnce(input);
  }
}
