export const ADVISOR_PAGE_SIZE = 10;
export const normalizeAdvisorSearch = (value) => value.trim().toLowerCase();

function compare(a, b) {
  if (a === b) return 0;
  if (a === null || a === undefined) return 1;
  if (b === null || b === undefined) return -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), 'en', { numeric: true, sensitivity: 'base' });
}

export function advisorComparisonPage(advisors, { query, sort, page }) {
  const matching = query
    ? advisors.filter(({ fullName }) => fullName.toLowerCase().includes(query))
    : advisors;
  const field = sort?.replace(/^-/, '');
  const direction = sort?.startsWith('-') ? -1 : 1;
  const ordered = field
    ? matching.toSorted((a, b) => direction * compare(a[field], b[field]))
    : matching;
  const current = Math.min(page, Math.max(1, Math.ceil(ordered.length / ADVISOR_PAGE_SIZE)));
  const start = (current - 1) * ADVISOR_PAGE_SIZE;
  return {
    rows: ordered.slice(start, start + ADVISOR_PAGE_SIZE),
    total: ordered.length,
    page: current,
  };
}

export function changeAdvisorSearch(state, search) {
  const changed = normalizeAdvisorSearch(state.search) !== normalizeAdvisorSearch(search);
  return { ...state, search, page: changed ? 1 : state.page };
}
