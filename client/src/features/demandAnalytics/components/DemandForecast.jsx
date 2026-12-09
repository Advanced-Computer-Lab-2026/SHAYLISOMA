import { useState } from 'react';
import Box from '@mui/material/Box';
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
import { matchesCourse } from '../demandMetrics';

const termLabel = ({ season, academicYear }) => `${labelFor(season)} ${academicYear}`;
const pageSize = 12;

export default function DemandForecast({ filters, query }) {
  const [term, setTerm] = useState('');
  const [pagination, setPagination] = useState({ query, page: 1 });
  const { data, loading, error, reload } = useFetch(
    () => demandAnalyticsApi.forecast({ ...filters, term: term || undefined }),
    [filters, term],
  );
  const rows = (data?.rows ?? []).filter(({ course }) => matchesCourse(course, query));
  const pages = Math.ceil(rows.length / pageSize);
  const current = pagination.query === query ? Math.min(pagination.page, pages || 1) : 1;
  return (
    <Panel className="demand-results">
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 1,
        }}
      >
        <Typography component="h2" variant="h5">
          Future demand forecast
        </Typography>
        <TextField
          label="Future academic term"
          select
          size="small"
          value={term}
          disabled={!data?.terms.length}
          sx={{ minWidth: 210 }}
          slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
          onChange={(event) => {
            setTerm(event.target.value);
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
      <Typography variant="body2" sx={{ color: 'text.secondary', my: 1 }}>
        Estimates cover students with accepted graduation plans. These projections differ from
        confirmed enrollment. Shortage includes existing reservations and counts a planned student
        who already holds a seat only once. Choose a future term here. The other dashboard filters
        still apply.
      </Typography>
      {loading && <LoadingState variant="table" />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {data &&
        !loading &&
        !error &&
        (rows.length ? (
          <>
            <TableContainer className="demand-scroll" key={`${current}:${query}`}>
              <Table
                stickyHeader
                size="small"
                aria-label="Future course demand forecast"
                sx={{ minWidth: 650 }}
              >
                <TableHead>
                  <TableRow>
                    {[
                      'Term',
                      'Course',
                      'Component',
                      'Projected students',
                      'Planned capacity',
                      'Projected shortage',
                    ].map((label) => (
                      <TableCell key={label}>{label}</TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.slice((current - 1) * pageSize, current * pageSize).map((row) => (
                    <TableRow key={`${row.term._id}:${row.course._id}:${row.component}`}>
                      <TableCell>{termLabel(row.term)}</TableCell>
                      <TableCell>
                        {row.course.code} · {row.course.name}
                      </TableCell>
                      <TableCell>{labelFor(row.component)}</TableCell>
                      <TableCell>{row.projected}</TableCell>
                      <TableCell>{row.plannedCapacity ?? 'Capacity not yet planned'}</TableCell>
                      <TableCell>{row.shortage ?? '—'}</TableCell>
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
                sx={{ mt: 1 }}
              />
            )}
          </>
        ) : (
          <EmptyState title="No accepted plans match these future terms and filters" />
        ))}
    </Panel>
  );
}
