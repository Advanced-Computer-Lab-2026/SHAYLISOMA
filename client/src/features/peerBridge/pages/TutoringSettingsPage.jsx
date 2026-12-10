import { useState } from 'react';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import PageLayout from '../../../components/layout/PageLayout';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { peerBridgeApi } from '../api';

const GRADES = ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'F'];
const formValuesFrom = (settings) =>
  settings && {
    minimumTutorGrade: settings.minimumTutorGrade,
    minimumCompletedPeriods: settings.minimumCompletedPeriods,
    maxConcurrentActiveSessions: settings.maxConcurrentActiveSessions,
    challengingCourseGrade: settings.challengingCourseGrade,
  };

// REQ-17: Coordinator-editable academic criteria for PeerBridge tutor eligibility.
export default function TutoringSettingsPage() {
  const { data, loading, error, reload } = useFetch(peerBridgeApi.settings, []);
  const toast = useToast();
  const [values, setValues] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const formValues = values ?? formValuesFrom(data);

  const change = (field) => (event) => {
    const value = ['minimumCompletedPeriods', 'maxConcurrentActiveSessions'].includes(field)
      ? Number(event.target.value)
      : event.target.value;
    setValues((previous) => ({ ...previous, [field]: value }));
  };

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setSaveError(null);
    try {
      const response = await peerBridgeApi.updateSettings(formValues);
      setValues(formValuesFrom(response.data));
      toast.success('PeerBridge criteria saved');
    } catch (saveFailure) {
      setSaveError(saveFailure);
      toast.error(saveFailure);
    } finally {
      setSaving(false);
    }
  };

  return (
    <PageLayout
      title="Tutoring criteria"
      subtitle="Set the academic thresholds PeerBridge uses when checking tutor eligibility."
      breadcrumbs={[
        { label: 'Tutor eligibility', to: '/peer-tutor-eligibility' },
        { label: 'Criteria' },
      ]}
      backTo="/peer-tutor-eligibility"
      maxWidth={860}
    >
      {loading && !formValues ? (
        <LoadingState variant="details" rows={4} />
      ) : error && !formValues ? (
        <ErrorState error={error} onRetry={reload} />
      ) : (
        <Card>
          <CardContent>
            <Stack component="form" onSubmit={save} spacing={2.5}>
              <Typography color="text.secondary">
                Grades use the GUC scale: B is 2.0 points and lower point values are stronger.
              </Typography>
              <TextField
                select
                label="Minimum grade in a tutoring course"
                value={formValues?.minimumTutorGrade ?? 'B'}
                onChange={change('minimumTutorGrade')}
                disabled={saving}
                required
              >
                {GRADES.map((grade) => (
                  <MenuItem key={grade} value={grade}>
                    {grade}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                type="number"
                label="Minimum completed academic periods"
                value={formValues?.minimumCompletedPeriods ?? 2}
                onChange={change('minimumCompletedPeriods')}
                slotProps={{ htmlInput: { min: 1, max: 20, step: 1 } }}
                disabled={saving}
                required
              />
              <TextField
                type="number"
                label="Maximum concurrent active sessions per tutor"
                value={formValues?.maxConcurrentActiveSessions ?? 3}
                onChange={change('maxConcurrentActiveSessions')}
                slotProps={{ htmlInput: { min: 1, max: 100, step: 1 } }}
                disabled={saving}
                required
              />
              <TextField
                select
                label="Challenging-course grade threshold"
                value={formValues?.challengingCourseGrade ?? 'C'}
                onChange={change('challengingCourseGrade')}
                disabled={saving}
                required
              >
                {GRADES.map((grade) => (
                  <MenuItem key={grade} value={grade}>
                    {grade}
                  </MenuItem>
                ))}
              </TextField>
              {saveError && (
                <Typography role="alert" color="error">
                  {saveError.message}
                </Typography>
              )}
              <Button type="submit" variant="contained" disabled={saving || !formValues}>
                {saving ? 'Saving…' : 'Save criteria'}
              </Button>
            </Stack>
          </CardContent>
        </Card>
      )}
    </PageLayout>
  );
}
