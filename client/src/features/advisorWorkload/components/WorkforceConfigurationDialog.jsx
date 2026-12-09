import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import { PanelTitle } from '../../../components/layout/surfaces';
import { useFetch } from '../../../hooks/useFetch';
import { advisorWorkloadApi } from '../api';
import { secondaryButton, specializationLabels, whiteInput, whiteSurface } from './workforceUi';

const todayInCairo = () =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Africa/Cairo' }).format(new Date());
const fields = { ...whiteInput };

function ConfigurationForm({ data, personal, onClose, onSaved }) {
  const [useDefault, setUseDefault] = useState(data.configuredCapacity === null);
  const [capacity, setCapacity] = useState(String(data.maximumCapacity));
  const [availability, setAvailability] = useState(data.availability);
  const [specializations, setSpecializations] = useState(data.specializations);
  const [leaves, setLeaves] = useState(() => data.leaves.map((entry, key) => ({ ...entry, key })));
  const [nextKey, setNextKey] = useState(data.leaves.length);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const maximum = personal
    ? data.maximumCapacity
    : useDefault
      ? data.defaultCapacity
      : Number(capacity);
  const validCapacity = Number.isInteger(maximum) && maximum >= 1 && maximum <= data.maxCapacity;
  const today = todayInCairo();
  const onLeave = leaves.some(
    ({ startDate, endDate }) => startDate && endDate && startDate <= today && today <= endDate,
  );
  const effective = !validCapacity
    ? null
    : onLeave
      ? 0
      : availability === 'LIMITED'
        ? Math.floor(maximum / 2)
        : maximum;
  const remaining = effective === null ? 'N/A' : Math.max(0, effective - data.weightedWorkload);
  const utilization = effective
    ? `${Math.round((data.weightedWorkload * 100) / effective)}%`
    : 'N/A';

  function toggleSpecialization(key) {
    setSpecializations((current) =>
      current.includes(key) ? current.filter((value) => value !== key) : [...current, key],
    );
  }
  function addLeave() {
    setLeaves((current) => [...current, { key: nextKey, startDate: '', endDate: '', reason: '' }]);
    setNextKey((key) => key + 1);
  }
  function editLeave(key, field, value) {
    setLeaves((current) =>
      current.map((row) => (row.key === key ? { ...row, [field]: value } : row)),
    );
  }
  async function save(event) {
    event.preventDefault();
    if (saving || !validCapacity) return;
    setSaving(true);
    setError(null);
    try {
      const { data: result } = await advisorWorkloadApi.saveConfiguration(
        personal ? null : data._id,
        {
          revision: data.revision,
          availability,
          leaves: leaves.map(({ startDate, endDate, reason }) => ({ startDate, endDate, reason })),
          ...(!personal && { capacity: useDefault ? null : maximum, specializations }),
        },
      );
      onSaved(result);
    } catch (saveError) {
      setError(saveError);
    } finally {
      setSaving(false);
    }
  }
  return (
    <Box
      component="form"
      onSubmit={save}
      noValidate
      sx={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}
    >
      <DialogTitle>
        {personal ? 'Manage my availability' : `Configure ${data.fullName}`}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          {error && (
            <Alert severity="error">
              {error.message}
              {Object.values(error.fieldErrors ?? {}).map((message, index) => (
                <div key={index}>{message}</div>
              ))}
            </Alert>
          )}
          <Box>
            <PanelTitle>Workload capacity</PanelTitle>
            <Typography variant="body2">
              Current workload {data.weightedWorkload} points / Maximum{' '}
              {validCapacity ? maximum : 'N/A'} / Effective {effective ?? 'N/A'} / Remaining{' '}
              {remaining} / Utilization {utilization}
            </Typography>
            {effective !== null && data.weightedWorkload > effective && (
              <Alert severity="warning" sx={{ mt: 1 }}>
                This advisor would be overloaded. Existing cases stay assigned.
              </Alert>
            )}
          </Box>
          {!personal && (
            <Stack spacing={0.5}>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={useDefault}
                    onChange={(event) => setUseDefault(event.target.checked)}
                  />
                }
                label={`Use default capacity (${data.defaultCapacity} points)`}
              />
              {!useDefault && (
                <TextField
                  label="Maximum capacity (points)"
                  type="number"
                  value={capacity}
                  onChange={(event) => setCapacity(event.target.value)}
                  error={!validCapacity}
                  helperText={`Enter a whole number from 1 to ${data.maxCapacity}.`}
                  sx={fields}
                  slotProps={{ htmlInput: { min: 1, max: data.maxCapacity, step: 1 } }}
                />
              )}
            </Stack>
          )}
          <Box>
            <PanelTitle>Availability</PanelTitle>
            <TextField
              select
              label="Availability"
              slotProps={{ select: { MenuProps: { slotProps: { paper: { sx: whiteSurface } } } } }}
              value={availability}
              fullWidth
              sx={fields}
              onChange={(event) => setAvailability(event.target.value)}
              helperText="Limited availability halves effective capacity, rounded down. Active leave sets it to zero."
            >
              <MenuItem value="FULL">Fully available</MenuItem>
              <MenuItem value="LIMITED">Limited availability</MenuItem>
            </TextField>
          </Box>
          <Box>
            <PanelTitle>Specializations</PanelTitle>
            {personal ? (
              <Typography variant="body2">
                {specializations.map((key) => specializationLabels[key]).join(', ') || 'N/A'}
              </Typography>
            ) : (
              <Stack>
                {Object.entries(specializationLabels).map(([key, label]) => (
                  <FormControlLabel
                    key={key}
                    label={label}
                    control={
                      <Checkbox
                        checked={specializations.includes(key)}
                        onChange={() => toggleSpecialization(key)}
                      />
                    }
                  />
                ))}
              </Stack>
            )}
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Matching specializations influence recommendations. Academic recovery is reserved for
              future case types.
            </Typography>
          </Box>
          <Box>
            <PanelTitle
              action={
                <Button
                  type="button"
                  size="small"
                  variant="outlined"
                  sx={secondaryButton}
                  onClick={addLeave}
                  disabled={leaves.length >= 50}
                >
                  Add leave
                </Button>
              }
            >
              Scheduled leave
            </PanelTitle>
            <Typography variant="body2" sx={{ mb: 1, color: 'text.secondary' }}>
              Both dates are inclusive in Cairo. Reasons are visible only to Coordinators and this
              advisor.
            </Typography>
            <Stack spacing={1.5}>
              {leaves.map((leave, index) => (
                <Box key={leave.key} sx={{ borderTop: 1, borderColor: 'divider', pt: 1.5 }}>
                  <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                    {['startDate', 'endDate'].map((field) => (
                      <TextField
                        key={field}
                        label={field === 'startDate' ? 'Starts' : 'Ends'}
                        type="date"
                        value={leave[field]}
                        fullWidth
                        sx={fields}
                        slotProps={{ inputLabel: { shrink: true } }}
                        onChange={(event) => editLeave(leave.key, field, event.target.value)}
                      />
                    ))}
                  </Stack>
                  <TextField
                    label="Reason (optional)"
                    value={leave.reason}
                    fullWidth
                    sx={{ ...fields, mt: 1 }}
                    slotProps={{ htmlInput: { maxLength: 300 } }}
                    onChange={(event) => editLeave(leave.key, 'reason', event.target.value)}
                  />
                  <Button
                    type="button"
                    size="small"
                    aria-label={`Cancel leave period ${index + 1}`}
                    onClick={() =>
                      setLeaves((current) => current.filter((row) => row.key !== leave.key))
                    }
                  >
                    Cancel leave period
                  </Button>
                </Box>
              ))}
            </Stack>
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button variant="outlined" sx={secondaryButton} onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" variant="contained" loading={saving} disabled={!validCapacity}>
          Save Changes
        </Button>
      </DialogActions>
    </Box>
  );
}

// EF-40, EF-41
export default function WorkforceConfigurationDialog({ advisorId, personal, onClose, onSaved }) {
  const { data, error, loading, reload } = useFetch(
    () => advisorWorkloadApi.configuration(advisorId),
    [advisorId],
  );
  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      slotProps={{ paper: { sx: whiteSurface } }}
    >
      {loading || error ? (
        <>
          <DialogTitle>Workforce configuration</DialogTitle>
          <DialogContent>
            {loading ? (
              <LoadingState variant="details" />
            ) : (
              <ErrorState error={error} onRetry={reload} />
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={onClose}>Cancel</Button>
          </DialogActions>
        </>
      ) : (
        data && (
          <ConfigurationForm data={data} personal={personal} onClose={onClose} onSaved={onSaved} />
        )
      )}
    </Dialog>
  );
}
