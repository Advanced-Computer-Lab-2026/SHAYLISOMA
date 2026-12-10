import { useState } from 'react';
import { Alert, Button, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { Panel, PanelTitle } from '../../../components/layout/surfaces';
import { graduationApi } from '../api';

export default function DraftCoverage({ plan, coverage, dirty }) {
  const { data, loading, error, reload } = coverage;
  const [recipient, setRecipient] = useState('');
  const [notice, setNotice] = useState(null);
  const [saving, setSaving] = useState(false);
  async function save(withdraw = false) {
    setSaving(true);
    try {
      if (withdraw) await graduationApi.withdrawCoverage(plan._id);
      else
        await graduationApi.giveCoverage(plan._id, {
          recipientId: recipient,
          version: plan.version,
        });
      setNotice({
        severity: 'success',
        text: withdraw
          ? 'Coverage permission withdrawn.'
          : 'Permission recorded. The Coordinator can now approve coverage.',
      });
      reload();
    } catch (failure) {
      setNotice({ severity: 'error', text: failure.message });
    } finally {
      setSaving(false);
    }
  }
  return (
    <Panel>
      <PanelTitle>Authorize draft coverage</PanelTitle>
      {notice && <Alert severity={notice.severity}>{notice.text}</Alert>}
      {error && <Alert severity="error">{error.message}</Alert>}
      {loading && <Typography variant="body2">Checking draft coverage...</Typography>}
      {data?.restricted && (
        <Typography variant="body2">Drafts linked to an exit exam cannot be delegated.</Typography>
      )}
      {data && !data.restricted && (
        <Stack spacing={1.5}>
          <Typography variant="body2">
            Choose an advisor for this saved draft. The Coordinator sees coverage details only and
            must approve access.
          </Typography>
          {data.active && <Typography variant="body2">Draft coverage is active.</Typography>}
          {data.consent && (
            <Typography variant="body2">
              Permission is pending for{' '}
              {data.advisors.find((row) => row._id === data.consent.recipient)?.fullName ??
                'the selected advisor'}
              .
            </Typography>
          )}
          <TextField
            select
            fullWidth
            label="Authorized advisor"
            value={recipient}
            onChange={(event) => setRecipient(event.target.value)}
          >
            {data.advisors.map((row) => (
              <MenuItem key={row._id} value={row._id}>
                {row.fullName}
              </MenuItem>
            ))}
          </TextField>
          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
            <Button
              variant="contained"
              disabled={!recipient || saving || dirty || Boolean(data.active)}
              onClick={() => save()}
            >
              Give permission
            </Button>
            <Button
              variant="outlined"
              disabled={saving || !(data.active || data.consent)}
              onClick={() => save(true)}
            >
              Withdraw permission and coverage
            </Button>
          </Stack>
        </Stack>
      )}
    </Panel>
  );
}
