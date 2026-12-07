import { SLOT_TYPES } from '../constants/enums.js';
import { CourseOffering } from '../models/CourseOffering.js';
import { Slot } from '../models/Slot.js';

const SEAT_BASIS_TYPES = [SLOT_TYPES.LECTURE, SLOT_TYPES.TUTORIAL, SLOT_TYPES.LAB];

function percentage(assignedCount, capacity) {
  return capacity > 0 ? (assignedCount / capacity) * 100 : null;
}

function summarizeOffering({ groups: slots, ...offering }) {
  const groups = slots.map(({ assignedCount = 0, capacity, ...group }) => ({
    ...group,
    assignedCount,
    capacity,
    occupancyPercentage: percentage(assignedCount, capacity),
  }));

  // Match the Course Offerings seat summary and count seats from a single session type.
  const basisType = SEAT_BASIS_TYPES.find((type) => groups.some((group) => group.type === type));
  const basisGroups = groups.filter((group) => group.type === basisType);
  const assignedCount = basisGroups.reduce((total, group) => total + group.assignedCount, 0);
  const capacity = basisGroups.reduce((total, group) => total + group.capacity, 0);

  return {
    ...offering,
    basisType: basisType ?? null,
    assignedCount,
    capacity,
    occupancyPercentage: percentage(assignedCount, capacity),
    groups,
  };
}

// EF-09
export async function getOccupancy() {
  const offerings = await CourseOffering.aggregate([
    { $sort: { term: -1, course: 1, _id: 1 } },
    { $project: { course: 1, term: 1 } },
    {
      $lookup: {
        from: Slot.collection.name,
        localField: '_id',
        foreignField: 'offering',
        pipeline: [
          { $sort: { type: 1, groupNumber: 1 } },
          { $project: { type: 1, groupNumber: 1, assignedCount: 1, capacity: 1 } },
        ],
        as: 'groups',
      },
    },
  ]);
  await CourseOffering.populate(offerings, [
    { path: 'course', select: 'code name', options: { lean: true } },
    { path: 'term', select: 'season academicYear', options: { lean: true } },
  ]);
  return { offerings: offerings.map(summarizeOffering) };
}
