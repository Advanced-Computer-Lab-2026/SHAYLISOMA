import { useState } from 'react';
import Alert from '@mui/material/Alert';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import FormDialog from '../../../components/common/FormDialog';
import LoadingState from '../../../components/common/LoadingState';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { schedulesApi } from '../../schedules/api';
import { mandatoryRemovalApi } from '../api';

// REQ-64: submitted reasons are reviewed by a Coordinator; eligibility is checked by that review.
export default function MandatoryRemovalRequestDialog({ open, student, onClose }) {
  const toast = useToast();
  const [courseId, setCourseId] = useState('');
  const [courseError, setCourseError] = useState('');
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState('');
  const [saving, setSaving] = useState(false);
  const { data, loading, error, reload } = useFetch(
    () => schedulesApi.advisingOptions(student._id),
    [student._id],
  );
  const courses = data?.mandatoryCourses ?? [];

  async function submit(event) {
    event.preventDefault();
    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      setReasonError('Provide a reason for the request');
      return;
    }
    if (!courseId) {
      setCourseError('Select a mandatory course');
      return;
    }
    setReasonError('');
    setSaving(true);
    try {
      await mandatoryRemovalApi.submit({ studentId: student._id, courseId, reason: trimmedReason });
      toast.success('Mandatory-course removal request submitted for Coordinator review');
      setCourseId('');
      setReason('');
      onClose();
    } catch (submitError) {
      toast.error(submitError);
    } finally {
      setSaving(false);
    }
  }

  return (
    <FormDialog
      open={open}
      title="Request mandatory-course removal"
      description={`Select a mandatory course for ${student.fullName} and explain the reason. The request remains pending until a Coordinator reviews it.`}
      submitLabel="Submit request"
      loading={saving}
      onSubmit={submit}
      onClose={onClose}
      maxWidth="sm"
    >
      {loading ? (
        <LoadingState variant="details" rows={2} />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : courses.length === 0 ? (
        <EmptyState
          title="No mandatory courses"
          description="There are no current failed or unattended courses to request for this student."
        />
      ) : (
        <Stack spacing={2}>
          <TextField
            select
            required
            label="Mandatory course"
            value={courseId}
            onChange={(event) => {
              setCourseId(event.target.value);
              setCourseError('');
            }}
            error={Boolean(courseError)}
            helperText={courseError}
            fullWidth
          >
            {courses.map(({ course, status, academicYear, period, offered }) => (
              <MenuItem key={course._id} value={course._id}>
                {course.code} · {course.name} — {status.toLowerCase()}, {period.toLowerCase()}{' '}
                {academicYear}
                {!offered ? ' · not offered this term' : ''}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            required
            multiline
            minRows={3}
            maxRows={8}
            label="Reason"
            value={reason}
            onChange={(event) => {
              setReason(event.target.value);
              if (event.target.value.trim()) setReasonError('');
            }}
            error={Boolean(reasonError)}
            helperText={reasonError || 'Include the relevant makeup or deferral circumstances.'}
            slotProps={{ htmlInput: { maxLength: 2000 } }}
            fullWidth
          />
          <Alert severity="info">
            <Typography variant="body2">
              A request does not change the student’s mandatory courses or draft until it is
              approved.
            </Typography>
          </Alert>
        </Stack>
      )}
    </FormDialog>
  );
}
