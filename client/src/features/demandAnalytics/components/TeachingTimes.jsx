import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import { Panel, PillTabs } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { radius, tones } from '../../../theme/tokens';
import { demandAnalyticsApi } from '../api';
import {
  bands,
  formatMetric,
  matchesCourse,
  metricBand,
  peakGroupOccupancy,
} from '../demandMetrics';

const modes = [
  { value: 'utilization', label: 'Scheduled utilization' },
  { value: 'preferences', label: 'Student preferences' },
];
const slotLabels = ['1st slot', '2nd slot', '3rd slot', '4th slot', '5th slot'];
const timeLabel = ({ startTime, endTime }) => `${startTime}–${endTime}`;

function filterWindow(cell, query) {
  if (!query) return cell;
  const groups = cell.groups.filter(({ course }) => matchesCourse(course, query));
  const assigned = groups.reduce((sum, group) => sum + (group.assignedCount ?? 0), 0);
  const capacity = groups.reduce((sum, group) => sum + group.capacity, 0);
  return {
    ...cell,
    groups,
    assigned,
    capacity,
    occupancy: capacity ? (assigned / capacity) * 100 : null,
  };
}

export default function TeachingTimes({ filters, query }) {
  const [mode, setMode] = useState('utilization');
  const [selected, setSelected] = useState(null);
  const { data, error, loading, reload } = useFetch(
    () => demandAnalyticsApi.teachingTimes(filters),
    [filters],
  );
  if (loading) return <LoadingState variant="table" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return null;
  const { days, windows, utilization, preferences } = data;
  const showPreferences = mode === 'preferences';
  const maxPreference = Math.max(0, ...preferences.cells.flat());
  return (
    <Panel sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          gap: 1,
          alignItems: 'center',
        }}
      >
        <Typography component="h2" variant="h5">
          Teaching times
        </Typography>
        <PillTabs label="Teaching-time measure" items={modes} value={mode} onChange={setMode} />
      </Box>
      <Typography variant="body2" sx={{ color: 'text.secondary', my: 1 }}>
        {showPreferences
          ? `${preferences.respondents} respondents · Darker cells show more students`
          : 'Overall occupancy first · Peak group occupancy sets the color · Cairo time'}
      </Typography>
      {!showPreferences && (
        <Box
          aria-label="Utilization legend"
          sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mb: 1 }}
        >
          {bands.map(({ label, tone }) => (
            <Typography
              key={label}
              variant="caption"
              sx={{
                px: 1,
                bgcolor: tones[tone].bg,
                color: tones[tone].fg,
                borderRadius: `${radius.pill}px`,
              }}
            >
              {label}
            </Typography>
          ))}
        </Box>
      )}
      {!showPreferences ? (
        <TableContainer sx={{ flex: '1 1 0', minHeight: 0, containerType: 'size' }}>
          <Table
            size="small"
            aria-label="Weekly teaching-time seat utilization"
            sx={{
              minWidth: 600,
              tableLayout: 'fixed',
              '& th, & td': { borderBottom: 0, py: 0.25 },
            }}
          >
            <TableHead>
              <TableRow>
                <TableCell sx={{ width: 108 }} />
                {windows.map((window, i) => (
                  <TableCell key={window.index} scope="col" align="center" sx={{ p: 0.5 }}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {slotLabels[i]}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                      {timeLabel(window)}
                    </Typography>
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {days.map((day, index) => (
                <TableRow key={day}>
                  <TableCell component="th" scope="row" sx={{ px: 1, fontWeight: 600 }}>
                    {labelFor(day)}
                  </TableCell>
                  {windows.map((window, windowIndex) => {
                    const cell = filterWindow(utilization[windowIndex][index], query);
                    const peak = peakGroupOccupancy(cell.groups);
                    const tone = tones[metricBand({ occupancy: peak }, 'occupancy').tone];
                    const value = formatMetric(cell.occupancy, 'occupancy');
                    const sx = {
                      height: 'clamp(32px, calc((100cqh - 56px) / 6 - 6px), 88px)',
                      width: '100%',
                      borderRadius: `${radius.control}px`,
                      display: 'flex',
                      justifyContent: 'center',
                      alignItems: 'center',
                      gap: 0.5,
                      bgcolor: tone.bg,
                      color: tone.fg,
                      fontWeight: 600,
                    };
                    return (
                      <TableCell key={window.index} align="center" sx={{ p: 0.375 }}>
                        {cell.groups.length ? (
                          <ButtonBase
                            aria-label={`${labelFor(day)} ${timeLabel(window)}, overall occupancy ${value}, peak group occupancy ${formatMetric(peak, 'occupancy')}`}
                            sx={{
                              ...sx,
                              '&.Mui-focusVisible': { outline: '2px solid', outlineOffset: -2 },
                            }}
                            onClick={() => setSelected({ window, cell })}
                          >
                            <span>{value}</span>
                            <Typography component="span" variant="caption">
                              · {formatMetric(peak, 'occupancy')} peak
                            </Typography>
                          </ButtonBase>
                        ) : (
                          <Box aria-label="Nothing scheduled" sx={sx}>
                            —
                          </Box>
                        )}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      ) : !preferences.respondents ? (
        <EmptyState title="No preferences match this term and cohort" />
      ) : (
        <TableContainer sx={{ flex: '1 1 0', minHeight: 0, containerType: 'size' }}>
          <Table
            size="small"
            aria-label="Student time preferences"
            sx={{ minWidth: 570, '& th, & td': { py: 0.25 } }}
          >
            <TableHead>
              <TableRow>
                <TableCell>Day</TableCell>
                {windows.map((window, i) => (
                  <TableCell key={window.index} scope="col" align="center">
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {slotLabels[i]}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                      {timeLabel(window)}
                    </Typography>
                  </TableCell>
                ))}
                <TableCell
                  scope="col"
                  align="right"
                  title="Includes students who specified a day only"
                >
                  Day total
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {days.map((day, index) => (
                <TableRow key={day}>
                  <TableCell component="th" scope="row" sx={{ whiteSpace: 'nowrap' }}>
                    {labelFor(day)}
                  </TableCell>
                  {windows.map((window, windowIndex) => {
                    const count = preferences.cells[windowIndex][index];
                    const style = {
                      height: 'clamp(30px, calc((100cqh - 86px) / 6 - 5px), 88px)',
                      width: '100%',
                      px: 0.5,
                      borderRadius: `${radius.control}px`,
                      display: 'grid',
                      placeItems: 'center',
                    };
                    return (
                      <TableCell key={window.index} align="center" sx={{ px: 0.5 }}>
                        <Box
                          sx={{
                            ...style,
                            color: count ? tones.blue.fg : 'text.secondary',
                            bgcolor: count
                              ? `color-mix(in srgb, ${tones.blue.solid} ${12 + (35 * count) / maxPreference}%, transparent)`
                              : 'action.hover',
                          }}
                        >
                          {count}
                        </Box>
                      </TableCell>
                    );
                  })}
                  <TableCell align="right">{preferences.dayTotals[index]}</TableCell>
                </TableRow>
              ))}
              <TableRow>
                <TableCell
                  component="th"
                  scope="row"
                  title="Includes students who specified a time only"
                >
                  Time total
                </TableCell>
                {windows.map((window, i) => (
                  <TableCell key={window.index} align="center">
                    {preferences.timeTotals[i]}
                  </TableCell>
                ))}
                <TableCell />
              </TableRow>
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {selected && (
        <Dialog
          open
          onClose={() => setSelected(null)}
          fullWidth
          maxWidth="sm"
          aria-labelledby="teaching-window-title"
        >
          <DialogTitle id="teaching-window-title">
            {labelFor(selected.cell.day)} · {timeLabel(selected.window)}
          </DialogTitle>
          <DialogContent dividers>
            <Typography sx={{ mb: 1 }}>
              {selected.cell.assigned} reserved / {selected.cell.capacity} scheduled seats ·{' '}
              {formatMetric(selected.cell.occupancy, 'occupancy')} overall ·{' '}
              {formatMetric(peakGroupOccupancy(selected.cell.groups), 'occupancy')} peak
            </Typography>
            {selected.cell.groups.map((group) => (
              <Box key={group._id} sx={{ borderTop: rowRule, py: 1 }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {group.course.code} · {group.course.name}
                </Typography>
                <Typography variant="body2">
                  {labelFor(group.type)} {group.groupNumber} · {group.assignedCount ?? 0} /{' '}
                  {group.capacity} reserved
                </Typography>
                {group.meetings
                  .filter(
                    ({ day, startTime, endTime }) =>
                      day === selected.cell.day &&
                      startTime < selected.window.endTime &&
                      selected.window.startTime < endTime,
                  )
                  .map((meeting, index) => (
                    <Typography
                      variant="caption"
                      key={index}
                      sx={{ display: 'block', color: 'text.secondary' }}
                    >
                      {timeLabel(meeting)}
                      {meeting.room ? ` · ${meeting.room}` : ''}
                    </Typography>
                  ))}
              </Box>
            ))}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setSelected(null)}>Close</Button>
          </DialogActions>
        </Dialog>
      )}
    </Panel>
  );
}
