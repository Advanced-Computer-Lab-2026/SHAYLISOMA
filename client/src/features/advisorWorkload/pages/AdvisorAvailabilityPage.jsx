import { useState } from 'react';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import PageLayout from '../../../components/layout/PageLayout';
import { Panel, PanelTitle } from '../../../components/layout/surfaces';
import { useFetch } from '../../../hooks/useFetch';
import { advisorWorkloadApi } from '../api';
import WorkforceConfigurationDialog from '../components/WorkforceConfigurationDialog';
import { availabilityLabel, specializationLabels, whiteSurface } from '../components/workforceUi';

// EF-41
export default function AdvisorAvailabilityPage() {
  const { data, error, loading, reload } = useFetch(() => advisorWorkloadApi.configuration(null));
  const [editing, setEditing] = useState(false);
  return (
    <PageLayout
      title="My availability"
      subtitle="Review your workload and manage availability and leave."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'My availability' }]}
    >
      {loading && <LoadingState variant="details" />}
      {!loading && error && <ErrorState error={error} onRetry={reload} />}
      {!loading && !error && data && (
        <Panel sx={whiteSurface}>
          <PanelTitle
            action={
              <Button variant="contained" onClick={() => setEditing(true)}>
                Manage availability
              </Button>
            }
          >
            My workforce settings
          </PanelTitle>
          <Stack spacing={0.75}>
            <Typography>Current workload {data.weightedWorkload} points</Typography>
            <Typography>
              Maximum capacity {data.maximumCapacity} points (
              {data.configuredCapacity === null ? 'default' : 'configured'})
            </Typography>
            <Typography>Effective capacity {data.effectiveCapacity} points</Typography>
            <Typography>Remaining capacity {data.remainingCapacity} points</Typography>
            <Typography>{availabilityLabel(data)}</Typography>
            <Typography>
              Specializations{' '}
              {data.specializations.map((key) => specializationLabels[key]).join(', ') || 'N/A'}
            </Typography>
            <Typography>Scheduled leave periods {data.leaves.length}</Typography>
          </Stack>
        </Panel>
      )}
      {editing && (
        <WorkforceConfigurationDialog
          personal
          advisorId={null}
          onClose={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            reload();
          }}
        />
      )}
    </PageLayout>
  );
}
