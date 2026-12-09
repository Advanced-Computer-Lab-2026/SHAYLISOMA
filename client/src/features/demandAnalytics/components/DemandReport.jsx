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
  const [sort, setSort] = useState('course');
  const [direction, setDirection] = useState('asc');
  const [pagination, setPagination] = useState({ search, page: 1 });
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(null);
  const debounced = useDebounce(search, 250);
  const page = pagination.search === debounced ? pagination.page : 1;
  const criteria = useMemo(
    () => reportCriteria(filters, debounced, sort, direction),
    [filters, debounced, sort, direction],
  );
  const { data, meta, error, loading, reload } = useFetch(
    () => demandAnalyticsApi.report({ ...criteria, page }),
    [criteria, page],
  );

  function orderBy(key) {
    setDirection(key === sort && direction === 'asc' ? 'desc' : 'asc');
    setSort(key);
    setPagination({ search: debounced, page: 1 });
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
    <Panel className="demand-results">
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
      {exportError && (
        <Alert severity="error" sx={{ mb: 1 }}>
          {exportError}
        </Alert>
      )}
      {loading && <LoadingState variant="table" />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {!loading &&
        !error &&
        (data?.length ? (
          <>
            <TableContainer className="demand-scroll" key={page}>
              <Table
                stickyHeader
                size="small"
                aria-label="Detailed demand analytics"
                sx={{
                  minWidth: 970,
                  tableLayout: 'fixed',
                  '& th, & td': { px: 1 },
                }}
              >
                <TableHead>
                  <TableRow>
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
                    <TableRow key={`${row.offering}:${row.component}`} hover>
                      <TableCell component="th" scope="row">
                        <Button size="small" onClick={() => onSelect(row)}>
                          {row.course.code}
                        </Button>
                        <Typography
                          variant="caption"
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
                      <TableCell sx={{ overflowWrap: 'anywhere' }}>
                        {row.recommendations[0]?.action ?? '—'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
            {meta.total > meta.limit && (
              <Pagination
                aria-label="Report pages"
                page={meta.page}
                count={Math.ceil(meta.total / meta.limit)}
                onChange={(_event, value) => setPagination({ search: debounced, page: value })}
                sx={{ mt: 1 }}
              />
            )}
          </>
        ) : (
          <EmptyState title="No courses match this report" />
        ))}
    </Panel>
  );
}
