export function reportCriteria(filters, search, sort, direction) {
  const text = search.trim();
  return { ...filters, ...(text && { search: text }), sort, direction };
}

export function downloadDemandCsv(blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'demand-analytics.csv';
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}
