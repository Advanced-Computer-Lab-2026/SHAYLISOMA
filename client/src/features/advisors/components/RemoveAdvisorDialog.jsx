import { useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import DetailsCard from '../../../components/common/DetailsCard';
import FormDialog from '../../../components/common/FormDialog';
import { useToast } from '../../../hooks/useToast';
import { labelAbove } from '../../../theme/fieldProps';
import { advisorsApi } from '../api';

// REQ-12: find by email and confirm the account before removing advising membership.
// REQ-13: show the email outcome even when removal succeeded but delivery failed.
export default function RemoveAdvisorDialog({ onClose, onRemoved }) {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [advisor, setAdvisor] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [fieldError, setFieldError] = useState('');
  const [message, setMessage] = useState('');
  const savingRef = useRef(false);
  const isMember = advisor?.advisorProfile?.isInAdvisingSystem === true;

  async function findOrConfirm() {
    if (savingRef.current) return;
    if (advisor) {
      if (isMember) setIsConfirming(true);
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
      toast.error(error);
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
      toast.info(result.message);
      onRemoved(result.message);
    } catch (error) {
      setIsConfirming(false);
      setMessage(error.message);
      toast.error(error);
      if (error.status === 409 || error.status === 404) setAdvisor(null);
    } finally {
      savingRef.current = false;
      setIsSaving(false);
    }
  }

  return (
    <>
      <FormDialog
        open={!isConfirming}
        title="Remove advisor"
        description="Find the advisor using their GUC email before removing their advising membership."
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
        {advisor && !isMember && (
          <Alert severity="info">This advisor is not in the advising system.</Alert>
        )}
      </FormDialog>
      <ConfirmDialog
        open={isConfirming}
        title="Remove this advisor?"
        message={`Remove ${advisor?.fullName ?? ''} (${advisor?.email ?? ''}) from the advising system? Their account, previous actions, and existing student assignments will be preserved.`}
        confirmLabel="Remove advisor"
        destructive
        loading={isSaving}
        onConfirm={remove}
        onClose={() => setIsConfirming(false)}
      />
    </>
  );
}
