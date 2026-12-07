import { CourseOffering } from '../models/CourseOffering.js';
import { Slot } from '../models/Slot.js';

// EF-11 / EF-12 — only metadata missing from the existing occupancy report.
export async function getDemandHeatmapMetadata() {
  const [offerings, slots] = await Promise.all([
    CourseOffering.find().select('course eligibleGroups').populate('course', 'faculty').lean(),
    Slot.find().select('offering meetings').lean(),
  ]);
  return {
    offerings: offerings.map(({ _id, course, eligibleGroups }) => ({
      offeringId: _id,
      faculty: course?.faculty ?? null,
      semesters: [...new Set((eligibleGroups ?? []).map(({ semester }) => semester))]
        .filter(Number.isInteger)
        .sort((a, b) => a - b),
    })),
    groups: slots.map(({ _id, offering, meetings }) => ({
      groupId: _id,
      offeringId: offering,
      meetings: (meetings ?? []).map(({ day, startTime, endTime, room }) => ({
        day,
        startTime,
        endTime,
        room,
      })),
    })),
    batchAvailable: false,
  };
}
