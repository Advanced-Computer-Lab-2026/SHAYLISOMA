import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import PageLayout from '../../../components/layout/PageLayout';
import StatusChip from '../../../components/common/StatusChip';
import LoadingState from '../../../components/common/LoadingState';
import ErrorState from '../../../components/common/ErrorState';
import { Facts, NameCode, Panel } from '../../../components/layout/surfaces';
import { useFetch } from '../../../hooks/useFetch';
import { formatDateTime } from '../../../utils/format';
import { graduationApi } from '../api';
import { termName } from '../planLabels';
import StudentExitExamTable, { ExitDecisionMessage } from '../components/StudentExitExamTable';

const base = '/my-exit-exams';
const secondary = { color: 'text.secondary' };
const prose = { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' };

// REQ-115: the existing student endpoints return only this student's requests.
export default function MyExitExamsPage() {
  const { id } = useParams();
  const [page, setPage] = useState(1);
  const state = useFetch(
    () => (id ? graduationApi.getExit(id) : graduationApi.exits(page)),
    [id, page],
  );
  const request = id && state.data?._id === id ? state.data : null;
  const breadcrumbs = id
    ? [{ label: 'My exit-exam request' }]
    : [{ label: 'Home', to: '/' }, { label: 'My exit-exam requests' }];

  return (
    <PageLayout
      title={id ? 'My exit-exam request' : 'My exit-exam requests'}
      subtitle="View requests submitted for you and the Coordinator’s decisions."
      breadcrumbs={breadcrumbs}
      showSearch={false}
      actions={
        id &&
        !request && (
          <Button component={Link} to={base}>
            Back to requests
          </Button>
        )
      }
    >
      {state.error ? (
        <ErrorState error={state.error} onRetry={state.reload} />
      ) : state.loading || (id && !request) ? (
        <LoadingState variant={id ? 'details' : 'table'} />
      ) : id ? (
        <StudentExitExamDetails request={request} />
      ) : (
        <StudentExitExamTable
          rows={Array.isArray(state.data) ? state.data : []}
          meta={state.meta}
          page={page}
          onPageChange={setPage}
        />
      )}
    </PageLayout>
  );
}

// REQ-115: read-only detail. The Advisor’s justification is supporting evidence.
export function StudentExitExamDetails({ request }) {
  const terms = (request.terms ?? []).filter((term) => term?.season).map(termName);
  const decided = request.status !== 'PENDING';
  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <Panel aria-label="Request details">
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            gap: 1,
            flexWrap: 'wrap',
            overflowWrap: 'anywhere',
          }}
        >
          <NameCode
            name={request.course?.name ?? 'Course unavailable'}
            code={request.course?.code}
          />
          <StatusChip status={request.status} size="small" />
        </Box>
        <Facts
          sx={{ mt: 1.5 }}
          items={[
            { label: 'Advisor', value: request.advisor?.fullName ?? 'Unavailable' },
            {
              label: 'Submitted',
              value: request.createdAt ? formatDateTime(request.createdAt) : 'Unavailable',
            },
            { label: 'Planning terms', value: terms.length ? terms.join(', ') : 'Unavailable' },
          ]}
        />
        {request.reason && (
          <Box component="details" sx={{ mt: 1.5 }}>
            <Typography
              component="summary"
              variant="body2"
              sx={{ cursor: 'pointer', fontWeight: 600 }}
            >
              Advisor’s justification
            </Typography>
            <Typography variant="body2" sx={{ ...secondary, ...prose, mt: 0.75 }}>
              {request.reason}
            </Typography>
          </Box>
        )}
      </Panel>
      <Panel aria-labelledby="student-exit-decision">
        <Typography id="student-exit-decision" component="h2" variant="h5" sx={{ mb: 1 }}>
          Coordinator decision
        </Typography>
        <Typography variant="body2">
          <ExitDecisionMessage status={request.status} />
        </Typography>
        {decided && (
          <Typography sx={{ ...prose, mt: 1 }}>
            {request.responseNote || 'No response note is available.'}
          </Typography>
        )}
        {(request.decidedBy?.fullName || request.decidedAt) && (
          <Typography variant="body2" sx={{ ...secondary, mt: 1 }}>
            {[request.decidedBy?.fullName, request.decidedAt && formatDateTime(request.decidedAt)]
              .filter(Boolean)
              .join(' · ')}
          </Typography>
        )}
      </Panel>
      <Button component={Link} to={base} variant="outlined" sx={{ justifySelf: 'start' }}>
        Back to requests
      </Button>
    </Box>
  );
}
