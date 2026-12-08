import { useState } from 'react';
import CloseRounded from '@mui/icons-material/CloseRounded';
import GroupOutlined from '@mui/icons-material/GroupOutlined';
import TuneRounded from '@mui/icons-material/TuneRounded';
import { alpha } from '@mui/material/styles';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Pagination from '@mui/material/Pagination';
import Popover from '@mui/material/Popover';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import { glassBead } from '../../../components/layout/shellGlass';
import { Panel, PillTabs } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { radius, tones } from '../../../theme/tokens';
import { formatUnmetDemand } from '../../courseDemand/formatUnmetDemand';
import { getDemandHeatmapMetadata } from '../api';
import { DEFAULT_GROUP_THRESHOLDS, groupUtilization } from '../groupUtilization';
import GroupRecommendations from './GroupRecommendations';
import GroupThresholdControls from './GroupThresholdControls';
import {
  aggregateTimeSlots,
  buildFilterOptions,
  buildHeatmapOfferings,
  DAY_ORDER,
  EMPTY_FILTERS,
  filterHeatmapOfferings,
  formatOccupancy,
  HEAT_LEVELS,
  meetingLabel,
  occupancyLevel,
  termLabel,
} from '../heatmapData';

const views = [
  { value: 'course', label: 'Course' },
  { value: 'group', label: 'Study group' },
  { value: 'time', label: 'Time slot' },
];
const filtersConfig = [
  { key: 'semester', label: 'Semester' },
  { key: 'faculty', label: 'Faculty' },
  { key: 'course', label: 'Course' },
  { key: 'time', label: 'Time slot' },
];
const pageSize = 30;
const count = new Intl.NumberFormat();
const counts = (row) => `${count.format(row.assignedCount)} / ${count.format(row.capacity)}`;
const courseCode = (offering) => offering.course?.code ?? 'Course unavailable';
const groupName = (group) => `${labelFor(group.type)} ${group.groupNumber}`;
const entryOccupancy = ({ offering, group }) => (group ?? offering).occupancyPercentage ?? -1;

function HeatCell({ row, label, onInspect, children, compact = false, groupStatus }) {
  const level = groupStatus
    ? {
        Underutilized: 'low',
        Oversubscribed: 'high',
        'Within thresholds': 'medium',
        Unavailable: 'unavailable',
      }[groupStatus]
    : occupancyLevel(row.occupancyPercentage);
  const tone = tones[HEAT_LEVELS[level].tone];
  return (
    <ButtonBase
      aria-label={`${label}, occupancy ${formatOccupancy(row.occupancyPercentage)}${groupStatus ? `, ${groupStatus}` : ''}`}
      onClick={onInspect}
      sx={{
        width: '100%',
        height: '100%',
        minWidth: compact ? 76 : 0,
        textAlign: 'left',
        display: 'flex',
        flexDirection: 'column',
        alignItems: compact ? 'center' : 'stretch',
        justifyContent: compact ? 'center' : 'flex-start',
        gap: compact ? 0 : 0.25,
        p: compact ? 0.75 : 1,
        color: tone.fg,
        bgcolor: compact ? tone.bg : alpha(tone.solid, 0.23),
        borderRadius: `${radius.control}px`,
        '&:hover': { outline: '1px solid currentColor' },
        '&.Mui-focusVisible': { outline: '2px solid currentColor', outlineOffset: 2 },
      }}
    >
      {children}
      <Typography
        component="span"
        variant="body2"
        sx={{
          fontWeight: 600,
          fontSize: compact ? undefined : '1.375rem',
          lineHeight: compact ? undefined : 1.1,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {formatOccupancy(row.occupancyPercentage)}
      </Typography>
      {!compact && (
        <Typography component="span" variant="caption" sx={{ fontVariantNumeric: 'tabular-nums' }}>
          {counts(row)}
        </Typography>
      )}
    </ButtonBase>
  );
}

function HeatmapFilters({ options, filters, onChange, onClear }) {
  const [anchor, setAnchor] = useState(null);
  const headingId = 'heatmap-filters-heading';
  const panelId = 'heatmap-filters';
  const open = Boolean(anchor);
  const hasFilters = Object.values(filters).some(Boolean);

  return (
    <>
      <IconButton
        aria-label="Heatmap filters"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={(event) => setAnchor(event.currentTarget)}
        sx={{
          ...glassBead,
          width: 40,
          height: 40,
          borderRadius: '50%',
          color: hasFilters ? 'accent.700' : 'text.secondary',
        }}
      >
        <TuneRounded fontSize="small" />
      </IconButton>
      <Popover
        open={open}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{
          paper: {
            id: panelId,
            role: 'dialog',
            'aria-labelledby': headingId,
            sx: { width: 352, maxWidth: 'calc(100vw - 32px)', mt: 1, p: 2 },
          },
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
          <Typography id={headingId} component="h2" variant="h6">
            Filters
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Button size="small" disabled={!hasFilters} onClick={onClear}>
              Clear filters
            </Button>
            <IconButton size="small" aria-label="Close filters" onClick={() => setAnchor(null)}>
              <CloseRounded fontSize="small" />
            </IconButton>
          </Box>
        </Box>
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1.5 }}>
          {filtersConfig.map(({ key, label }) => (
            <TextField
              key={key}
              select
              size="small"
              label={label}
              value={filters[key]}
              onChange={(event) => onChange(key, event.target.value)}
              slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
              sx={key === 'course' || key === 'time' ? { gridColumn: '1 / -1' } : undefined}
            >
              <MenuItem value="">All</MenuItem>
              {options[key].map(({ value, label: text }) => (
                <MenuItem key={value} value={value}>
                  {text}
                </MenuItem>
              ))}
            </TextField>
          ))}
        </Box>
      </Popover>
    </>
  );
}

function TimeHeatmap({ terms, onInspect }) {
  return terms.map(({ term, cells, ranges }) => (
    <Box component="section" key={term._id} sx={{ minWidth: 0 }}>
      <Typography variant="h6" sx={{ mb: 0.5 }}>
        {termLabel(term)}
      </Typography>
      <TableContainer>
        <Table
          size="small"
          aria-label={`Time-slot occupancy for ${termLabel(term)}`}
          sx={{
            '& .MuiTableCell-root': { p: 0.5, borderBottom: 0 },
            '& thead': { borderBottom: rowRule },
          }}
        >
          <TableHead>
            <TableRow>
              <TableCell>Time (Cairo)</TableCell>
              {DAY_ORDER.map((day) => (
                <TableCell key={day} align="center">
                  {labelFor(day)}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {ranges.map((range) => (
              <TableRow key={range}>
                <TableCell component="th" scope="row" sx={{ whiteSpace: 'nowrap' }}>
                  {range}
                </TableCell>
                {DAY_ORDER.map((day) => {
                  const cell = cells.get(`${day}|${range.replace('–', '|')}`);
                  return (
                    <TableCell key={day} align="center">
                      {cell ? (
                        <HeatCell
                          row={cell}
                          compact
                          label={`${labelFor(day)} ${range} · ${termLabel(term)}`}
                          onInspect={() => onInspect({ kind: 'time', cell })}
                        />
                      ) : (
                        <Typography
                          component="span"
                          variant="body2"
                          sx={{ color: 'text.secondary' }}
                        >
                          —
                        </Typography>
                      )}
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  ));
}

function GroupDetail({ group, rooms }) {
  return (
    <Box sx={{ py: 0.75 }}>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {groupName(group)}
      </Typography>
      <Typography variant="body2">
        {counts(group)} seats · {formatOccupancy(group.occupancyPercentage)}
      </Typography>
      {rooms ? (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {[...rooms].join(', ') || 'Room unavailable'}
        </Typography>
      ) : (
        <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
          {group.meetings.map((meeting, index) => (
            <Typography component="li" variant="body2" key={index}>
              {meetingLabel(meeting)}
              {meeting.room ? ` · ${meeting.room}` : ''}
            </Typography>
          ))}
          {!group.meetings.length && (
            <Typography component="li" variant="body2">
              Meeting details unavailable
            </Typography>
          )}
        </Box>
      )}
    </Box>
  );
}

function HeatmapDetails({ selected, onClose, demandLoading, fullOffering, thresholds }) {
  if (!selected) return null;
  const { offering, group, cell, kind } = selected;
  const isTime = kind === 'time';
  const title = isTime ? `${labelFor(cell.day)} ${cell.range}` : courseCode(offering);
  const row = cell ?? group ?? offering;

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="heatmap-details-title">
      <DialogTitle id="heatmap-details-title">{title}</DialogTitle>
      <DialogContent dividers>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {termLabel(isTime ? cell.term : offering.term)}
          {!isTime && offering.course?.name ? ` · ${offering.course.name}` : ''}
        </Typography>
        {kind !== 'group' && (
          <Typography variant="body1" sx={{ mt: 0.75 }}>
            {counts(row)} seats · {formatOccupancy(row.occupancyPercentage)} occupancy
          </Typography>
        )}
        {kind === 'course' && (
          <>
            <Typography variant="body2">
              Recorded unmet demand · {formatUnmetDemand(offering.recordedDemand, demandLoading)}{' '}
              (partial data)
            </Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {offering.basisType
                ? `Offering totals use ${labelFor(offering.basisType).toLowerCase()} groups.`
                : 'Offering seat basis unavailable.'}
            </Typography>
            <Box sx={{ mt: 1, borderTop: rowRule }}>
              {offering.groups.map((entry) => (
                <GroupDetail key={entry._id} group={entry} />
              ))}
              {!offering.groups.length && (
                <Typography variant="body2" sx={{ pt: 1 }}>
                  No study groups.
                </Typography>
              )}
            </Box>
          </>
        )}
        {kind === 'group' && <GroupDetail group={group} />}
        {fullOffering && (
          <GroupRecommendations
            offering={fullOffering}
            thresholds={thresholds}
            demandLoading={demandLoading}
          />
        )}
        {isTime && (
          <Box sx={{ mt: 1 }}>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {cell.groups.length} study groups · Cairo time
            </Typography>
            {cell.groups.map(({ offering: owner, group: entry, rooms }) => (
              <Box key={entry._id} sx={{ borderTop: rowRule, pt: 0.75 }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {courseCode(owner)}
                  {owner.course?.name ? ` · ${owner.course.name}` : ''}
                </Typography>
                <GroupDetail group={entry} rooms={rooms} />
              </Box>
            ))}
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}

// EF-11 / EF-12 / EF-13
export default function DemandHeatmap({ occupancy, demandByOffering, demandLoading }) {
  const { data, error, reload } = useFetch(getDemandHeatmapMetadata);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [view, setView] = useState('course');
  const [thresholds, setThresholds] = useState(DEFAULT_GROUP_THRESHOLDS);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return <LoadingState variant="table" />;

  const offerings = buildHeatmapOfferings(occupancy, data, demandByOffering);
  const matches = filterHeatmapOfferings(offerings, filters);
  const terms = view === 'time' ? aggregateTimeSlots(matches) : [];
  const entries = (
    view === 'group'
      ? matches.flatMap((offering) => offering.groups.map((group) => ({ offering, group })))
      : matches.map((offering) => ({ offering }))
  ).sort((a, b) => entryOccupancy(b) - entryOccupancy(a));
  const total =
    view === 'time' ? terms.reduce((sum, term) => sum + term.cells.size, 0) : entries.length;
  const groupLegend = {
    low: 'Underutilized',
    medium: 'Within thresholds',
    high: 'Oversubscribed',
    unavailable: 'Unavailable',
  };
  const pageCount = Math.ceil(total / pageSize);
  const currentPage = Math.min(page, pageCount || 1);

  function updateFilter(key, value) {
    setFilters((previous) => ({ ...previous, [key]: value }));
    setPage(1);
  }

  return (
    <Panel sx={{ display: 'grid', gap: 1.25 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
        <PillTabs
          value={view}
          items={views}
          label="Heatmap view"
          onChange={(next) => {
            setView(next);
            setPage(1);
          }}
        />
        <HeatmapFilters
          options={buildFilterOptions(offerings)}
          filters={filters}
          onChange={updateFilter}
          onClear={() => {
            setFilters(EMPTY_FILTERS);
            setPage(1);
          }}
        />
      </Box>
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1,
          borderTop: rowRule,
          pt: 1,
        }}
      >
        <Typography role="status" variant="caption" sx={{ fontWeight: 600 }}>
          {count.format(total)}{' '}
          {view === 'time' ? 'time slots' : view === 'group' ? 'study groups' : 'offerings'}
          {view !== 'time' && ' · Highest occupancy first'}
        </Typography>
        <Box aria-label="Occupancy legend" sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          {Object.entries(HEAT_LEVELS).map(([level, { label, tone }]) => (
            <Box key={level} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <Box
                aria-hidden="true"
                sx={{
                  width: 12,
                  height: 12,
                  borderRadius: `${radius.block}px`,
                  bgcolor: alpha(tones[tone].solid, 0.4),
                }}
              />
              <Typography variant="caption">
                {view === 'group' ? groupLegend[level] : label}
              </Typography>
            </Box>
          ))}
        </Box>
      </Box>
      {view === 'group' && (
        <GroupThresholdControls thresholds={thresholds} onApply={setThresholds} />
      )}
      <Box
        key={JSON.stringify([view, currentPage, filters])}
        role="region"
        aria-label="Scrollable heatmap results"
        tabIndex={0}
        sx={{
          height:
            view === 'time' ? 'min(676px, calc(74dvh + 16px))' : 'min(648px, calc(74dvh - 12px))',
          minWidth: 0,
          overflow: 'auto',
          p: 0.25,
        }}
      >
        {!total ? (
          <EmptyState title="No matching results" />
        ) : view === 'time' ? (
          <TimeHeatmap terms={terms} onInspect={setSelected} />
        ) : (
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: 'repeat(2, minmax(0, 1fr))',
                sm: 'repeat(3, minmax(0, 1fr))',
                md: 'repeat(4, minmax(0, 1fr))',
                lg: 'repeat(6, minmax(0, 1fr))',
              },
              gap: 0.75,
            }}
          >
            {entries
              .slice((currentPage - 1) * pageSize, currentPage * pageSize)
              .map(({ offering, group }) => {
                const demand = formatUnmetDemand(offering.recordedDemand, demandLoading);
                const groupStatus =
                  group && groupUtilization(group.occupancyPercentage, thresholds);
                return (
                  <HeatCell
                    key={group?._id ?? offering._id}
                    row={group ?? offering}
                    groupStatus={groupStatus}
                    label={`${courseCode(offering)}${group ? ` ${groupName(group)}` : ''} · ${termLabel(offering.term)}${group ? '' : `, recorded unmet demand ${demand}`}`}
                    onInspect={() => setSelected({ kind: view, offering, group })}
                  >
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'baseline',
                        justifyContent: 'space-between',
                        gap: 0.5,
                      }}
                    >
                      <Typography component="span" variant="body2" sx={{ fontWeight: 600 }}>
                        {courseCode(offering)}
                      </Typography>
                      {!group && (
                        <Box
                          component="span"
                          title={`Recorded unmet demand: ${demand}`}
                          sx={{
                            ...glassBead,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 0.5,
                            px: 0.5,
                            borderRadius: `${radius.pill}px`,
                            color: 'text.primary',
                            fontSize: '0.75rem',
                            lineHeight: 1.4,
                            flexShrink: 0,
                          }}
                        >
                          {demand === 'Unavailable' ? (
                            '—'
                          ) : (
                            <>
                              <GroupOutlined sx={{ fontSize: 13 }} />
                              {demand === 'Loading…' ? '…' : demand}
                            </>
                          )}
                        </Box>
                      )}
                    </Box>
                    {group && (
                      <Typography component="span" variant="caption">
                        {groupName(group)} · {groupStatus}
                      </Typography>
                    )}
                    <Typography component="span" variant="caption">
                      {termLabel(offering.term)}
                    </Typography>
                  </HeatCell>
                );
              })}
          </Box>
        )}
      </Box>
      {view !== 'time' && pageCount > 1 && (
        <Pagination
          aria-label="Heatmap pages"
          size="small"
          page={currentPage}
          count={pageCount}
          onChange={(_event, next) => setPage(next)}
        />
      )}
      <Typography variant="caption" sx={{ color: 'text.secondary', borderTop: rowRule, pt: 1 }}>
        {view === 'time'
          ? 'Each group counts once per scheduled day and time in its term.'
          : view === 'course'
            ? 'Occupancy uses assigned seats divided by capacity. Demand counts unique students with valid pending extra-hours requests only.'
            : 'Occupancy uses assigned seats divided by capacity.'}
      </Typography>
      <HeatmapDetails
        selected={selected}
        fullOffering={offerings.find(({ _id }) => _id === selected?.offering?._id)}
        thresholds={thresholds}
        onClose={() => setSelected(null)}
        demandLoading={demandLoading}
      />
    </Panel>
  );
}
