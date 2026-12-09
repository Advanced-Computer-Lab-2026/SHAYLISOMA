import { useSearchParams } from 'react-router-dom';
import { Stack, Typography } from '@mui/material';
import { useFetch } from '../../../hooks/useFetch';
import { advisorWorkloadApi } from '../api';
import DelegationHistory from '../components/DelegationHistory';
import { CoverageRequests } from '../components/WorkloadRelief';
import PageLayout from '../../../components/layout/PageLayout';
import DelegationList from '../components/DelegationList';

// EF-45, EF-46
export default function DelegatedWorkPage() {
  const requests = useFetch(advisorWorkloadApi.reliefRequests);
  const [search, setSearch] = useSearchParams();
  const coverage = search.get('coverage');
  const focus = search.get('delegation');
  function openCoverage(id) {
    setSearch(id ? { coverage: id } : {}, { replace: true });
  }
  return (
    <PageLayout
      title="Delegated work"
      subtitle="Review coverage requests and temporary advising work."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Delegated work' }]}
    >
      <Stack spacing={2}>
        <CoverageRequests
          requests={requests}
          personal
          requestId={coverage}
          onOpen={openCoverage}
          onClose={() => openCoverage(null)}
        />
        <DelegationList personal activeOnly focusId={focus} />
        <details open={Boolean(focus) || undefined}>
          <Typography component="summary">Delegation history</Typography>
          <DelegationHistory key={focus ?? 'all'} focusId={focus} />
        </details>
      </Stack>
    </PageLayout>
  );
}
