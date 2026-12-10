import Box from '@mui/material/Box';
import CloseRounded from '@mui/icons-material/CloseRounded';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { demandAnalyticsApi } from '../api';
import { glass, radius, tones } from '../../../theme/tokens';
import CapacityScenario from './CapacityScenario';
import { formatMetric, metricBand } from '../demandMetrics';

const metrics = [
  ['capacity', 'Capacity'],
  ['assigned', 'Reserved'],
  ['available', 'Available'],
  ['unmet', 'Recorded unmet'],
  ['pressure', 'Demand pressure'],
  ['shortage', 'Seat shortage'],
];

function PreviewSnapshot({ data, component, isForecast, demandTone }) {
  const { assigned, capacity, available, unmet, pressure, shortage } = data.metrics;
  const overview = [
    ['Seats taken', `${assigned} / ${capacity}`, `${available} free`],
    [
      isForecast ? 'Students still to seat' : 'Previously blocked students',
      formatMetric(unmet),
      null,
      unmet > 0,
    ],
    ['Demand pressure', formatMetric(pressure, 'pressure'), null, Number.isFinite(pressure)],
    ['Seats short', formatMetric(shortage), null, shortage > 0],
  ];
  return (
    <Box
      sx={{
        p: 2.5,
        minWidth: 0,
        borderRight: { md: rowRule },
        borderBottom: { xs: rowRule, md: 0 },
      }}
    >
      <Box
        sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1, mt: 1.25 }}
      >
        {overview.map(([label, value, detail, alert]) => (
          <Box
            key={label}
            sx={{ ...glass.tile, borderRadius: `${radius.control}px`, px: 1.25, py: 1 }}
          >
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              {label}
            </Typography>
            <Typography variant="h5" sx={{ color: alert ? demandTone.fg : 'text.primary' }}>
              {value}
            </Typography>
            {detail && (
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                {detail}
              </Typography>
            )}
          </Box>
        ))}
      </Box>
      <Typography component="h3" variant="overline" sx={{ mt: 1.5 }}>
        Scheduled groups ({data.groups.length})
      </Typography>
      {data.groups.map((group) => (
        <Box
          key={group._id}
          sx={{ ...glass.tile, borderRadius: `${radius.control}px`, p: 1.25, mt: 0.75 }}
        >
          <Box
            sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 0.5 }}
          >
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {labelFor(component)} {group.groupNumber}
            </Typography>
            <Typography variant="caption">
              {group.assignedCount ?? 0}/{group.capacity} reserved
            </Typography>
          </Box>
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
      <Typography variant="caption" sx={{ display: 'block', mt: 1.25, color: 'text.secondary' }}>
        {isForecast
          ? 'Students still to seat are counted from accepted plans, excluding those with a reservation.'
          : 'Reservations can include advising drafts. Earlier assignment attempts failed when all groups for this component were full.'}
      </Typography>
      {!isForecast && unmet > 0 && available > 0 && (
        <Typography variant="caption" sx={{ display: 'block', mt: 0.5, color: 'text.secondary' }}>
          Check whether these students can now take the open seats.
        </Typography>
      )}
    </Box>
  );
}

export default function DemandComponentDialog({
  course,
  component,
  offering,
  cohort,
  suggestion,
  onClose,
}) {
  const isForecast = suggestion?.kind === 'forecast';
  const demand = isForecast ? 'forecast' : undefined;
  const { data, loading, error, reload } = useFetch(
    () => demandAnalyticsApi.component(offering, component, { ...cohort, demand }),
    [offering, component, cohort.major, cohort.semester, demand],
  );
  if (suggestion) {
    const demandTone = tones[metricBand(data?.metrics, 'pressure').tone];
    return (
      <Dialog open onClose={onClose} fullWidth maxWidth="md" aria-labelledby="demand-preview-title">
        <DialogTitle
          component="div"
          sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}
        >
          <Box>
            <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
              <Typography id="demand-preview-title" component="h2" variant="h5">
                {course.name} · {labelFor(component)}
              </Typography>
              {!isForecast && data?.metrics.unmet > 0 && (
                <Chip
                  size="small"
                  label={`${data.metrics.unmet} ${data.metrics.unmet === 1 ? 'student' : 'students'} previously blocked`}
                  sx={{ bgcolor: demandTone.bg, color: demandTone.fg }}
                />
              )}
            </Box>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {course.code}
              {data && ` · ${labelFor(data.term.season)} ${data.term.academicYear}`}
            </Typography>
          </Box>
          <IconButton
            aria-label="Close capacity preview"
            onClick={onClose}
            sx={{ alignSelf: 'flex-start' }}
          >
            <CloseRounded fontSize="small" />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers sx={{ p: data && !loading && !error ? 0 : 2.5 }}>
          {loading && <LoadingState variant="table" />}
          {error && <ErrorState error={error} onRetry={reload} />}
          {data && !loading && !error && (
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 36fr) minmax(0, 64fr)' },
              }}
            >
              <PreviewSnapshot
                data={data}
                component={component}
                isForecast={isForecast}
                demandTone={demandTone}
              />
              <Box sx={{ minWidth: 0, p: 2.5 }}>
                <CapacityScenario
                  offering={offering}
                  component={component}
                  cohort={cohort}
                  groups={data.groups}
                  pressure={data.metrics.pressure}
                  suggestion={suggestion}
                />
              </Box>
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ justifyContent: 'space-between', px: 2.5 }}>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            Confirm room and instructor availability before changing group capacity.
          </Typography>
          <Button onClick={onClose}>Close</Button>
        </DialogActions>
      </Dialog>
    );
  }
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
              pressure={data.metrics.pressure}
              suggestion={suggestion}
            />
            <Typography component="h3" variant="h6" sx={{ mt: 2 }}>
              Scheduled groups
            </Typography>
            {data.groups.map((group) => (
              <Box key={group._id} sx={{ borderTop: rowRule, py: 0.75 }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {labelFor(component)} {group.groupNumber} · {group.assignedCount ?? 0} /{' '}
                  {group.capacity} reserved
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
