import DownloadRounded from '@mui/icons-material/DownloadRounded';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CircularProgress from '@mui/material/CircularProgress';
import Divider from '@mui/material/Divider';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { useParams } from 'react-router-dom';

import PageLayout from '../../../components/layout/PageLayout';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { transcriptApi } from '../api';

// REQ-54 + REQ-55 + REQ-56 + REQ-61
export default function StudentTranscriptPage() {
  const { id } = useParams();

  const [downloadLoading, setDownloadLoading] = useState(false);
  const [downloadError, setDownloadError] = useState('');

  const { data, loading, error } = useFetch(
    () => transcriptApi.getById(id),
    [id],
  );

  const profile = data?.student?.studentProfile;
  const results = data?.results ?? [];

  const handleDownload = async () => {
    setDownloadLoading(true);
    setDownloadError('');

    try {
      const blob = await transcriptApi.downloadById(id);

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');

      link.href = url;
      link.download = `transcript-${profile?.studentId ?? 'student'}.pdf`;

      document.body.appendChild(link);
      link.click();
      link.remove();

      window.URL.revokeObjectURL(url);
    } catch (err) {
      setDownloadError(
        err?.message ?? 'Failed to download transcript PDF.',
      );
    } finally {
      setDownloadLoading(false);
    }
  };

  if (loading) {
    return (
      <PageLayout title="Student Transcript">
        <Stack
          direction="row"
          spacing={1}
          alignItems="center"
          sx={{ py: 4 }}
        >
          <CircularProgress size={24} />
          <Typography>Loading transcript...</Typography>
        </Stack>
      </PageLayout>
    );
  }

  if (error) {
    return (
      <PageLayout title="Student Transcript">
        <Alert severity="error">
          {error.message ?? 'Failed to load transcript.'}
        </Alert>
      </PageLayout>
    );
  }

  const mandatoryCandidates =
    data?.mandatoryCourseCandidates ??
    data?.unsuccessfulCourses ??
    [];

  return (
    <PageLayout
      title="Student Transcript"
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
          onClick={handleDownload}
          disabled={downloadLoading}
        >
          {downloadLoading ? 'Downloading...' : 'Download PDF'}
        </Button>
      }
    >
      <Stack spacing={2}>
        {downloadError && (
          <Alert severity="error">{downloadError}</Alert>
        )}

        <Card>
          <CardContent>
            <Typography variant="h6">
              {data?.student?.fullName ?? 'Student'}
            </Typography>

            <Typography
              variant="body2"
              sx={{ color: 'text.secondary', mt: 0.5 }}
            >
              {data?.student?.email ?? '—'}
            </Typography>

            <Divider sx={{ my: 2 }} />

            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              spacing={3}
            >
              <Box>
                <Typography
                  variant="caption"
                  sx={{ color: 'text.secondary' }}
                >
                  Student ID
                </Typography>
                <Typography>
                  {profile?.studentId ?? '—'}
                </Typography>
              </Box>

              <Box>
                <Typography
                  variant="caption"
                  sx={{ color: 'text.secondary' }}
                >
                  Major
                </Typography>
                <Typography>
                  {labelFor(profile?.major)}
                </Typography>
              </Box>

              <Box>
                <Typography
                  variant="caption"
                  sx={{ color: 'text.secondary' }}
                >
                  Assigned Advisor
                </Typography>
                <Typography>
                  {profile?.assignedAdvisor?.fullName ?? '—'}
                </Typography>
              </Box>

              <Box>
                <Typography
                  variant="caption"
                  sx={{ color: 'text.secondary' }}
                >
                  GPA
                </Typography>
                <Typography>
                  {data?.academicSummary?.gpa ?? '—'}
                </Typography>
              </Box>

              <Box>
                <Typography
                  variant="caption"
                  sx={{ color: 'text.secondary' }}
                >
                  Completed Hours
                </Typography>
                <Typography>
                  {data?.academicSummary?.completedHours ?? 0}
                </Typography>
              </Box>

              <Box>
                <Typography
                  variant="caption"
                  sx={{ color: 'text.secondary' }}
                >
                  Current Semester
                </Typography>
                <Typography>
                  {data?.academicSummary?.currentSemester ?? '—'}
                </Typography>
              </Box>
            </Stack>
          </CardContent>
        </Card>

        <CourseSection
          title="Course History"
          courses={results}
          emptyMessage="No course results found."
          showResultDetails
        />

        <CourseSection
          title="Mandatory-course candidates"
          courses={mandatoryCandidates}
          emptyMessage="No failed or unattended courses."
          showResultDetails
        />

        <CourseSection
          title="Current Courses"
          courses={data?.currentCourses ?? []}
          emptyMessage="No current courses."
          showResultDetails
        />

        <CourseSection
          title="Remaining Curriculum"
          courses={data?.remainingCourses ?? []}
          emptyMessage="No remaining curriculum courses."
        />
      </Stack>
    </PageLayout>
  );
}

function CourseSection({
  title,
  courses,
  emptyMessage,
  showResultDetails = false,
}) {
  return (
    <Card>
      <CardContent>
        <Typography variant="h6" sx={{ mb: 2 }}>
          {title}
        </Typography>

        {courses.length === 0 ? (
          <Typography
            variant="body2"
            sx={{ color: 'text.secondary' }}
          >
            {emptyMessage}
          </Typography>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Course</TableCell>
                  <TableCell>Name</TableCell>

                  {showResultDetails && (
                    <>
                      <TableCell>Academic Year</TableCell>
                      <TableCell>Period</TableCell>
                      <TableCell>Grade</TableCell>
                      <TableCell>Status</TableCell>
                    </>
                  )}

                  <TableCell>Credits</TableCell>
                  {title === 'Remaining Curriculum' && (
                    <>
                      <TableCell>Prerequisites</TableCell>
                      <TableCell>Offering seasons</TableCell>
                    </>
                  )}
                </TableRow>
              </TableHead>

              <TableBody>
                {courses.map((item) => {
                  const course = item.course ?? item;

                  return (
                    <TableRow key={item._id}>
                      <TableCell>
                        {course?.code ?? '—'}
                      </TableCell>

                      <TableCell>
                        {course?.name ?? '—'}
                      </TableCell>

                      {showResultDetails && (
                        <>
                          <TableCell>
                            {item.academicYear ?? '—'}
                          </TableCell>

                          <TableCell>
                            {labelFor(item.period)}
                          </TableCell>

                          <TableCell>
                            {item.grade ?? '—'}
                          </TableCell>

                          <TableCell>
                            {labelFor(item.status)}
                          </TableCell>
                        </>
                      )}

                      <TableCell>
                        {item.creditHours ??
                          course?.creditHours ??
                          '—'}
                      </TableCell>
                      {title === 'Remaining Curriculum' && (
                        <>
                          <TableCell>{course?.prerequisites?.join(', ') || '—'}</TableCell>
                          <TableCell>
                            {course?.offeringSeasons?.map(labelFor).join(', ') || '—'}
                          </TableCell>
                        </>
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
