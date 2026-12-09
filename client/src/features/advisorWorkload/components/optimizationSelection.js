// Rebuild the projection from the baseline. The API's "after" values represent the full plan.
export function projectSelection(plan, selectedIds, overrides = {}) {
  const selected = new Set(selectedIds);
  const loads = new Map(plan.advisorChanges.map((row) => [row._id, row.before]));
  let points = 0;
  for (const entry of plan.recommendations) {
    if (!selected.has(entry.caseId)) continue;
    points += entry.points;
    const source = entry.currentAdvisor?._id;
    const recipient = overrides[entry.caseId]?.recipientId || entry.proposedAdvisor._id;
    if (loads.has(source)) loads.set(source, loads.get(source) - entry.points);
    loads.set(recipient, loads.get(recipient) + entry.points);
  }
  const advisors = plan.advisorChanges.map((row) => {
    const after = loads.get(row._id);
    return {
      ...row,
      after,
      utilizationAfter: row.effectiveCapacity
        ? Math.round((after * 100) / row.effectiveCapacity)
        : null,
      overloadAfter: Math.max(0, after - row.effectiveCapacity),
    };
  });
  return {
    count: selected.size,
    points,
    advisors,
    remaining: advisors.reduce((sum, row) => sum + row.overloadAfter, 0),
    reduction: advisors.reduce((sum, row) => sum + row.overloadBefore - row.overloadAfter, 0),
  };
}
