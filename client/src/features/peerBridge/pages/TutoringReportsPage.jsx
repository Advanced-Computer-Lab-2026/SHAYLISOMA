import { useState } from 'react';
import DownloadRounded from '@mui/icons-material/DownloadRounded';
import Button from '@mui/material/Button';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableContainer from '@mui/material/TableContainer';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import { Panel } from '../../../components/layout/surfaces';
import PageLayout from '../../../components/layout/PageLayout';
import { useFetch } from '../../../hooks/useFetch';
import { peerBridgeApi } from '../api';

function exportCsv(report) {
  const rows = [
    ['Section', 'Name', 'Value'],
    ['Summary', 'Requests', report.summary.requests],
    ['Summary', 'Accepted', report.summary.accepted],
    ['Summary', 'Acceptance rate (%)', report.summary.acceptanceRate.toFixed(1)],
    ['Summary', 'Completed', report.summary.completed],
    ['Summary', 'Completion rate (%)', report.summary.completionRate.toFixed(1)],
    ['Summary', 'Cancelled', report.summary.cancelled],
    ['Summary', 'Cancellation rate (%)', report.summary.cancellationRate.toFixed(1)],
    ['Summary', 'Average rating', report.summary.averageRating ?? 'No ratings'],
    ...report.byStatus.map((row) => ['Status', row.status, row.count]),
    ...report.byCourse.flatMap((row) => [
      ['Course', `${row.course?.code ?? 'Unknown'} · Requests`, row.requests],
      ['Course', `${row.course?.code ?? 'Unknown'} · Accepted`, row.accepted],
      ['Course', `${row.course?.code ?? 'Unknown'} · Completed`, row.completed],
      ['Course', `${row.course?.code ?? 'Unknown'} · Cancelled`, row.cancelled],
      [
        'Course',
        `${row.course?.code ?? 'Unknown'} · Completion rate (%)`,
        row.requests ? ((row.completed / row.requests) * 100).toFixed(1) : 0,
      ],
    ]),
    ...report.byAcademicPeriod.flatMap((row) => [
      ['Academic period', `${row.period} · Requests`, row.requests],
      ['Academic period', `${row.period} · Accepted`, row.accepted],
      ['Academic period', `${row.period} · Completed`, row.completed],
      ['Academic period', `${row.period} · Cancelled`, row.cancelled],
    ]),
    ...report.tutorContributions.map((row) => [
      'Tutor contribution',
      row.tutor?.fullName ?? 'Unknown',
      `${row.sessionsCompleted} sessions; ${row.hoursTutored} hours; ${row.averageRating ?? 'no rating'} average; ${row.studentsHelped} students`,
    ]),
  ];
  const csv = rows
    .map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(','))
    .join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'tutoring-report.csv';
  link.click();
  URL.revokeObjectURL(url);
}

const SERIES = [
  { key: 'accepted', label: 'Accepted', className: 'accepted-bar', color: 'success.main' },
  { key: 'completed', label: 'Completed', className: 'completed-bar', color: 'accent.600' },
  { key: 'cancelled', label: 'Cancelled', className: 'cancelled-bar', color: 'error.main' },
];

function PeriodChart({ rows }) {
  const chartWidth = Math.max(360, rows.length * 112 + 52);
  const chartHeight = 186;
  const plotTop = 18;
  const baseline = 132;
  const maxValue = Math.max(1, ...rows.flatMap((row) => SERIES.map(({ key }) => row[key] ?? 0)));
  const groupWidth = (chartWidth - 48) / Math.max(rows.length, 1);

  if (!rows.length) {
    return (
      <Typography variant="body2" sx={{ color: 'text.secondary', py: 4, textAlign: 'center' }}>
        No academic-period data for these filters.
      </Typography>
    );
  }

  return (
    <Box sx={{ maxWidth: '100%', overflowX: 'auto' }}>
      <Box
        component="svg"
        role="img"
        aria-label="Accepted, completed, and cancelled sessions by academic period"
        viewBox={`0 0 ${chartWidth} ${chartHeight}`}
        sx={{
          display: 'block',
          width: '100%',
          minWidth: `${Math.min(chartWidth, 420)}px`,
          height: 186,
          color: 'text.secondary',
          '& .accepted-bar': { fill: 'success.main' },
          '& .completed-bar': { fill: 'accent.600' },
          '& .cancelled-bar': { fill: 'error.main' },
        }}
      >
        <line x1="20" y1={baseline} x2={chartWidth - 8} y2={baseline} stroke="rgba(29,29,31,.14)" />
        {rows.map((row, index) => {
          const groupStart = 24 + index * groupWidth;
          const barWidth = Math.min(17, groupWidth / 5);
          const gap = 4;
          const seriesWidth = SERIES.length * barWidth + (SERIES.length - 1) * gap;
          const firstBar = groupStart + (groupWidth - seriesWidth) / 2;
          return (
            <g key={String(row._id ?? row.period)}>
              {SERIES.map(({ key, className }, seriesIndex) => {
                const value = row[key] ?? 0;
                const height = (value / maxValue) * (baseline - plotTop);
                const x = firstBar + seriesIndex * (barWidth + gap);
                const y = baseline - height;
                return (
                  <g key={key}>
                    <title>{`${row.period}: ${key} ${value}`}</title>
                    <rect
                      className={className}
                      x={x}
                      y={y}
                      width={barWidth}
                      height={height}
                      rx="4"
                    />
                  </g>
                );
              })}
              <text
                x={groupStart + groupWidth / 2}
                y="151"
                textAnchor="middle"
                fontSize="10"
                fill="currentColor"
              >
                {row.period}
              </text>
              <text
                x={groupStart + groupWidth / 2}
                y="168"
                textAnchor="middle"
                fontSize="9"
                fill="currentColor"
                opacity=".65"
              >
                {`${row.requests} requests`}
              </text>
            </g>
          );
        })}
      </Box>
    </Box>
  );
}

function StatusMetric({ label, count, percentage, color }) {
  return (
    <Box
      sx={{
        minWidth: 0,
        display: 'grid',
        gridTemplateColumns: '9px minmax(0, 1fr)',
        gap: 1,
        alignItems: 'start',
      }}
    >
      <Box
        aria-hidden
        sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: color, mt: 0.75 }}
      />
      <Box>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {label}
        </Typography>
        <Stack direction="row" spacing={1} alignItems="baseline" useFlexGap flexWrap="wrap">
          <Typography variant="h6" sx={{ lineHeight: 1.2 }}>
            {count}
          </Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            {percentage.toFixed(1)}%
          </Typography>
        </Stack>
      </Box>
    </Box>
  );
}

function CourseTable({ rows }) {
  const headerStyles = {
    Requests: { bgcolor: '#FFF0D5', color: '#815416', border: '1px solid #F1D39C' },
    Accepted: { bgcolor: '#E3ECFF', color: '#385A94', border: '1px solid #BFCFF1' },
    Completed: { bgcolor: '#DDF3E4', color: '#27643C', border: '1px solid #A8D8B5' },
    Cancelled: { bgcolor: '#FCE2E2', color: '#9A3540', border: '1px solid #F0B5BA' },
    'Completion rate': { bgcolor: '#ECEEF2', color: '#535966', border: '1px solid #D4D8E0' },
  };
  return (
    <TableContainer sx={{ maxWidth: '100%', overflowX: 'auto' }}>
      <Table size="small" sx={{ minWidth: 620 }} aria-label="Tutoring participation by course">
        <TableHead>
          <TableRow>
            {['Course', 'Requests', 'Accepted', 'Completed', 'Cancelled', 'Completion rate'].map(
              (label) => (
                <TableCell key={label} align={label === 'Course' ? 'left' : 'center'}>
                  {headerStyles[label] ? (
                    <Chip
                      size="small"
                      label={label}
                      sx={{ ...headerStyles[label], borderRadius: 999, fontWeight: 700 }}
                    />
                  ) : (
                    label
                  )}
                </TableCell>
              ),
            )}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.length ? (
            rows.map((row) => (
              <TableRow key={row._id}>
                <TableCell sx={{ whiteSpace: 'normal', minWidth: 150 }}>
                  {row.course?.code} · {row.course?.name}
                </TableCell>
                <TableCell align="center">{row.requests}</TableCell>
                <TableCell align="center">{row.accepted}</TableCell>
                <TableCell align="center">{row.completed}</TableCell>
                <TableCell align="center">{row.cancelled}</TableCell>
                <TableCell align="center">
                  {row.requests ? ((row.completed / row.requests) * 100).toFixed(1) : '0.0'}%
                </TableCell>
              </TableRow>
            ))
          ) : (
            <TableRow>
              <TableCell colSpan={6}>No course data for these filters.</TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

function TutorTable({ rows }) {
  const metricHeaderStyles = {
    'Sessions completed': {
      bgcolor: '#DDF3E4',
      color: '#27643C',
      border: '1px solid #A8D8B5',
    },
    'Hours tutored': {
      bgcolor: '#FFF4CC',
      color: '#785B12',
      border: '1px solid #EAD98A',
    },
    'Average rating': {
      bgcolor: '#EFE8FF',
      color: '#634BA5',
      border: '1px solid #D8CCFA',
    },
    'Students helped': {
      bgcolor: '#ECEEF2',
      color: '#535966',
      border: '1px solid #D4D8E0',
    },
  };
  return (
    <TableContainer sx={{ maxWidth: '100%', overflowX: 'auto' }}>
      <Table size="small" sx={{ minWidth: 560 }} aria-label="Tutor contributions">
        <TableHead>
          <TableRow>
            {[
              'Tutor',
              'Sessions completed',
              'Hours tutored',
              'Average rating',
              'Students helped',
            ].map((label) => (
              <TableCell key={label} align={label === 'Tutor' ? 'left' : 'center'}>
                {metricHeaderStyles[label] ? (
                  <Chip
                    size="small"
                    label={label}
                    sx={{
                      ...metricHeaderStyles[label],
                      borderRadius: 999,
                      fontWeight: 700,
                    }}
                  />
                ) : (
                  label
                )}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.length ? (
            rows.map((row) => (
              <TableRow key={row.tutor?._id ?? 'unknown'}>
                <TableCell>{row.tutor?.fullName ?? 'Unknown tutor'}</TableCell>
                <TableCell align="center">{row.sessionsCompleted}</TableCell>
                <TableCell align="center">{Number(row.hoursTutored).toFixed(1)}</TableCell>
                <TableCell align="center">
                  {row.averageRating === null || row.averageRating === undefined
                    ? 'No ratings'
                    : `${row.averageRating.toFixed(1)} / 5`}
                </TableCell>
                <TableCell align="center">{row.studentsHelped}</TableCell>
              </TableRow>
            ))
          ) : (
            <TableRow>
              <TableCell colSpan={5}>No tutor contributions for these filters.</TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

// REQ-26
export default function TutoringReportsPage() {
  const [tab, setTab] = useState('course');
  const [draft, setDraft] = useState({ from: '', to: '', courseId: '', tutorId: '' });
  const [filters, setFilters] = useState({});
  const { data, loading, error, reload } = useFetch(
    () => peerBridgeApi.tutoringReport(filters),
    [filters],
  );
  const report = data;
  const courses = report?.byCourse ?? [];

  const applyFilters = () =>
    setFilters(Object.fromEntries(Object.entries(draft).filter(([, value]) => value)));
  const reportRows = report?.summary;
  const otherStatuses = (report?.byStatus ?? []).filter(
    (row) => !['ACCEPTED', 'COMPLETED', 'CANCELLED'].includes(row.status) && row.count > 0,
  );

  return (
    <PageLayout
      title="Tutoring Reports"
      subtitle="Participation and tutor contributions."
      maxWidth={1200}
      actions={
        <Button
          variant="contained"
          startIcon={<DownloadRounded />}
          onClick={() => report && exportCsv(report)}
          disabled={!report?.summary.requests}
        >
          Export as CSV
        </Button>
      }
    >
      <Stack spacing={2} sx={{ minWidth: 0 }}>
        <Panel sx={{ p: { xs: 1.5, md: 2 } }} aria-label="Tutoring report filters">
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: 'repeat(2, minmax(0, 1fr))',
                md: 'repeat(2, minmax(0, 1fr))',
                lg: 'repeat(4, minmax(120px, 1fr)) auto',
              },
              gap: 1.25,
              alignItems: 'center',
            }}
          >
            <TextField
              size="small"
              fullWidth
              label="From date"
              type="date"
              value={draft.from}
              onChange={(event) => setDraft({ ...draft, from: event.target.value })}
              slotProps={{ inputLabel: { shrink: true } }}
            />
            <TextField
              size="small"
              fullWidth
              label="To date"
              type="date"
              value={draft.to}
              onChange={(event) => setDraft({ ...draft, to: event.target.value })}
              slotProps={{ inputLabel: { shrink: true } }}
            />
            <TextField
              size="small"
              fullWidth
              select
              label="Course"
              value={draft.courseId}
              onChange={(event) => setDraft({ ...draft, courseId: event.target.value })}
            >
              <MenuItem value="">All courses</MenuItem>
              {courses.map(
                (row) =>
                  row.course && (
                    <MenuItem key={row.course._id} value={row.course._id}>
                      {row.course.code} · {row.course.name}
                    </MenuItem>
                  ),
              )}
            </TextField>
            <TextField
              size="small"
              fullWidth
              select
              label="Tutor"
              value={draft.tutorId}
              onChange={(event) => setDraft({ ...draft, tutorId: event.target.value })}
            >
              <MenuItem value="">All tutors</MenuItem>
              {(report?.tutors ?? []).map((tutor) => (
                <MenuItem key={tutor._id} value={tutor._id}>
                  {tutor.fullName}
                </MenuItem>
              ))}
            </TextField>
            <Button
              variant="contained"
              onClick={applyFilters}
              sx={{ gridColumn: { xs: '1 / -1', lg: 'auto' }, minHeight: 40 }}
            >
              Apply Filters
            </Button>
          </Box>
        </Panel>

        {error && !loading && <ErrorState error={error} onRetry={reload} />}
        {loading && !report ? (
          <LoadingState variant="cards" count={2} />
        ) : report ? (
          <>
            <Panel
              component="section"
              aria-labelledby="session-overview-title"
              sx={{ p: { xs: 2, md: 2.5 } }}
            >
              <Typography id="session-overview-title" component="h2" variant="h6" sx={{ mb: 2 }}>
                Session Overview
              </Typography>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: {
                    xs: '1fr',
                    md: 'minmax(0, .8fr) minmax(0, 1.15fr)',
                    lg: 'minmax(130px, .7fr) minmax(205px, 1fr) minmax(320px, 2fr)',
                  },
                  gap: { xs: 2, md: 2.5 },
                  alignItems: 'center',
                }}
              >
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="overline" sx={{ color: 'text.secondary' }}>
                    Total requests
                  </Typography>
                  <Typography
                    variant="h3"
                    sx={{ fontVariantNumeric: 'tabular-nums', lineHeight: 1.1 }}
                  >
                    {reportRows.requests}
                  </Typography>
                  <Typography variant="body2" sx={{ color: 'text.secondary', mt: 1 }}>
                    Average rating ·{' '}
                    {reportRows.averageRating === null || reportRows.averageRating === undefined
                      ? 'No ratings'
                      : `${reportRows.averageRating.toFixed(1)} / 5`}
                  </Typography>
                </Box>

                <Stack spacing={1.5} sx={{ minWidth: 0 }}>
                  <StatusMetric
                    label="Accepted"
                    count={reportRows.accepted}
                    percentage={reportRows.acceptanceRate}
                    color="success.main"
                  />
                  <StatusMetric
                    label="Completed"
                    count={reportRows.completed}
                    percentage={reportRows.completionRate}
                    color="accent.600"
                  />
                  <StatusMetric
                    label="Cancelled"
                    count={reportRows.cancelled}
                    percentage={reportRows.cancellationRate}
                    color="error.main"
                  />
                  {otherStatuses.length > 0 && (
                    <Typography variant="caption" sx={{ color: 'text.secondary', pt: 0.25 }}>
                      Other statuses ·{' '}
                      {otherStatuses
                        .map((row) => `${row.status.toLowerCase()} ${row.count}`)
                        .join(' · ')}
                    </Typography>
                  )}
                </Stack>

                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
                    Sessions by academic period
                  </Typography>
                  <Stack direction="row" spacing={1.5} useFlexGap flexWrap="wrap" sx={{ mb: 0.5 }}>
                    {SERIES.map((series) => (
                      <Stack key={series.key} direction="row" spacing={0.5} alignItems="center">
                        <Box
                          aria-hidden
                          sx={{ width: 7, height: 7, borderRadius: '2px', bgcolor: series.color }}
                        />
                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                          {series.label}
                        </Typography>
                      </Stack>
                    ))}
                  </Stack>
                  <PeriodChart rows={report.byAcademicPeriod} />
                </Box>
              </Box>
              {reportRows.requests === 0 && (
                <EmptyState
                  title="No tutoring sessions in this range"
                  description="Try a wider date range or clear a filter."
                />
              )}
            </Panel>

            <Panel
              component="section"
              aria-labelledby="participation-details-title"
              sx={{ p: { xs: 1.5, md: 2.5 } }}
            >
              <Typography
                id="participation-details-title"
                component="h2"
                variant="h6"
                sx={{ mb: 1 }}
              >
                Participation Details
              </Typography>
              <ToggleButtonGroup
                exclusive
                value={tab}
                onChange={(_event, value) => value && setTab(value)}
                aria-label="Participation detail views"
                sx={{
                  mb: 1.5,
                  gap: 1,
                  '& .MuiToggleButtonGroup-grouped': {
                    border: '1px solid rgba(132, 105, 203, 0.35) !important',
                    borderRadius: '999px !important',
                    px: 2,
                    py: 0.75,
                    color: '#5B4A83',
                    bgcolor: 'rgba(238, 231, 251, 0.62)',
                    textTransform: 'none',
                    '&:hover': { bgcolor: 'rgba(225, 214, 247, 0.82)' },
                    '&.Mui-selected': {
                      color: '#FFFFFF',
                      bgcolor: '#8665D3',
                      borderColor: '#7453C0 !important',
                      '&:hover': { bgcolor: '#7655C0' },
                    },
                    '&.Mui-focusVisible': { outline: '2px solid #7453C0', outlineOffset: 2 },
                  },
                }}
              >
                <ToggleButton
                  value="course"
                  id="participation-tab-course"
                  aria-controls="participation-panel-course"
                >
                  By Course
                </ToggleButton>
                <ToggleButton
                  value="tutor"
                  id="participation-tab-tutor"
                  aria-controls="participation-panel-tutor"
                >
                  By Tutor
                </ToggleButton>
              </ToggleButtonGroup>
              <Box
                role="tabpanel"
                id={`participation-panel-${tab}`}
                aria-labelledby={`participation-tab-${tab}`}
                sx={{ minWidth: 0 }}
              >
                {tab === 'course' ? (
                  <CourseTable rows={report.byCourse} />
                ) : (
                  <TutorTable rows={report.tutorContributions} />
                )}
              </Box>
            </Panel>
          </>
        ) : null}
      </Stack>
    </PageLayout>
  );
}
