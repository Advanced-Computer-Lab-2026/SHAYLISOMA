export function coverageImpactDisplay(request) {
  const impact = request.impact;
  const completeWeights = [request.completed, request.executed].every(
    (metric) => Number.isFinite(metric?.points) && metric.missingPoints === 0,
  );
  return {
    hasSnapshot: Number.isFinite(impact?.before) && Number.isFinite(impact?.after),
    completedOfExecuted: completeWeights
      ? [request.completed.points, request.executed.points]
      : null,
    overloadEliminated: impact?.overloadReduction > 0 && impact.remaining === 0,
  };
}

export function coverageUtilizationScale(requests) {
  return requests.reduce(
    (scale, { impact }) =>
      Math.max(scale, impact?.utilizationBefore ?? 0, impact?.utilizationAfter ?? 0),
    120,
  );
}

export function coverageUtilizationTone(value, comparedTo) {
  if (value > 100) return 'error';
  return Number.isFinite(value) && Number.isFinite(comparedTo) && value < comparedTo
    ? 'success'
    : 'info';
}
