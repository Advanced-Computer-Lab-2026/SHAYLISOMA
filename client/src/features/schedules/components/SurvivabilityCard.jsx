// REQ-31 / REQ-58 · Sprint 3: show the term workload and the assessments behind the score.
import CloseRounded from '@mui/icons-material/CloseRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import dayjs from 'dayjs';
import { useId, useState } from 'react';
import ErrorState from '../../../components/common/ErrorState';
import StatusChip from '../../../components/common/StatusChip';
import { Panel } from '../../../components/layout/surfaces';
import { labelFor } from '../../../constants/labels';
import { AnimatedNumber } from '../../../motion';

const BANDS = {
  COMFORTABLE: ['Comfortable', 'COMPLETED'],
  MANAGEABLE: ['Manageable', 'IN_PROGRESS'],
  TOUGH: ['Tough', 'PENDING'],
  VERY_TOUGH: ['Very tough', 'REJECTED'],
  NOT_POSSIBLE: ['Exam clash', 'REJECTED'],
};
const PARTS = [
  ['examDays', 'Exams on separate days'],
  ['rest', 'A day between exams'],
  ['weeks', 'Weekly load'],
];
const visuallyHidden = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
};
const READY_SUMMARY = 'No exam clashes, back-to-back exam days or hard weeks.';
const dateLabel = (date) => dayjs(date).format('D MMM YYYY');

function TermTimeline({ weeks }) {
  if (!weeks.length) {
    return <Typography variant="body2">No dated assessments are available yet.</Typography>;
  }
  return (
    <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0 }}>
      {weeks.map(({ week, startsOn, heavy, events }) => (
        <Box
          component="li"
          key={week}
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: '140px minmax(0, 1fr)' },
            gap: 1,
            py: 1.25,
            borderTop: '1px solid',
            borderColor: 'divider',
          }}
        >
          <Box>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {week < 1 ? 'Before teaching' : `Week ${week}`}
            </Typography>
            <Typography variant="mono" component="p" sx={{ color: 'text.secondary' }}>
              {dateLabel(startsOn)}
            </Typography>
            {heavy && <StatusChip status="PENDING" label="Heavy week" />}
          </Box>
          <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
            {events.map((event, index) => (
              <Box
                component="li"
                key={event.assessmentId ? `${event.courseId}-${event.assessmentId}` : index}
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: '112px minmax(0, 1fr)' },
                  columnGap: 1,
                  py: 0.5,
                }}
              >
                <Typography variant="mono" sx={{ color: 'text.secondary' }}>
                  {dateLabel(event.date)}
                </Typography>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                    <Box component="span" sx={{ fontWeight: 600 }}>
                      {event.code}
                    </Box>{' '}
                    {event.title}
                  </Typography>
                  <Typography variant="mono" component="p" sx={{ color: 'text.secondary' }}>
                    {labelFor(event.type)}
                    {event.startTime ? ` · ${event.startTime}–${event.endTime}` : ''}
                    {event.isTentative ? ' · Tentative' : ''}
                  </Typography>
                </Box>
              </Box>
            ))}
          </Box>
        </Box>
      ))}
    </Box>
  );
}

export default function SurvivabilityCard({
  result,
  loading = false,
  error,
  onRetry,
  compact = false,
}) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const titleId = useId();

  if (!result && error && !loading) {
    return (
      <Panel aria-label="Survivability score">
        <ErrorState
          title="Couldn’t load the survivability score"
          error={error}
          onRetry={onRetry}
          sx={{ py: 2 }}
        />
      </Panel>
    );
  }
  if (!result) {
    return loading ? (
      <Panel aria-busy="true" aria-label="Survivability score">
        <Skeleton width={180} />
        <Skeleton width="60%" />
      </Panel>
    ) : null;
  }

  const empty = result.counts.courses === 0;
  const [band, tone] = BANDS[result.band] ?? ['Score available', 'IN_PROGRESS'];
  const [topReason] = result.reasons;
  const canInspect = !empty && (result.complete || result.weeks.length > 0);
  const summary = empty
    ? compact
      ? 'Add courses to see the term’s exam and deadline workload.'
      : 'A score appears when the schedule includes courses.'
    : result.complete
      ? (topReason?.text ?? READY_SUMMARY)
      : `Missing a midterm or final for ${result.missing.map(({ code }) => code).join(', ')}.`;

  return (
    <Panel
      aria-label="Survivability score"
      aria-busy={loading}
      sx={{ p: { xs: 1.75, sm: 2.25 }, minWidth: 0 }}
    >
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
        <Typography variant="h6" component="h2">
          Survivability
        </Typography>
        {!empty && (
          <StatusChip
            status={result.complete ? tone : 'NOT_STARTED'}
            label={result.complete ? band : 'Score incomplete'}
            size="small"
          />
        )}
      </Box>
      {(loading || error) && (
        <Box
          role={error && !loading ? 'alert' : 'status'}
          sx={{ mt: 1, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}
        >
          <Typography
            variant="body2"
            sx={{ color: error && !loading ? 'error.main' : 'text.secondary' }}
          >
            {loading ? 'Updating score…' : 'This score may be out of date.'}
          </Typography>
          {error && !loading && onRetry && (
            <Button size="small" onClick={onRetry}>
              Try again
            </Button>
          )}
        </Box>
      )}

      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, mt: 1 }}>
        {!empty && result.complete && (
          <Typography
            component="p"
            sx={{ fontSize: compact ? 28 : 36, fontWeight: 600, m: 0, lineHeight: 1 }}
          >
            <Box component="span" sx={visuallyHidden}>
              {result.score} out of 100
            </Box>
            <Box component="span" aria-hidden="true">
              <AnimatedNumber value={result.score} />
              <Typography component="span" variant="body2" sx={{ color: 'text.secondary' }}>
                {' '}
                / 100
              </Typography>
            </Box>
          </Typography>
        )}
        {canInspect && (
          <Button
            size="small"
            variant="outlined"
            onClick={() => setDetailsOpen(true)}
            sx={{ ml: 'auto' }}
          >
            View score details
          </Button>
        )}
      </Box>
      <Typography
        variant="body2"
        sx={{
          mt: 1,
          overflowWrap: 'anywhere',
          color:
            topReason?.kind === 'SAME_TIME' && result.complete ? 'error.main' : 'text.secondary',
        }}
      >
        {summary}
      </Typography>
      {!result.complete && topReason && (
        <Typography variant="body2" sx={{ mt: 0.5, overflowWrap: 'anywhere' }}>
          Known issue · {topReason.text}
        </Typography>
      )}
      {result.hasTentative && (
        <Typography variant="body2" sx={{ mt: 0.5, color: 'text.secondary' }}>
          Includes tentative dates.
        </Typography>
      )}

      <Dialog
        open={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        fullWidth
        maxWidth="md"
        aria-labelledby={titleId}
      >
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Box component="span" id={titleId}>
            Survivability details
          </Box>
          <IconButton onClick={() => setDetailsOpen(false)} aria-label="Close" sx={{ ml: 'auto' }}>
            <CloseRounded />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers>
          {!empty && result.complete && (
            <Typography variant="body1" sx={{ mb: 1 }}>
              {result.score} out of 100 · {band}
            </Typography>
          )}
          <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1 }}>
            {result.counts.exams} {result.counts.exams === 1 ? 'exam' : 'exams'} across{' '}
            {result.counts.courses} {result.counts.courses === 1 ? 'course' : 'courses'}. The score
            guides planning.
            {result.hasTentative ? ' Tentative dates can change the score.' : ''}
          </Typography>
          {result.complete ? (
            <Box component="dl" sx={{ m: 0, mb: 2, display: 'grid', gap: 0.5 }}>
              {PARTS.map(([key, label]) => (
                <Box key={key} sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}>
                  <Typography component="dt" variant="body2">
                    {label}
                  </Typography>
                  <Typography component="dd" variant="mono" sx={{ m: 0 }}>
                    {result.parts[key]}%
                  </Typography>
                </Box>
              ))}
            </Box>
          ) : (
            <Typography variant="body2" sx={{ mb: 1 }}>
              {summary}
            </Typography>
          )}
          {result.reasons.length > 0 && (
            <Box component="ul" sx={{ pl: 2.25, overflowWrap: 'anywhere' }}>
              {result.reasons.map((reason) => (
                <Typography
                  key={reason.text}
                  component="li"
                  variant="body2"
                  sx={{ color: reason.kind === 'SAME_TIME' ? 'error.main' : 'text.primary' }}
                >
                  {reason.text}
                </Typography>
              ))}
            </Box>
          )}
          <Typography variant="h6" component="h3" sx={{ mt: 2, mb: 1 }}>
            Term timeline
          </Typography>
          <TermTimeline weeks={result.weeks} />
        </DialogContent>
      </Dialog>
    </Panel>
  );
}
