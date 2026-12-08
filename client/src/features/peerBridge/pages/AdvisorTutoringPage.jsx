import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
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
        <Stack spacing={2}>
          {data.students.map((item) => (
            <AssignedStudentCard
              key={item.student._id}
              studentData={item}
              courses={data.courses}
              onRecommended={reload}
            />
          ))}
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
