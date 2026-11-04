const filterNames = ['advisor', 'decision', 'settlementOption', 'settlementStatus'];

function matchesFilters(request, filters) {
  const advisor = request.advisor?._id ?? request.advisor;
  return (
    (!filters.advisor || String(advisor) === filters.advisor) &&
    (!filters.decision || request.decision === filters.decision) &&
    (!filters.settlementStatus || request.settlementStatus === filters.settlementStatus) &&
    (!filters.settlementOption ||
      (filters.settlementOption === 'UNSELECTED'
        ? request.settlementOption === null || request.settlementOption === undefined
        : request.settlementOption === filters.settlementOption))
  );
}

// REQ-84–86: existing endpoints accept either search or filters. For their intersection,
// filter ALL server search matches before slicing, so totals and later pages stay correct.
export async function listCoordinatorRequests(query, { listRequests, filterRequests }) {
  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  const search = query.search ?? '';
  const filters = Object.fromEntries(
    filterNames.filter((name) => Boolean(query[name])).map((name) => [name, query[name]]),
  );
  if (!Object.keys(filters).length) return listRequests({ search, page, limit });
  if (!search.trim()) return filterRequests({ ...filters, page, limit });

  const matches = new Map();
  let searchPage = 1;
  let fetched = 0;
  let total = Infinity;
  while (fetched < total) {
    const response = await listRequests({ search, page: searchPage, limit: 100 });
    const rows = response.data;
    if (!Array.isArray(rows) || !Number.isFinite(response.meta?.total))
      throw new Error('Unable to read the request list. Reload and try again.');
    for (const row of rows) matches.set(row._id, row);
    fetched += rows.length;
    total = response.meta.total;
    if (rows.length === 0) break;
    searchPage += 1;
  }
  const rows = [...matches.values()].filter((row) => matchesFilters(row, filters));
  return {
    data: rows.slice((page - 1) * limit, page * limit),
    meta: { page, limit, total: rows.length },
  };
}
