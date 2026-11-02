import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import Typography from '@mui/material/Typography';
import StatusChip from '../../../../components/common/StatusChip';
import { labelFor } from '../../../../constants/labels';

/**
 * REQ-61 + REQ-63 on the advising draft: the failed and unattended courses, and which of them the
 * advisor includes. Mandatory courses are selected before other courses and use the credit-hour
 * allowance first; a course with no published group this term can't be included.
 */
export default function MandatoryCoursesCard({
  courses = [],
  includedIds,
  onToggle,
  mandatoryHours = 0,
  allowance = null,
  readOnly = false,
}) {
  return (
    <Card>
      <CardContent>
        <Typography variant="h6">Mandatory courses</Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5, mb: 2 }}>
          Failed and unattended courses not passed since.
          {readOnly
            ? ''
            : ' Select them before any other course; they use the credit-hour allowance first.'}
        </Typography>
        {courses.length === 0 ? (
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            No failed or unattended courses to include. Other courses can be added right away.
          </Typography>
        ) : (
          <>
            <Box sx={{ display: 'grid', gap: 1.25 }}>
              {courses.map((entry) => {
                const courseId = String(entry.course?._id);
                const included = includedIds.has(courseId);
                return (
                  <Box
                    key={courseId}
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
                    {!entry.offered && !included ? (
                      <Alert severity="warning" sx={{ py: 0 }}>
                        No published group this term
                      </Alert>
                    ) : readOnly ? (
                      <StatusChip
                        status={included ? 'APPROVED' : 'PENDING'}
                        label={included ? 'Included' : 'Not in the schedule'}
                        size="small"
                      />
                    ) : (
                      <FormControlLabel
                        label="Include"
                        sx={{ mr: 0 }}
                        control={
                          <Checkbox
                            checked={included}
                            onChange={(event) => onToggle(courseId, event.target.checked)}
                            slotProps={{
                              input: { 'aria-label': `Include ${entry.course?.code}` },
                            }}
                          />
                        }
                      />
                    )}
                  </Box>
                );
              })}
            </Box>
            {allowance !== null && (
              <Typography variant="body2" sx={{ color: 'text.secondary', mt: 2 }}>
                Included mandatory courses use <strong>{mandatoryHours}</strong> of the {allowance}{' '}
                allowed credit hours.
              </Typography>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
