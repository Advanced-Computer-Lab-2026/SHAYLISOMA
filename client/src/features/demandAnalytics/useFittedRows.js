import { useCallback, useState } from 'react';

export function useFittedRows(rowHeight, reservedHeight, maxRows = 15) {
  const [rows, setRows] = useState(1);
  const tableRef = useCallback(
    (element) => {
      if (!element) return;
      const observer = new ResizeObserver(([entry]) => {
        const height = entry.contentRect.height - reservedHeight;
        setRows(Math.min(maxRows, Math.max(1, Math.floor(height / rowHeight))));
      });
      observer.observe(element);
      return () => observer.disconnect();
    },
    [rowHeight, reservedHeight, maxRows],
  );
  return [rows, tableRef];
}
