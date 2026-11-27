import DownloadRounded from '@mui/icons-material/DownloadRounded';
import HistoryEduRounded from '@mui/icons-material/HistoryEduRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import MenuItem from '@mui/material/MenuItem';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import ErrorState from '../../../components/common/ErrorState';
import StatusChip from '../../../components/common/StatusChip';
import DenseTable from '../../../components/layout/DenseTable';
import PageLayout from '../../../components/layout/PageLayout';
import SearchPill from '../../../components/layout/SearchPill';
import { NameCode, Panel, PanelBar, PillTabs } from '../../../components/layout/surfaces';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { pillFieldSx } from '../../../theme/fieldProps';
import { displayFamily, monoFamily, tones } from '../../../theme/tokens';
import { transcriptApi } from '../api';
import DegreeMap from './DegreeMap';
import TranscriptSummary from './TranscriptSummary';

const PERIOD_ORDER = ['WINTER', 'SPRING', 'SUMMER', 'FIRST_MAKEUP', 'SECOND_MAKEUP'];

const activeFilterSx = {
  ...pillFieldSx,
  '& .MuiOutlinedInput-root': {
    ...pillFieldSx['& .MuiOutlinedInput-root'],
    bgcolor: tones.blue.bg,
    color: tones.blue.fg,
    '& .MuiSelect-icon': { color: 'inherit' },
  },
};

// GUC grading: 0.7 is the best grade point, 5.0 a fail.
const GRADE_POINTS = {
  'A+': 0.7,
  A: 1.0,
  'A-': 1.3,
  'B+': 1.7,
  B: 2.0,
  'B-': 2.3,
  'C+': 2.7,
  C: 3.0,
  'C-': 3.3,
  'D+': 3.7,
  D: 4.0,
  F: 5.0,
};

const mono = (value) => (
  <Box component="span" sx={{ fontFamily: monoFamily, fontSize: 13 }}>
    {value}
  </Box>
);

// The five views of one transcript (docs/design-system.md §3.2). `rows` picks the list from the
// API answer; "By term" uses the results for the selected term.
const VIEWS = [
  { value: 'term', label: 'By term' },
  {
    value: 'completed',
    label: 'Completed',
    rows: (data) => data?.completedCourses,
    columns: ['term', 'grade', 'credits'],
    empty: 'No completed courses yet.',
  },
  {
    value: 'current',
    label: 'In progress',
    rows: (data) => data?.currentCourses,
    columns: ['term', 'credits'],
    empty: 'No courses in progress.',
  },
  {
    value: 'remaining',
    label: 'Remaining',
    rows: (data) => data?.remainingCourses,
    columns: ['prerequisites', 'seasons', 'semester', 'credits'],
    empty: 'No remaining curriculum courses.',
  },
  {
    value: 'mandatory',
    label: 'Mandatory',
    rows: (data) => data?.mandatoryCourseCandidates,
    columns: ['term', 'status', 'credits'],
    empty: 'No failed or unattended courses.',
  },
];

/**
 * REQ-54 (academic history) + REQ-55 (transcript per attended year) + REQ-56 (PDF) + REQ-61.
 * Shared by the student's own page (no studentId) and the staff page for one advising student.
 * `breadcrumbs` may be a function of the loaded student, so a crumb can show their name.
 *
 * The transcript view is kept in the URL (?tab=) so refresh retains it.
 */
export default function TranscriptView({ studentId, title, breadcrumbs, intro }) {
  const [academicYear, setAcademicYear] = useState('');
  const [pickedTerm, setPickedTerm] = useState('');
  const [courseSearch, setCourseSearch] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();
  const view = VIEWS.find((v) => v.value === searchParams.get('tab')) ?? VIEWS[0];
  // The approved design includes an optional curriculum view (?view=map).
  const isMap = searchParams.get('view') === 'map';

  const { data, loading, error, reload } = useFetch(
    () =>
      studentId ? transcriptApi.getById(studentId, academicYear) : transcriptApi.mine(academicYear),
    [studentId, academicYear],
  );

  const student = data?.student;
  const profile = student?.studentProfile;
  const summary = data?.academicSummary;

  const changeView = (next) => {
    const params = new URLSearchParams(searchParams);
    if (next === VIEWS[0].value) params.delete('tab');
    else params.set('tab', next);
    setSearchParams(params, { replace: true });
  };

  const changeMode = (next) => {
    const params = new URLSearchParams(searchParams);
    if (next === 'map') params.set('view', 'map');
    else params.delete('view');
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

  const actions = (
    <>
      {isMap && <Button onClick={() => changeMode('table')}>Back to courses</Button>}
      {data && (
        <Tooltip title="Download PDF">
          <span>
            <IconButton
              aria-label="Download PDF"
              aria-busy={downloading}
              disabled={downloading}
              onClick={downloadPdf}
              sx={{
                color: tones.blue.fg,
                width: 44,
                height: 44,
                '&:hover': { bgcolor: tones.blue.bg },
              }}
            >
              {downloading ? <CircularProgress size={20} color="inherit" /> : <DownloadRounded />}
            </IconButton>
          </span>
        </Tooltip>
      )}
      <SearchPill
        sx={{ display: { xs: 'none', md: 'flex' }, minWidth: { md: 272, lg: 320 }, height: 44 }}
      />
    </>
  );

  const layout = (children) => (
    <PageLayout
      title={isMap ? 'Degree map' : title}
      breadcrumbs={typeof breadcrumbs === 'function' ? breadcrumbs(student) : breadcrumbs}
      actions={actions}
      showSearch={false}
    >
      {children}
    </PageLayout>
  );

  if (loading && !data) {
    return layout(
      <Stack spacing={2}>
        <Skeleton variant="text" width={320} />
        <Skeleton variant="rounded" height={520} sx={{ borderRadius: '24px' }} />
      </Stack>,
    );
  }

  if (error && (!data || isMap)) {
    return layout(<ErrorState error={error} onRetry={reload} />);
  }

  const results = data?.results ?? [];
  const countFor = (v) => (v.rows ? (v.rows(data) ?? []).length : undefined);
  const mandatoryCount = data?.mandatoryCourseCandidates?.length ?? 0;

  if (isMap) {
    return layout(
      <Stack spacing={2} sx={{ minHeight: 0 }}>
        {downloadError && (
          <Alert severity="error" onClose={() => setDownloadError('')}>
            {downloadError}
          </Alert>
        )}
        <DegreeMap data={data} />
      </Stack>,
    );
  }

  const query = courseSearch.trim().toLowerCase();
  const isTermView = view.value === 'term';
  const terms = isTermView ? groupByTerm(results) : new Map();
  const termKeys = [...terms.keys()].sort(compareTerms);
  const term = terms.has(pickedTerm) ? pickedTerm : (termKeys.at(-1) ?? '');
  const termRows = terms.get(term) ?? [];
  const rows = filterCourses(isTermView ? termRows : (view.rows(data) ?? []), query);
  const gpa = isTermView ? termGpa(termRows) : null;
  const resultLabel = isTermView && term ? termLabel(term) : view.label;

  return layout(
    <Stack spacing={2}>
      {downloadError && (
        <Alert severity="error" onClose={() => setDownloadError('')}>
          {downloadError}
        </Alert>
      )}
      {intro && <Typography sx={{ color: 'text.secondary' }}>{intro}</Typography>}

      <TranscriptSummary student={student} summary={summary} />

      <Panel flush aria-label="Transcript">
        <PanelBar
          end={
            view.value === 'remaining' && (
              <Button size="small" onClick={() => changeMode('map')}>
                View degree map
              </Button>
            )
          }
        >
          <PillTabs
            label="Transcript view"
            value={view.value}
            onChange={changeView}
            items={VIEWS.map((v) => ({
              value: v.value,
              label: v.label,
              count: countFor(v),
            }))}
            sx={{
              '& [role="tab"][aria-selected="true"]': {
                bgcolor: tones.blue.bg,
                color: tones.blue.fg,
                '& span': { color: 'inherit' },
              },
              ...(mandatoryCount > 0 && {
                '& [role="tab"]:last-child': {
                  color: tones.red.fg,
                  fontWeight: 600,
                  '& span': { color: 'inherit' },
                  '&[aria-selected="true"]': { bgcolor: tones.red.bg, color: tones.red.fg },
                },
              }),
            }}
          />
        </PanelBar>
        <PanelBar sx={{ '& > :first-child': { flex: 1 } }}>
          <TextField
            select
            size="small"
            value={academicYear}
            onChange={(event) => {
              setAcademicYear(event.target.value);
              setPickedTerm('');
            }}
            sx={{
              ...(academicYear ? activeFilterSx : pillFieldSx),
              minWidth: 0,
              flex: { xs: '1 1 130px', sm: '0 0 175px' },
            }}
            slotProps={{
              select: {
                displayEmpty: true,
                inputProps: { 'aria-label': 'Academic year' },
                renderValue: (value) => value || 'All academic years',
              },
            }}
          >
            <MenuItem value="">All academic years</MenuItem>
            {(data?.academicYears ?? []).map((year) => (
              <MenuItem key={year} value={year}>
                {year}
              </MenuItem>
            ))}
          </TextField>
          {isTermView && term && (
            <TextField
              select
              size="small"
              value={term}
              onChange={(event) => setPickedTerm(event.target.value)}
              sx={{ ...activeFilterSx, minWidth: 0, flex: { xs: '1 1 130px', sm: '0 0 188px' } }}
              slotProps={{ select: { inputProps: { 'aria-label': 'Term' } } }}
            >
              {termKeys.map((key) => (
                <MenuItem key={key} value={key}>
                  {termLabel(key)}
                </MenuItem>
              ))}
            </TextField>
          )}
          <TextField
            type="search"
            size="small"
            placeholder="Find a course…"
            value={courseSearch}
            onChange={(event) => setCourseSearch(event.target.value)}
            sx={{ ...pillFieldSx, width: { xs: '100%', sm: 240 }, ml: { sm: 'auto' } }}
            slotProps={{
              htmlInput: { 'aria-label': 'Find a course by name or code' },
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchRounded fontSize="small" />
                  </InputAdornment>
                ),
              },
            }}
          />
        </PanelBar>
        {error ? (
          <ErrorState error={error} onRetry={reload} sx={{ m: 2 }} />
        ) : (
          <DenseTable
            key={`${view.value}|${academicYear}|${term}|${query}`}
            columns={isTermView ? TERM_COLUMNS : columnsFor(view.columns)}
            rows={rows}
            getRowId={rowId}
            emptyIcon={HistoryEduRounded}
            emptyTitle={
              query ? 'No courses match your search' : (view.empty ?? 'No academic results found')
            }
            summary={`${courseSummary(rows, resultLabel)}${gpa ? ` · Term GPA ${gpa}` : ''}`}
          />
        )}
      </Panel>
    </Stack>,
  );
}

const termKey = (result) => `${result.academicYear}|${result.period}`;
const termLabel = (key) => {
  const [year, period] = key.split('|');
  return `${labelFor(period)} ${year}`;
};
const creditsOf = (row) => Number(row.creditHours ?? row.course?.creditHours) || 0;

// Credit-weighted grade points of the graded results (GUC scale)
function termGpa(rows) {
  let points = 0;
  let hours = 0;
  rows.forEach((row) => {
    const point = GRADE_POINTS[row.grade];
    if (point === undefined) return;
    points += point * creditsOf(row);
    hours += creditsOf(row);
  });
  return hours ? (points / hours).toFixed(1) : null;
}

function courseSummary(rows, label) {
  const credits = rows.reduce((sum, row) => sum + creditsOf(row), 0);
  return `${label} · ${rows.length} ${rows.length === 1 ? 'course' : 'courses'} · ${credits} credit hours`;
}

function filterCourses(rows, query) {
  if (!query) return rows;
  return rows.filter((row) => {
    const { name, code } = row.course ?? row;
    return name?.toLowerCase().includes(query) || code?.toLowerCase().includes(query);
  });
}

// REQ-55: show results one term at a time, with the latest term selected by default.
function groupByTerm(results) {
  const terms = new Map();
  for (const result of results) {
    const key = termKey(result);
    if (!terms.has(key)) terms.set(key, []);
    terms.get(key).push(result);
  }
  return terms;
}

function compareTerms(a, b) {
  const [yearA, periodA] = a.split('|');
  const [yearB, periodB] = b.split('|');
  return (
    yearA.localeCompare(yearB) || PERIOD_ORDER.indexOf(periodA) - PERIOD_ORDER.indexOf(periodB)
  );
}
const rowId = (row) =>
  row._id ?? `${(row.course ?? row).code}-${row.academicYear ?? ''}-${row.period ?? ''}`;

const COLUMN = {
  term: [
    'Term',
    (row) => (
      <Box component="span" sx={{ color: 'text.secondary' }}>
        {labelFor(row.period)} {mono(row.academicYear ?? '—')}
      </Box>
    ),
  ],
  grade: [
    'Grade',
    (row) => (
      <Box
        component="span"
        sx={{
          fontFamily: displayFamily,
          fontWeight: 600,
          color: row.grade === 'F' ? tones.red.fg : 'text.primary',
        }}
      >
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

// The course (name bold, code in mono under it), then the view's own columns
const columnsFor = (names) => [
  {
    field: 'course',
    headerName: 'Course',
    wrap: true,
    render: (row) => <NameCode name={(row.course ?? row).name} code={(row.course ?? row).code} />,
  },
  ...names.map((name) => ({
    field: name,
    headerName: COLUMN[name][0],
    numeric: NUMERIC.includes(name),
    align: NUMERIC.includes(name) ? 'right' : undefined,
    width: name === 'credits' ? 110 : undefined,
    render: (row) => COLUMN[name][1](row, row.course ?? row),
  })),
];
const TERM_COLUMNS = columnsFor(['grade', 'status', 'credits']);
