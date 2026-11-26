import DownloadRounded from '@mui/icons-material/DownloadRounded';
import HistoryEduRounded from '@mui/icons-material/HistoryEduRounded';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import MenuItem from '@mui/material/MenuItem';
import Skeleton from '@mui/material/Skeleton';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import ErrorState from '../../../components/common/ErrorState';
import StatusChip from '../../../components/common/StatusChip';
import DenseTable from '../../../components/layout/DenseTable';
import PageLayout from '../../../components/layout/PageLayout';
import {
  Chip,
  InkPanel,
  Metric,
  MetricRow,
  NameCode,
  Panel,
  PanelBar,
  PillTabs,
  Ring,
} from '../../../components/layout/surfaces';
import { ACADEMIC_STANDING } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { Stagger, StaggerItem } from '../../../motion';
import { pillFieldSx } from '../../../theme/fieldProps';
import { displayFamily, monoFamily, palette } from '../../../theme/tokens';
import { transcriptApi } from '../api';
import DegreeMap from './DegreeMap';

const PERIOD_ORDER = ['WINTER', 'SPRING', 'SUMMER', 'FIRST_MAKEUP', 'SECOND_MAKEUP'];

// GUC grading: 0.7 is the best grade point, 5.0 a fail (used for the per-term GPA on the chips)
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
// API answer; "By term" uses the results of the term picked on its chips instead.
const VIEWS = [
  { value: 'term', label: 'By term' },
  {
    value: 'completed',
    label: 'Completed',
    hint: 'Passed courses and their grades',
    rows: (data) => data?.completedCourses,
    columns: ['term', 'grade', 'credits'],
    empty: 'No completed courses yet.',
  },
  {
    value: 'current',
    label: 'In progress',
    hint: 'Courses in progress this term',
    rows: (data) => data?.currentCourses,
    columns: ['term', 'credits'],
    empty: 'No courses in progress.',
  },
  {
    value: 'remaining',
    label: 'Remaining',
    hint: 'Curriculum courses not passed or in progress yet',
    rows: (data) => data?.remainingCourses,
    columns: ['prerequisites', 'seasons', 'semester', 'credits'],
    empty: 'No remaining curriculum courses.',
  },
  {
    value: 'mandatory',
    label: 'Mandatory',
    hint: 'Failed or unattended and not passed since: mandatory unless an approved removal applies',
    rows: (data) => data?.mandatoryCourseCandidates,
    columns: ['term', 'status', 'credits'],
    empty: 'No failed or unattended courses.',
    tone: 'gold',
  },
];

/**
 * REQ-54 (academic history) + REQ-55 (transcript per attended year) + REQ-56 (PDF) + REQ-61.
 * Shared by the student's own page (no studentId) and the staff page for one advising student.
 * `breadcrumbs` may be a function of the loaded student, so a crumb can show their name.
 *
 * The approved design (docs/approved-designs/Transcript.dc.html): a black GPA ring card and three
 * stat cards, then one table card with ink pill tabs (By term · Completed · In progress ·
 * Remaining · Mandatory in gold). "By term" has term chips with each term's GPA. Ten rows a page.
 * The view is kept in the URL (?tab=) so Back and refresh keep it.
 */
export default function TranscriptView({ studentId, title, breadcrumbs, intro }) {
  const [academicYear, setAcademicYear] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();
  const view = VIEWS.find((v) => v.value === searchParams.get('tab')) ?? VIEWS[0];
  // REQ-54: the degree map is a second way to read the same transcript (?view=map)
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

  // The year narrows the whole transcript and the PDF, so it sits next to the download
  const actions = data && (
    <>
      <PillTabs
        label="Transcript or degree map"
        value={isMap ? 'map' : 'table'}
        onChange={changeMode}
        items={[
          { value: 'table', label: 'Transcript' },
          { value: 'map', label: 'Degree map' },
        ]}
      />
      {!isMap && (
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
      )}
      <Button
        variant={isMap ? 'outlined' : 'contained'}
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

  const layout = (children) => (
    <PageLayout
      title={isMap ? 'Degree map' : title}
      breadcrumbs={typeof breadcrumbs === 'function' ? breadcrumbs(student) : breadcrumbs}
      actions={actions}
    >
      {children}
    </PageLayout>
  );

  if (loading && !data) {
    return layout(
      <Stack spacing={2}>
        <MetricRow lead count={4}>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} variant="rounded" height={128} sx={{ borderRadius: '24px' }} />
          ))}
        </MetricRow>
        <Skeleton variant="rounded" height={520} sx={{ borderRadius: '24px' }} />
      </Stack>,
    );
  }

  if (error) {
    return layout(<ErrorState error={error} onRetry={reload} />);
  }

  const gpa = typeof summary?.gpa === 'number' ? summary.gpa : null;
  const remainingHours = (data?.remainingCourses ?? []).reduce(
    (sum, course) => sum + (Number(course.creditHours) || 0),
    0,
  );
  const completedHours = summary?.completedHours ?? 0;
  const probation = summary?.academicStanding === ACADEMIC_STANDING.PROBATION;
  const results = data?.results ?? [];
  const countFor = (v) => (v.rows ? (v.rows(data) ?? []).length : undefined);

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
          gridTemplateColumns: {
            xs: '1fr',
            sm: '1fr 1fr',
            lg: '1.3fr repeat(3, minmax(0, 1fr))',
          },
        }}
      >
        <StaggerItem index={0} variant="drop" sx={{ display: 'grid' }}>
          {/* The focal card: GPA on a gold ring (0.7 best → full ring), and whose record it is */}
          <InkPanel sx={{ display: 'flex', alignItems: 'center', gap: 2.25 }}>
            <Ring fraction={gpa === null ? 0 : (5 - gpa) / 4.3}>
              {gpa === null ? '—' : gpa.toFixed(2)}
            </Ring>
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontSize: 12, color: '#A6A6A6' }}>Cumulative GPA</Typography>
              <Typography sx={{ fontWeight: 600, fontSize: 16, mt: 0.25 }} noWrap>
                {student?.fullName ?? '—'}
              </Typography>
              <Typography sx={{ fontFamily: monoFamily, fontSize: 12, color: '#A6A6A6' }} noWrap>
                {profile?.studentId ?? '—'} · {labelFor(profile?.major)}
              </Typography>
            </Box>
          </InkPanel>
        </StaggerItem>
        <StaggerItem index={1} variant="drop" sx={{ display: 'grid' }}>
          <Metric
            label="Completed hours"
            value={completedHours}
            tile="green"
            progress={
              completedHours + remainingHours
                ? completedHours / (completedHours + remainingHours)
                : 0
            }
          />
        </StaggerItem>
        <StaggerItem index={2} variant="drop" sx={{ display: 'grid' }}>
          <Metric
            label="Semester"
            value={summary?.currentSemester ?? '—'}
            tile="ink"
            sub={`Advisor: ${profile?.assignedAdvisor?.fullName ?? 'Not assigned'}`}
          />
        </StaggerItem>
        <StaggerItem index={3} variant="drop" sx={{ display: 'grid' }}>
          <Metric
            label="Standing"
            value={summary?.academicStanding ? labelFor(summary.academicStanding) : '—'}
            valueColor={
              probation
                ? palette.accent[700]
                : summary?.academicStanding
                  ? palette.success
                  : undefined
            }
            tile={probation ? 'red' : 'green'}
            sub={`${countFor(VIEWS[4])} mandatory · ${remainingHours} credit hours to go`}
          />
        </StaggerItem>
      </Stagger>

      <Panel flush aria-label="Transcript">
        <PanelBar end={view.hint}>
          <PillTabs
            label="Transcript view"
            value={view.value}
            onChange={changeView}
            items={VIEWS.map((v) => ({
              value: v.value,
              label: v.label,
              count: countFor(v),
              tone: v.tone,
            }))}
          />
        </PanelBar>
        {view.value === 'term' ? (
          // A new year starts from its latest term
          <TermView key={academicYear} results={results} />
        ) : (
          <DenseTable
            key={view.value}
            columns={columnsFor(view.columns)}
            rows={view.rows(data) ?? []}
            getRowId={rowId}
            rowSx={failedRow}
            emptyIcon={HistoryEduRounded}
            emptyTitle={view.empty}
            summary={courseSummary(view.rows(data) ?? [], view.label)}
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
// "Winter 2023/2024" → "Winter 2023/24" for the chips
const shortTerm = (key) => termLabel(key).replace(/(\d{4})\/\d{2}(\d{2})$/, '$1/$2');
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

const failedRow = (row) =>
  row.status === 'FAILED' || row.status === 'UNATTENDED' ? { bgcolor: 'rgba(10,132,255,.04)' } : null;

// REQ-55: results one term at a time, Winter → Spring → Summer → makeups, latest term picked first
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
  const activeChip = useRef(null);
  // Keep the picked term's chip in view (the latest term sits at the far right)
  useEffect(() => {
    const chip = activeChip.current;
    const strip = chip?.parentElement;
    if (!chip || !strip) return;
    strip.scrollTo({
      left: chip.offsetLeft - strip.clientWidth / 2 + chip.clientWidth / 2,
      behavior: 'smooth',
    });
  }, [term]);
  const rows = results.filter((result) => termKey(result) === term);

  return (
    <>
      {terms.length > 0 && (
        <Box
          role="group"
          aria-label="Term"
          sx={{
            position: 'relative',
            display: 'flex',
            gap: 1,
            px: 2.25,
            py: 1.5,
            overflowX: 'auto',
            flexShrink: 0,
            scrollbarWidth: 'none',
            '&::-webkit-scrollbar': { display: 'none' },
          }}
        >
          {terms.map((key) => {
            const gpa = termGpa(results.filter((result) => termKey(result) === key));
            return (
              <Chip
                key={key}
                active={key === term}
                onClick={() => setPicked(key)}
                ref={key === term ? activeChip : undefined}
              >
                {shortTerm(key)}
                {gpa && ` · ${gpa}`}
              </Chip>
            );
          })}
        </Box>
      )}
      <DenseTable
        key={term}
        columns={TERM_COLUMNS}
        rows={rows}
        getRowId={rowId}
        rowSx={failedRow}
        emptyIcon={HistoryEduRounded}
        emptyTitle="No academic results found"
        summary={term ? courseSummary(rows, termLabel(term)) : undefined}
      />
    </>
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
          color: row.grade === 'F' ? palette.accent[700] : 'text.primary',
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
