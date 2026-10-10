import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import StatusChip from '../../../../components/common/StatusChip';
import { labelFor } from '../../../../constants/labels';

/**
 * REQ-61 on the advising draft (REQ-58): the failed and unattended courses the schedule must
 * include. Each row says whether it's already in the draft, or can't be because no group of
 * the course is published this term.
 */
export default function MandatoryCoursesCard({ courses = [], selectedCourseIds, readOnly = false }) {
  const missingLabel = readOnly ? 'Not in the schedule' : 'Not in the draft yet';
  return (
    <Card>
      <CardContent>
        <Typography variant="h6">Mandatory courses</Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5, mb: 2 }}>
          Failed and unattended courses not passed since.
          {readOnly ? '' : ' The draft must include the ones offered this term.'}
        </Typography>
        {courses.length === 0 ? (
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            No failed or unattended courses to include.
          </Typography>
        ) : (
          <Stack spacing={1.25}>
            {courses.map((entry) => {
              const included = selectedCourseIds.has(String(entry.course?._id));
              return (
                <Box
                  key={String(entry.course?._id)}
                  sx={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    columnGap: 1.5,
                    rowGap: 0.75,
                  }}
                >
                  <Box sx={{ flex: '1 1 220px', minWidth: 0 }}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {entry.course?.code} · {entry.course?.name}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                      {labelFor(entry.status)} in {labelFor(entry.period)} {entry.academicYear} ·{' '}
                      {entry.course?.creditHours ?? '—'} credit hours
                    </Typography>
                  </Box>
                  {included ? (
                    <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                      <CheckCircleRounded sx={{ fontSize: 18, color: 'success.main' }} />
                      <Typography variant="body2">Included</Typography>
                    </Stack>
                  ) : !entry.offered ? (
                    <Alert severity="warning" sx={{ py: 0 }}>
                      No published group this term
                    </Alert>
                  ) : (
                    <StatusChip status="PENDING" label={missingLabel} size="small" />
                  )}
                </Box>
              );
            })}
          </Stack>
        )}
      </CardContent>
    </Card>
  );
}
