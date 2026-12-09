import { useState } from 'react';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import Collapse from '@mui/material/Collapse';
import Divider from '@mui/material/Divider';
import InputAdornment from '@mui/material/InputAdornment';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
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
import PageLayout from '../../../components/layout/PageLayout';
import { useFetch } from '../../../hooks/useFetch';
import { formatDateTime } from '../../../utils/format';
import { peerBridgeApi } from '../api';

function AssignedStudentCard({ studentData, courses, onRecommended }) {
  const [courseId, setCourseId] = useState('');
  const [tutorId, setTutorId] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [detailsOpen, setDetailsOpen] = useState(false);
  const student = studentData.student;
  const selectedCourse = courses.find((course) => String(course._id) === courseId);

  const recommend = async () => {
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      await peerBridgeApi.recommendTutoringCourse(student._id, {
        courseId,
        suggestedTutorId: tutorId || null,
        note,
      });
      setSuccess('Recommendation sent. The student can now choose a tutor and request a session.');
      await onRecommended();
    } catch (failure) {
      setError(failure.message || 'Recommendation could not be sent.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <TableRow>
        <TableCell>
          <Stack>
            <Typography fontWeight={600}>{student.fullName}</Typography>
            <Typography variant="body2" color="text.secondary">
              Student ID {student.studentProfile?.studentId}
            </Typography>
          </Stack>
        </TableCell>
        <TableCell align="center">{studentData.counts.requests}</TableCell>
        <TableCell align="center">{studentData.counts.completed}</TableCell>
        <TableCell align="center">{studentData.counts.cancelled}</TableCell>
        <TableCell align="center">{studentData.counts.feedbackGiven}</TableCell>
        <TableCell align="right">
          <Button
            size="small"
            endIcon={<ExpandMoreRounded sx={{ transform: detailsOpen ? 'rotate(180deg)' : 'none', transition: 'transform 160ms ease' }} />}
            aria-expanded={detailsOpen}
            onClick={() => setDetailsOpen((open) => !open)}
          >
            {detailsOpen ? 'Hide details' : 'View details'}
          </Button>
        </TableCell>
      </TableRow>
      <TableRow>
        <TableCell colSpan={6} sx={{ py: 0, borderBottom: detailsOpen ? undefined : 0 }}>
          <Collapse in={detailsOpen} timeout="auto" unmountOnExit>
      <Card>
      <CardContent>
        <Stack spacing={1.5}>
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="center"
            flexWrap="wrap"
            gap={1}
          >
            <BoxName student={student} />
            <Chip
              label={`${studentData.counts.requests} request${studentData.counts.requests === 1 ? '' : 's'}`}
            />
          </Stack>
          <Typography color="text.secondary">
            Completed: {studentData.counts.completed} · Cancelled: {studentData.counts.cancelled} ·
            Feedback given: {studentData.counts.feedbackGiven}
          </Typography>
          <Divider />
          <Typography variant="subtitle1">Recommended tutoring courses</Typography>
          {studentData.recommendedCourses.length ? (
            studentData.recommendedCourses.map((course) => (
              <Stack key={course._id} spacing={0.25}>
                <Typography>
                  {course.code} · {course.name}
                </Typography>
                {course.advisorNote && (
                  <Typography color="text.secondary">Advisor note: {course.advisorNote}</Typography>
                )}
                {course.suggestedTutor && (
                  <Typography color="text.secondary">
                    Suggested tutor: {course.suggestedTutor.fullName}
                  </Typography>
                )}
              </Stack>
            ))
          ) : (
            <Typography color="text.secondary">No current recommendations.</Typography>
          )}
          <Typography variant="subtitle1">Requests and session history</Typography>
          {studentData.requests.length ? (
            studentData.requests.map((session) => (
              <Typography key={session._id} variant="body2">
                {session.course?.code} · {formatDateTime(session.startsAt)} · {session.status}
              </Typography>
            ))
          ) : (
            <Typography color="text.secondary">No requests or sessions yet.</Typography>
          )}
          <Typography variant="subtitle1">Feedback given</Typography>
          {studentData.feedbackGiven.length ? (
            studentData.feedbackGiven.map((feedback) => (
              <Typography key={feedback._id} variant="body2">
                {feedback.session?.course?.code ?? 'Session'} · {feedback.rating}/5
                {feedback.comment ? ` · ${feedback.comment}` : ''}
              </Typography>
            ))
          ) : (
            <Typography color="text.secondary">No feedback submitted yet.</Typography>
          )}
          <Typography variant="subtitle1">Tutored courses · grade before and after</Typography>
          {studentData.tutoredCourses.length ? (
            studentData.tutoredCourses.map((entry) => (
              <Typography key={`${entry.courseCode}-${entry.sessionDate}`} variant="body2">
                {entry.courseCode} · {entry.gradeBefore ?? 'No earlier result'} →{' '}
                {entry.gradeAfter ?? 'No later result'}
              </Typography>
            ))
          ) : (
            <Typography color="text.secondary">
              Completed tutoring sessions will be summarized here.
            </Typography>
          )}
          <Divider />
          <Typography variant="subtitle1">Recommend a tutoring course</Typography>
          {success && (
            <Alert severity="success" role="status">
              {success}
            </Alert>
          )}
          {error && (
            <Alert severity="error" role="alert">
              {error}
            </Alert>
          )}
          <TextField
            select
            label="Course"
            value={courseId}
            onChange={(event) => {
              setCourseId(event.target.value);
              setTutorId('');
            }}
          >
            {courses.map((course) => (
              <MenuItem key={course._id} value={String(course._id)}>
                {course.code} · {course.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="Suggested tutor (optional)"
            value={tutorId}
            onChange={(event) => setTutorId(event.target.value)}
            disabled={!selectedCourse}
          >
            <MenuItem value="">No suggested tutor</MenuItem>
            {(selectedCourse?.tutors ?? []).map((tutor) => (
              <MenuItem key={tutor._id} value={String(tutor._id)}>
                {tutor.fullName}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="Note for the student (optional)"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            multiline
            minRows={2}
          />
          <Button
            variant="contained"
            onClick={recommend}
            disabled={busy || !courseId}
            sx={{ alignSelf: 'flex-start' }}
          >
            {busy ? 'Sending…' : 'Recommend course'}
          </Button>
        </Stack>
      </CardContent>
    </Card>
          </Collapse>
        </TableCell>
      </TableRow>
    </>
  );
}

function BoxName({ student }) {
  return (
    <Stack>
      <Typography variant="h6">{student.fullName}</Typography>
      <Typography variant="body2" color="text.secondary">
        Student ID {student.studentProfile?.studentId}
      </Typography>
    </Stack>
  );
}

export default function AdvisorTutoringPage() {
  const { data, loading, error, reload } = useFetch(peerBridgeApi.advisorTutoringMonitoring, []);
  const [searchQuery, setSearchQuery] = useState('');
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredStudents = (data?.students ?? []).filter((item) =>
    [item.student.fullName, item.student.studentProfile?.studentId, item.student.email].some(
      (value) => String(value ?? '').toLowerCase().includes(normalizedQuery),
    ),
  );
  return (
    <PageLayout
      title="Tutoring"
      subtitle="Recommend courses and monitor your assigned Advising Students."
      maxWidth={1100}
    >
      {loading ? (
        <LoadingState variant="cards" count={3} />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : data?.students?.length ? (
        <Stack spacing={1.5}>
        <TextField
          label="Search students"
          placeholder="Name, student ID, or email"
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          sx={{ maxWidth: 480 }}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRounded fontSize="small" />
                </InputAdornment>
              ),
            },
          }}
        />
        <Card sx={{ overflow: 'hidden' }}>
          <TableContainer sx={{ overflowX: 'auto' }}>
            <Table size="small" aria-label="Assigned Advising Students" sx={{ minWidth: 760 }}>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700, color: '#000000' }}>
                    Advising Student
                  </TableCell>
                  <TableCell align="center">
                    <Chip
                      size="small"
                      label="Requests"
                      sx={{ bgcolor: '#FFF0D5', color: '#815416', border: '1px solid #F1D39C', borderRadius: 999, fontWeight: 700 }}
                    />
                  </TableCell>
                  <TableCell align="center">
                    <Chip
                      size="small"
                      label="Completed"
                      sx={{ bgcolor: '#DDF3E4', color: '#27643C', border: '1px solid #A8D8B5', borderRadius: 999, fontWeight: 700 }}
                    />
                  </TableCell>
                  <TableCell align="center">
                    <Chip
                      size="small"
                      label="Cancelled"
                      sx={{ bgcolor: '#FCE2E2', color: '#9A3540', border: '1px solid #F0B5BA', borderRadius: 999, fontWeight: 700 }}
                    />
                  </TableCell>
                  <TableCell align="center">
                    <Chip
                      size="small"
                      label="Feedback"
                      sx={{ bgcolor: '#EFE8FF', color: '#634BA5', border: '1px solid #D8CCFA', borderRadius: 999, fontWeight: 700 }}
                    />
                  </TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, color: '#000000' }}>
                    Details
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredStudents.length ? filteredStudents.map((item) => (
                  <AssignedStudentCard
                    key={item.student._id}
                    studentData={item}
                    courses={data.courses}
                    onRecommended={reload}
                  />
                )) : (
                  <TableRow>
                    <TableCell colSpan={6} align="center" sx={{ py: 4 }}>
                      <Typography color="text.secondary">
                        No students match that name, ID, or email.
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
        </Stack>
      ) : (
        <Card>
          <EmptyState
            title="No assigned Advising Students"
            description="Students assigned to you will appear here."
          />
        </Card>
      )}
    </PageLayout>
  );
}
