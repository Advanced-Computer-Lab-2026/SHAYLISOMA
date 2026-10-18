import ChevronLeftRounded from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import DownloadRounded from '@mui/icons-material/DownloadRounded';
import HistoryEduRounded from '@mui/icons-material/HistoryEduRounded';
import SchoolRounded from '@mui/icons-material/SchoolRounded';
import TaskAltRounded from '@mui/icons-material/TaskAltRounded';
import TimelineRounded from '@mui/icons-material/TimelineRounded';
import VerifiedRounded from '@mui/icons-material/VerifiedRounded';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import DataTable from '../../../components/common/DataTable';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatCard from '../../../components/common/StatCard';
import StatusChip from '../../../components/common/StatusChip';
import PageLayout from '../../../components/layout/PageLayout';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { Stagger, StaggerItem } from '../../../motion';
import { pillFieldSx } from '../../../theme/fieldProps';
import { TONE_BY_STATUS } from '../../../theme/statusTones';
import { monoFamily, tones } from '../../../theme/tokens';
import { transcriptApi } from '../api';

const PERIOD_ORDER = ['WINTER', 'SPRING', 'SUMMER', 'FIRST_MAKEUP', 'SECOND_MAKEUP'];

const mono = (value) => <Typography variant="mono">{value}</Typography>;

// The five views of one transcript (docs/design-system.md §3.2). `rows` picks the list from the
// API answer; "By term" uses the results of the term picked in its toolbar instead.
const VIEWS = [
  {
    value: 'term',
    label: 'By term',
    description: 'Every course of one term with its grade. Pick another term to compare.',
  },
  {
    value: 'completed',
    label: 'Completed',
    description: 'Passed courses and their grades.',
    rows: (data) => data?.completedCourses,
    columns: ['academicYear', 'period', 'grade', 'credits'],
    empty: 'No completed courses yet.',
  },
  {
    value: 'current',
    label: 'In progress',
    description: 'Courses in progress this term.',
    rows: (data) => data?.currentCourses,
    columns: ['academicYear', 'period', 'credits'],
    empty: 'No courses in progress.',
  },
  {
    value: 'remaining',
    label: 'Remaining',
    description: 'Curriculum courses not passed or in progress yet.',
    rows: (data) => data?.remainingCourses,
    columns: ['credits', 'prerequisites', 'seasons', 'semester'],
    empty: 'No remaining curriculum courses.',
  },
  {
    value: 'mandatory',
    label: 'Mandatory',
    description:
      'Failed and unattended courses not passed since. They are mandatory unless an approved removal applies.',
    rows: (data) => data?.mandatoryCourseCandidates,
    columns: ['academicYear', 'period', 'status', 'credits'],
    empty: 'No failed or unattended courses.',
    attention: true,
  },
];

/**
 * REQ-54 (academic history) + REQ-55 (transcript per attended year) + REQ-56 (PDF) + REQ-61.
 * Shared by the student's own page (no studentId) and the staff page for one advising student.
 * `breadcrumbs` may be a function of the loaded student, so a crumb can show their name.
 *
 * One screen: the student and four numbers on top, then one view at a time (By term ·
 * Completed · In progress · Remaining · Mandatory), each a paged table. The view is kept in the
 * URL (?tab=) so Back and refresh keep it.
 */
export default function TranscriptView({ studentId, title, breadcrumbs, intro }) {
  const [academicYear, setAcademicYear] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();
  const view = VIEWS.find((v) => v.value === searchParams.get('tab')) ?? VIEWS[0];

  const { data, loading, error, reload } = useFetch(
    () =>
      studentId ? transcriptApi.getById(studentId, academicYear) : transcriptApi.mine(academicYear),
    [studentId, academicYear],
  );

  const student = data?.student;
  const profile = student?.studentProfile;
  const summary = data?.academicSummary;

  const changeView = (_event, next) => {
    if (!next) return;
    const params = new URLSearchParams(searchParams);
    if (next === VIEWS[0].value) params.delete('tab');
    else params.set('tab', next);
    setSearchParams(params, { replace: true });
  };

  const downloadPdf = async () => {
    setDownloading(true);
    setDownloadError('');
    try {
      const blob = studentId
        ? await transcriptApi.downloadById(studentId, academicYear)
        : await transcriptApi.downloadMine(academicYear);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `transcript-${profile?.studentId ?? 'student'}${academicYear ? `-${academicYear.replace('/', '-')}` : ''}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setDownloadError(err?.message ?? 'Unable to download the transcript PDF.');
    } finally {
      setDownloading(false);
    }
  };

  // The year narrows the whole transcript and the PDF, so it sits next to the download
  const actions = data && (
    <>
      <TextField
        select
        size="small"
        value={academicYear}
        onChange={(event) => setAcademicYear(event.target.value)}
        sx={{ ...pillFieldSx, minWidth: 190 }}
        slotProps={{
          select: {
            displayEmpty: true,
            inputProps: { 'aria-label': 'Academic year' },
            renderValue: (value) => value || 'All academic years',
          },
        }}
      >
        <MenuItem value="">All academic years</MenuItem>
        {(data.academicYears ?? []).map((year) => (
          <MenuItem key={year} value={year}>
            {year}
          </MenuItem>
        ))}
      </TextField>
      <Button
        variant="contained"
        startIcon={
          downloading ? <CircularProgress size={18} color="inherit" /> : <DownloadRounded />
        }
        disabled={downloading}
        onClick={downloadPdf}
      >
        {downloading ? 'Preparing…' : 'Download PDF'}
      </Button>
    </>
  );

  // Who this transcript belongs to, in one line under the title
  const identity = student && (
    <>
      {student.fullName} ·{' '}
      <Box component="span" sx={{ fontFamily: monoFamily, fontSize: 14 }}>
        {profile?.studentId ?? '—'}
      </Box>{' '}
      · {labelFor(profile?.major)} · Advisor: {profile?.assignedAdvisor?.fullName ?? 'Not assigned'}
    </>
  );

  const layout = (children) => (
    <PageLayout
      title={title}
      subtitle={identity || undefined}
      breadcrumbs={typeof breadcrumbs === 'function' ? breadcrumbs(student) : breadcrumbs}
      actions={actions}
    >
      {children}
    </PageLayout>
  );

  if (loading && !data) {
    return layout(
      <Stack spacing={2}>
        <LoadingState variant="cards" count={4} />
        <LoadingState variant="table" rows={8} columns={5} />
      </Stack>,
    );
  }

  if (error) {
    return layout(<ErrorState error={error} onRetry={reload} />);
  }

  // The academic summary: the four numbers that matter
  const stats = [
    {
      icon: SchoolRounded,
      label: 'GPA',
      value: typeof summary?.gpa === 'number' ? summary.gpa : '—',
      format: (n) => n.toFixed(2),
      tone: 'live',
    },
    {
      icon: TaskAltRounded,
      label: 'Completed hours',
      value: summary?.completedHours ?? 0,
      tone: 'success',
    },
    {
      icon: TimelineRounded,
      label: 'Current semester',
      value: summary?.currentSemester ?? '—',
      tone: 'ink',
    },
    {
      icon: VerifiedRounded,
      label: 'Standing',
      value: summary?.academicStanding ? (
        <StatusChip
          status={summary.academicStanding}
          sx={{ height: 34, fontSize: '1rem', letterSpacing: 0, verticalAlign: 'middle' }}
        />
      ) : (
        '—'
      ),
      tone: TONE_BY_STATUS[summary?.academicStanding] ?? 'neutral',
    },
  ];

  const results = data?.results ?? [];
  const countFor = (v) => (v.rows ? (v.rows(data) ?? []).length : null);

  return layout(
    <Stack spacing={2}>
      {downloadError && (
        <Alert severity="error" onClose={() => setDownloadError('')}>
          {downloadError}
        </Alert>
      )}
      {intro && <Typography sx={{ color: 'text.secondary' }}>{intro}</Typography>}

      <Stagger
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: { xs: '1fr 1fr', lg: 'repeat(4, minmax(0, 1fr))' },
        }}
      >
        {stats.map(({ label, ...stat }, index) => (
          <StaggerItem key={label} index={index} variant="drop" sx={{ display: 'grid' }}>
            <StatCard label={label} {...stat} />
          </StaggerItem>
        ))}
      </Stagger>

      <Box component="section" aria-label="Transcript">
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1.5,
            mb: 1.5,
          }}
        >
          <Box sx={{ maxWidth: '100%', overflowX: 'auto' }}>
            <ToggleButtonGroup
              exclusive
              size="small"
              value={view.value}
              onChange={changeView}
              aria-label="Transcript view"
            >
              {VIEWS.map((v) => {
                const count = countFor(v);
                return (
                  <ToggleButton key={v.value} value={v.value} sx={{ gap: 0.75 }}>
                    {v.attention && count > 0 && (
                      <Box
                        component="span"
                        aria-hidden
                        sx={{
                          width: 7,
                          height: 7,
                          borderRadius: '50%',
                          bgcolor: tones.orange.solid,
                        }}
                      />
                    )}
                    {v.label}
                    {count !== null && (
                      <Box
                        component="span"
                        sx={{
                          color: 'text.secondary',
                          fontWeight: 500,
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {count}
                      </Box>
                    )}
                  </ToggleButton>
                );
              })}
            </ToggleButtonGroup>
          </Box>
          <Typography
            sx={{
              color: 'text.secondary',
              fontSize: 13,
              flex: '1 1 260px',
              textAlign: { md: 'right' },
            }}
          >
            {view.description}
          </Typography>
        </Box>

        {view.value === 'term' ? (
          // A new year starts from its latest term
          <TermView key={academicYear} results={results} />
        ) : (
          <CourseTable key={view.value} view={view} rows={view.rows(data) ?? []} />
        )}
      </Box>
    </Stack>,
  );
}

const termKey = (result) => `${result.academicYear}|${result.period}`;
const termLabel = (key) => {
  const [year, period] = key.split('|');
  return `${labelFor(period)} ${year}`;
};

// REQ-55: results one term at a time, Winter → Spring → Summer → makeups, latest term first
function TermView({ results }) {
  const terms = [...new Set(results.map(termKey))].sort((a, b) => {
    const [yearA, periodA] = a.split('|');
    const [yearB, periodB] = b.split('|');
    return (
      yearA.localeCompare(yearB) || PERIOD_ORDER.indexOf(periodA) - PERIOD_ORDER.indexOf(periodB)
    );
  });
  const [picked, setPicked] = useState(null);
  const term = terms.includes(picked) ? picked : terms.at(-1);
  const index = terms.indexOf(term);
  const rows = results.filter((result) => termKey(result) === term);
  const credits = rows.reduce(
    (sum, result) => sum + (Number(result.creditHours ?? result.course?.creditHours) || 0),
    0,
  );

  if (!terms.length) {
    return (
      <DataTable
        columns={TERM_COLUMNS}
        rows={[]}
        emptyIcon={HistoryEduRounded}
        emptyTitle="No academic results found"
      />
    );
  }

  return (
    <Stack spacing={1.5}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
        <IconButton
          size="small"
          aria-label="Previous term"
          disabled={index <= 0}
          onClick={() => setPicked(terms[index - 1])}
        >
          <ChevronLeftRounded />
        </IconButton>
        <TextField
          select
          size="small"
          value={term}
          onChange={(event) => setPicked(event.target.value)}
          sx={{ ...pillFieldSx, minWidth: 210 }}
          slotProps={{ select: { inputProps: { 'aria-label': 'Term' } } }}
        >
          {terms.map((key) => (
            <MenuItem key={key} value={key}>
              {termLabel(key)}
            </MenuItem>
          ))}
        </TextField>
        <IconButton
          size="small"
          aria-label="Next term"
          disabled={index >= terms.length - 1}
          onClick={() => setPicked(terms[index + 1])}
        >
          <ChevronRightRounded />
        </IconButton>
        <Typography
          sx={{ color: 'text.secondary', fontSize: 13, ml: 1, fontVariantNumeric: 'tabular-nums' }}
        >
          {rows.length} {rows.length === 1 ? 'course' : 'courses'} · {credits} credit hours · term{' '}
          {index + 1} of {terms.length}
        </Typography>
      </Box>
      <DataTable key={term} columns={TERM_COLUMNS} rows={rows} getRowId={rowId} />
    </Stack>
  );
}

const rowId = (row) =>
  row._id ?? `${(row.course ?? row).code}-${row.academicYear ?? ''}-${row.period ?? ''}`;

const COLUMN = {
  academicYear: ['Academic year', (row) => mono(row.academicYear ?? '—')],
  period: ['Period', (row) => labelFor(row.period)],
  grade: [
    'Grade',
    (row) => (
      <Box component="span" sx={{ fontWeight: 600 }}>
        {row.grade ?? '—'}
      </Box>
    ),
  ],
  status: ['Status', (row) => <StatusChip status={row.status} size="small" />],
  credits: ['Credits', (row, course) => row.creditHours ?? course.creditHours ?? '—'],
  prerequisites: [
    'Prerequisites',
    (row, course) =>
      course.prerequisites?.length ? mono(course.prerequisites.join(', ')) : 'None',
  ],
  seasons: [
    'Offered',
    (row, course) => course.offeringSeasons?.map((season) => labelFor(season)).join(', ') || '—',
  ],
  semester: ['Semester', (row, course) => course.recommendedSemester ?? '—'],
};
const NUMERIC = ['credits', 'semester'];

// Course code, then its name, then the view's own columns
const columnsFor = (names) => [
  {
    field: 'code',
    headerName: 'Course',
    width: 130,
    render: (row) => mono((row.course ?? row).code ?? '—'),
  },
  {
    field: 'name',
    headerName: 'Name',
    wrap: true,
    minWidth: 200,
    render: (row) => (
      <Box component="span" sx={{ fontWeight: 500 }}>
        {(row.course ?? row).name ?? '—'}
      </Box>
    ),
  },
  ...names.map((name) => ({
    field: name,
    headerName: COLUMN[name][0],
    numeric: NUMERIC.includes(name),
    align: NUMERIC.includes(name) ? 'right' : undefined,
    render: (row) => COLUMN[name][1](row, row.course ?? row),
  })),
];
const TERM_COLUMNS = columnsFor(['grade', 'status', 'credits']);

// One view's courses as a glass DataTable (10 rows a page)
function CourseTable({ view, rows }) {
  return (
    <DataTable
      columns={columnsFor(view.columns)}
      rows={rows}
      getRowId={rowId}
      emptyIcon={HistoryEduRounded}
      emptyTitle={view.empty}
    />
  );
}
