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
