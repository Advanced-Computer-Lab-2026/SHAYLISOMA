import { Box, Stack, Typography } from '@mui/material';
import { Panel, PanelTitle } from '../../../components/layout/surfaces';
import { activityBuckets, formatNumber, outcomeSlices } from './insightsPresentation';
import MetricInfo from './MetricInfo';
import { whiteSurface } from './workforceUi';

const tones = {
  COMPLETED: 'success.main',
  ACTIVE: 'info.main',
  EXPIRED: 'warning.main',
  REVOKED: 'grey.600',
  WITHDRAWN: 'grey.400',
  UNKNOWN: 'grey.300',
};
function LegendMark({ color }) {
  return (
    <Box
      aria-hidden
      sx={{
        display: 'inline-block',
        flexShrink: 0,
        width: 10,
        height: 10,
        borderRadius: 1,
        bgcolor: color,
      }}
    />
  );
}

export function DelegationOutcomes({ outcomes }) {
  const { total, slices } = outcomeSlices(outcomes);
  return (
    <Panel sx={whiteSurface}>
      <PanelTitle action={<MetricInfo label="Delegation outcomes" />}>
        Delegation outcomes
      </PanelTitle>
      {!total ? (
        <Typography variant="body2">No approvals match this reporting period.</Typography>
      ) : (
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={3} sx={{ alignItems: 'center' }}>
          <Box
            component="svg"
            viewBox="0 0 160 160"
            role="img"
            aria-label="Approval outcomes; counts and shares are listed alongside"
            sx={{ flexShrink: 0, width: 160, height: 160 }}
          >
            {slices
              .filter((slice) => slice.count)
              .map((slice) => (
                <Box
                  component="circle"
                  key={slice.key}
                  cx={80}
                  cy={80}
                  r={64}
                  fill="none"
                  strokeWidth={16}
                  pathLength={100}
                  strokeDasharray={slice.percent + ' ' + (100 - slice.percent)}
                  strokeDashoffset={-slice.offset}
                  transform="rotate(-90 80 80)"
                  sx={{ stroke: tones[slice.key] }}
                />
              ))}
            <Box
              component="text"
              x={80}
              y={80}
              textAnchor="middle"
              sx={{ fill: 'text.primary', fontSize: 28, fontWeight: 600 }}
            >
              {total}
            </Box>
            <Box
              component="text"
              x={80}
              y={100}
              textAnchor="middle"
              sx={{ fill: 'text.secondary', fontSize: 12 }}
            >
              Approvals
            </Box>
          </Box>
          <Stack
            component="ul"
            spacing={0.5}
            sx={{ listStyle: 'none', p: 0, m: 0, width: '100%', maxWidth: 340 }}
          >
            {slices.map((slice) => (
              <Stack
                key={slice.key}
                component="li"
                direction="row"
                spacing={1}
                sx={{ alignItems: 'center' }}
              >
                <LegendMark color={tones[slice.key]} />
                <Typography variant="body2" sx={{ flex: 1 }}>
                  {slice.label}
                </Typography>
                <Typography variant="body2">
                  {slice.count} / {formatNumber(slice.percent, '%')}
                </Typography>
              </Stack>
            ))}
            {outcomes.UNKNOWN > 0 && (
              <Typography component="li" variant="caption">
                Older records lack a confirmed status at the end of the period.
              </Typography>
            )}
          </Stack>
        </Stack>
      )}
    </Panel>
  );
}

export function WorkforceActivity({ trends, period }) {
  const { weekly, rows } = activityBuckets(trends, period);
  const peak = Math.max(1, ...rows.flatMap((row) => [row.approved, row.completed]));
  const step = Math.ceil(peak / 4);
  const max = step * Math.ceil(peak / step);
  const ticks = Array.from({ length: max / step + 1 }, (_, index) => max - index * step);
  const dateLabel = new Intl.DateTimeFormat('en-EG', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
  return (
    <Panel sx={{ ...whiteSurface, minWidth: 0 }}>
      <PanelTitle action={<MetricInfo label="Workforce activity trends" />}>
        Workforce activity trends
      </PanelTitle>
      {!rows.length ? (
        <Typography variant="body2">
          No approvals or completions match these dates and filters.
        </Typography>
      ) : (
        <>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {weekly ? 'Weekly activity, weeks starting Monday' : 'Daily activity, Cairo dates'}.
            Only periods with recorded activity are shown.
          </Typography>
          <Stack direction="row" spacing={2} sx={{ mt: 1, mb: 1.5, flexWrap: 'wrap' }}>
            <Typography variant="caption">
              <LegendMark color="info.main" /> Approved
            </Typography>
            <Typography variant="caption">
              <LegendMark color="success.main" /> Completed
            </Typography>
          </Stack>
          <Box
            sx={{ overflowX: 'auto' }}
            role="region"
            aria-label="Activity chart by date"
            tabIndex={0}
          >
            <Box sx={{ minWidth: Math.max(208, rows.length * 64 + 30), pl: 4, pt: 2 }}>
              <Box sx={{ position: 'relative', height: 125 }}>
                {ticks.map((tick) => (
                  <Box
                    key={tick}
                    aria-hidden
                    sx={{
                      position: 'absolute',
                      insetInline: 0,
                      bottom: (tick * 100) / max + '%',
                      borderTop: 1,
                      borderColor: 'divider',
                    }}
                  >
                    <Typography
                      variant="caption"
                      sx={{ position: 'absolute', right: '100%', pr: 0.75, top: -9 }}
                    >
                      {tick}
                    </Typography>
                  </Box>
                ))}
                <Box
                  component="ul"
                  sx={{ display: 'flex', height: '100%', listStyle: 'none', m: 0, p: 0 }}
                >
                  {rows.map(({ day, approved, completed }) => (
                    <Box
                      component="li"
                      key={day}
                      aria-label={day + ': ' + approved + ' approved, ' + completed + ' completed'}
                      sx={{
                        position: 'relative',
                        flex: '1 1 0',
                        minWidth: 0,
                        display: 'flex',
                        alignItems: 'end',
                        justifyContent: 'center',
                        gap: 0.5,
                      }}
                    >
                      {[
                        [approved, 'info.main'],
                        [completed, 'success.main'],
                      ].map(([count, color]) => (
                        <Box
                          key={color}
                          aria-hidden
                          sx={{
                            position: 'relative',
                            bgcolor: color,
                            width: '32%',
                            maxWidth: 32,
                            height: (count * 100) / max + '%',
                            borderRadius: '3px 3px 0 0',
                          }}
                        >
                          {count > 0 && (
                            <Typography
                              variant="caption"
                              sx={{
                                position: 'absolute',
                                bottom: '100%',
                                width: '100%',
                                textAlign: 'center',
                              }}
                            >
                              {count}
                            </Typography>
                          )}
                        </Box>
                      ))}
                      <Typography
                        variant="caption"
                        sx={{ position: 'absolute', top: '100%', pt: 0.5, whiteSpace: 'nowrap' }}
                      >
                        {dateLabel.format(new Date(day + 'T00:00:00Z'))}
                      </Typography>
                    </Box>
                  ))}
                </Box>
              </Box>
              <Box sx={{ height: 27 }} />
            </Box>
          </Box>
        </>
      )}
    </Panel>
  );
}
