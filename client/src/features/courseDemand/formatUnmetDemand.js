const count = new Intl.NumberFormat();

export function formatUnmetDemand(row, loading) {
  if (loading) return 'Loading…';
  return Number.isInteger(row?.uniqueStudents) ? count.format(row.uniqueStudents) : 'Unavailable';
}
