import { useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import FormDialog from '../../../components/common/FormDialog';
import LoadingState from '../../../components/common/LoadingState';
import ErrorState from '../../../components/common/ErrorState';
import { ROLES, STUDENT_TYPES } from '../../../constants/enums';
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
      title="Assign Advisor"
      description={`Choose an Advisor for ${student.fullName}. Current Advisor: ${student.studentProfile.assignedAdvisor?.fullName ?? 'Not assigned yet'}.`}
      submitLabel="Assign Advisor"
      loading={loading || isSaving}
      onSubmit={submit}
      onClose={onClose}
    >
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
            label="Advisor"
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
export default function AssignAdvisorAction({ student, onUpdated }) {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  if (
    user?.role !== ROLES.COORDINATOR ||
    student?.studentProfile?.studentType !== STUDENT_TYPES.ADVISING
  )
    return null;
  return (
    <>
      <Button variant="contained" onClick={() => setIsOpen(true)}>
        {student.studentProfile.assignedAdvisor ? 'Reassign Advisor' : 'Assign Advisor'}
      </Button>
      {isOpen && (
        <AssignAdvisorDialog
          student={student}
          onUpdated={onUpdated}
          onClose={() => setIsOpen(false)}
        />
      )}
    </>
  );
}
