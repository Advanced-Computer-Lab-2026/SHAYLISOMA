import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Chip from '@mui/material/Chip';
import Pagination from '@mui/material/Pagination';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import useMediaQuery from '@mui/material/useMediaQuery';
import Typography from '@mui/material/Typography';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import { Panel, PillTabs } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { glass, radius, tones } from '../../../theme/tokens';
import { demandAnalyticsApi } from '../api';
import { bands, formatMetric } from '../demandMetrics';
import { useFittedRows } from '../useFittedRows';
import { groupRecommendations } from '../recommendationGroups';

const priorityTone = Object.fromEntries(bands.map(({ priority, tone }) => [priority, tones[tone]]));
const sections = [
  { value: 'capacity', label: 'Capacity opportunities' },
  { value: 'other', label: 'Other recommendations' },
];
function PreviewButton({ item, onSelect, label = 'Preview capacity' }) {
  return (
    <Button
      size="small"
      variant="contained"
      aria-label={`${label} for ${item.course.code} ${labelFor(item.component)}`}
      onClick={() =>
        onSelect({
          ...item,
          suggestion: item,
          ...(item.kind === 'consolidate' && { cohort: {} }),
        })
      }
      sx={{ whiteSpace: 'nowrap' }}
    >
      {label}
    </Button>
  );
}

function CapacityOpportunities({ groups, query, onSelect }) {
  const isDesktop = useMediaQuery((theme) => theme.breakpoints.up('md'));
  const [activeKind, setActiveKind] = useState('consolidate');
  const items = groups.flatMap((group) => group.items);
  const sections = [
    {
      kind: 'consolidate',
      title: 'Groups you could consolidate',
      empty: 'No feasible group merges found.',
    },
    {
      kind: 'expand',
      title: 'Courses that need more seats',
      empty: 'No verified seat shortages found.',
    },
  ];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      {!isDesktop && (
        <PillTabs
          label="Capacity opportunities"
          items={[
            { value: 'consolidate', label: 'Consolidate' },
            { value: 'expand', label: 'Add seats' },
          ]}
          value={activeKind}
          onChange={setActiveKind}
          sx={{ mb: 1 }}
        />
      )}
      <Box
        sx={{
          display: 'grid',
          flex: 1,
          minHeight: 0,
          gridTemplateRows: 'minmax(0, 1fr)',
          gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
          gap: 1,
        }}
      >
        {sections
          .filter(({ kind }) => isDesktop || kind === activeKind)
          .map(({ kind, title, empty }) => {
            const matches = items.filter((item) => item.kind === kind);
            return (
              <Box
                key={kind}
                component="section"
                sx={{
                  ...glass.tile,
                  p: 1.5,
                  borderRadius: `${radius.control}px`,
                  display: 'flex',
                  flexDirection: 'column',
                  minHeight: 0,
                }}
              >
                <Typography component="h3" variant="h6" sx={{ mb: 0.5 }}>
                  {title}
                </Typography>
                {matches.length === 0 && (
                  <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                    {empty}
                  </Typography>
                )}
                {matches.length > 0 && (
                  <Opportunity key={query} items={matches} kind={kind} onSelect={onSelect} />
                )}
              </Box>
            );
          })}
      </Box>
    </Box>
  );
}

function Opportunity({ items, kind, onSelect }) {
  const [page, setPage] = useState(1);
  const [pageSize, listRef] = useFittedRows(64, 0);
  const pageCount = Math.ceil(items.length / pageSize);
  const current = Math.min(page, pageCount);
  const visible = items.slice((current - 1) * pageSize, current * pageSize);
  return (
    <>
      <Box ref={listRef} sx={{ flex: '1 1 0', minHeight: 0 }}>
        {visible.map((item) => {
          const title = `${item.course.code} · ${item.course.name} · ${labelFor(item.component)}`;
          const impact =
            kind === 'consolidate'
              ? `1 group could be freed · ${item.seatsAfterDemand} spare ${item.seatsAfterDemand === 1 ? 'seat' : 'seats'} after recorded demand`
              : `${item.additionalSeats} more ${item.additionalSeats === 1 ? 'seat' : 'seats'} needed · ${item.evidence}`;
          return (
            <Box
              key={`${item.offering}:${item.component}`}
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                height: 64,
                borderTop: rowRule,
              }}
            >
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="body2" noWrap title={title} sx={{ fontWeight: 600 }}>
                  {title}
                </Typography>
                <Typography variant="body2" noWrap title={impact} sx={{ color: 'text.secondary' }}>
                  {impact}
                </Typography>
              </Box>
              <PreviewButton item={item} onSelect={onSelect} label="Preview change" />
            </Box>
          );
        })}
      </Box>
      <Box sx={{ height: 32, flexShrink: 0 }}>
        {pageCount > 1 && (
          <Pagination
            size="small"
            aria-label={kind === 'consolidate' ? 'Consolidation pages' : 'Expansion pages'}
            page={current}
            count={pageCount}
            siblingCount={0}
            onChange={(_event, value) => setPage(value)}
          />
        )}
      </Box>
    </>
  );
}

function RecommendationDetails({ items, onSelect }) {
  const first = items[0];
  const commonAction = items.every(({ action }) => action === first.action) ? first.action : null;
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
                <TableCell scope="col">
                  {forecast ? 'Accepted plans and capacity' : 'Group details'}
                </TableCell>
                {forecast && (
                  <TableCell scope="col" align="right">
                    Additional seats needed
                  </TableCell>
                )}
                {capacity && (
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
                return (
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
  const [section, setSection] = useState('capacity');
  const [selected, setSelected] = useState(null);
  const [pagination, setPagination] = useState({ query, page: 1 });
  const [pageSize, listRef] = useFittedRows(48, 0);
  const { data, loading, error, reload } = useFetch(
    () => demandAnalyticsApi.recommendations(filters),
    [filters],
  );
  if (loading) return <LoadingState variant="table" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  const matching = groupRecommendations(data ?? [], query, term);
  const groups = matching.filter(
    ({ items: [item] }) => !['consolidate', 'expand'].includes(item.kind),
  );
  const pages = Math.ceil(groups.length / pageSize);
  const current = pagination.query === query ? Math.min(pagination.page, pages || 1) : 1;
  return (
    <Panel sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <Box sx={{ mb: 1, flexShrink: 0 }}>
        <PillTabs
          label="Recommendation type"
          items={sections}
          value={section}
          onChange={setSection}
        />
      </Box>
      {section === 'capacity' ? (
        <CapacityOpportunities groups={matching} query={query} onSelect={onSelect} />
      ) : (
        <>
          <Box ref={listRef} sx={{ flex: '1 1 0', minHeight: 0 }}>
            {!groups.length && <EmptyState title="No other recommendations match these filters" />}
            {groups.slice((current - 1) * pageSize, current * pageSize).map((group) => {
              const first = group.items[0];
              const tone = priorityTone[first.priority] ?? tones.gray;
              const title = first.course
                ? `${first.course.code} · ${first.course.name}`
                : `${labelFor(first.day)} · ${first.startTime}–${first.endTime}`;
              return (
                <Box
                  key={group.key}
                  sx={{
                    height: 48,
                    borderBottom: rowRule,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1,
                  }}
                >
                  <Chip
                    size="small"
                    label={first.priority}
                    sx={{ bgcolor: tone.bg, color: tone.fg }}
                  />
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Typography variant="body2" noWrap title={title}>
                      {title}
                    </Typography>
                    <Typography
                      variant="caption"
                      noWrap
                      sx={{ display: 'block', color: 'text.secondary' }}
                    >
                      {first.title}
                      {group.term && ` · ${labelFor(group.term.season)} ${group.term.academicYear}`}
                    </Typography>
                  </Box>
                  <Button size="small" onClick={() => setSelected({ group, title })}>
                    Details
                  </Button>
                </Box>
              );
            })}
          </Box>
          <Box sx={{ minHeight: 40, pt: 1, flexShrink: 0 }}>
            {pages > 1 && (
              <Pagination
                aria-label="Recommendation pages"
                count={pages}
                page={current}
                onChange={(_event, page) => setPagination({ query, page })}
              />
            )}
          </Box>
        </>
      )}
      {selected && (
        <Dialog
          open
          onClose={() => setSelected(null)}
          fullWidth
          maxWidth="md"
          aria-labelledby="recommendation-title"
        >
          <DialogTitle id="recommendation-title">{selected.title}</DialogTitle>
          <DialogContent dividers>
            <RecommendationDetails
              items={selected.group.items}
              onSelect={(item) => {
                setSelected(null);
                onSelect(item);
              }}
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setSelected(null)}>Close</Button>
          </DialogActions>
        </Dialog>
      )}
    </Panel>
  );
}
