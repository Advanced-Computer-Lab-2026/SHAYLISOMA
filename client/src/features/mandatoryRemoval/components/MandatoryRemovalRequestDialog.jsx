import InfoOutlined from '@mui/icons-material/InfoOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Skeleton from '@mui/material/Skeleton';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useId, useState } from 'react';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { monoFamily } from '../../../theme/tokens';
import { schedulesApi } from '../../schedules/api';
import { mandatoryRemovalApi } from '../api';

// Mirrors the server's REQ-64 body rule (trimmed, 1–2000 characters)
const REASON_MAX = 2000;
const DUPLICATE = /pending removal request already exists/i;

const tile = {
  borderRadius: '14px',
  bgcolor: 'rgba(255,255,255,.55)',
  border: '1px solid rgba(17,17,17,.06)',
};

/**
 * REQ-64: an Advisor asks a Coordinator to remove one of an Advising Student's mandatory courses.
 * The courses offered here are the server's own transcript-derived mandatory list (the same rule
 * the submission checks); the reason carries the makeup, deferral or restricted-pair grounds the
 * Coordinator reviews (REQ-65–69). Nothing changes until a Coordinator approves.
 * Three shapes: loading, nothing to request (compact, Close only), and the form.
 */
export default function MandatoryRemovalRequestDialog({ open, student, onClose }) {
  const toast = useToast();
  const ids = { title: useId(), courses: useId(), reason: useId() };
  const [courseId, setCourseId] = useState('');
  const [reason, setReason] = useState('');
  const [reasonTouched, setReasonTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const { data, loading, error, reload } = useFetch(
    () => (open ? schedulesApi.advisingOptions(student._id) : Promise.resolve({ data: null })),
    [student._id, open],
  );
  const courses = data?.mandatoryCourses ?? [];
  const ready = open && !loading && !error && Boolean(data);
  const empty = ready && courses.length === 0;

  const trimmed = reason.trim();
  const reasonError = reasonTouched && !trimmed ? 'Give the reason for the removal' : '';
  const canSubmit = ready && !empty && Boolean(courseId) && Boolean(trimmed) && !saving;
  const selected = courses.find(({ course }) => String(course._id) === courseId);

  function close() {
    if (saving) return;
    setCourseId('');
    setReason('');
    setReasonTouched(false);
    setSubmitError('');
    onClose();
  }

  async function submit(event) {
    event.preventDefault();
    setReasonTouched(true);
    if (!canSubmit) return;
    setSaving(true);
    setSubmitError('');
    try {
      await mandatoryRemovalApi.submit({ studentId: student._id, courseId, reason: trimmed });
      toast.success(
        `Removal request for ${selected?.course.code ?? 'the course'} sent for Coordinator review`,
      );
      setSaving(false);
      close();
      return;
    } catch (submitFailure) {
      const message = submitFailure?.message ?? 'The request could not be submitted.';
      // keep the form as typed and say what to do next, next to the form
      setSubmitError(
        DUPLICATE.test(message)
          ? `A request for ${selected?.course.code ?? 'this course'} is already pending. A Coordinator must decide it before another can be sent.`
          : message,
      );
      toast.error(submitFailure);
    }
    setSaving(false);
  }

  // The name appears once, in the sublabel: "For Karim Ali · 99-9209"
  const studentLine = `For ${[student.fullName, student.studentProfile?.studentId]
    .filter(Boolean)
    .join(' · ')}`;

  return (
    <Dialog
      open={open}
      onClose={close}
      fullWidth
      maxWidth={empty || error ? 'xs' : 'sm'}
      aria-labelledby={ids.title}
      slotProps={{ paper: { component: 'form', onSubmit: submit, noValidate: true } }}
    >
      <DialogTitle id={ids.title} sx={{ pb: 0.5 }}>
        Request mandatory-course removal
        <Typography
          variant="body2"
          component="span"
          sx={{ display: 'block', mt: 0.25, color: 'text.secondary' }}
        >
          {studentLine}
        </Typography>
      </DialogTitle>

      <DialogContent sx={{ display: 'grid', gap: 2, pt: '12px !important' }}>
        {!ready && !error ? (
          // content-shaped loading: two course rows and the reason box
          <Box
            aria-busy="true"
            aria-label="Loading mandatory courses"
            sx={{ display: 'grid', gap: 1 }}
          >
            <Skeleton variant="rounded" height={58} />
            <Skeleton variant="rounded" height={58} />
            <Skeleton variant="rounded" height={96} />
          </Box>
        ) : error ? (
          <Box
            role="alert"
            sx={{ ...tile, p: 1.5, display: 'flex', gap: 1.25, alignItems: 'flex-start' }}
          >
            <InfoOutlined sx={{ fontSize: 20, color: 'error.main', mt: '1px' }} aria-hidden />
            <Box>
              <Typography sx={{ fontSize: 14, fontWeight: 600 }}>
                The mandatory courses could not be loaded
              </Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                {error.message ?? 'Check your connection and try again.'}
              </Typography>
            </Box>
          </Box>
        ) : empty ? (
          // REQ-61/64: nothing is mandatory, so there is nothing to request (compact, no form)
          <Box
            role="status"
            sx={{ ...tile, p: 1.5, display: 'flex', gap: 1.25, alignItems: 'flex-start' }}
          >
            <Box
              aria-hidden
              sx={{
                width: 32,
                height: 32,
                flexShrink: 0,
                borderRadius: '10px',
                display: 'grid',
                placeItems: 'center',
                bgcolor: 'rgba(10,132,255,.1)',
                color: 'accent.700',
              }}
            >
              <InfoOutlined sx={{ fontSize: 18 }} />
            </Box>
            <Box>
              <Typography sx={{ fontSize: 14, fontWeight: 600 }}>No mandatory courses</Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.25 }}>
                This student has no failed or unattended course that is still mandatory, so there is
                nothing to request. A course appears here when the transcript shows it failed or
                unattended and not passed since.
              </Typography>
            </Box>
          </Box>
        ) : (
          <>
            <Box>
              <Typography id={ids.courses} sx={{ fontSize: 13.5, fontWeight: 600, mb: 0.75 }}>
                Mandatory course{' '}
                <Box component="span" sx={{ color: 'error.main' }}>
                  *
                </Box>
              </Typography>
              <RadioGroup
                aria-labelledby={ids.courses}
                value={courseId}
                onChange={(event) => {
                  setCourseId(event.target.value);
                  setSubmitError('');
                }}
                sx={{ display: 'grid', gap: 1 }}
              >
                {courses.map(({ course, status, grade, academicYear, period, offered }) => {
                  const checked = courseId === String(course._id);
                  return (
                    <FormControlLabel
                      key={course._id}
                      value={String(course._id)}
                      control={<Radio size="small" sx={{ mt: -0.25 }} />}
                      sx={{
                        ...tile,
                        m: 0,
                        px: 1,
                        py: 1,
                        alignItems: 'flex-start',
                        borderColor: checked ? 'accent.500' : 'rgba(17,17,17,.08)',
                        borderWidth: checked ? '1.5px' : '1px',
                        borderStyle: 'solid',
                        bgcolor: checked ? 'rgba(10,132,255,.06)' : 'rgba(255,255,255,.55)',
                        '&:hover': { borderColor: checked ? 'accent.500' : 'rgba(17,17,17,.2)' },
                        '&:has(.Mui-focusVisible)': { boxShadow: '0 0 0 4px rgba(10,132,255,.15)' },
                      }}
                      label={
                        <Box sx={{ minWidth: 0, pl: 0.25 }}>
                          <Typography
                            sx={{ fontSize: 14, fontWeight: 600, overflowWrap: 'anywhere' }}
                          >
                            <Box
                              component="span"
                              sx={{ fontFamily: monoFamily, fontSize: 13, mr: 0.75 }}
                            >
                              {course.code}
                            </Box>
                            {course.name}
                          </Typography>
                          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                            {[
                              `${labelFor(status)}${grade ? ` (${grade})` : ''} · ${labelFor(period)} ${academicYear}`,
                              course.creditHours !== undefined
                                ? `${course.creditHours} credit hours`
                                : null,
                              offered ? 'Offered this term' : 'No published group this term',
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </Typography>
                        </Box>
                      }
                    />
                  );
                })}
              </RadioGroup>
            </Box>

            <TextField
              id={ids.reason}
              required
              multiline
              minRows={3}
              maxRows={8}
              label="Reason"
              placeholder="e.g. Eligible for the first makeup exam, or the course pair is restricted"
              value={reason}
              onChange={(event) => {
                setReason(event.target.value);
                setSubmitError('');
              }}
              onBlur={() => setReasonTouched(true)}
              error={Boolean(reasonError)}
              helperText={
                reasonError ||
                `Explain the makeup, deferral or restricted-pair circumstances · ${reason.length}/${REASON_MAX}`
              }
              slotProps={{ htmlInput: { maxLength: REASON_MAX } }}
              fullWidth
            />

            {submitError ? (
              <Typography role="alert" variant="body2" sx={{ color: 'error.main' }}>
                {submitError}
              </Typography>
            ) : (
              <Typography
                variant="body2"
                sx={{ ...tile, color: 'text.secondary', px: 1.5, py: 1.25 }}
              >
                The request stays pending until a Coordinator reviews it. It changes nothing in the
                student’s mandatory courses or draft until it is approved.
              </Typography>
            )}
          </>
        )}
      </DialogContent>

      <DialogActions>
        {error ? (
          <>
            <Button onClick={close} color="inherit">
              Close
            </Button>
            <Button variant="contained" onClick={reload}>
              Try again
            </Button>
          </>
        ) : empty ? (
          // nothing can be sent, so there is no Submit to press
          <Button variant="contained" onClick={close}>
            Close
          </Button>
        ) : (
          <>
            <Button onClick={close} disabled={saving} color="inherit">
              Cancel
            </Button>
            <Button type="submit" variant="contained" disabled={!canSubmit} loading={saving}>
              Submit request
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}
