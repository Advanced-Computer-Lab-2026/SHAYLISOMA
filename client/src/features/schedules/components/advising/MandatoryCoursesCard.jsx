import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import TaskAltRounded from '@mui/icons-material/TaskAltRounded';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import EmptyState from '../../../../components/common/EmptyState';
import StatusChip from '../../../../components/common/StatusChip';
import { labelFor } from '../../../../constants/labels';
import { Stagger, StaggerItem } from '../../../../motion';
import { liquid } from '../../../../theme/tokens';

/**
 * REQ-61 on the advising draft (REQ-58): the failed and unattended courses the schedule must
 * include. Each row says whether it's already in the draft, or can't be because no group of
 * the course is published this term.
 */
export default function MandatoryCoursesCard({
  courses = [],
  selectedCourseIds,
  readOnly = false,
}) {
  const missingLabel = readOnly ? 'Not in the schedule' : 'Not in the draft yet';
  return (
    <Card>
      <CardContent>
        <Typography variant="h5" component="h2">
          Mandatory courses
        </Typography>
        <Typography sx={{ color: 'text.secondary', mt: 0.5, mb: 2, fontSize: '0.9375rem' }}>
          Failed and unattended courses not passed since.
          {readOnly ? '' : ' The draft must include the ones offered this term.'}
        </Typography>
        {courses.length === 0 ? (
          <EmptyState
            icon={TaskAltRounded}
            title="Nothing mandatory"
            description="No failed or unattended courses to include."
            sx={{ py: 2 }}
          />
        ) : (
          <Stagger sx={{ display: 'grid', gap: 1.25 }}>
            {courses.map((entry, index) => {
              const included = selectedCourseIds.has(String(entry.course?._id));
              return (
                <StaggerItem
                  key={String(entry.course?._id)}
                  index={index}
                  sx={{
                    ...liquid.tile,
                    borderRadius: '16px',
                    px: 2,
                    py: 1.5,
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    columnGap: 1.5,
                    rowGap: 0.75,
                  }}
                >
                  <Box sx={{ flex: '1 1 220px', minWidth: 0 }}>
                    <Typography sx={{ fontSize: '0.9375rem', fontWeight: 600 }}>
                      {entry.course?.name}
                    </Typography>
                    <Typography sx={{ fontSize: '0.8125rem', color: 'text.secondary' }}>
                      <Typography component="span" variant="mono" sx={{ fontSize: 'inherit' }}>
                        {entry.course?.code}
                      </Typography>{' '}
                      · {labelFor(entry.status)} in {labelFor(entry.period)} {entry.academicYear} ·{' '}
                      {entry.course?.creditHours ?? '—'} credit hours
                    </Typography>
                  </Box>
                  {included ? (
                    <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                      <CheckCircleRounded sx={{ fontSize: 18, color: 'success.main' }} />
                      <Typography sx={{ fontSize: '0.875rem', fontWeight: 500 }}>
                        Included
                      </Typography>
                    </Stack>
                  ) : !entry.offered ? (
                    <Alert severity="warning" sx={{ py: 0 }}>
                      No published group this term
                    </Alert>
                  ) : (
                    <StatusChip status="PENDING" label={missingLabel} size="small" />
                  )}
                </StaggerItem>
              );
            })}
          </Stagger>
        )}
      </CardContent>
    </Card>
  );
}
