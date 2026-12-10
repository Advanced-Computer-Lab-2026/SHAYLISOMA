import { useMemo, useState } from 'react';
import DownloadRounded from '@mui/icons-material/DownloadRounded';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Pagination from '@mui/material/Pagination';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TableSortLabel from '@mui/material/TableSortLabel';
import Typography from '@mui/material/Typography';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import { Panel } from '../../../components/layout/surfaces';
import { labelFor } from '../../../constants/labels';
import { useDebounce } from '../../../hooks/useDebounce';
import { useFetch } from '../../../hooks/useFetch';
import { demandAnalyticsApi } from '../api';
import { useFittedRows } from '../useFittedRows';
import { formatMetric } from '../demandMetrics';
import { downloadDemandCsv, reportCriteria } from '../reportDownload';

const columns = [
  ['course', 'Course'],
  ['component', 'Component'],
  ['capacity', 'Capacity'],
  ['assigned', 'Reserved'],
  ['available', 'Available'],
  ['unmet', 'Verified unmet'],
  ['occupancy', 'Occupancy'],
  ['pressure', 'Pressure'],
  ['shortage', 'Shortage'],
];

export default function DemandReport({ filters, search, onSelect }) {
  const [limit, tableRef] = useFittedRows(48, 56);
  const [sort, setSort] = useState('course');
  const [direction, setDirection] = useState('asc');
  const [pagination, setPagination] = useState({ search, page: 1, limit });
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(null);
  const debounced = useDebounce(search, 250);
  const page = pagination.search === debounced && pagination.limit === limit ? pagination.page : 1;
  const criteria = useMemo(
    () => reportCriteria(filters, debounced, sort, direction),
    [filters, debounced, sort, direction],
  );
  const { data, meta, error, loading, reload } = useFetch(
    () => demandAnalyticsApi.report({ ...criteria, page, limit }),
    [criteria, page, limit],
  );

  function orderBy(key) {
    setDirection(key === sort && direction === 'asc' ? 'desc' : 'asc');
    setSort(key);
    setPagination({ search: debounced, page: 1, limit });
  }

  async function exportCurrent() {
    setExporting(true);
    setExportError(null);
    try {
      downloadDemandCsv(await demandAnalyticsApi.exportReport(criteria));
    } catch (err) {
      setExportError(err.message);
    } finally {
      setExporting(false);
    }
  }

  return (
    <Panel sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center', mb: 1.25 }}>
        <Typography component="h2" variant="h5" sx={{ flex: '1 1 200px' }}>
          Detailed analytics
        </Typography>
        <Button
          variant="outlined"
          startIcon={<DownloadRounded />}
          onClick={exportCurrent}
          disabled={exporting || loading || search !== debounced || !meta?.total}
        >
          {exporting ? 'Exporting…' : 'Export CSV'}
        </Button>
      </Box>
      <Box sx={{ minHeight: 28, flexShrink: 0 }}>
        {meta && search === debounced && (
          <Typography role="status" variant="body2" sx={{ mb: 1 }}>
            {meta.total} matching course {meta.total === 1 ? 'component' : 'components'}
          </Typography>
        )}
      </Box>
      {exportError && (
        <Alert severity="error" sx={{ mb: 1 }}>
          {exportError}
        </Alert>
      )}
      <TableContainer ref={tableRef} sx={{ flex: '1 1 0', minHeight: 0, overflowY: 'hidden' }}>
        {loading && <LoadingState rows={1} variant="table" />}
        {error && <ErrorState error={error} onRetry={reload} />}
        {!loading &&
          !error &&
          (data?.length ? (
            <Table
              size="small"
              aria-label="Detailed demand analytics"
              sx={{
                minWidth: 970,
                tableLayout: 'fixed',
                '& th, & td': { px: 1, py: 0 },
              }}
            >
              <TableHead>
                <TableRow sx={{ height: 40 }}>
                  {columns.map(([key, label], i) => (
                    <TableCell
                      key={key}
                      align={i < 2 ? 'left' : 'right'}
                      sortDirection={sort === key ? direction : false}
                      sx={{ width: i === 0 ? '15%' : i === 1 ? '10%' : '7%' }}
                    >
                      <TableSortLabel
                        active={sort === key}
                        direction={sort === key ? direction : 'asc'}
                        hideSortIcon
                        onClick={() => orderBy(key)}
                      >
                        {label}
                      </TableSortLabel>
                    </TableCell>
                  ))}
                  <TableCell sx={{ width: '26%', fontWeight: 600, color: 'text.primary' }}>
                    Recommended action
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.map((row) => (
                  <TableRow key={`${row.offering}:${row.component}`} hover sx={{ height: 48 }}>
                    <TableCell component="th" scope="row">
                      <Button size="small" onClick={() => onSelect(row)}>
                        {row.course.code}
                      </Button>
                      <Typography
                        variant="caption"
                        noWrap
                        title={row.course.name}
                        sx={{ display: 'block', color: 'text.secondary' }}
                      >
                        {row.course.name}
                      </Typography>
                    </TableCell>
                    <TableCell>{labelFor(row.component)}</TableCell>
                    {columns.slice(2).map(([key]) => (
                      <TableCell key={key} align="right">
                        {formatMetric(row.metrics[key], key)}
                      </TableCell>
                    ))}
                    <TableCell>
                      <Typography variant="body2" noWrap title={row.recommendations[0]?.action}>
                        {row.recommendations[0]?.action ?? '—'}
                      </Typography>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <EmptyState title="No courses match this report" />
          ))}
      </TableContainer>
      <Box sx={{ minHeight: 40, pt: 1, flexShrink: 0 }}>
        {meta?.total > meta?.limit && (
          <Pagination
            aria-label="Report pages"
            page={meta.page}
            count={Math.ceil(meta.total / meta.limit)}
            onChange={(_event, value) => setPagination({ search: debounced, page: value, limit })}
          />
        )}
      </Box>
    </Panel>
  );
}
