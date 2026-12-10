import { useState } from 'react';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Pagination from '@mui/material/Pagination';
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
import { Panel } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { glass, radius, tones } from '../../../theme/tokens';
import { demandAnalyticsApi } from '../api';
import { bands, formatMetric } from '../demandMetrics';
import { groupRecommendations } from '../recommendationGroups';

const priorityTone = Object.fromEntries(bands.map(({ priority, tone }) => [priority, tones[tone]]));
const pageSize = 8;
const expansionColumns = [
  ['capacity', 'Capacity'],
  ['assigned', 'Reserved'],
  ['unmet', 'Unmet demand'],
  ['occupancy', 'Seat occupancy'],
  ['pressure', 'Demand pressure'],
];

function PreviewButton({ item, onSelect }) {
  return (
    <Button
      size="small"
      variant="contained"
      aria-label={`Preview capacity for ${item.course.code} ${labelFor(item.component)}`}
      onClick={() => onSelect({ ...item, suggestion: item })}
      sx={{ whiteSpace: 'nowrap' }}
    >
      Preview capacity
    </Button>
  );
}

function ExpansionRow({ item, showAction, onSelect }) {
  return (
    <TableRow>
      <TableCell component="th" scope="row">
        {labelFor(item.component)}
      </TableCell>
      {expansionColumns.map(([key]) => (
        <TableCell key={key} align="right">
          {formatMetric(item.metrics[key], key)}
        </TableCell>
      ))}
      <TableCell align="right">{formatMetric(item.additionalSeats, 'shortage')}</TableCell>
      <TableCell>{item.mergeStatus}</TableCell>
      <TableCell align="right">
        {showAction && (
          <Typography variant="body2" sx={{ mb: 0.5 }}>
            {item.action}
          </Typography>
        )}
        <PreviewButton item={item} onSelect={onSelect} />
      </TableCell>
    </TableRow>
  );
}

function RecommendationDetails({ items, onSelect }) {
  const first = items[0];
  const commonAction = items.every(({ action }) => action === first.action) ? first.action : null;
  const expansion = first.kind === 'expand';
  const forecast = first.kind === 'forecast';
  const capacity = Boolean(first.metrics);
  const canPreview = items.some(({ offering }) => offering);

  return (
    <>
      {first.kind === 'time' ? (
        <Typography variant="body2">{first.evidence}</Typography>
      ) : (
        <TableContainer>
          <Table size="small" aria-label={`${first.title} by component`}>
            <TableHead>
              <TableRow>
                <TableCell scope="col">Component</TableCell>
                {expansion ? (
                  expansionColumns.map(([key, label]) => (
                    <TableCell key={key} scope="col" align="right">
                      {label}
                    </TableCell>
                  ))
                ) : (
                  <TableCell scope="col">
                    {forecast ? 'Accepted plans and capacity' : 'Group details'}
                  </TableCell>
                )}
                {(expansion || forecast) && (
                  <TableCell scope="col" align="right">
                    Additional seats needed
                  </TableCell>
                )}
                {capacity && !expansion && (
                  <>
                    <TableCell scope="col" align="right">
                      Seat occupancy
                    </TableCell>
                    <TableCell scope="col" align="right">
                      Demand pressure
                    </TableCell>
                  </>
                )}
                {capacity && <TableCell scope="col">Merge feasibility</TableCell>}
                {(canPreview || !commonAction) && (
                  <TableCell scope="col" align="right">
                    Action
                  </TableCell>
                )}
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((item, index) => {
                const key = `${item.offering ?? item.term?._id}:${item.component}:${index}`;
                return expansion ? (
                  <ExpansionRow
                    key={key}
                    item={item}
                    showAction={!commonAction}
                    onSelect={onSelect}
                  />
                ) : (
                  <TableRow key={key}>
                    <TableCell component="th" scope="row">
                      {labelFor(item.component)}
                    </TableCell>
                    <TableCell>{item.evidence}</TableCell>
                    {forecast && (
                      <TableCell align="right">
                        {formatMetric(item.additionalSeats, 'shortage')}
                      </TableCell>
                    )}
                    {capacity && (
                      <>
                        <TableCell align="right">
                          {formatMetric(item.metrics.occupancy, 'occupancy')}
                        </TableCell>
                        <TableCell align="right">
                          {formatMetric(item.metrics.pressure, 'pressure')}
                        </TableCell>
                        <TableCell>{item.mergeStatus}</TableCell>
                      </>
                    )}
                    {(canPreview || !commonAction) && (
                      <TableCell align="right">
                        {!commonAction && (
                          <Typography variant="body2" sx={{ mb: 0.5 }}>
                            {item.action}
                          </Typography>
                        )}
                        {item.offering && <PreviewButton item={item} onSelect={onSelect} />}
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {first.priorityReason && (
        <Typography variant="body2" sx={{ mt: 1, color: 'text.secondary' }}>
          {first.priorityReason}
        </Typography>
      )}
      {commonAction && (
        <Typography variant="body2" sx={{ mt: 1, color: 'text.secondary' }}>
          {commonAction}
        </Typography>
      )}
    </>
  );
}

export default function DemandRecommendations({ filters, term, query, onSelect }) {
  const [pagination, setPagination] = useState({ query, page: 1 });
  const { data, loading, error, reload } = useFetch(
    () => demandAnalyticsApi.recommendations(filters),
    [filters],
  );
  if (loading) return <LoadingState variant="table" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  const recommendations = (data ?? []).filter(
    (item) =>
      !(
        item.kind === 'forecast' &&
        item.course?.code === 'CSEN 9801' &&
        item.term?.season === 'SPRING' &&
        item.term.academicYear === '2026/2027'
      ),
  );
  const groups = groupRecommendations(recommendations, query, term);
  const pages = Math.ceil(groups.length / pageSize);
  const current = pagination.query === query ? Math.min(pagination.page, pages || 1) : 1;
  return (
    <Panel className="demand-results">
      <Typography component="h2" variant="h5">
        Priorities and recommendations
      </Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5, mb: 1.5 }}>
        Capacity priority uses demand pressure: below 70% is Low, 70% to 100% is Medium, and above
        100% is High. Unavailable means there is insufficient data. Merge feasibility is checked
        separately.
      </Typography>
      {!groups.length && <EmptyState title="No recommendations match these filters" />}
      <Box
        className="demand-scroll"
        key={`${current}:${query}`}
        role="region"
        aria-label="Recommendation results"
        tabIndex={0}
      >
        {groups.slice((current - 1) * pageSize, current * pageSize).map((group, index) => {
          const first = group.items[0];
          const tone = priorityTone[first.priority] ?? tones.gray;
          const title = first.course
            ? `${first.course.code} · ${first.course.name}`
            : `${labelFor(first.day)} · ${first.startTime}–${first.endTime}`;
          const termLabel =
            group.term && `${labelFor(group.term.season)} ${group.term.academicYear}`;
          return (
            <Accordion
              key={group.key}
              disableGutters
              elevation={0}
              slotProps={{ transition: { mountOnEnter: true, unmountOnExit: true } }}
              sx={{
                ...glass.tile,
                backdropFilter: 'none',
                WebkitBackdropFilter: 'none',
                boxShadow: 'none',
                border: rowRule,
                borderRadius: `${radius.control}px`,
                mb: 1,
                '&:first-of-type, &:last-of-type': { borderRadius: `${radius.control}px` },
                '&::before': { display: 'none' },
              }}
            >
              <AccordionSummary
                id={`recommendation-summary-${index}`}
                aria-controls={`recommendation-details-${index}`}
                expandIcon={<ExpandMoreRounded />}
              >
                <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.25 }}>
                  <Chip
                    size="small"
                    label={first.priority}
                    sx={{ bgcolor: tone.bg, color: tone.fg }}
                  />
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="h6" component="span">
                      {title}
                    </Typography>
                    <Typography
                      variant="body2"
                      component="span"
                      sx={{ display: 'block', color: 'text.secondary' }}
                    >
                      {[
                        first.title,
                        termLabel,
                        first.course &&
                          `${group.items.length} ${group.items.length === 1 ? 'component' : 'components'}`,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Typography>
                  </Box>
                </Box>
              </AccordionSummary>
              <AccordionDetails sx={{ borderTop: rowRule }}>
                <RecommendationDetails items={group.items} onSelect={onSelect} />
              </AccordionDetails>
            </Accordion>
          );
        })}
      </Box>
      {pages > 1 && (
        <Pagination
          aria-label="Recommendation pages"
          count={pages}
          page={current}
          onChange={(_event, page) => setPagination({ query, page })}
          sx={{ mt: 1 }}
        />
      )}
    </Panel>
  );
}
