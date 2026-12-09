import { matchesCourse } from './demandMetrics.js';

export function groupRecommendations(items, query, term) {
  const groups = new Map();
  for (const item of items) {
    if (query && (!item.course || !matchesCourse(item.course, query))) continue;
    const academicTerm = item.term ?? term;
    const key = JSON.stringify([
      item.course?._id,
      academicTerm?._id,
      item.kind,
      item.priority,
      item.day,
      item.startTime,
      item.endTime,
    ]);
    if (!groups.has(key)) groups.set(key, { key, term: academicTerm, items: [] });
    groups.get(key).items.push(item);
  }
  return [...groups.values()];
}

export function groupRecommendationResults(items, offerings, query, term) {
  const recommendations = groupRecommendations(items, query, term);
  const recommended = new Set(
    recommendations.flatMap(({ items }) =>
      items.map(({ offering, component }) => `${offering}:${component}`),
    ),
  );
  const overbooked = offerings.flatMap(({ _id: offering, course, components }) =>
    Object.entries(components)
      .filter(
        ([component, metrics]) =>
          metrics.assigned > metrics.capacity && !recommended.has(`${offering}:${component}`),
      )
      .map(([component, metrics]) => ({
        offering,
        course,
        component,
        kind: 'overbooked',
        title: 'Review reserved seats',
        evidence: `${metrics.assigned}/${metrics.capacity} seats reserved`,
      })),
  );
  return [...groupRecommendations(overbooked, query, term), ...recommendations];
}
