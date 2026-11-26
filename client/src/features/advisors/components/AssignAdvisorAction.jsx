import { useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import FormDialog from '../../../components/common/FormDialog';
import LoadingState from '../../../components/common/LoadingState';
import ErrorState from '../../../components/common/ErrorState';
import { ROLES, STUDENT_TYPES } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { useAuth } from '../../../hooks/useAuth';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { labelAbove } from '../../../theme/fieldProps';
import { tones } from '../../../theme/tokens';
import { advisorsApi } from '../api';
import { studentsApi } from '../../students/api';

function isSameAdvisor(advisor, assignedAdvisor) {
  if (!advisor || !assignedAdvisor) return false;
  if (assignedAdvisor._id && String(advisor._id) === String(assignedAdvisor._id)) return true;
  if (assignedAdvisor.email && advisor.email) {
    return advisor.email.toLowerCase() === assignedAdvisor.email.toLowerCase();
  }
  return false;
}

async function loadAdvisors() {
  const data = [];
  let page = 1;
  let result;
  do {
    result = await advisorsApi.list(page++);
    data.push(...result.data);
  } while (data.length < result.meta.total && result.data.length > 0);
  // A deactivated advisor can't log in, so the server refuses to assign them students
  return { data: data.filter((advisor) => advisor.isActive !== false) };
}

// REQ-14
function AssignAdvisorDialog({ student, onClose, onUpdated }) {
  const { data, loading, error, reload } = useFetch(loadAdvisors, []);
  const [advisorId, setAdvisorId] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [fieldError, setFieldError] = useState('');
  const savingRef = useRef(false);
  const toast = useToast();
  const { assignedAdvisor, studentId, major, currentSemester } = student.studentProfile;
  const availableAdvisors = (data ?? []).filter(
    (advisor) => !isSameAdvisor(advisor, assignedAdvisor),
  );
  async function submit() {
    if (loading || error || savingRef.current) return;
    if (!advisorId) {
      setFieldError(
        assignedAdvisor
          ? availableAdvisors.length
            ? 'Choose a different Advisor to reassign this student.'
            : 'No other active Advisors are available for reassignment.'
          : 'Choose an Advisor',
      );
      return;
    }
    const selectedAdvisor = data?.find((advisor) => advisor._id === advisorId);
    if (isSameAdvisor(selectedAdvisor, assignedAdvisor)) {
      setFieldError('This Advisor is already assigned to this student. Choose a different Advisor.');
      return;
    }
    savingRef.current = true;
    setIsSaving(true);
    try {
      const result = await studentsApi.assignAdvisor(student._id, advisorId);
      toast.success(result.message);
      onUpdated();
      onClose();
    } catch (error) {
      // shown under the field only (a toast would repeat it)
      setFieldError(error.fieldErrors?.advisorId ?? error.message);
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  }
  return (
    <FormDialog
      open
      title={assignedAdvisor ? 'Reassign Advisor' : 'Assign Advisor'}
      submitLabel={assignedAdvisor ? 'Confirm reassignment' : 'Assign Advisor'}
      loading={loading || isSaving}
      onSubmit={submit}
      onClose={onClose}
    >
      <Box
        sx={{ mb: 1, pb: 1.5, borderBottom: 1, borderColor: 'divider', overflowWrap: 'anywhere' }}
      >
        <Typography variant="h6">{student.fullName}</Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {studentId ?? '—'} · {labelFor(major)} · Semester {currentSemester ?? '—'}
        </Typography>
        <Box sx={{ mt: 1.25, display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            Current Advisor:
          </Typography>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {assignedAdvisor?.fullName ?? 'Unassigned'}
          </Typography>
          {assignedAdvisor && (
            <Box
              component="span"
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                px: 1,
                height: 22,
                borderRadius: 999,
                fontSize: '0.75rem',
                fontWeight: 600,
                bgcolor: tones.blue.bg,
                color: tones.blue.fg,
              }}
            >
              Assigned
            </Box>
          )}
        </Box>
        {assignedAdvisor && (
          <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
            The previous assignment remains in Advisor history.
          </Typography>
        )}
      </Box>
      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        <>
          {!data?.length ? (
            <Alert severity="info">Add an Advisor to the advising system first.</Alert>
          ) : (
            assignedAdvisor &&
            !availableAdvisors.length && (
              <Alert severity="info">No other active Advisors are available for reassignment.</Alert>
            )
          )}
          <TextField
            {...labelAbove}
            select
            required
            label={assignedAdvisor ? 'New Advisor' : 'Advisor'}
            value={advisorId}
            disabled={isSaving || !availableAdvisors.length}
            error={Boolean(fieldError)}
            helperText={
              fieldError ||
              (assignedAdvisor && availableAdvisors.length
                ? 'The current Advisor is unavailable for reassignment.'
                : '')
            }
            onChange={(event) => {
              setAdvisorId(event.target.value);
              setFieldError('');
            }}
          >
            {data?.map((advisor) => {
              const isCurrent = isSameAdvisor(advisor, assignedAdvisor);
              return (
                <MenuItem
                  key={advisor._id}
                  value={advisor._id}
                  disabled={isCurrent}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1.5,
                  }}
                >
                  <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {advisor.fullName} · {advisor.email}
                  </Box>
                  {isCurrent && (
                    <Box
                      component="span"
                      sx={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        px: 1,
                        height: 20,
                        borderRadius: 999,
                        fontSize: '0.7rem',
                        fontWeight: 600,
                        bgcolor: tones.gray.bg,
                        color: tones.gray.fg,
                        flexShrink: 0,
                      }}
                    >
                      Current
                    </Box>
                  )}
                </MenuItem>
              );
            })}
          </TextField>
        </>
      )}
    </FormDialog>
  );
}

// REQ-14: role restriction is also enforced by the API.
export default function AssignAdvisorAction({ student, onUpdated, tableAction = false }) {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  if (
    user?.role !== ROLES.COORDINATOR ||
    student?.studentProfile?.studentType !== STUDENT_TYPES.ADVISING
  )
    return null;
  const isAssigned = Boolean(student.studentProfile.assignedAdvisor);
  return (
    <Box
      component="span"
      sx={{ display: 'inline-flex' }}
      onClick={tableAction ? (event) => event.stopPropagation() : undefined}
      onKeyDown={tableAction ? (event) => event.stopPropagation() : undefined}
    >
      <Button
        size={tableAction ? 'small' : 'medium'}
        variant={tableAction && isAssigned ? 'outlined' : 'contained'}
        sx={tableAction ? { minWidth: 138, whiteSpace: 'nowrap' } : undefined}
        onClick={() => setIsOpen(true)}
      >
        {isAssigned ? 'Reassign Advisor' : 'Assign Advisor'}
      </Button>
      {isOpen && (
        <AssignAdvisorDialog
          student={student}
          onUpdated={onUpdated}
          onClose={() => setIsOpen(false)}
        />
      )}
    </Box>
  );
}
