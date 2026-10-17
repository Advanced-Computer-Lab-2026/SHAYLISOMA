import DownloadRounded from '@mui/icons-material/DownloadRounded';
import HistoryEduRounded from '@mui/icons-material/HistoryEduRounded';
import SchoolRounded from '@mui/icons-material/SchoolRounded';
import TaskAltRounded from '@mui/icons-material/TaskAltRounded';
import TimelineRounded from '@mui/icons-material/TimelineRounded';
import VerifiedRounded from '@mui/icons-material/VerifiedRounded';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CircularProgress from '@mui/material/CircularProgress';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Pagination from '@mui/material/Pagination';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { useState } from 'react';

import DataTable from '../../../components/common/DataTable';
import DetailsCard from '../../../components/common/DetailsCard';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatCard from '../../../components/common/StatCard';
import StatusChip from '../../../components/common/StatusChip';
import PageLayout from '../../../components/layout/PageLayout';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { Stagger, StaggerItem } from '../../../motion';
import { TONE_BY_STATUS } from '../../../theme/statusTones';
import { gradient, liquid, tones } from '../../../theme/tokens';
import { transcriptApi } from '../api';

const PERIOD_ORDER = ['WINTER', 'SPRING', 'SUMMER', 'FIRST_MAKEUP', 'SECOND_MAKEUP'];
const RESULTS_PER_PAGE = 10;

const mono = (value) => <Typography variant="mono">{value}</Typography>;

/**
 * REQ-54 (academic history) + REQ-55 (transcript per attended year) + REQ-56 (PDF) + REQ-61.
 * Shared by the student's own page (no studentId) and the staff page for one advising student.
 * `breadcrumbs` may be a function of the loaded student, so a crumb can show their name.
 */
export default function TranscriptView({ studentId, title, breadcrumbs, intro }) {
  const [academicYear, setAcademicYear] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');

  const { data, loading, error, reload } = useFetch(
    () =>
      studentId ? transcriptApi.getById(studentId, academicYear) : transcriptApi.mine(academicYear),
    [studentId, academicYear],
  );

  const student = data?.student;
  const profile = student?.studentProfile;
  const summary = data?.academicSummary;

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

  const layout = (children, actions) => (
    <PageLayout
      title={title}
      breadcrumbs={typeof breadcrumbs === 'function' ? breadcrumbs(student) : breadcrumbs}
      actions={actions}
    >
      {children}
    </PageLayout>
  );

  if (loading && !data) {
    return layout(
      <Stack spacing={2.5}>
        <LoadingState variant="details" rows={3} />
        <LoadingState variant="cards" count={4} />
        <LoadingState variant="table" rows={8} columns={5} />
      </Stack>,
    );
  }

  if (error) {
    return layout(<ErrorState error={error} onRetry={reload} />);
  }

  // The academic summary, as glass stat cards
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

  return layout(
    <Stack spacing={2.5}>
      {downloadError && (
        <Alert severity="error" onClose={() => setDownloadError('')}>
          {downloadError}
        </Alert>
      )}

      <DetailsCard
        title={student?.fullName ?? 'Student'}
        columns={3}
        items={[
          { label: 'Student ID', value: mono(profile?.studentId ?? '—') },
          { label: 'Major', value: labelFor(profile?.major) },
          { label: 'Advisor', value: profile?.assignedAdvisor?.fullName ?? 'Not assigned' },
        ]}
      >
        {intro && (
          <Typography variant="body2" sx={{ color: 'text.secondary', mt: 2 }}>
            {intro}
          </Typography>
        )}
      </DetailsCard>

      <Stagger
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', lg: 'repeat(4, minmax(0, 1fr))' },
        }}
      >
        {stats.map(({ label, ...stat }, index) => (
          <StaggerItem key={label} index={index} variant="drop" sx={{ display: 'grid' }}>
            <StatCard label={label} {...stat} />
          </StaggerItem>
        ))}
      </Stagger>

      <Card>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={2}
          sx={{
            p: 3,
            pb: 2.25,
            alignItems: { xs: 'stretch', sm: 'center' },
            justifyContent: 'space-between',
          }}
        >
          <Box>
            <Typography variant="h5" component="h2">
              Transcript
            </Typography>
            <Typography sx={{ color: 'text.secondary', mt: 0.5 }}>
              {academicYear
                ? `Winter, Spring, Summer and makeup results for ${academicYear}.`
                : 'Every attended academic year. Pick one to see only that year.'}
            </Typography>
          </Box>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <FormControl size="small" sx={{ minWidth: 190 }}>
              {/* shrink + displayEmpty: "All academic years" stays visible when nothing is picked */}
              <InputLabel id="academic-year-label" shrink>
                Academic year
              </InputLabel>
              <Select
                labelId="academic-year-label"
                value={academicYear}
                label="Academic year"
                notched
                displayEmpty
                renderValue={(value) => value || 'All academic years'}
                onChange={(event) => setAcademicYear(event.target.value)}
              >
                <MenuItem value="">All academic years</MenuItem>
                {(data?.academicYears ?? []).map((year) => (
                  <MenuItem key={year} value={year}>
                    {year}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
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
          </Stack>
        </Stack>
        {/* A new year starts from its first page */}
        <TranscriptByTerm key={academicYear} results={data?.results ?? []} />
      </Card>

      <CourseTable
        title="Completed courses"
        description="Passed courses and their grades."
        rows={data?.completedCourses ?? []}
        empty="No completed courses yet."
        columns={['academicYear', 'period', 'grade', 'credits']}
      />

      <CourseTable
        title="Current courses"
        description="Courses in progress this term."
        rows={data?.currentCourses ?? []}
        empty="No courses in progress."
        columns={['academicYear', 'period', 'credits']}
      />

      <CourseTable
        title="Mandatory-course candidates"
        description="Failed and unattended courses not passed since. They are mandatory unless an approved removal applies."
        rows={data?.mandatoryCourseCandidates ?? []}
        empty="No failed or unattended courses."
        columns={['academicYear', 'period', 'status', 'credits']}
        highlighted
      />

      <CourseTable
        title="Remaining courses"
        description="Curriculum courses not passed or in progress yet."
        rows={data?.remainingCourses ?? []}
        empty="No remaining curriculum courses."
        columns={['credits', 'prerequisites', 'seasons', 'semester']}
      />
    </Stack>,
  );
}

// REQ-55: results grouped by academic year, then Winter → Spring → Summer → makeups.
// Long histories are split into pages of 10 results; a page that starts mid-term repeats its heading.
function TranscriptByTerm({ results }) {
  const [page, setPage] = useState(1);
  if (!results.length) {
    return (
      <Box sx={{ borderTop: '1px solid', borderColor: 'divider' }}>
        <EmptyState icon={HistoryEduRounded} title="No academic results found" />
      </Box>
    );
  }
  const ordered = [...results].sort(
    (a, b) =>
      String(a.academicYear).localeCompare(String(b.academicYear)) ||
      PERIOD_ORDER.indexOf(a.period) - PERIOD_ORDER.indexOf(b.period),
  );
  const pages = Math.ceil(ordered.length / RESULTS_PER_PAGE);
  const visible = ordered.slice((page - 1) * RESULTS_PER_PAGE, page * RESULTS_PER_PAGE);
  const terms = new Map();
  for (const result of visible) {
    const key = `${result.academicYear}|${result.period}`;
    if (!terms.has(key)) terms.set(key, []);
    terms.get(key).push(result);
  }

  return (
    <>
      <TableContainer sx={{ overflowX: 'auto' }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Course</TableCell>
              <TableCell>Name</TableCell>
              <TableCell>Grade</TableCell>
              <TableCell>Status</TableCell>
              <TableCell align="right">Credits</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {[...terms.entries()].map(([key, rows]) => {
              const [year, period] = key.split('|');
              return [
                <TableRow key={key}>
                  <TableCell
                    colSpan={5}
                    sx={{ py: 1.25, background: liquid.tile.background, fontWeight: 600 }}
                  >
                    <Box
                      component="span"
                      sx={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}
                    >
                      <Box
                        component="span"
                        aria-hidden
                        sx={{
                          width: 7,
                          height: 7,
                          borderRadius: '50%',
                          background: gradient.progress,
                        }}
                      />
                      {labelFor(period)} {year}
                    </Box>
                  </TableCell>
                </TableRow>,
                ...rows.map((result) => (
                  <TableRow key={result._id}>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      {mono(result.course?.code ?? '—')}
                    </TableCell>
                    <TableCell sx={{ fontWeight: 500 }}>{result.course?.name ?? '—'}</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>{result.grade ?? '—'}</TableCell>
                    <TableCell>
                      <StatusChip status={result.status} size="small" />
                    </TableCell>
                    <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>
                      {result.creditHours ?? result.course?.creditHours ?? '—'}
                    </TableCell>
                  </TableRow>
                )),
              ];
            })}
          </TableBody>
        </Table>
      </TableContainer>
      {pages > 1 && (
        // The same glass pager as DataTable
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1.5,
            px: 2.5,
            py: 1.75,
            borderTop: '1px solid',
            borderColor: 'divider',
          }}
        >
          <Typography
            sx={{
              fontSize: '0.875rem',
              color: 'text.secondary',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            Showing {(page - 1) * RESULTS_PER_PAGE + 1}–
            {Math.min(page * RESULTS_PER_PAGE, ordered.length)} of {ordered.length} results
          </Typography>
          <Pagination
            count={pages}
            page={page}
            onChange={(_event, next) => setPage(next)}
            siblingCount={1}
            aria-label="Transcript pages"
          />
        </Box>
      )}
    </>
  );
}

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

// A heading over a glass DataTable (10 rows a page). `highlighted` rings the table in amber.
function CourseTable({ title, description, rows, empty, columns, highlighted = false }) {
  const tableColumns = [
    {
      field: 'code',
      headerName: 'Course',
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
    ...columns.map((column) => ({
      field: column,
      headerName: COLUMN[column][0],
      numeric: NUMERIC.includes(column),
      align: NUMERIC.includes(column) ? 'right' : undefined,
      render: (row) => COLUMN[column][1](row, row.course ?? row),
    })),
  ];
  return (
    <Box
      component="section"
      sx={
        highlighted
          ? {
              '& .MuiCard-root': {
                boxShadow: `${liquid.card.boxShadow}, 0 0 0 1.5px ${tones.orange.glow}, 0 20px 44px -26px ${tones.orange.glow}`,
              },
            }
          : undefined
      }
    >
      <Box sx={{ px: 0.5, mb: 1.5 }}>
        <Typography
          variant="h5"
          component="h2"
          sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
        >
          {highlighted && (
            <Box
              component="span"
              aria-hidden
              sx={{
                width: 9,
                height: 9,
                borderRadius: '50%',
                bgcolor: tones.orange.solid,
                boxShadow: `0 0 0 3px rgba(255,255,255,.7), 0 0 10px ${tones.orange.glow}`,
              }}
            />
          )}
          {title}
        </Typography>
        <Typography sx={{ color: 'text.secondary', mt: 0.5 }}>{description}</Typography>
      </Box>
      <DataTable
        columns={tableColumns}
        rows={rows}
        getRowId={(row) =>
          row._id ?? `${(row.course ?? row).code}-${row.academicYear ?? ''}-${row.period ?? ''}`
        }
        emptyTitle={empty}
      />
    </Box>
  );
}
