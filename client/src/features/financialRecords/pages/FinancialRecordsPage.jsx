import { Link } from 'react-router-dom';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import DetailsCard from '../../../components/common/DetailsCard';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import { useFetch } from '../../../hooks/useFetch';
import { financialRecordsApi } from '../api';
import FinancialRecordsList from '../components/FinancialRecordsList';
// REQ-98, REQ-99, REQ-100
export default function FinancialRecordsPage() {
  const { data, loading, error, reload } = useFetch(financialRecordsApi.pendingReversals, []);
  return (
    <FinancialRecordsList staff>
      <DetailsCard title="Pending reversal requests" items={[]}>
        <Stack spacing={1}>
          {loading ? (
            <LoadingState variant="details" />
          ) : error ? (
            <ErrorState error={error} onRetry={reload} />
          ) : !data?.length ? (
            <Typography variant="body2">No reversal requests awaiting review.</Typography>
          ) : (
            data.map(({ _id, student, reversalRequest }) => (
              <Stack
                key={_id}
                direction="row"
                spacing={2}
                sx={{ alignItems: 'center', flexWrap: 'wrap' }}
              >
                <Typography variant="body2">
                  {student?.fullName} · {reversalRequest.reason}
                </Typography>
                <Button
                  component={Link}
                  to={`/extra-hours-financial-records/${reversalRequest.resource}/${reversalRequest.record}`}
                >
                  Review request
                </Button>
              </Stack>
            ))
          )}
        </Stack>
      </DetailsCard>
    </FinancialRecordsList>
  );
}
