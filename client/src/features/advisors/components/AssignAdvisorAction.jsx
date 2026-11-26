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
import { advisorsApi } from '../api';
import { studentsApi } from '../../students/api';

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
  async function submit() {
    if (loading || error || savingRef.current) return;
    if (!advisorId) {
      setFieldError('Choose an Advisor');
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
        <Typography variant="body2" sx={{ mt: 1 }}>
          Current Advisor: {assignedAdvisor?.fullName ?? 'Unassigned'}
        </Typography>
        {assignedAdvisor && (
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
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
          {!data?.length && (
            <Alert severity="info">Add an Advisor to the advising system first.</Alert>
          )}
          <TextField
            {...labelAbove}
            select
            required
            label={assignedAdvisor ? 'New Advisor' : 'Advisor'}
            value={advisorId}
            disabled={isSaving || !data?.length}
            error={Boolean(fieldError)}
            helperText={fieldError}
            onChange={(event) => {
              setAdvisorId(event.target.value);
              setFieldError('');
            }}
          >
            {data?.map((advisor) => (
              <MenuItem key={advisor._id} value={advisor._id}>
                {advisor.fullName} · {advisor.email}
              </MenuItem>
            ))}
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
