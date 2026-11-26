import DownloadRounded from '@mui/icons-material/DownloadRounded';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CircularProgress from '@mui/material/CircularProgress';
import Divider from '@mui/material/Divider';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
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

import ErrorState from '../../../components/common/ErrorState';
import PageLayout from '../../../components/layout/PageLayout';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { transcriptApi } from '../api';

const PERIOD_ORDER = ['WINTER', 'SPRING', 'SUMMER', 'FIRST_MAKEUP', 'SECOND_MAKEUP'];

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
      <Box sx={{ minHeight: 300, display: 'grid', placeItems: 'center' }}>
        <CircularProgress />
      </Box>,
    );
  }

  if (error) {
    return layout(<ErrorState error={error} onRetry={reload} />);
  }

  return layout(
    <Stack spacing={2.5}>
      {downloadError && (
        <Alert severity="error" onClose={() => setDownloadError('')}>
          {downloadError}
        </Alert>
      )}

      <Card>
        <CardContent>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            spacing={2}
            sx={{ alignItems: { xs: 'stretch', md: 'center' }, justifyContent: 'space-between' }}
          >
            <Box>
              <Typography variant="h5" component="h2">
                {student?.fullName ?? 'Student'}
              </Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
                {profile?.studentId ?? '—'} · {labelFor(profile?.major)}
              </Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                Advisor: {profile?.assignedAdvisor?.fullName ?? 'Not assigned'}
              </Typography>
            </Box>
            <Stack direction="row" spacing={1.5} useFlexGap sx={{ flexWrap: 'wrap' }}>
              <SummaryItem
                label="GPA"
                value={typeof summary?.gpa === 'number' ? summary.gpa.toFixed(2) : '—'}
              />
              <SummaryItem label="Completed hours" value={summary?.completedHours ?? 0} />
              <SummaryItem label="Current semester" value={summary?.currentSemester ?? '—'} />
              <SummaryItem label="Standing" value={labelFor(summary?.academicStanding)} />
            </Stack>
          </Stack>
          {intro && (
            <Typography variant="body2" sx={{ color: 'text.secondary', mt: 1.5 }}>
              {intro}
            </Typography>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent sx={{ p: 0 }}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={2}
            sx={{
              p: 2.5,
              pb: 1.5,
              alignItems: { xs: 'stretch', sm: 'center' },
              justifyContent: 'space-between',
            }}
          >
            <Box>
              <Typography variant="h6">Transcript</Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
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
          <Divider />
          <TranscriptByTerm results={data?.results ?? []} />
        </CardContent>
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

function SummaryItem({ label, value }) {
  return (
    <Box sx={{ minWidth: 105, px: 1.5, py: 1, borderRadius: 2, backgroundColor: 'action.hover' }}>
      <Typography variant="caption" sx={{ display: 'block', color: 'text.secondary' }}>
        {label}
      </Typography>
      <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
        {value}
      </Typography>
    </Box>
  );
}

// REQ-55: results grouped by academic year, then Winter → Spring → Summer → makeups
function TranscriptByTerm({ results }) {
  if (!results.length) {
    return (
      <Typography sx={{ color: 'text.secondary', p: 2.5 }}>No academic results found.</Typography>
    );
  }
  const terms = new Map();
  for (const result of results) {
    const key = `${result.academicYear}|${result.period}`;
    if (!terms.has(key)) terms.set(key, []);
    terms.get(key).push(result);
  }
  const ordered = [...terms.entries()].sort(([a], [b]) => {
    const [yearA, periodA] = a.split('|');
    const [yearB, periodB] = b.split('|');
    return (
      yearA.localeCompare(yearB) || PERIOD_ORDER.indexOf(periodA) - PERIOD_ORDER.indexOf(periodB)
    );
  });

  return (
    <TableContainer sx={{ overflowX: 'auto' }}>
      <Table size="small">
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
          {ordered.map(([key, rows]) => {
            const [year, period] = key.split('|');
            return [
              <TableRow key={key}>
                <TableCell colSpan={5} sx={{ bgcolor: 'action.hover', fontWeight: 600 }}>
                  {labelFor(period)} {year}
                </TableCell>
              </TableRow>,
              ...rows.map((result) => (
                <TableRow key={result._id}>
                  <TableCell sx={{ fontWeight: 600 }}>{result.course?.code ?? '—'}</TableCell>
                  <TableCell>{result.course?.name ?? '—'}</TableCell>
                  <TableCell>{result.grade ?? '—'}</TableCell>
                  <TableCell>{labelFor(result.status)}</TableCell>
                  <TableCell align="right">
                    {result.creditHours ?? result.course?.creditHours ?? '—'}
                  </TableCell>
                </TableRow>
              )),
            ];
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

const COLUMN = {
  academicYear: ['Academic year', (row) => row.academicYear ?? '—'],
  period: ['Period', (row) => labelFor(row.period)],
  grade: ['Grade', (row) => row.grade ?? '—'],
  status: ['Status', (row) => labelFor(row.status)],
  credits: ['Credits', (row, course) => row.creditHours ?? course.creditHours ?? '—'],
  prerequisites: [
    'Prerequisites',
    (row, course) => (course.prerequisites?.length ? course.prerequisites.join(', ') : 'None'),
  ],
  seasons: [
    'Offered',
    (row, course) => course.offeringSeasons?.map((season) => labelFor(season)).join(', ') || '—',
  ],
  semester: ['Semester', (row, course) => course.recommendedSemester ?? '—'],
};

function CourseTable({ title, description, rows, empty, columns, highlighted = false }) {
  return (
    <Card sx={highlighted ? { border: 1, borderColor: 'warning.main' } : undefined}>
      <CardContent sx={{ p: 0 }}>
        <Box sx={{ p: 2.5, pb: 1.5 }}>
          <Typography variant="h6">{title}</Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
            {description}
          </Typography>
        </Box>
        <Divider />
        {rows.length === 0 ? (
          <Typography sx={{ color: 'text.secondary', p: 2.5 }}>{empty}</Typography>
        ) : (
          <TableContainer sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Course</TableCell>
                  <TableCell>Name</TableCell>
                  {columns.map((column) => (
                    <TableCell key={column}>{COLUMN[column][0]}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((row, index) => {
                  const course = row.course ?? row;
                  return (
                    <TableRow key={row._id ?? `${course.code}-${index}`}>
                      <TableCell sx={{ fontWeight: 600 }}>{course.code ?? '—'}</TableCell>
                      <TableCell>{course.name ?? '—'}</TableCell>
                      {columns.map((column) => (
                        <TableCell key={column}>{COLUMN[column][1](row, course)}</TableCell>
                      ))}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </CardContent>
    </Card>
  );
}
