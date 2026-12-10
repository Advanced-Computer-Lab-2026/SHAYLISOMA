import { useState } from 'react';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import MenuItem from '@mui/material/MenuItem';
import Pagination from '@mui/material/Pagination';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import { Panel } from '../../../components/layout/surfaces';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { demandAnalyticsApi } from '../api';
import { tones } from '../../../theme/tokens';
import { useFittedRows } from '../useFittedRows';
import { matchesCourse } from '../demandMetrics';

const rowHeight = 52;
const tableOverhead = 54;
const maxRows = 15;
const termLabel = ({ season, academicYear }) => `${labelFor(season)} ${academicYear}`;

export default function DemandForecast({ filters, query, term, onTermChange, refresh }) {
  const [pageSize, tableRef] = useFittedRows(rowHeight, tableOverhead, maxRows);
  const [pagination, setPagination] = useState({ query, page: 1 });
  const { data, loading, error, reload } = useFetch(
    () => demandAnalyticsApi.forecast(filters),
    [filters, refresh],
  );
  const selectedTerm = data?.terms.some(({ _id }) => _id === term) ? term : '';
  const rows = (data?.rows ?? [])
    .filter(
      (row) => (!selectedTerm || row.term._id === selectedTerm) && matchesCourse(row.course, query),
    )
    .sort((a, b) => (b.shortage ?? -1) - (a.shortage ?? -1));
  const shortages = rows.filter(({ shortage }) => shortage > 0).length;
  const pages = Math.ceil(rows.length / pageSize);
  const current = pagination.query === query ? Math.min(pagination.page, pages || 1) : 1;
  return (
    <Panel sx={{ display: 'flex', flexDirection: 'column', flex: '0 1 auto', minHeight: 0 }}>
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: 1,
          mb: 1.5,
          flexShrink: 0,
        }}
      >
        <Box sx={{ flex: '1 1 300px', minWidth: 0 }}>
          <Typography component="h2" variant="h5">
            Future seat demand
          </Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
            Estimates use accepted graduation plans and existing reservations.
          </Typography>
          {(filters.major || filters.semester) && (
            <Typography variant="body2" sx={{ mt: 0.5, color: 'text.secondary' }}>
              Projected students come from the selected cohort. Planned capacity and existing
              reservations cover all students.
            </Typography>
          )}
          {!loading && !error && data && (
            <Typography role="status" variant="body2" sx={{ mt: 0.5 }}>
              <Box component="span" sx={{ fontWeight: 600 }}>
                {shortages} {shortages === 1 ? 'component needs' : 'components need'} more seats
              </Box>
              {' · '}
              {rows.length} forecast {rows.length === 1 ? 'entry' : 'entries'}
            </Typography>
          )}
        </Box>
        <TextField
          label="Future academic term"
          select
          size="small"
          value={selectedTerm}
          disabled={!data?.terms.length}
          sx={{ minWidth: 210 }}
          slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
          onChange={(event) => {
            onTermChange(event.target.value);
            setPagination({ query, page: 1 });
          }}
        >
          <MenuItem value="">All future terms</MenuItem>
          {(data?.terms ?? []).map((entry) => (
            <MenuItem key={entry._id} value={entry._id}>
              {termLabel(entry)}
            </MenuItem>
          ))}
        </TextField>
      </Box>
      {loading && <LoadingState variant="table" rows={2} />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {data &&
        !loading &&
        !error &&
        (rows.length ? (
          <>
            <TableContainer
              ref={tableRef}
              sx={{
                flex: '0 1 auto',
                flexBasis: tableOverhead + rowHeight * Math.min(maxRows, rows.length),
                minHeight: 0,
                overflowY: 'hidden',
              }}
            >
              <Table
                size="small"
                aria-label="Future course demand forecast"
                sx={{
                  minWidth: 780,
                  tableLayout: 'fixed',
                  '& th, & td': { py: 0 },
                  '& td': { fontVariantNumeric: 'tabular-nums' },
                }}
              >
                <TableHead>
                  <TableRow sx={{ height: 36 }}>
                    {[
                      'Term',
                      'Course',
                      'Component',
                      'Projected students',
                      'Planned seats',
                      'Seats short',
                    ].map((label, index) => (
                      <TableCell
                        key={label}
                        scope="col"
                        align={index >= 3 ? 'right' : 'left'}
                        sx={{ width: ['16%', '34%', '13%', '13%', '12%', '12%'][index] }}
                      >
                        {label}
                      </TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.slice((current - 1) * pageSize, current * pageSize).map((row) => (
                    <TableRow
                      key={`${row.term._id}:${row.course._id}:${row.component}`}
                      sx={{ height: rowHeight }}
                    >
                      <TableCell>{termLabel(row.term)}</TableCell>
                      <TableCell component="th" scope="row">
                        <Typography
                          variant="body2"
                          noWrap
                          title={row.course.name}
                          sx={{ fontWeight: 600 }}
                        >
                          {row.course.name}
                        </Typography>
                        <Typography variant="mono" sx={{ color: 'text.secondary' }}>
                          {row.course.code}
                        </Typography>
                      </TableCell>
                      <TableCell>{labelFor(row.component)}</TableCell>
                      <TableCell align="right">{row.projected}</TableCell>
                      <TableCell align="right">{row.plannedCapacity ?? 'Unplanned'}</TableCell>
                      <TableCell align="right">
                        {row.shortage > 0 ? (
                          <Chip
                            size="small"
                            label={row.shortage}
                            aria-label={row.shortage + ' seats short'}
                            sx={{ bgcolor: tones.red.bg, color: tones.red.fg, fontWeight: 600 }}
                          />
                        ) : (
                          (row.shortage ?? '—')
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
            {pages > 1 && (
              <Pagination
                aria-label="Forecast pages"
                count={pages}
                page={current}
                onChange={(_event, page) => setPagination({ query, page })}
                sx={{ mt: 1, flexShrink: 0 }}
              />
            )}
          </>
        ) : (
          <EmptyState title="No accepted plans match these future terms and filters" />
        ))}
    </Panel>
  );
}
