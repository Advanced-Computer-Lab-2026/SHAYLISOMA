// Helpers for list endpoints: ?search=&page=1&limit=20&sort=-updatedAt (AGENTS.md §5.2)

export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 100;

/** Escape user input before putting it in a RegExp (prevents regex injection). */
export function escapeRegex(text = '') {
  return String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Case-insensitive "contains" match for `search` across several fields. */
export function searchFilter(search, fields) {
  const term = String(search ?? '').trim();
  if (!term) return {};
  const regex = new RegExp(escapeRegex(term), 'i');
  return { $or: fields.map((field) => ({ [field]: regex })) };
}

export function parsePagination(query = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(MAX_LIMIT, Math.max(1, Number.parseInt(query.limit, 10) || DEFAULT_LIMIT));
  return { page, limit, skip: (page - 1) * limit };
}

/**
 * "-updatedAt" -> { updatedAt: -1, _id: -1 }. Only whitelisted fields are allowed.
 * Always ends with _id: many records share the same createdAt (seeds, imports), and without a
 * unique tie-breaker MongoDB may return them in a different order per page, so skip/limit
 * repeats some rows and never shows others.
 */
export function parseSort(sort, allowed = [], fallback = { createdAt: -1 }) {
  let order = fallback;
  if (sort) {
    const desc = sort.startsWith('-');
    const field = desc ? sort.slice(1) : sort;
    if (allowed.includes(field)) order = { [field]: desc ? -1 : 1 };
  }
  return '_id' in order ? order : { ...order, _id: Object.values(order)[0] ?? -1 };
}

/**
 * Runs a paginated query and returns `{ data, meta }`, ready for `res.json(...)`.
 *
 *   const result = await paginate(Course, filter, { query: req.valid.query, sortable: ['code', 'name'] });
 *   res.json(result);
 */
export async function paginate(
  Model,
  filter,
  { query = {}, sortable = [], populate, select } = {},
) {
  const { page, limit, skip } = parsePagination(query);
  const sort = parseSort(query.sort, sortable);
  let cursor = Model.find(filter).sort(sort).skip(skip).limit(limit);
  if (populate) cursor = cursor.populate(populate);
  if (select) cursor = cursor.select(select);
  const [data, total] = await Promise.all([cursor, Model.countDocuments(filter)]);
  return { data, meta: { page, limit, total } };
}
