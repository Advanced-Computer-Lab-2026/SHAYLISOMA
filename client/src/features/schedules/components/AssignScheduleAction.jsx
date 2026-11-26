import { useState } from 'react';
import { tutorialLabel } from '../../../utils/scheduleGroup';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import { useAuth } from '../../../hooks/useAuth';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { useShake } from '../../../motion';
import { labelAbove } from '../../../theme/fieldProps';
import { glass, radius } from '../../../theme/tokens';
import { ROLES, STUDENT_TYPES } from '../../../constants/enums';
import { templatesApi } from '../../scheduleTemplates/api';
import { schedulesApi } from '../api';

// REQ-30: the tightest slot limits how many more students a group can take.
function seatsText(template) {
  if (template.remainingSeats === null || template.remainingSeats === undefined) return '';
  return template.remainingSeats > 0 ? `${template.remainingSeats} free seats` : 'Full';
}

// REQ-30
function AssignmentDialog({ student, onClose, onUpdated }) {
  const [choice, setChoice] = useState('');
  const [saving, setSaving] = useState(false);
  // A missing choice belongs under the field; a server refusal goes in one alert above it.
  const [fieldError, setFieldError] = useState('');
  const [message, setMessage] = useState('');
  const toast = useToast();
  const [scope, shake] = useShake();
  const options = useFetch(() => templatesApi.options(), []);
  const currentTerm = options.data?.terms.find((t) => t.isCurrent);
  const templates = useFetch(async () => {
    if (!currentTerm) return { data: [] };
    // Fetch every page so valid groups never disappear behind the first page.
    const query = {
      term: currentTerm._id,
      major: student.studentProfile.major,
      semester: student.studentProfile.currentSemester,
      limit: 100,
    };
    const first = await templatesApi.list(query);
    const rest = await Promise.all(
      Array.from({ length: Math.max(0, Math.ceil(first.meta.total / 100) - 1) }, (_, i) =>
        templatesApi.list({ ...query, page: i + 2 }),
      ),
    );
    return {
      data: [...first.data, ...rest.flatMap((r) => r.data)]
        .filter((t) => t.isPublished)
        .sort(
          (a, b) =>
            a.groupNumber - b.groupNumber || (a.tutorialNumber ?? 1) - (b.tutorialNumber ?? 1),
        ),
    };
  }, [currentTerm?._id, student._id]);
  // Marks the student's current group; the dialog still works if this can't be loaded.
  const current = useFetch(
    () => schedulesApi.get(student._id).catch(() => ({ data: null })),
    [student._id],
  );
  const currentTemplateId = current.data?.schedule?.template?._id;
  async function submit() {
    if (loading || error) return;
    if (!choice) {
      setFieldError('Choose a published schedule group');
      shake();
      return;
    }
    setSaving(true);
    try {
      const result = await schedulesApi.assign({ studentId: student._id, templateId: choice });
      toast.success(result.message);
      onUpdated?.();
      onClose();
    } catch (failure) {
      setMessage(failure.message); // shown once, in the dialog (no toast on top)
      shake();
    } finally {
      setSaving(false);
    }
  }
  const loading = options.loading || templates.loading;
  const error = options.error || templates.error;
  const availableTemplates = templates.data ?? [];
  const hasTemplates = availableTemplates.length > 0;

  function handleSubmit(event) {
    event.preventDefault();
    if (!saving && !loading && !error && hasTemplates) void submit();
  }

  return (
    <Dialog
      open
      onClose={saving ? undefined : onClose}
      fullWidth
      maxWidth="sm"
      aria-labelledby="assign-schedule-title"
      slotProps={{
        paper: {
          component: 'form',
          onSubmit: handleSubmit,
          noValidate: true,
          sx: {
            ...glass.sheet,
            background: (theme) => theme.palette.background.paper,
            borderColor: 'divider',
            borderRadius: `${radius.dialog}px`,
          },
        },
      }}
    >
      <DialogTitle id="assign-schedule-title">Assign standard schedule</DialogTitle>
      <DialogContent sx={{ pt: '8px !important' }}>
        <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2, lineHeight: 1.6 }}>
          Choose a {student.studentProfile.major} semester {student.studentProfile.currentSemester}{' '}
          group{currentTerm ? ` in ${currentTerm.name}` : ''} for {student.fullName}. Reassignment
          replaces the current term’s course and slot assignments atomically.
        </Typography>
        <Box ref={scope} sx={{ display: 'grid', gap: 1.5 }}>
          {message && <Alert severity="error">{message}</Alert>}
          {loading ? (
            <LoadingState rows={3} />
          ) : error ? (
            <ErrorState
              error={error}
              onRetry={() => {
                options.reload();
                templates.reload();
              }}
            />
          ) : !hasTemplates ? (
            <Alert severity="info">
              No published groups match this student’s major and semester in the current term.
              Create and publish a matching template first.
            </Alert>
          ) : (
            <TextField
              {...labelAbove}
              select
              label="Schedule group"
              error={Boolean(fieldError)}
              helperText={fieldError}
              value={choice}
              disabled={saving}
              onChange={(e) => {
                setChoice(e.target.value);
                setFieldError('');
                setMessage('');
              }}
            >
              {availableTemplates.map((t) => (
                <MenuItem key={t._id} value={t._id}>
                  {tutorialLabel(t)}
                  {String(t._id) === String(currentTemplateId) && ' (current tutorial)'}
                  {seatsText(t) && (
                    <Typography
                      component="span"
                      variant="body2"
                      sx={{
                        ml: 1,
                        color: t.remainingSeats > 0 ? 'text.secondary' : 'error.main',
                      }}
                    >
                      · {seatsText(t)}
                    </Typography>
                  )}
                </MenuItem>
              ))}
            </TextField>
          )}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving} color="inherit">
          Cancel
        </Button>
        <Button
          type="submit"
          variant="contained"
          disabled={saving || loading || Boolean(error) || !hasTemplates}
          startIcon={saving ? <CircularProgress size={16} color="inherit" /> : null}
        >
          Assign schedule
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default function AssignScheduleAction({ student, onUpdated }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  if (
    user.role !== ROLES.COORDINATOR ||
    student?.studentProfile?.studentType !== STUDENT_TYPES.NORMAL
  )
    return null;
  return (
    <>
      <Button variant="outlined" disabled={!student.isActive} onClick={() => setOpen(true)}>
        Assign / reassign schedule
      </Button>
      {open && (
        <AssignmentDialog student={student} onClose={() => setOpen(false)} onUpdated={onUpdated} />
      )}
    </>
  );
}
