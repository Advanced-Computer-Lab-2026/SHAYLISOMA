import { AcademicTerm } from '../models/AcademicTerm.js';
import { CourseOffering } from '../models/CourseOffering.js';
import { Slot } from '../models/Slot.js';
import { AppError } from '../utils/AppError.js';
import { shiftTimeline } from './courseTimeline.js';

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
    offeringId: String(sourceSlot.offering),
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

  for (const slot of copySlots) {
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
              describeClash('ROOM', slot, meeting, other, otherOffering, otherMeeting, courseCodes),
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

async function loadDuplication({ sourceTermId, targetTermId }, session) {
  const sourceTerm = await AcademicTerm.findById(sourceTermId).session(session);
  const targetTerm = await AcademicTerm.findById(targetTermId).session(session);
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
  const targetCourseIds = new Set(targetOfferings.map((offering) => String(offering.course._id)));
  const offerings = [...sourceOfferings, ...targetOfferings];
  const findSlots = (list) =>
    Slot.find({ offering: { $in: list.map(({ _id }) => _id) } })
      .populate('course', 'code')
      .session(session);
  const sourceSlots = await findSlots(sourceOfferings);
  const targetSlots = targetOfferings.length ? await findSlots(targetOfferings) : [];
  const slotsByOffering = new Map();
  for (const slot of sourceSlots) {
    const key = String(slot.offering);
    if (!slotsByOffering.has(key)) slotsByOffering.set(key, []);
    slotsByOffering.get(key).push(slot);
  }

  const sourceRows = sourceOfferings.map((offering) => ({
    offering,
    slots: slotsByOffering.get(String(offering._id)) ?? [],
    skipped: targetCourseIds.has(String(offering.course._id)),
  }));
  const copySlots = sourceRows.filter((row) => !row.skipped).flatMap((row) => row.slots);
  const offeringById = new Map(offerings.map((offering) => [String(offering._id), offering]));
  const courseCodes = new Map(offerings.map(({ course }) => [String(course._id), course.code]));
  const conflicts = findConflicts(copySlots, targetSlots, offeringById, courseCodes);
  return { sourceTerm, targetTerm, sourceRows, targetCount: targetOfferings.length, conflicts };
}

export async function previewCourseOfferingDuplication(input) {
  const { sourceRows, targetCount, conflicts } = await loadDuplication(input, null);
  const conflictsByOffering = new Map();
  const sourceIds = new Set(
    sourceRows.filter((row) => !row.skipped).map(({ offering }) => String(offering._id)),
  );
  for (const conflict of conflicts) {
    const { offeringId, course, slot, meeting, clashesWith } = conflict;
    if (!conflictsByOffering.has(offeringId)) conflictsByOffering.set(offeringId, []);
    conflictsByOffering.get(offeringId).push(conflict);
    if (sourceIds.has(clashesWith.offeringId) && clashesWith.offeringId !== offeringId) {
      if (!conflictsByOffering.has(clashesWith.offeringId)) {
        conflictsByOffering.set(clashesWith.offeringId, []);
      }
      conflictsByOffering.get(clashesWith.offeringId).push({
        ...conflict,
        ...clashesWith,
        clashesWith: { offeringId, course, slot, meeting },
      });
    }
  }
  return {
    ...input,
    targetCount,
    rows: sourceRows.map(({ offering, slots, skipped }) => ({
      _id: String(offering._id),
      course: { code: offering.course.code, name: offering.course.name },
      instructors: offering.instructors,
      eligibleGroups: offering.eligibleGroups,
      groups: slots.map(({ type }) => type),
      skipped,
      conflicts: conflictsByOffering.get(String(offering._id)) ?? [],
    })),
  };
}

async function duplicateOnce(input) {
  return CourseOffering.db.transaction(async (session) => {
    const { sourceTerm, targetTerm, sourceRows, conflicts } = await loadDuplication(input, session);
    const copied = [];
    const skipped = [];
    const dropped = [];
    const createdIds = new Map();

    for (const { offering: source, slots, skipped: alreadyExists } of sourceRows) {
      if (alreadyExists) {
        skipped.push({
          course: source.course.code,
          reason: 'Offering already exists in target term',
        });
        continue;
      }

      const timeline = shiftTimeline(source.assessments ?? [], sourceTerm, targetTerm);
      if (timeline.dropped.length) {
        dropped.push({
          course: source.course.code,
          reason: `Dropped timeline entries outside target term: ${timeline.dropped.map((title) => `"${title}"`).join(', ')}`,
        });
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
            assessments: timeline.assessments,
            isPublished: false,
          },
        ],
        { session },
      );
      createdIds.set(String(source._id), String(created._id));

      const newSlots = slots.map((slot) => ({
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
      const createdSlots = newSlots.length
        ? await Slot.create(newSlots, { session, ordered: true })
        : [];
      copied.push({
        offeringId: String(created._id),
        course: source.course.code,
        slots: createdSlots.length,
      });
    }

    // Only count drafts this operation created. A clash with an unchanged target offering warns
    // about one new draft, not two offerings.
    const copiedWithConflicts = new Set();
    for (const { offeringId, clashesWith } of conflicts) {
      const createdOfferingId = createdIds.get(offeringId);
      const createdClashingOfferingId = createdIds.get(clashesWith.offeringId);
      if (createdOfferingId) copiedWithConflicts.add(createdOfferingId);
      if (createdClashingOfferingId) copiedWithConflicts.add(createdClashingOfferingId);
    }

    const result = {
      sourceTerm: { season: sourceTerm.season, academicYear: sourceTerm.academicYear },
      targetTerm: { season: targetTerm.season, academicYear: targetTerm.academicYear },
      summary: { copied: copied.length, skipped: skipped.length, conflicts: conflicts.length },
      copied,
      copiedWithConflicts: copiedWithConflicts.size,
      skipped,
      dropped,
      conflicts: conflicts.map((conflict) => ({
        ...conflict,
        offeringId: createdIds.get(conflict.offeringId),
        clashesWith: {
          ...conflict.clashesWith,
          offeringId:
            createdIds.get(conflict.clashesWith.offeringId) ?? conflict.clashesWith.offeringId,
        },
      })),
    };
    if (dropped.length) {
      result.dropped = dropped;
      result.summary.dropped = dropped.length;
    }
    return result;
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
