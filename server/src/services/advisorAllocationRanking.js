import { canReceiveEvaluationCase } from '../utils/delegatorEvaluationIdentity.js';

// EF-42: lower scores are better. Workload is measured on each advisor's capacity scale.
export const allocationPolicy = {
  relationshipCredit: 25,
  specializationCredit: 15,
};

export function rankAllocationCandidates(advisors, entry, projectedLoads, excludedId) {
  return advisors
    .filter((advisor) => advisor._id !== excludedId)
    .map((advisor) => {
      const before = projectedLoads.get(advisor._id);
      const retainsCase = advisor._id === entry.ownerId;
      const existingRelationship = advisor._id === entry.assignedAdvisorId;
      const specialization = advisor.specializations.includes(entry.kind);
      const capacity = advisor.effectiveCapacity;
      const projected = before + (retainsCase ? 0 : entry.points);
      const exclusions = [...advisor.exclusions];
      if (
        !canReceiveEvaluationCase(advisor.evaluationScope, entry.studentEvaluationScope, entry.kind)
      ) {
        exclusions.push('This evaluation advisor cannot receive this academic case.');
      }
      if (!exclusions.length && (!capacity || projected > capacity)) {
        exclusions.push(
          `Projected workload of ${projected} points exceeds available effective capacity (${capacity} points).`,
        );
      }
      const utilization = capacity ? (projected * 100) / capacity : null;
      const score =
        utilization === null
          ? Infinity
          : utilization -
            (existingRelationship ? allocationPolicy.relationshipCredit : 0) -
            (specialization ? allocationPolicy.specializationCredit : 0);
      return {
        _id: advisor._id,
        fullName: advisor.fullName,
        before,
        projected,
        capacity,
        retainsCase,
        existingRelationship,
        specialization,
        exclusions,
        utilization,
        score,
      };
    })
    .sort(
      (a, b) =>
        Number(Boolean(a.exclusions.length)) - Number(Boolean(b.exclusions.length)) ||
        a.score - b.score ||
        a.utilization - b.utilization ||
        Number(b.retainsCase) - Number(a.retainsCase) ||
        a._id.localeCompare(b._id),
    );
}

export function allocationReasons(candidate, privateCase = false) {
  if (candidate.exclusions.length) return candidate.exclusions;
  const reasons = [
    `Projected workload is ${candidate.projected} of ${candidate.capacity} points (${Math.round(candidate.utilization)}%).`,
  ];
  if (!privateCase && candidate.existingRelationship) reasons.push('Already advises the student.');
  if (candidate.specialization) reasons.push('Has a matching specialization.');
  if (!privateCase && candidate.retainsCase) reasons.push('Already carries this case.');
  return reasons;
}
