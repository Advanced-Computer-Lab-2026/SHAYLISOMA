import { useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import DetailsCard from '../../../components/common/DetailsCard';
import FormDialog from '../../../components/common/FormDialog';
import { labelAbove } from '../../../theme/fieldProps';
import { advisorsApi } from '../api';

const SHOWN_STUDENTS = 8;
const studentCount = (count) => `${count} advising ${count === 1 ? 'student' : 'students'}`;

// REQ-12: the advisor's students become unassigned on removal; say so (and who) before confirming
function UnassignWarning({ students }) {
  if (!students.length) {
    return <Alert severity="info">No advising students are assigned to this advisor.</Alert>;
  }
  const more = students.length - SHOWN_STUDENTS;
  return (
    <Alert severity="warning">
      <AlertTitle>{studentCount(students.length)} will become unassigned</AlertTitle>
      Their advising history is kept. Assign them a new advisor from Students after removing.
      <Box component="ul" sx={{ m: 0, mt: 1, pl: 2.5 }}>
        {students.slice(0, SHOWN_STUDENTS).map((student) => (
          <li key={student._id}>
            {student.fullName}
            {student.studentId && ` · ${student.studentId}`}
          </li>
        ))}
        {more > 0 && <li>and {more} more</li>}
      </Box>
    </Alert>
  );
}

// REQ-12: find by email and confirm the account before removing advising membership.
// REQ-13: show the email outcome even when removal succeeded but delivery failed.
// Errors and the success message show once (inline / page banner), never as a toast too.
// `initialAdvisor` (looked up by the row's Remove button) opens straight on the confirmation step.
export default function RemoveAdvisorDialog({ initialAdvisor = null, onClose, onRemoved }) {
  const [email, setEmail] = useState(initialAdvisor?.email ?? '');
  const [advisor, setAdvisor] = useState(initialAdvisor);
  const [isSaving, setIsSaving] = useState(false);
  const [fieldError, setFieldError] = useState('');
  const [message, setMessage] = useState('');
  const savingRef = useRef(false);
  const isMember = advisor?.advisorProfile?.isInAdvisingSystem === true;

  async function findOrConfirm() {
    if (savingRef.current) return;
    if (advisor) {
      if (isMember) await remove();
      else onClose();
      return;
    }
    const normalized = email.trim().toLowerCase();
    if (!/^[^\s@]+@guc\.edu\.eg$/.test(normalized)) {
      setFieldError('Enter an advisor email ending in @guc.edu.eg');
      return;
    }
    savingRef.current = true;
    setIsSaving(true);
    setFieldError('');
    setMessage('');
    try {
      const { data } = await advisorsApi.lookup(normalized);
      setAdvisor(data);
    } catch (error) {
      setFieldError(error.fieldErrors?.email ?? '');
      setMessage(error.message);
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  }

  async function remove() {
    if (savingRef.current || !advisor) return;
    savingRef.current = true;
    setIsSaving(true);
    try {
      const result = await advisorsApi.remove(advisor._id);
      const unassigned = advisor.assignedStudents?.length ?? 0;
      const message = unassigned
        ? `${result.message} ${studentCount(unassigned)} ${unassigned === 1 ? 'is' : 'are'} now unassigned: assign ${unassigned === 1 ? 'a' : 'them a'} new advisor from Students.`
        : result.message;
      onRemoved(message); // shown once, in the page banner
    } catch (error) {
      setMessage(error.message);
      if (error.status === 409 || error.status === 404) setAdvisor(null);
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  }

  return (
    <FormDialog
      open
      title="Remove advisor"
      description={
        initialAdvisor
          ? 'Check who becomes unassigned, then confirm the removal.'
          : 'Find the advisor using their GUC email before removing their advising membership.'
      }
      submitLabel={advisor ? (isMember ? 'Remove advisor' : 'Close') : 'Find advisor'}
      loading={isSaving}
      onSubmit={findOrConfirm}
      onClose={onClose}
    >
      {message && <Alert severity="error">{message}</Alert>}
      <TextField
        {...labelAbove}
        required
        type="email"
        label="Advisor GUC email"
        placeholder="advisor4.demo@guc.edu.eg"
        value={email}
        disabled={isSaving}
        error={Boolean(fieldError)}
        helperText={fieldError}
        onChange={(event) => {
          setEmail(event.target.value);
          setAdvisor(null);
          setFieldError('');
          setMessage('');
        }}
      />
      {advisor && (
        <DetailsCard
          title="Advisor found"
          columns={1}
          items={[
            { label: 'Full name', value: advisor.fullName },
            {
              label: 'GUC email',
              value: <Typography variant="mono">{advisor.email}</Typography>,
            },
          ]}
        />
      )}
      {advisor && isMember && <UnassignWarning students={advisor.assignedStudents ?? []} />}
      {advisor && !isMember && (
        <Alert severity="info">This advisor is not in the advising system.</Alert>
      )}
    </FormDialog>
  );
}
