import Card from '@mui/material/Card';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import Box from '@mui/material/Box';
import Pagination from '@mui/material/Pagination';
import TableRow from '@mui/material/TableRow';
// (TableRow is used for the header; body rows are MotionTableRow)
import TableSortLabel from '@mui/material/TableSortLabel';
import Typography from '@mui/material/Typography';
import { useEffect, useState } from 'react';
import { MotionTableRow, STAGGER_LIMIT, duration, ease } from '../../motion';
import EmptyState from './EmptyState';
import ErrorState from './ErrorState';
import LoadingState from './LoadingState';

// Browser-paged lists show 10 rows a page; server-paged lists follow the API's limit (20)
const PAGE_SIZE = 10;
const SERVER_PAGE_SIZE = 20;

/**
 * Every list in the app (AGENTS.md §7.2).
 *
 *   const columns = [
 *     { field: 'code', headerName: 'Code', sortable: true },
 *     { field: 'name', headerName: 'Name' },
 *     { field: 'status', headerName: 'Status', render: (row) => <StatusChip status={row.status} /> },
 *   ];
 *   <DataTable columns={columns} rows={data} loading={loading} error={error} onRetry={reload}
 *              onRowClick={(row) => navigate(`/courses/${row._id}`)} />
 *
 * Server-side paging: pass `total`, `page` (1-based) and `onPageChange(page)`.
 * Server-side sorting: pass `sort` ("-name") and `onSortChange(sort)`.
 * `selectedId` highlights one row (e.g. the student open in a side drawer).
 * Without them, paging and sorting happen in the browser.
 * Long lists are split into pages (10 rows, or the server's 20) with a glass pager underneath.
 */
export default function DataTable({
  columns,
  rows,
  loading = false,
  error,
  onRetry,
  onRowClick,
  selectedId,
  getRowId = (row) => row._id,
  total,
  page,
  onPageChange,
  sort,
  onSortChange,
  fill = true, // false: never stretch to the page height (for pages that scroll)
  emptyTitle = 'Nothing here yet',
  emptyDescription,
  emptyAction,
  emptyIcon,
  pageSize: pageSizeProp,
}) {
  const [localPage, setLocalPage] = useState(1);
  const [localSort, setLocalSort] = useState(null);
  const [animateRows, setAnimateRows] = useState(true);

  const list = rows ?? [];
  const hasRows = list.length > 0;

  // Rows stagger in on the FIRST load only — never on paging, sorting or filtering (§7.5)
  useEffect(() => {
    if (!hasRows) return undefined;
    const timer = setTimeout(() => setAnimateRows(false), 700);
    return () => clearTimeout(timer);
  }, [hasRows]);

  if (loading && !hasRows)
    return <LoadingState variant="table" columns={Math.min(columns.length, 5)} />;
  if (error) return <ErrorState error={error} onRetry={onRetry} />;
  if (!hasRows) {
    return (
      <Card>
        <EmptyState
          icon={emptyIcon}
          title={emptyTitle}
          description={emptyDescription}
          action={emptyAction}
        />
      </Card>
    );
  }

  const serverPaging = typeof total === 'number';
  const pageSize = pageSizeProp ?? (serverPaging ? SERVER_PAGE_SIZE : PAGE_SIZE);
  const activeSort = onSortChange ? sort : localSort;
  const currentPage = serverPaging ? (page ?? 1) : localPage;

  let visibleRows = list;
  if (!onSortChange && localSort) {
    const desc = localSort.startsWith('-');
    const field = desc ? localSort.slice(1) : localSort;
    visibleRows = [...list].sort((a, b) => compare(a[field], b[field]) * (desc ? -1 : 1));
  }
  if (!serverPaging) {
    visibleRows = visibleRows.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  }

  const handleSort = (field) => {
    const next = activeSort === field ? `-${field}` : field;
    if (onSortChange) onSortChange(next);
    else setLocalSort(next);
  };

  const handlePage = (_event, nextPage) => {
    if (serverPaging) onPageChange?.(nextPage);
    else setLocalPage(nextPage);
  };

  const count = serverPaging ? total : list.length;
  // A long table takes the page's leftover height and its rows share it (up to 84px each)
  const fills = fill && visibleRows.length >= 6;

  return (
    <Card
      className={fills ? 'table-fill' : undefined}
      sx={{
        opacity: loading ? 0.6 : 1,
        transition: 'opacity 150ms',
        ...(fills && {
          display: 'flex',
          flexDirection: 'column',
          minHeight: 0,
          maxHeight: visibleRows.length * 84 + 130,
        }),
      }}
      aria-busy={loading}
    >
      <Typography
        variant="caption"
        sx={{ display: { xs: 'block', md: 'none' }, color: 'text.secondary', px: 2, pt: 1 }}
      >
        Swipe the table sideways to see every column.
      </Typography>
      <TableContainer sx={fills ? { flex: 1, minHeight: 0, overflowY: 'auto' } : undefined}>
        <Table sx={fills ? { height: '100%' } : undefined}>
          <TableHead>
            <TableRow>
              {columns.map((column) => {
                const sortField = activeSort?.replace(/^-/, '');
                const isSorted = sortField === column.field;
                return (
                  <TableCell
                    key={column.field}
                    align={column.align}
                    sx={{ width: column.width, minWidth: column.minWidth }}
                    sortDirection={isSorted ? (activeSort.startsWith('-') ? 'desc' : 'asc') : false}
                  >
                    {column.sortable ? (
                      <TableSortLabel
                        active={isSorted}
                        direction={isSorted && activeSort.startsWith('-') ? 'desc' : 'asc'}
                        onClick={() => handleSort(column.field)}
                      >
                        {column.headerName}
                      </TableSortLabel>
                    ) : (
                      column.headerName
                    )}
                  </TableCell>
                );
              })}
            </TableRow>
          </TableHead>
          <TableBody>
            {visibleRows.map((row, index) => {
              const animated = animateRows && index < STAGGER_LIMIT;
              return (
                <MotionTableRow
                  key={getRowId(row)}
                  hover={Boolean(onRowClick)}
                  selected={Boolean(selectedId) && getRowId(row) === selectedId}
                  initial={animated ? { opacity: 0, y: 6 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: duration.base, ease: ease.standard, delay: index * 0.03 }}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  onKeyDown={
                    onRowClick ? (event) => event.key === 'Enter' && onRowClick(row) : undefined
                  }
                  tabIndex={onRowClick ? 0 : undefined}
                  sx={{ cursor: onRowClick ? 'pointer' : 'default' }}
                >
                  {columns.map((column) => (
                    <TableCell
                      key={column.field}
                      align={column.align}
                      sx={{
                        whiteSpace: column.wrap ? 'normal' : 'nowrap',
                        fontVariantNumeric: column.numeric ? 'tabular-nums' : undefined,
                      }}
                    >
                      {column.render ? column.render(row) : (row[column.field] ?? '—')}
                    </TableCell>
                  ))}
                </MotionTableRow>
              );
            })}
          </TableBody>
        </Table>
      </TableContainer>
      {count > pageSize && (
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1.5,
            px: 2.5,
            py: 1.75,
            borderTop: '1px solid rgba(17,17,17,.06)',
            background:
              'var(--advisa-decoration-fill, linear-gradient(180deg, rgba(255,255,255,0), rgba(255,255,255,.35)))',
          }}
        >
          <Typography
            sx={{
              fontSize: '0.875rem',
              color: 'text.secondary',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            Showing {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, count)} of{' '}
            {count.toLocaleString('en-US')}
          </Typography>
          <Pagination
            count={Math.ceil(count / pageSize)}
            page={currentPage}
            onChange={handlePage}
            siblingCount={1}
            aria-label="Pages"
          />
        </Box>
      )}
    </Card>
  );
}

function compare(a, b) {
  if (a === b) return 0;
  if (a === null || a === undefined) return 1;
  if (b === null || b === undefined) return -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), 'en', { numeric: true, sensitivity: 'base' });
}
