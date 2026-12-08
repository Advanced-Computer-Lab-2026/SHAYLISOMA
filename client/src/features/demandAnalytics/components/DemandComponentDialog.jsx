import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Typography from '@mui/material/Typography';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { demandAnalyticsApi } from '../api';
import CapacityScenario from './CapacityScenario';
import { formatMetric } from '../demandMetrics';

const metrics = [
  ['capacity', 'Capacity'],
  ['assigned', 'Reserved'],
  ['available', 'Available'],
  ['unmet', 'Recorded unmet'],
  ['pressure', 'Demand pressure'],
  ['shortage', 'Seat shortage'],
];

export default function DemandComponentDialog({
  course,
  component,
  offering,
  cohort,
  suggestion,
  onClose,
}) {
  const { data, loading, error, reload } = useFetch(
    () => demandAnalyticsApi.component(offering, component, cohort),
    [offering, component, cohort.major, cohort.semester],
  );
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="demand-component-title">
      <DialogTitle id="demand-component-title">
        {course.code} · {labelFor(component)}
      </DialogTitle>
      <DialogContent dividers>
        {loading && <LoadingState variant="table" />}
        {error && <ErrorState error={error} onRetry={reload} />}
        {data && !loading && !error && (
          <>
            <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1.5 }}>
              {course.name} · {labelFor(data.term.season)} {data.term.academicYear}
            </Typography>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(3, 1fr)' },
                gap: 1.5,
              }}
            >
              {metrics.map(([key, label]) => (
                <Box key={key}>
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                    {label}
                  </Typography>
                  <Typography variant="h6">{formatMetric(data.metrics[key], key)}</Typography>
                </Box>
              ))}
            </Box>
            <Typography
              variant="caption"
              sx={{ display: 'block', mt: 1.5, color: 'text.secondary' }}
            >
              Demand comes from validated advising and template assignments blocked by full
              components. Slot changes and swaps measure redistribution. Reservations can include
              advising drafts.
            </Typography>
            <CapacityScenario
              offering={offering}
              component={component}
              cohort={cohort}
              groups={data.groups}
              suggestion={suggestion}
            />
            <Typography component="h3" variant="h6" sx={{ mt: 2 }}>
              Scheduled groups
            </Typography>
            {data.groups.map((group) => (
              <Box key={group._id} sx={{ borderTop: rowRule, py: 0.75 }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  Group {group.groupNumber} · {group.assignedCount ?? 0} / {group.capacity} reserved
                </Typography>
                {group.meetings.map(({ day, startTime, endTime, room }, index) => (
                  <Typography
                    key={index}
                    variant="caption"
                    sx={{ display: 'block', color: 'text.secondary' }}
                  >
                    {labelFor(day)} {startTime}–{endTime}
                    {room ? ` · ${room}` : ''}
                  </Typography>
                ))}
              </Box>
            ))}
            {!data.groups.length && (
              <Typography variant="body2">No groups are scheduled.</Typography>
            )}
          </>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}
