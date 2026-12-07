import { useState } from 'react';
import SearchRounded from '@mui/icons-material/SearchRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import InputAdornment from '@mui/material/InputAdornment';
import Pagination from '@mui/material/Pagination';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import PageLayout from '../../../components/layout/PageLayout';
import { Panel, PillTabs } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { useFetch } from '../../../hooks/useFetch';
import { pillFieldSx } from '../../../theme/fieldProps';
import { getCourseDemand } from '../../courseDemand/api';
import DemandHeatmap from '../../demandHeatmap/components/DemandHeatmap';
import { getOccupancy } from '../api';
import OccupancyTable from '../components/OccupancyTable';

const PAGE_SIZE = 10;
const count = new Intl.NumberFormat();
const displayModes = [
  { value: 'table', label: 'Table' },
  { value: 'heatmap', label: 'Heatmap' },
];

function OccupancySummary({ offerings }) {
  const assigned = offerings.reduce((total, offering) => total + offering.assignedCount, 0);
  const capacity = offerings.reduce((total, offering) => total + offering.capacity, 0);

  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1 }}>
      <Panel sx={{ px: 2, py: 1.25 }}>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Course offerings
        </Typography>
        <Typography variant="h5">{count.format(offerings.length)}</Typography>
      </Panel>
      <Panel sx={{ px: 2, py: 1.25 }}>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Seats assigned
        </Typography>
        <Typography variant="h5" component="p">
          {count.format(assigned)}
          <Typography component="span" variant="body2" sx={{ ml: 0.75 }}>
            / {count.format(capacity)}
          </Typography>
        </Typography>
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
          Offering totals use lectures first, then tutorials or labs.
        </Typography>
      </Panel>
    </Box>
  );
}

// EF-09
export default function OccupancyPage() {
  const { data, loading, error, reload } = useFetch(getOccupancy);
  const {
    data: demand,
    loading: demandLoading,
    error: demandError,
    reload: retryDemand,
  } = useFetch(getCourseDemand);
  const [search, setSearch] = useState('');
  const [requestedPage, setRequestedPage] = useState(1);
  const [expanded, setExpanded] = useState(() => new Set());
  const [displayMode, setDisplayMode] = useState('table');

  const offerings = data?.offerings ?? [];
  const demandByOffering = new Map(
    (demandError ? [] : (demand?.offerings ?? [])).map((row) => [row.offeringId, row]),
  );
  const query = search.trim().toLowerCase();
  const matches = query
    ? offerings.filter(({ course }) =>
        [course?.code, course?.name].some((value) => value?.toLowerCase().includes(query)),
      )
    : offerings;
  const pageCount = Math.ceil(matches.length / PAGE_SIZE);
  const page = Math.min(requestedPage, pageCount || 1);
  const visible = matches.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const expandable = visible.filter(({ groups }) => groups.length > 0);
  const allExpanded = expandable.length > 0 && expandable.every(({ _id }) => expanded.has(_id));

  function toggleExpanded(ids, shouldExpand) {
    setExpanded((previous) => {
      const next = new Set(previous);
      for (const id of ids) {
        if (shouldExpand) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }

  return (
    <PageLayout
      title="Seat occupancy"
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Seat occupancy' }]}
      subtitle="Monitor course and study group capacity. Assigned seats include advising draft reservations."
      showSearch={false}
      actions={
        <PillTabs
          value={displayMode}
          onChange={setDisplayMode}
          items={displayModes}
          label="Seat occupancy display"
        />
      }
    >
      {loading && !data && <LoadingState variant="table" />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {data && !error && displayMode === 'heatmap' && (
        <DemandHeatmap
          occupancy={offerings}
          demandByOffering={demandByOffering}
          demandLoading={demandLoading}
        />
      )}
      {data && !error && displayMode === 'table' && (
        <Box sx={{ display: 'grid', gap: 1.5, minWidth: 0 }} aria-busy={loading}>
          <OccupancySummary offerings={offerings} />
          <Panel flush>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, p: 1.5 }}>
              <TextField
                size="small"
                placeholder="Search by course code or name"
                sx={{ ...pillFieldSx, flex: '1 1 220px' }}
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setRequestedPage(1);
                }}
                slotProps={{
                  htmlInput: { 'aria-label': 'Search by course code or name' },
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <SearchRounded fontSize="small" />
                      </InputAdornment>
                    ),
                  },
                }}
              />
              <Button
                size="small"
                variant="outlined"
                disabled={!expandable.length}
                onClick={() =>
                  toggleExpanded(
                    expandable.map(({ _id }) => _id),
                    !allExpanded,
                  )
                }
              >
                {allExpanded ? 'Collapse all' : 'Expand all'}
              </Button>
            </Box>
            {visible.length ? (
              <OccupancyTable
                offerings={visible}
                expanded={expanded}
                onToggle={(id) => toggleExpanded([id], !expanded.has(id))}
                demandByOffering={demandByOffering}
                demandLoading={demandLoading}
                demandError={demandError}
              />
            ) : (
              <EmptyState
                title={offerings.length ? 'No matching offerings' : 'No course offerings yet'}
              />
            )}
            {demandError && (
              <Box sx={{ px: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                <Typography variant="body2" role="status">
                  Unmet demand is unavailable.
                </Typography>
                <Button size="small" onClick={retryDemand}>
                  Retry demand
                </Button>
              </Box>
            )}
            <Box
              sx={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 1,
                px: 2,
                py: 1,
                borderTop: rowRule,
              }}
            >
              <Typography variant="body2" role="status" sx={{ color: 'text.secondary' }}>
                {count.format(matches.length)} matching{' '}
                {matches.length === 1 ? 'offering' : 'offerings'}
              </Typography>
              {pageCount > 1 && (
                <Pagination
                  aria-label="Course offering pages"
                  count={pageCount}
                  page={page}
                  size="small"
                  siblingCount={0}
                  onChange={(_event, nextPage) => setRequestedPage(nextPage)}
                />
              )}
            </Box>
          </Panel>
        </Box>
      )}
    </PageLayout>
  );
}
