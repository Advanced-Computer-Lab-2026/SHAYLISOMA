// Sprint 3 · Survivability score. How hard this schedule's term will be, read from the course
// timelines: exam clashes, exams on one day, no rest between exams, heavy weeks. Shown to the
// Advisor while the draft is built and to the student on their schedule. It is guidance: it
// never blocks anything, and it always says why.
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
import { useState } from 'react';
import ErrorState from '../../../components/common/ErrorState';
import StatusChip from '../../../components/common/StatusChip';
import { Panel, Progress } from '../../../components/layout/surfaces';
import { labelFor } from '../../../constants/labels';

// The band in words, on the status tone that carries the same meaning everywhere (§7.4)
const BANDS = {
  COMFORTABLE: { label: 'Comfortable', tone: 'COMPLETED' },
  MANAGEABLE: { label: 'Manageable', tone: 'IN_PROGRESS' },
  TOUGH: { label: 'Tough', tone: 'PENDING' },
  VERY_TOUGH: { label: 'Very tough', tone: 'REJECTED' },
  NOT_POSSIBLE: { label: 'Not possible as is', tone: 'REJECTED' },
};
const PARTS = [
  ['examDays', 'Exams on separate days'],
  ['rest', 'A day between exams'],
  ['weeks', 'Weekly load'],
];
const shortDate = (date) => dayjs(date).format('ddd D MMM');

function TermTimeline({ weeks }) {
  if (!weeks.length)
    return (
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        No assessments on record for these courses yet.
      </Typography>
    );
  return (
    <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0 }}>
      {weeks.map((week) => (
        <Box
          component="li"
          key={week.week}
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: '132px minmax(0, 1fr)' },
            gap: { xs: 0.5, sm: 2 },
            py: 1.25,
            borderTop: '1px solid',
            borderColor: 'divider',
          }}
        >
          <Box>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {/* days before teaching starts are not "Week 0" (the term may begin earlier) */}
              {week.week < 1 ? 'Before teaching' : `Week ${week.week}`}
            </Typography>
            <Typography variant="mono" component="p" sx={{ color: 'text.secondary' }}>
              from {shortDate(week.startsOn)}
            </Typography>
            {week.heavy && <StatusChip status="PENDING" label="Heavy week" size="small" />}
          </Box>
          <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
            {week.events.map((event) => (
              <Box
                component="li"
                key={`${event.courseId}-${event.type}-${event.date}-${event.title}`}
                sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 1.5, py: 0.25 }}
              >
                <Typography variant="mono" sx={{ minWidth: 96, color: 'text.secondary' }}>
                  {shortDate(event.date)}
                </Typography>
                <Typography variant="body2" sx={{ flex: 1, minWidth: 160 }}>
                  <Box component="span" sx={{ fontWeight: 600 }}>
                    {event.code}
                  </Box>{' '}
                  {event.title}
                  {event.isTentative ? ' (tentative)' : ''}
                </Typography>
                <Typography variant="mono" sx={{ color: 'text.secondary' }}>
                  {labelFor(event.type)}
                  {event.startTime ? ` · ${event.startTime}–${event.endTime}` : ''}
                </Typography>
              </Box>
            ))}
          </Box>
        </Box>
      ))}
    </Box>
  );
}

// The three parts of the score, each with its bar
function Parts({ parts }) {
  return (
    <Box component="dl" sx={{ m: 0, display: 'grid', gap: 1 }}>
      {PARTS.map(([key, label]) => (
        <Box key={key}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}>
            <Typography component="dt" variant="body2" sx={{ color: 'text.secondary' }}>
              {label}
            </Typography>
            <Typography component="dd" variant="mono" sx={{ m: 0 }}>
              {parts[key]}%
            </Typography>
          </Box>
          <Progress value={parts[key] / 100} sx={{ height: 5, mt: 0.5 }} />
        </Box>
      ))}
    </Box>
  );
}

// Why the score is what it is. `limit` shows the first few with a "show all" switch.
function Reasons({ reasons, limit }) {
  const [showAll, setShowAll] = useState(false);
  if (!reasons.length)
    return (
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        No exam clashes, no back-to-back exam days and no hard weeks.
      </Typography>
    );
  const shown = limit && !showAll ? reasons.slice(0, limit) : reasons;
  return (
    <>
      <Box component="ul" sx={{ m: 0, pl: 2.25, display: 'grid', gap: 0.5 }}>
        {shown.map((reason) => (
          <Typography
            component="li"
            variant="body2"
            key={reason.text}
            sx={{
              color: reason.kind === 'SAME_TIME' ? 'error.main' : 'text.primary',
              fontWeight: reason.kind === 'SAME_TIME' ? 600 : 400,
            }}
          >
            {reason.text}
          </Typography>
        ))}
      </Box>
      {limit && reasons.length > limit && (
        <Button
          size="small"
          variant="text"
          onClick={() => setShowAll((value) => !value)}
          sx={{ mt: 0.5 }}
        >
          {showAll ? 'Show fewer' : `Show all ${reasons.length} reasons`}
        </Button>
      )}
    </>
  );
}

function Score({ result, size }) {
  if (!result.complete)
    return (
      <Typography variant="body2">
        No midterm or final on record for {result.missing.map((course) => course.code).join(', ')}.
        The score appears once their timelines are added.
      </Typography>
    );
  return (
    <Typography
      component="p"
      sx={{ fontSize: size, fontWeight: 600, lineHeight: 1, letterSpacing: '-0.03em' }}
    >
      {result.score}
      <Typography component="span" variant="body2" sx={{ color: 'text.secondary' }}>
        {' '}
        of 100
      </Typography>
    </Typography>
  );
}

/**
 * `result` is the API's survivability answer (null while it has never loaded).
 * `whose` names the student for staff ("Reem's term"); leave it out on the student's own page.
 * `compact` is the short form for the schedule builder's side column: the score, its band and
 * the main reason, with the breakdown and the term timeline one click away. It keeps the whole
 * builder on one screen.
 */
export default function SurvivabilityCard({
  result,
  loading = false,
  error = null,
  onRetry,
  whose,
  compact = false,
  sx,
}) {
  const [detailsOpen, setDetailsOpen] = useState(false);

  if (!result && error && !loading)
    return (
      <Panel aria-label="Survivability score" sx={sx}>
        <ErrorState
          title="We couldn't load the survivability score"
          error={error}
          onRetry={onRetry}
          sx={{ py: 2 }}
        />
      </Panel>
    );
  if (!result)
    return loading ? (
      <Panel aria-busy="true" aria-label="Survivability score" sx={sx}>
        <Skeleton width={180} />
        <Skeleton width="60%" />
      </Panel>
    ) : null;

  const band = BANDS[result.band] ?? BANDS.MANAGEABLE;
  const empty = result.counts.courses === 0;
  const chip = empty ? null : result.complete ? (
    <StatusChip status={band.tone} label={band.label} size="small" />
  ) : (
    <StatusChip status="NOT_STARTED" label="Not enough data" size="small" />
  );
  const summary = `${whose ? `${whose}’s term` : 'Your term'}: ${result.counts.exams} exams in ${result.counts.courses} ${result.counts.courses === 1 ? 'course' : 'courses'}. A guide, not a rule.`;
  const emptyText = 'Add courses to see how the term’s exams and deadlines line up.';
  const [topReason] = result.reasons;

  return (
    <Panel aria-label="Survivability score" sx={{ p: { xs: 1.75, sm: 2.25 }, ...sx }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
        <Typography variant="h6" component="h2">
          Survivability
        </Typography>
        {compact ? <Box sx={{ ml: 'auto' }}>{chip}</Box> : chip}
        {!compact && (
          <Button
            size="small"
            variant="text"
            onClick={() => setDetailsOpen(true)}
            disabled={!result.weeks.length}
            sx={{ ml: 'auto' }}
          >
            View term timeline
          </Button>
        )}
      </Box>

      {/* the last score stays, but never passes as current when its refresh failed */}
      {error && !loading && (
        <Box role="alert" sx={{ mt: 0.75, display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography variant="body2" sx={{ color: 'error.main' }}>
            This score may be out of date.
          </Typography>
          {onRetry && (
            <Button size="small" variant="text" onClick={onRetry}>
              Try again
            </Button>
          )}
        </Box>
      )}

      {empty ? (
        <Typography variant="body2" sx={{ mt: 1, color: 'text.secondary' }}>
          {emptyText}
        </Typography>
      ) : compact ? (
        <>
          <Box sx={{ mt: 1, display: 'flex', alignItems: 'flex-end', gap: 1 }}>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Score result={result} size={30} />
            </Box>
            <Button size="small" variant="outlined" onClick={() => setDetailsOpen(true)}>
              Details
            </Button>
          </Box>
          {/* the one reason that matters most; the rest are in Details */}
          <Typography
            variant="body2"
            title={topReason?.text}
            sx={{
              mt: 0.75,
              color: topReason?.kind === 'SAME_TIME' ? 'error.main' : 'text.secondary',
              display: '-webkit-box',
              WebkitBoxOrient: 'vertical',
              WebkitLineClamp: 2,
              overflow: 'hidden',
            }}
          >
            {topReason
              ? `${topReason.text}${result.reasons.length > 1 ? ` (+${result.reasons.length - 1} more)` : ''}`
              : 'No exam clashes, no back-to-back exam days and no hard weeks.'}
          </Typography>
        </>
      ) : (
        <Box
          sx={{
            mt: 1.5,
            display: 'grid',
            gap: { xs: 2, md: 3 },
            alignItems: 'start',
            gridTemplateColumns: { xs: '1fr', md: '200px minmax(0, 1fr) minmax(0, 1.4fr)' },
          }}
        >
          <Box>
            <Score result={result} size={40} />
            <Typography variant="body2" sx={{ mt: 0.75, color: 'text.secondary' }}>
              {summary}
            </Typography>
          </Box>
          <Parts parts={result.parts} />
          <Box>
            <Reasons reasons={result.reasons} limit={3} />
          </Box>
        </Box>
      )}

      <Dialog
        open={detailsOpen}
        onClose={() => setDetailsOpen(false)}
        fullWidth
        maxWidth="md"
        aria-labelledby="survivability-details-title"
      >
        <DialogTitle
          id="survivability-details-title"
          sx={{ display: 'flex', alignItems: 'center', gap: 1 }}
        >
          {compact ? 'Survivability' : 'Term timeline'}
          {compact && chip}
          <IconButton onClick={() => setDetailsOpen(false)} aria-label="Close" sx={{ ml: 'auto' }}>
            <CloseRounded />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          {/* the compact card keeps its breakdown here */}
          {compact && !empty && (
            <Box
              sx={{
                display: 'grid',
                gap: 3,
                alignItems: 'start',
                mb: 2.5,
                gridTemplateColumns: { xs: '1fr', md: '200px minmax(0, 1fr) minmax(0, 1.4fr)' },
              }}
            >
              <Box>
                <Score result={result} size={40} />
                <Typography variant="body2" sx={{ mt: 0.75, color: 'text.secondary' }}>
                  {summary}
                </Typography>
              </Box>
              <Parts parts={result.parts} />
              <Box>
                <Reasons reasons={result.reasons} />
              </Box>
            </Box>
          )}
          {compact && (
            <Typography variant="h6" component="h3" sx={{ mb: 0.5 }}>
              Term timeline
            </Typography>
          )}
          <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1 }}>
            Every quiz, deadline, midterm and final of these courses, week by week.
          </Typography>
          <TermTimeline weeks={result.weeks} />
        </DialogContent>
      </Dialog>
    </Panel>
  );
}
