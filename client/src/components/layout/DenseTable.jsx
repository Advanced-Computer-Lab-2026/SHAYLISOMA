import ArrowDownwardRounded from '@mui/icons-material/ArrowDownwardRounded';
import ChevronLeftRounded from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Skeleton from '@mui/material/Skeleton';
import { useState } from 'react';
import EmptyState from '../common/EmptyState';
import ErrorState from '../common/ErrorState';
import { palette } from '../../theme/tokens';
import { rowRule } from './surfaceTokens';

const PAGE_SIZE = 10;

// A table this long takes the page's leftover height; its rows never grow past MAX_ROW
export const FILL_ROWS = 6;
export const MAX_ROW = 84;

/**
 * The approved dense table (docs/approved-designs): 13px grey headers, 15px rows with a hairline
 * between them, the name bold with the code in mono under it, and a footer with a summary on the
 * left and an ink-dot pager on the right. Ten rows a page.
 *
 * Same column/row API as common/DataTable. Server lists keep their API page size (e.g. 20): the
 * table shows 10 of them at a time and asks for the next server page only when it needs it.
 * Render it inside a flush <Panel>; it grows to fill and pins the footer to the bottom.
 */
export default function DenseTable({
  columns,
  rows,
  loading = false,
  error,
  onRetry,
  onRowClick,
  selectedId,
  getRowId = (row) => row._id,
  rowSx,
  total,
  page,
  onPageChange,
  serverPageSize = 20,
  sort,
  onSortChange,
  summary,
  emptyTitle = 'Nothing here yet',
  emptyDescription,
  emptyAction,
  emptyIcon,
  pageSize = PAGE_SIZE,
  minRows = 0,
}) {
  const [localPage, setLocalPage] = useState(1);
  const [uiPage, setUiPage] = useState(1);
  const [localSort, setLocalSort] = useState(null);

  const list = rows ?? [];
  const serverPaging = typeof total === 'number';
  // Server pages split into table pages only when they divide evenly
  const size = serverPaging && serverPageSize % pageSize !== 0 ? serverPageSize : pageSize;
  const perServer = serverPaging ? Math.max(1, serverPageSize / size) : 1;
  const serverOf = (ui) => Math.floor(((ui - 1) * size) / serverPageSize) + 1;
  const serverPage = page ?? 1;
  // When the parent resets its page (a new filter), follow it
  const currentUi = serverPaging
    ? serverOf(uiPage) === serverPage
      ? uiPage
      : (serverPage - 1) * perServer + 1
    : localPage;
  const count = serverPaging ? total : list.length;
  const pages = Math.max(1, Math.ceil(count / size));
  const current = Math.min(currentUi, pages);

  const activeSort = onSortChange ? sort : localSort;
  let visible = list;
  if (!onSortChange && localSort) {
    const desc = localSort.startsWith('-');
    const field = desc ? localSort.slice(1) : localSort;
    visible = [...list].sort((a, b) => compare(a[field], b[field]) * (desc ? -1 : 1));
  }
  if (serverPaging) {
    const offset = ((current - 1) * size) % serverPageSize;
    visible = visible.slice(offset, offset + size);
  } else {
    visible = visible.slice((current - 1) * size, current * size);
  }

  const goTo = (next) => {
    if (next < 1 || next > pages) return;
    if (serverPaging) {
      setUiPage(next);
      const target = serverOf(next);
      if (target !== serverPage) onPageChange?.(target);
    } else setLocalPage(next);
  };

  const handleSort = (field) => {
    const next = activeSort === field ? `-${field}` : field;
    if (onSortChange) onSortChange(next);
    else setLocalSort(next);
  };

  const cellPad = (index) => ({
    pl: index === 0 ? '22px' : '10px',
    pr: index === columns.length - 1 ? '22px' : '10px',
  });

  let body;
  if (error) body = <ErrorState error={error} onRetry={onRetry} sx={{ m: 2 }} />;
  else if (loading && !list.length) {
    body = (
      <Box sx={{ px: '22px', py: 1 }}>
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} height={46} sx={{ borderRadius: '10px' }} />
        ))}
      </Box>
    );
  } else if (!list.length) {
    body = (
      <EmptyState
        icon={emptyIcon}
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
        sx={{ py: 4 }}
      />
    );
  }

  const fillers = Math.max(0, minRows - visible.length);
  // Enough rows to look right when stretched; fewer stay compact (no blank block under them)
  const fills = !body && visible.length + fillers >= FILL_ROWS;

  return (
    <Box
      className={fills ? 'table-fill' : undefined}
      sx={{
        flex: 1,
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        // Rows grow up to MAX_ROW each; past that the panel ends and the page shows through
        ...(fills && { maxHeight: (visible.length + fillers) * MAX_ROW + 110 }),
        opacity: loading && list.length ? 0.6 : 1,
        transition: 'opacity 150ms',
      }}
      aria-busy={loading}
    >
      {body ?? (
        <Box sx={{ overflowX: 'auto', ...(fills && { flex: 1, minHeight: 0, overflowY: 'auto' }) }}>
          <Box
            component="table"
            sx={{
              width: '100%',
              height: fills ? '100%' : undefined,
              borderCollapse: 'collapse',
              fontSize: 15,
              color: 'text.primary',
            }}
          >
            <thead>
              <tr>
                {columns.map((column, index) => {
                  const sortField = activeSort?.replace(/^-/, '');
                  const sorted = sortField === column.field;
                  return (
                    <Box
                      component="th"
                      key={column.field}
                      scope="col"
                      aria-sort={
                        sorted
                          ? activeSort.startsWith('-')
                            ? 'descending'
                            : 'ascending'
                          : undefined
                      }
                      sx={{
                        ...cellPad(index),
                        py: 1.25,
                        textAlign: column.align ?? 'left',
                        fontSize: 13,
                        fontWeight: 600,
                        color: 'text.secondary',
                        whiteSpace: 'nowrap',
                        width: column.width,
                        minWidth: column.minWidth,
                      }}
                    >
                      {column.sortable ? (
                        <ButtonBase
                          onClick={() => handleSort(column.field)}
                          sx={{
                            font: 'inherit',
                            color: sorted ? 'text.primary' : 'inherit',
                            gap: 0.5,
                          }}
                        >
                          {column.headerName}
                          <ArrowDownwardRounded
                            sx={{
                              fontSize: 14,
                              opacity: sorted ? 1 : 0.35,
                              transform:
                                sorted && !activeSort.startsWith('-') ? 'rotate(180deg)' : 'none',
                              transition: 'transform 150ms',
                            }}
                          />
                        </ButtonBase>
                      ) : (
                        column.headerName
                      )}
                    </Box>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => {
                const id = getRowId(row);
                const selected = Boolean(selectedId) && id === selectedId;
                return (
                  <Box
                    component="tr"
                    key={id}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    onKeyDown={
                      onRowClick ? (event) => event.key === 'Enter' && onRowClick(row) : undefined
                    }
                    tabIndex={onRowClick ? 0 : undefined}
                    aria-selected={selectedId ? selected : undefined}
                    sx={{
                      borderTop: rowRule,
                      cursor: onRowClick ? 'pointer' : 'default',
                      transition: 'background-color 120ms',
                      ...(selected
                        ? {
                            bgcolor: 'rgba(10,132,255,.06)',
                            boxShadow: `inset 3px 0 0 ${palette.accent[600]}`,
                          }
                        : null),
                      ...(onRowClick
                        ? {
                            '&:hover': {
                              bgcolor: selected ? 'rgba(10,132,255,.08)' : 'rgba(255,255,255,.55)',
                            },
                          }
                        : null),
                      '&:focus-visible': {
                        outline: `2px solid ${palette.accent[600]}`,
                        outlineOffset: -2,
                      },
                      ...(rowSx ? rowSx(row) : null),
                    }}
                  >
                    {columns.map((column, index) => (
                      <Box
                        component="td"
                        key={column.field}
                        sx={{
                          ...cellPad(index),
                          py: '10px',
                          height: 50,
                          boxSizing: 'border-box',
                          textAlign: column.align ?? 'left',
                          verticalAlign: 'middle',
                          whiteSpace: column.wrap ? 'normal' : 'nowrap',
                          fontVariantNumeric: column.numeric ? 'tabular-nums' : undefined,
                        }}
                      >
                        {column.render ? column.render(row) : (row[column.field] ?? '—')}
                      </Box>
                    ))}
                  </Box>
                );
              })}
              {Array.from({ length: fillers }, (_, i) => (
                <Box
                  component="tr"
                  key={`filler-${i}`}
                  aria-hidden
                  sx={{ borderTop: rowRule, height: 50 }}
                >
                  <td colSpan={columns.length} />
                </Box>
              ))}
            </tbody>
          </Box>
        </Box>
      )}

      {!error && (summary || count > size) && (
        <Box
          sx={{
            mt: 'auto',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1.5,
            px: '22px',
            py: 1.25,
            borderTop: rowRule,
            fontSize: 14,
            color: 'text.secondary',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          <span>
            {summary ??
              `Showing ${(current - 1) * size + 1}–${Math.min(current * size, count)} of ${count.toLocaleString('en-US')}`}
          </span>
          {count > size && <Pager page={current} pages={pages} onChange={goTo} />}
        </Box>
      )}
    </Box>
  );
}

/** ‹ 1 2 3 › with the current page as an ink dot. */
export function Pager({ page, pages, onChange }) {
  const items = pageItems(page, pages);
  const arrow = {
    width: 30,
    height: 30,
    borderRadius: '50%',
    color: 'text.primary',
    '&.Mui-disabled': { color: 'text.disabled' },
    '&:hover': { bgcolor: 'rgba(17,17,17,.06)' },
  };
  return (
    <Box
      component="nav"
      aria-label="Pages"
      sx={{ display: 'flex', alignItems: 'center', gap: 0.25 }}
    >
      <ButtonBase
        aria-label="Previous page"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        sx={arrow}
      >
        <ChevronLeftRounded sx={{ fontSize: 20 }} />
      </ButtonBase>
      {items.map((item, index) =>
        item === '…' ? (
          <Box key={`gap-${index}`} component="span" sx={{ px: 0.5 }}>
            …
          </Box>
        ) : (
          <ButtonBase
            key={item}
            aria-label={`Page ${item}`}
            aria-current={item === page ? 'page' : undefined}
            onClick={() => onChange(item)}
            sx={{
              minWidth: 30,
              height: 30,
              px: 0.5,
              borderRadius: 999,
              fontFamily: 'inherit',
              fontSize: 14,
              fontWeight: item === page ? 600 : 400,
              ...(item === page
                ? { bgcolor: palette.ink[900], color: '#FFFFFF' }
                : { color: 'text.primary', '&:hover': { bgcolor: 'rgba(17,17,17,.06)' } }),
            }}
          >
            {item}
          </ButtonBase>
        ),
      )}
      <ButtonBase
        aria-label="Next page"
        disabled={page >= pages}
        onClick={() => onChange(page + 1)}
        sx={arrow}
      >
        <ChevronRightRounded sx={{ fontSize: 20 }} />
      </ButtonBase>
    </Box>
  );
}

function pageItems(page, pages) {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const set = new Set([1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages));
  const sorted = [...set].sort((a, b) => a - b);
  const out = [];
  sorted.forEach((n, i) => {
    if (i && n - sorted[i - 1] > 1) out.push('…');
    out.push(n);
  });
  return out;
}

function compare(a, b) {
  if (a === b) return 0;
  if (a === null || a === undefined) return 1;
  if (b === null || b === undefined) return -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), 'en', { numeric: true, sensitivity: 'base' });
}
