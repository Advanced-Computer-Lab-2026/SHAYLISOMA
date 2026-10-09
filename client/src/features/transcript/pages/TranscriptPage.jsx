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

import PageLayout from '../../../components/layout/PageLayout';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { transcriptApi } from '../api';

// REQ-54 + REQ-55 + REQ-56 + REQ-61
export default function TranscriptPage() {
  const [academicYear, setAcademicYear] = useState('');
  const [academicYears, setAcademicYears] = useState([]);
  const [downloadLoading, setDownloadLoading] = useState(false);
  const [downloadError, setDownloadError] = useState('');

  const {
    data,
    loading,
    error,
  } = useFetch(
    async () => {
      const response = await transcriptApi.mine(academicYear);
      // REQ-55: filtered responses must not remove previously discovered attended years.
      setAcademicYears((previousYears) => {
        const years = new Set([
          ...previousYears,
          ...(response.data?.results ?? []).map((result) => result.academicYear).filter(Boolean),
        ]);

        return [...years].sort().reverse();
      });
      return response;
    },
    [academicYear],
  );

  const student = data?.student;
  const profile = student?.studentProfile;
  const summary = data?.academicSummary;

  const downloadPdf = async () => {
    setDownloadLoading(true);
    setDownloadError('');

    try {
      const blob = await transcriptApi.downloadMine(academicYear);
      
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');

      link.href = url;
      link.download = `transcript-${profile?.studentId ?? 'student'}.pdf`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(url);
    } catch (downloadErr) {
      setDownloadError(
        downloadErr?.message ?? 'Unable to download the transcript PDF.',
      );
    } finally {
      setDownloadLoading(false);
    }
  };

  if (loading) {
    return (
      <PageLayout
        title="Transcript"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Transcript' },
        ]}
      >
        <Box
          sx={{
            minHeight: 300,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <CircularProgress />
        </Box>
      </PageLayout>
    );
  }

  if (error) {
    return (
      <PageLayout
        title="Transcript"
        breadcrumbs={[
          { label: 'Home', to: '/' },
          { label: 'Transcript' },
        ]}
      >
        <Alert severity="error">
          {error.message ?? 'Unable to load your transcript.'}
        </Alert>
      </PageLayout>
    );
  }

  return (
    <PageLayout
      title="Transcript"
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Transcript' },
      ]}
      actions={
        <Button
          variant="contained"
          startIcon={
            downloadLoading ? (
              <CircularProgress size={18} color="inherit" />
            ) : (
              <DownloadRounded />
            )
          }
          disabled={downloadLoading}
          onClick={downloadPdf}
        >
          {downloadLoading ? 'Preparing PDF...' : 'Download Transcript'}
        </Button>
      }
    >
      <Stack spacing={2.5}>
        {downloadError && (
          <Alert severity="error" onClose={() => setDownloadError('')}>
            {downloadError}
          </Alert>
        )}

        <Card>
          <CardContent>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={2}
              alignItems={{ xs: 'stretch', sm: 'center' }}
              justifyContent="space-between"
            >
              <Box>
                <Typography variant="h5" component="h2">
                  {student?.fullName ?? 'Student'}
                </Typography>

                <Typography
                  variant="body2"
                  sx={{ color: 'text.secondary', mt: 0.5 }}
                >
                  {profile?.studentId ?? '—'} · {profile?.major ?? '—'}
                </Typography>
              </Box>

              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={1.5}
              >
                <SummaryItem
                  label="Assigned Advisor"
                  value={profile?.assignedAdvisor?.fullName ?? '—'}
                />
                <SummaryItem
                  label="GPA"
                  value={
                    summary?.gpa === null || summary?.gpa === undefined
                      ? '—'
                      : Number(summary.gpa).toFixed(2)
                  }
                />

                <SummaryItem
                  label="Completed hours"
                  value={summary?.completedHours ?? 0}
                />

                <SummaryItem
                  label="Current semester"
                  value={summary?.currentSemester ?? '—'}
                />
              </Stack>
            </Stack>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={2}
              alignItems={{ xs: 'stretch', sm: 'center' }}
              justifyContent="space-between"
            >
              <Box>
                <Typography variant="h6">
                  Academic history
                </Typography>

                <Typography
                  variant="body2"
                  sx={{ color: 'text.secondary', mt: 0.5 }}
                >
                  View your complete academic history or filter it by
                  academic year.
                </Typography>
              </Box>

              <FormControl
                size="small"
                sx={{ minWidth: { xs: '100%', sm: 190 } }}
              >
                <InputLabel id="academic-year-label">
                  Academic year
                </InputLabel>

                <Select
                  labelId="academic-year-label"
                  value={academicYear}
                  label="Academic year"
                  onChange={(event) => setAcademicYear(event.target.value)}
                >
                  <MenuItem value="">
                    All academic years
                  </MenuItem>

                  {academicYears.map((year) => (
                    <MenuItem key={year} value={year}>
                      {year}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Stack>
          </CardContent>
        </Card>

        <TranscriptResults
          results={data?.results ?? []}
          academicYear={academicYear}
        />

        <CourseSection
          title="Mandatory-course candidates"
          description="Failed and unattended courses that should be considered for mandatory registration."
          courses={data?.mandatoryCourseCandidates ?? data?.unsuccessfulCourses ?? []}
          emptyMessage="No failed or unattended courses were found."
          highlighted
        />

        <CourseSection
          title="Current courses"
          description="Courses currently in progress."
          courses={data?.currentCourses ?? []}
          emptyMessage="No courses are currently in progress."
        />

        <CourseSection
          title="Remaining curriculum"
          description="Courses from your major curriculum that have not been passed yet."
          courses={data?.remainingCourses ?? []}
          emptyMessage="You have no remaining curriculum courses."
        />
      </Stack>
    </PageLayout>
  );
}

function SummaryItem({ label, value }) {
  return (
    <Box
      sx={{
        minWidth: 105,
        px: 1.5,
        py: 1,
        borderRadius: 2,
        backgroundColor: 'action.hover',
      }}
    >
      <Typography
        variant="caption"
        sx={{ display: 'block', color: 'text.secondary' }}
      >
        {label}
      </Typography>

      <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
        {value}
      </Typography>
    </Box>
  );
}

function TranscriptResults({ results, academicYear }) {
  const visibleResults = academicYear
    ? results.filter((result) => result.academicYear === academicYear)
    : results;

  return (
    <Card>
      <CardContent sx={{ p: 0 }}>
        <Box sx={{ p: 2.5, pb: 1.5 }}>
          <Typography variant="h6">
            Course history
          </Typography>

          <Typography
            variant="body2"
            sx={{ color: 'text.secondary', mt: 0.5 }}
          >
            {academicYear
              ? `Results for academic year ${academicYear}.`
              : 'All recorded academic results.'}
          </Typography>
        </Box>

        <Divider />

        {visibleResults.length === 0 ? (
          <Box sx={{ p: 2.5 }}>
            <Typography sx={{ color: 'text.secondary' }}>
              No academic results found.
            </Typography>
          </Box>
        ) : (
          <TableContainer sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Course</TableCell>
                  <TableCell>Name</TableCell>
                  <TableCell>Academic year</TableCell>
                  <TableCell>Period</TableCell>
                  <TableCell>Grade</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Credits</TableCell>
                </TableRow>
              </TableHead>

              <TableBody>
                {visibleResults.map((result) => (
                  <TableRow key={result._id}>
                    <TableCell sx={{ fontWeight: 600 }}>
                      {result.course?.code ?? '—'}
                    </TableCell>

                    <TableCell>
                      {result.course?.name ?? '—'}
                    </TableCell>

                    <TableCell>
                      {result.academicYear ?? '—'}
                    </TableCell>

                    <TableCell>
                      {labelFor(result.period)}
                    </TableCell>

                    <TableCell>
                      {result.grade ?? '—'}
                    </TableCell>

                    <TableCell>
                      {labelFor(result.status)}
                    </TableCell>

                    <TableCell align="right">
                      {result.creditHours ?? result.course?.creditHours ?? '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </CardContent>
    </Card>
  );
}

function CourseSection({
  title,
  description,
  courses,
  emptyMessage,
  highlighted = false,
}) {
  return (
    <Card
      sx={
        highlighted
          ? {
              border: 1,
              borderColor: 'warning.main',
            }
          : undefined
      }
    >
      <CardContent sx={{ p: 0 }}>
        <Box sx={{ p: 2.5, pb: 1.5 }}>
          <Typography variant="h6">
            {title}
          </Typography>

          <Typography
            variant="body2"
            sx={{ color: 'text.secondary', mt: 0.5 }}
          >
            {description}
          </Typography>
        </Box>

        <Divider />

        {courses.length === 0 ? (
          <Box sx={{ p: 2.5 }}>
            <Typography sx={{ color: 'text.secondary' }}>
              {emptyMessage}
            </Typography>
          </Box>
        ) : (
          <TableContainer sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Course</TableCell>
                  <TableCell>Name</TableCell>
                  <TableCell>Type</TableCell>
                  <TableCell>Faculty</TableCell>
                  <TableCell>Recommended semester</TableCell>
                  <TableCell align="right">Credits</TableCell>
                  {title === 'Remaining curriculum' && (
                    <>
                      <TableCell>Prerequisites</TableCell>
                      <TableCell>Offering seasons</TableCell>
                    </>
                  )}
                  {title === 'Mandatory-course candidates' && (
                    <TableCell>Status</TableCell>
                  )}
                </TableRow>
              </TableHead>

              <TableBody>
                {courses.map((course, index) => {
                  const courseData = course.course ?? course;

                  return (
                    <TableRow
                      key={
                        course._id ??
                        `${courseData.code ?? 'course'}-${index}`
                      }
                    >
                      <TableCell sx={{ fontWeight: 600 }}>
                        {courseData.code ?? '—'}
                      </TableCell>

                      <TableCell>
                        {courseData.name ?? '—'}
                      </TableCell>

                      <TableCell>
                        {labelFor(courseData.type)}
                      </TableCell>

                      <TableCell>
                        {courseData.faculty ?? '—'}
                      </TableCell>

                      <TableCell>
                        {courseData.recommendedSemester ?? '—'}
                      </TableCell>

                      <TableCell align="right">
                        {course.creditHours ??
                          courseData.creditHours ??
                          '—'}
                      </TableCell>

                      {title === 'Remaining curriculum' && (
                        <>
                          <TableCell>{courseData.prerequisites?.join(', ') || '—'}</TableCell>
                          <TableCell>
                            {courseData.offeringSeasons?.map(labelFor).join(', ') || '—'}
                          </TableCell>
                        </>
                      )}
                      {title === 'Mandatory-course candidates' && (
                        <TableCell>
                          {labelFor(course.status)}
                        </TableCell>
                      )}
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
