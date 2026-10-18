import TaskAltRounded from '@mui/icons-material/TaskAltRounded';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import EmptyState from '../../../../components/common/EmptyState';
import StatusChip from '../../../../components/common/StatusChip';
import { labelFor } from '../../../../constants/labels';

/**
 * REQ-61 on the advising draft (REQ-58): the failed and unattended courses the schedule must
 * include. Each row says whether it's already in the draft, or can't be because no group of
 * the course is published this term. Compact, for the side column of the advising page.
 */
export default function MandatoryCoursesCard({
  courses = [],
  selectedCourseIds,
  readOnly = false,
}) {
  const includedCount = courses.filter((entry) =>
    selectedCourseIds.has(String(entry.course?._id)),
  ).length;
  return (
    <Card sx={{ p: 3 }}>
      <Stack
        direction="row"
        sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 1.5 }}
      >
        <Typography variant="h6" component="h2">
          Mandatory courses
        </Typography>
        {courses.length > 0 && (
          <Typography sx={{ fontSize: '0.8125rem', color: 'text.secondary' }}>
            <Typography component="span" variant="mono" sx={{ fontSize: 'inherit' }}>
              {includedCount}/{courses.length}
            </Typography>{' '}
            included
          </Typography>
        )}
      </Stack>
      <Typography sx={{ color: 'text.secondary', mt: 0.5, mb: 1, fontSize: '0.8125rem' }}>
        Failed and unattended courses not passed since.
        {readOnly ? '' : ' The draft must include the ones offered this term.'}
      </Typography>
      {courses.length === 0 ? (
        <EmptyState
          icon={TaskAltRounded}
          title="Nothing mandatory"
          description="No failed or unattended courses to include."
          sx={{ py: 1 }}
        />
      ) : (
        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
          {courses.map((entry) => {
            const included = selectedCourseIds.has(String(entry.course?._id));
            return (
              <Box
                component="li"
                key={String(entry.course?._id)}
                sx={{
                  py: 1,
                  display: 'grid',
                  gridTemplateColumns: 'minmax(0, 1fr) auto',
                  columnGap: 1.5,
                  alignItems: 'center',
                  '&:not(:last-of-type)': { borderBottom: '1px solid', borderColor: 'divider' },
                }}
              >
                <Box sx={{ minWidth: 0 }}>
                  <Typography
                    title={entry.course?.name}
                    sx={{
                      fontSize: '0.875rem',
                      fontWeight: 600,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {entry.course?.name}
                  </Typography>
                  <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                    <Typography component="span" variant="mono" sx={{ fontSize: 'inherit' }}>
                      {entry.course?.code}
                    </Typography>{' '}
                    · {labelFor(entry.status)} in {labelFor(entry.period)} {entry.academicYear} ·{' '}
                    {entry.course?.creditHours ?? '—'} CH
                  </Typography>
                </Box>
                {included ? (
                  <StatusChip status="APPROVED" label="Included" size="small" />
                ) : !entry.offered ? (
                  // Nothing to pick: no group of the course is published this term
                  <StatusChip status="NOT_STARTED" label="Not offered" size="small" />
                ) : (
                  <StatusChip
                    status="PENDING"
                    label={readOnly ? 'Not included' : 'Not in draft'}
                    size="small"
                  />
                )}
              </Box>
            );
          })}
        </Box>
      )}
    </Card>
  );
}
