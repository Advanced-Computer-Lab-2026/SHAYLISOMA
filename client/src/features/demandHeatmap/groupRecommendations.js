import { groupUtilization } from './groupUtilization.js';

// EF-14
export function recommendGroupChanges(offering, thresholds) {
  const demand = offering.recordedDemand?.uniqueStudents;
  if (!Number.isInteger(demand) || demand < 0) return [];

  const groupsByType = Map.groupBy(offering.groups, (group) => group.type);
  return [...groupsByType.entries()].flatMap(([type, groups]) => {
    if (
      groups.some(
        ({ capacity, assignedCount }) =>
          !Number.isInteger(capacity) ||
          capacity <= 0 ||
          !Number.isInteger(assignedCount) ||
          assignedCount < 0,
      )
    ) {
      return [];
    }

    // Lecture, tutorial and lab seats are separate resources.
    const freeSeats = groups.reduce(
      (total, { capacity, assignedCount }) => total + capacity - assignedCount,
      0,
    );
    const shortfall = demand - freeSeats;
    if (shortfall > 0) {
      return [{ type, shortfall, kind: 'expand' }];
    }

    const candidates = groups
      .filter(
        (group) => groupUtilization(group.occupancyPercentage, thresholds) === 'Underutilized',
      )
      .sort((a, b) => a.assignedCount - b.assignedCount);
    for (const source of candidates) {
      // Retain enough seats for recorded demand after removing the source group.
      if (freeSeats - source.capacity < demand) continue;
      const target = groups.find(
        (group) =>
          group._id !== source._id &&
          ((group.assignedCount + source.assignedCount) / group.capacity) * 100 < thresholds.over,
      );
      if (target) return [{ type, source, target, kind: 'consolidate' }];
    }
    return [];
  });
}
