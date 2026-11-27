import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router-dom';
import StatusChip from '../../../components/common/StatusChip';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { Panel } from '../../../components/layout/surfaces';
import { ADVISING_WORKFLOW_STATUSES, STUDENT_TYPES } from '../../../constants/enums';
import { monoFamily } from '../../../theme/tokens';
import ScheduleLegend from './ScheduleLegend';

const overline = { display: 'block', fontSize: 12, fontWeight: 500, color: 'text.secondary' };

/**
 * REQ-31: My schedule's summary in one glass panel. The status and term lead, then the week's
 * facts separated by hairlines (no card per number). For an Advising Student whose schedule is
 * Ready for Student Review (REQ-80), the review step sits underneath: reading the week below is
 * the review, and a change goes through the existing slot-change request (REQ-40). There is no
 * accept action: the advisor processes the schedule (REQ-81) unless a change is requested.
 *
 *   <ScheduleOverview status="READY_FOR_STUDENT_REVIEW" term="Winter 2026/2027"
 *                     facts={[{ label: 'Courses', value: 6 }]} studentType="ADVISING" own />
 */
export default function ScheduleOverview({
  status,
  term,
  facts = [],
  studentType,
  own = false,
  group,
  courseCount,
  sessionCount,
  daysOff,
}) {
  const inReview =
    own &&
    studentType === STUDENT_TYPES.ADVISING &&
    status === ADVISING_WORKFLOW_STATUSES.READY_FOR_STUDENT_REVIEW;
  const changePending =
    own &&
    studentType === STUDENT_TYPES.ADVISING &&
    status === ADVISING_WORKFLOW_STATUSES.CHANGE_REQUEST_PENDING;

  const Wrapper = own ? Box : Panel;
  return (
    <Wrapper
      component="section"
      aria-label="Schedule summary"
      sx={own ? { mb: 2, pb: 2, borderBottom: rowRule } : { p: { xs: 2, sm: '18px 22px' } }}
    >
      {own ? (
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1.5,
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
              <Typography component="h2" variant="h5" sx={{ fontWeight: 600 }}>
                {group ?? 'Weekly timetable'}
              </Typography>
              {status && <StatusChip status={status} />}
            </Box>
            <Typography variant="body1" sx={{ color: 'text.secondary', mt: 0.5 }}>
              <Box component="strong" sx={{ color: 'text.primary', fontWeight: 600 }}>
                {term}
              </Box>
              {' · '}
              {courseCount} {courseCount === 1 ? 'course' : 'courses'}
              {' · '}
              {sessionCount} {sessionCount === 1 ? 'session' : 'sessions'}/wk
              {' · Days off: '}
              <Box component="strong" sx={{ color: 'text.primary', fontWeight: 600 }}>
                {daysOff}
              </Box>
              {facts.map((fact) => (
                <Box component="span" key={fact.label}>
                  {' · '}
                  {fact.label}: {fact.value}
                </Box>
              ))}
            </Typography>
          </Box>
          <ScheduleLegend />
        </Box>
      ) : (
        <Box
          component="dl"
          sx={{
            m: 0,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'flex-start',
            columnGap: { xs: 2.5, sm: 3.5 },
            rowGap: 1.75,
          }}
        >
          {/* what the schedule is and where it stands */}
          <Box sx={{ minWidth: 0 }}>
            <Box component="dt" sx={overline}>
              Schedule status
            </Box>
            <Box component="dd" sx={{ m: 0, mt: 0.5 }}>
              {status ? <StatusChip status={status} /> : '—'}
            </Box>
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Box component="dt" sx={overline}>
              Academic term
            </Box>
            <Box component="dd" sx={{ m: 0, mt: 0.5, fontSize: 15, fontWeight: 600 }}>
              {term ?? '—'}
            </Box>
          </Box>
          {/* the week's facts, after a hairline: grouped by spacing, not by cards */}
          <Box
            aria-hidden
            sx={{ display: { xs: 'none', md: 'block' }, alignSelf: 'stretch', borderLeft: rowRule }}
          />
          {facts.map((fact) => (
            <Box key={fact.label} sx={{ minWidth: 0, maxWidth: fact.wide ? 360 : undefined }}>
              <Box component="dt" sx={overline}>
                {fact.label}
              </Box>
              <Box
                component="dd"
                sx={{
                  m: 0,
                  mt: 0.5,
                  fontSize: 15,
                  fontWeight: 600,
                  overflowWrap: 'anywhere',
                  ...(fact.mono && { fontFamily: monoFamily, fontSize: 14 }),
                }}
              >
                {fact.value}
              </Box>
            </Box>
          ))}
        </Box>
      )}

      {(inReview || changePending) && (
        <Box
          sx={{
            mt: 2,
            pt: 1.75,
            borderTop: rowRule,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1.5,
          }}
        >
          <Box sx={{ minWidth: 0, flex: '1 1 320px' }}>
            <Typography component="h2" sx={{ fontSize: 15, fontWeight: 600 }}>
              {inReview ? 'Review your schedule' : 'Your change request is with your advisor'}
            </Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.25 }}>
              {inReview
                ? 'Your advisor shared this schedule with you. Check the week below. If a class needs to move, request a change before your advisor processes it.'
                : 'Your advisor will decide on it before processing the schedule. You can follow it on the slot-change requests page.'}
            </Typography>
          </Box>
          {/* REQ-40: the existing slot-change request flow; the server allows it only in review */}
          <Button variant="outlined" component={RouterLink} to="/slot-change-requests">
            {inReview ? 'Request a change' : 'View my request'}
          </Button>
        </Box>
      )}
    </Wrapper>
  );
}
