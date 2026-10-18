import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import StatusChip from '../../../../components/common/StatusChip';
import { labelFor } from '../../../../constants/labels';
import { monoFamily } from '../../../../theme/tokens';

/**
 * REQ-61 on the advising draft (REQ-58): the failed and unattended courses the schedule must
 * include, as a gold card. It leads with what is still missing (with why it is mandatory, or
 * that no group of it is published this term); the ones already in the draft follow, short.
 */
export default function MandatoryCoursesCard({
  courses = [],
  selectedCourseIds,
  readOnly = false,
}) {
  const missing = courses.filter((entry) => !selectedCourseIds.has(String(entry.course?._id)));
  const included = courses.filter((entry) => selectedCourseIds.has(String(entry.course?._id)));
  const done = missing.length === 0;
  return (
    <Box
      component="section"
      aria-label="Mandatory courses"
      sx={{
        borderRadius: '24px',
        px: 2.5,
        py: 2.25,
        bgcolor: done ? 'rgba(52,199,89,.12)' : 'ember.50',
        border: '1px solid',
        borderColor: done ? 'rgba(52,199,89,.35)' : 'rgba(255,194,14,.4)',
      }}
    >
      <Typography variant="h6" component="h2" sx={{ color: done ? 'success.main' : 'ember.700' }}>
        {courses.length === 0
          ? 'Nothing mandatory'
          : done
            ? 'All mandatory courses in'
            : 'Still missing'}
      </Typography>
      {courses.length === 0 ? (
        <Typography sx={{ fontSize: '0.8125rem', color: 'text.secondary', mt: 0.5 }}>
          No failed or unattended courses to include.
        </Typography>
      ) : (
        <Box component="ul" sx={{ listStyle: 'none', m: 0, mt: 0.75, p: 0 }}>
          {missing.map((entry) => (
            <Box component="li" key={String(entry.course?._id)} sx={{ py: 0.75 }}>
              <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
                <Typography
                  title={entry.course?.name}
                  sx={{
                    fontSize: '0.875rem',
                    fontWeight: 600,
                    minWidth: 0,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {entry.course?.name}
                </Typography>
                <Box
                  component="span"
                  sx={{
                    fontFamily: monoFamily,
                    fontSize: '0.75rem',
                    color: 'ember.700',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}
                >
                  {entry.course?.code}
                </Box>
                {!entry.offered && (
                  // Nothing to pick: no group of the course is published this term
                  <StatusChip
                    status="NOT_STARTED"
                    label="Not offered"
                    size="small"
                    sx={{ ml: 'auto' }}
                  />
                )}
              </Stack>
              <Typography sx={{ fontSize: '0.8125rem', color: 'ember.700' }}>
                {labelFor(entry.status)} {labelFor(entry.period)} {entry.academicYear} ·{' '}
                {entry.course?.creditHours ?? '—'} CH · {readOnly ? 'not included' : 'not in draft'}
              </Typography>
            </Box>
          ))}
          {included.length > 0 && (
            <Box
              component="li"
              sx={{
                pt: 0.75,
                mt: missing.length ? 0.5 : 0,
                borderTop: missing.length ? '1px solid rgba(122,83,0,.15)' : 0,
                fontSize: '0.8125rem',
                color: 'text.secondary',
              }}
            >
              Included:{' '}
              {included.map((entry, index) => (
                <Box component="span" key={String(entry.course?._id)}>
                  {index > 0 && ', '}
                  <Box component="span" sx={{ fontFamily: monoFamily }}>
                    {entry.course?.code}
                  </Box>
                </Box>
              ))}
            </Box>
          )}
        </Box>
      )}
    </Box>
  );
}
