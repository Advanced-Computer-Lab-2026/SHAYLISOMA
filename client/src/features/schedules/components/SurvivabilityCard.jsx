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
              Week {week.week}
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

/**
 * `result` is the API's survivability answer (null while it has never loaded).
 * `whose` names the student for staff ("Reem's term"); leave it out on the student's own page.
 */
export default function SurvivabilityCard({ result, loading = false, whose, sx }) {
  const [showAll, setShowAll] = useState(false);
  const [timelineOpen, setTimelineOpen] = useState(false);

  if (!result)
    return loading ? (
      <Panel aria-busy="true" aria-label="Survivability score" sx={sx}>
        <Skeleton width={180} />
        <Skeleton width="60%" />
      </Panel>
    ) : null;

  const band = BANDS[result.band] ?? BANDS.MANAGEABLE;
  const reasons = showAll ? result.reasons : result.reasons.slice(0, 3);
  const empty = result.counts.courses === 0;

  return (
    <Panel aria-label="Survivability score" sx={{ p: { xs: 1.75, sm: 2.25 }, ...sx }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
        <Typography variant="h6" component="h2">
          Survivability
        </Typography>
        {!empty &&
          (result.complete ? (
            <StatusChip status={band.tone} label={band.label} size="small" />
          ) : (
            <StatusChip status="NOT_STARTED" label="Not enough data" size="small" />
          ))}
        <Button
          size="small"
          variant="text"
          onClick={() => setTimelineOpen(true)}
          disabled={!result.weeks.length}
          sx={{ ml: 'auto' }}
        >
          View term timeline
        </Button>
      </Box>

      {empty ? (
        <Typography variant="body2" sx={{ mt: 1, color: 'text.secondary' }}>
          Add courses to see how the term&apos;s exams and deadlines line up.
        </Typography>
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
            {result.complete ? (
              <Typography
                component="p"
                sx={{ fontSize: 40, fontWeight: 600, lineHeight: 1, letterSpacing: '-0.03em' }}
              >
                {result.score}
                <Typography component="span" variant="body2" sx={{ color: 'text.secondary' }}>
                  {' '}
                  of 100
                </Typography>
              </Typography>
            ) : (
              <Typography variant="body2">
                No midterm or final on record for{' '}
                {result.missing.map((course) => course.code).join(', ')}. The score appears once
                their timelines are added.
              </Typography>
            )}
            <Typography variant="body2" sx={{ mt: 0.75, color: 'text.secondary' }}>
              {whose ? `${whose}’s term` : 'Your term'}: {result.counts.exams} exams in{' '}
              {result.counts.courses} {result.counts.courses === 1 ? 'course' : 'courses'}. A guide,
              not a rule.
            </Typography>
          </Box>

          <Box component="dl" sx={{ m: 0, display: 'grid', gap: 1 }}>
            {PARTS.map(([key, label]) => (
              <Box key={key}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}>
                  <Typography component="dt" variant="body2" sx={{ color: 'text.secondary' }}>
                    {label}
                  </Typography>
                  <Typography component="dd" variant="mono" sx={{ m: 0 }}>
                    {result.parts[key]}%
                  </Typography>
                </Box>
                <Progress value={result.parts[key] / 100} sx={{ height: 5, mt: 0.5 }} />
              </Box>
            ))}
          </Box>

          <Box>
            {result.reasons.length === 0 ? (
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                No exam clashes, no back-to-back exam days and no heavy weeks.
              </Typography>
            ) : (
              <>
                <Box component="ul" sx={{ m: 0, pl: 2.25, display: 'grid', gap: 0.5 }}>
                  {reasons.map((reason) => (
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
                {result.reasons.length > 3 && (
                  <Button
                    size="small"
                    variant="text"
                    onClick={() => setShowAll((value) => !value)}
                    sx={{ mt: 0.5 }}
                  >
                    {showAll ? 'Show fewer' : `Show all ${result.reasons.length} reasons`}
                  </Button>
                )}
              </>
            )}
          </Box>
        </Box>
      )}

      <Dialog
        open={timelineOpen}
        onClose={() => setTimelineOpen(false)}
        fullWidth
        maxWidth="md"
        aria-labelledby="term-timeline-title"
      >
        <DialogTitle id="term-timeline-title" sx={{ display: 'flex', alignItems: 'center' }}>
          Term timeline
          <IconButton onClick={() => setTimelineOpen(false)} aria-label="Close" sx={{ ml: 'auto' }}>
            <CloseRounded />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1 }}>
            Every quiz, deadline, midterm and final of these courses, week by week.
          </Typography>
          <TermTimeline weeks={result.weeks} />
        </DialogContent>
      </Dialog>
    </Panel>
  );
}
