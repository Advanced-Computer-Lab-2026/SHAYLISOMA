import SchoolRounded from '@mui/icons-material/SchoolRounded';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ErrorState from '../../../components/common/ErrorState';
import EmptyState from '../../../components/common/EmptyState';
import LoadingState from '../../../components/common/LoadingState';
import PageLayout from '../../../components/layout/PageLayout';
import { useFetch } from '../../../hooks/useFetch';
import { peerBridgeApi } from '../api';

// REQ-17: each Normal Student sees only their own eligibility and qualifying courses.
export default function MyTutorEligibilityPage() {
  const { data, loading, error, reload } = useFetch(peerBridgeApi.myEligibility, []);

  return (
    <PageLayout
      title="My tutor eligibility"
      subtitle="Check which completed courses currently meet the PeerBridge tutor criteria."
      breadcrumbs={[{ label: 'My tutor eligibility' }]}
      maxWidth={860}
    >
      {loading && !data ? (
        <LoadingState variant="details" rows={2} />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : data?.eligible ? (
        <Stack spacing={2}>
          <Card>
            <CardContent>
              <Typography variant="h6">You meet the current academic criteria</Typography>
              <Typography color="text.secondary" sx={{ mt: 0.5 }}>
                You have {data.completedPeriods} completed academic periods. Volunteering is managed
                in the next PeerBridge step.
              </Typography>
            </CardContent>
          </Card>
          <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { sm: '1fr 1fr' } }}>
            {data.eligibleCourses.map((course) => (
              <Card key={course._id}>
                <CardContent>
                  <Stack direction="row" alignItems="center" spacing={1}>
                    <SchoolRounded color="primary" />
                    <Typography variant="h6">{course.code}</Typography>
                    <Chip size="small" label={`Grade ${course.grade}`} />
                  </Stack>
                  <Typography color="text.secondary" sx={{ mt: 1 }}>
                    {course.name}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
                    Latest final result: {course.period} {course.academicYear}
                  </Typography>
                </CardContent>
              </Card>
            ))}
          </Box>
        </Stack>
      ) : (
        <Card>
          <EmptyState
            icon={SchoolRounded}
            title="You do not meet the current criteria yet"
            description={`Eligibility requires at least ${data?.minimumCompletedPeriods ?? 2} completed academic periods and a qualifying final grade in the course you would tutor.`}
          />
        </Card>
      )}
    </PageLayout>
  );
}
