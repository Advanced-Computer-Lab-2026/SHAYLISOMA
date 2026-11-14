import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Box, Button, Typography } from '@mui/material';
import PageLayout from '../../../components/layout/PageLayout';
import StatusChip from '../../../components/common/StatusChip';
import LoadingState from '../../../components/common/LoadingState';
import ErrorState from '../../../components/common/ErrorState';
import {
  Facts,
  InkPanel,
  InkRow,
  Panel,
  PanelBar,
  PillTabs,
} from '../../../components/layout/surfaces';
import { useFetch } from '../../../hooks/useFetch';
import { displayFamily, monoFamily } from '../../../theme/tokens';
import { formatDateTime } from '../../../utils/format';
import { labelFor } from '../../../constants/labels';
import { graduationApi } from '../api';
import StudentExitExamTable from '../components/StudentExitExamTable';

const responseOf = (request) =>
  request.responseNote ||
  (request.status === 'PENDING' ? 'Awaiting Coordinator response' : 'No response note available');

// REQ-115: student status views never mount the Coordinator's decision form.
// Styled like the MyGraduation board: the plan and the exit-exam requests are two views.
export default function MyExitExamsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const state = useFetch(
    () => (id ? graduationApi.getExit(id) : graduationApi.exits(page)),
    [id, page],
  );
  return (
    <PageLayout
      title={id ? 'My exit-exam request' : 'My exit-exam requests'}
      subtitle="View requests submitted for you and the Coordinator's response."
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'My exit-exam requests', ...(id ? { to: '/my-exit-exams' } : {}) },
        ...(id ? [{ label: 'Request' }] : []),
      ]}
      showSearch={false}
      actions={
        !id && (
          <PillTabs
            label="Graduation views"
            value="exits"
            onChange={(value) => value === 'plan' && navigate('/my-graduation-plans')}
            items={[
              { value: 'plan', label: 'Plan' },
              { value: 'exits', label: 'Exit-exam requests', count: state.meta?.total },
            ]}
          />
        )
      }
    >
      {id ? (
        state.loading ? (
          <LoadingState variant="details" />
        ) : state.error ? (
          <ErrorState error={state.error} onRetry={state.reload} />
        ) : (
          <StudentExitExamDetails request={state.data} />
        )
      ) : (
        <Panel flush>
          <PanelBar end="For failed courses you can’t repeat before graduating">
            <Box component="h2" sx={{ m: 0, fontSize: 16, fontWeight: 600 }}>
              Exit-exam requests
            </Box>
          </PanelBar>
          <StudentExitExamTable
            rows={state.data ?? []}
            loading={state.loading}
            error={state.error}
            onRetry={state.reload}
            total={state.meta?.total ?? 0}
            page={page}
            onPageChange={setPage}
            onRowClick={(row) => navigate(`/my-exit-exams/${row._id}`)}
          />
        </Panel>
      )}
    </PageLayout>
  );
}

// REQ-115: shared display fields only; no request or decision actions.
export function StudentExitExamDetails({ request }) {
  return (
    <Box
      sx={{
        display: 'grid',
        gap: 2,
        gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) 340px' },
        alignItems: 'start',
      }}
    >
      <Panel>
        <Facts
          columns={2}
          items={[
            { label: 'Advisor', value: request.advisor?.fullName },
            { label: 'Submitted', value: formatDateTime(request.createdAt) },
            {
              label: 'Planning terms',
              value: (request.terms ?? [])
                .map((term) => `${labelFor(term.season)} ${term.academicYear}`)
                .join(', '),
              span: 2,
            },
            { label: 'Advisor reason', value: request.reason, span: 2 },
            {
              label: 'Coordinator response',
              value: (
                <Box component="span" sx={{ whiteSpace: 'pre-wrap' }}>
                  {responseOf(request)}
                </Box>
              ),
              span: 2,
            },
            { label: 'Coordinator', value: request.decidedBy?.fullName },
            { label: 'Decided', value: formatDateTime(request.decidedAt) },
          ]}
        />
        <Button component={Link} to="/my-exit-exams" variant="outlined" sx={{ mt: 2 }}>
          Back to my exit-exam requests
        </Button>
      </Panel>
      <InkPanel>
        <Typography sx={{ fontFamily: monoFamily, fontSize: 13, color: 'rgba(255,255,255,.7)' }}>
          {request.course?.code}
        </Typography>
        <Typography
          component="h2"
          sx={{
            fontFamily: displayFamily,
            fontWeight: 600,
            fontSize: 22,
            letterSpacing: '-0.03em',
            mb: 1,
          }}
        >
          {request.course?.name ?? 'Exit-exam request'}
        </Typography>
        <InkRow label="Course" value={request.course?.code} />
        <InkRow label="Status" value={<StatusChip status={request.status} size="small" />} />
      </InkPanel>
    </Box>
  );
}
