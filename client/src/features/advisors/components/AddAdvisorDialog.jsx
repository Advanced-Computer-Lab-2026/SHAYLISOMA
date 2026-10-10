import { useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import TextField from '@mui/material/TextField';
import DetailsCard from '../../../components/common/DetailsCard';
import FormDialog from '../../../components/common/FormDialog';
import StatusChip from '../../../components/common/StatusChip';
import { useToast } from '../../../hooks/useToast';
import { labelAbove } from '../../../theme/fieldProps';
import { advisorsApi } from '../api';

// REQ-11: show the name from the existing account before confirming membership.
// REQ-13: the result message reports email delivery separately from saved membership.
// Errors show inline only (a toast would repeat them).
export default function AddAdvisorDialog({ onClose, onAdded }) {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [advisor, setAdvisor] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [fieldError, setFieldError] = useState('');
  const [message, setMessage] = useState('');
  const savingRef = useRef(false);
  const isAlreadyAdded = advisor?.advisorProfile?.isInAdvisingSystem === true;
  // REQ-10: a deactivated account can't join the advising system (the server refuses it too)
  const isDeactivated = Boolean(advisor) && !isAlreadyAdded && advisor.isActive === false;

  async function submit() {
    if (savingRef.current) return;
    if (isAlreadyAdded || isDeactivated) {
      onClose();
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
      if (!advisor) {
        const { data } = await advisorsApi.lookup(normalized);
        setAdvisor(data);
      } else {
        const result = await advisorsApi.add(advisor._id);
        toast.info(result.message);
        onAdded(result.message);
      }
    } catch (error) {
      setFieldError(error.fieldErrors?.email ?? '');
      setMessage(error.message);
      if (error.status === 409) {
        // Another Coordinator may have added the advisor after our lookup.
        setAdvisor(null);
      }
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  }

  return (
    <FormDialog
      open
      title="Add advisor"
      description="Enter an existing advisor’s GUC email, then confirm their name before adding them."
      submitLabel={
        isAlreadyAdded || isDeactivated ? 'Close' : advisor ? 'Add advisor' : 'Find advisor'
      }
      loading={isSaving}
      onSubmit={submit}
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
            { label: 'GUC email', value: advisor.email },
            {
              label: 'Account status',
              value: <StatusChip status={advisor.isActive ? 'ACTIVE' : 'INACTIVE'} />,
            },
          ]}
        />
      )}
      {isAlreadyAdded && (
        <Alert severity="info">This advisor is already in the advising system.</Alert>
      )}
      {isDeactivated && (
        <Alert severity="warning">
          This advisor account is deactivated, so it can&apos;t be added to the advising system. An
          administrator must reactivate it first.
        </Alert>
      )}
    </FormDialog>
  );
}
