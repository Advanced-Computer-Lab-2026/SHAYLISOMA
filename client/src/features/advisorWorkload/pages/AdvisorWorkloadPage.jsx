import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import DataTable from '../../../components/common/DataTable';
import StatusChip from '../../../components/common/StatusChip';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Menu,
  MenuItem,
} from '@mui/material';
import SearchRounded from '@mui/icons-material/SearchRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import InputAdornment from '@mui/material/InputAdornment';
import TextField from '@mui/material/TextField';
import MoreVertRounded from '@mui/icons-material/MoreVertRounded';
import InsightsOutlined from '@mui/icons-material/InsightsOutlined';
import HomeOutlined from '@mui/icons-material/HomeOutlined';
import RefreshRounded from '@mui/icons-material/RefreshRounded';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import CheckCircleOutlineRounded from '@mui/icons-material/CheckCircleOutlineRounded';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import PageLayout from '../../../components/layout/PageLayout';
import { Panel, PanelTitle } from '../../../components/layout/surfaces';
import { useFetch } from '../../../hooks/useFetch';
import { formatShortDateTime } from '../../../utils/format';
import { displayFamily } from '../../../theme/tokens';
import { useToast } from '../../../hooks/useToast';
import { advisorWorkloadApi } from '../api';
import DelegationHistory from '../components/DelegationHistory';
import { CoverageRequests, ResolveOverload } from '../components/WorkloadRelief';
import DelegationList from '../components/DelegationList';
import DepartmentOptimization from '../components/DepartmentOptimization';
import WorkforceConfigurationDialog from '../components/WorkforceConfigurationDialog';
import { availabilityLabel, secondaryButton, whiteSurface } from '../components/workforceUi';

import {
  ADVISOR_PAGE_SIZE,
  advisorComparisonPage,
  changeAdvisorSearch,
  normalizeAdvisorSearch,
} from '../components/advisorComparisonSearch';

const title = 'Advisa Delegator';
const statusTones = {
  Overloaded: 'REJECTED',
  'Coverage Required': 'PENDING',
  'On Leave': 'PENDING',
  Unavailable: 'PENDING',
  'Near capacity': 'PENDING',
  'At Capacity': 'PENDING',
  'Available capacity': 'ACTIVE',
  Underutilized: 'OPEN',
  Ineligible: 'CANCELLED',
};
const kinds = {
  SLOT_CHANGE: 'Slot change',
  SCHEDULE_PREPARATION: 'Schedule preparation',
  GRADUATION_DRAFT: 'Graduation draft',
};
const caseCount = (count) => `${count} ${count === 1 ? 'case' : 'cases'}`;
const points = (count) => `${count} ${count === 1 ? 'point' : 'points'}`;

function SummaryMetric({ label, value, sub }) {
  return (
    <Panel sx={whiteSurface}>
      <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>{label}</Typography>
      <Typography
        sx={{ fontFamily: displayFamily, fontWeight: 700, fontSize: 26, letterSpacing: '-0.03em' }}
      >
        {value}
      </Typography>
      {sub && <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>{sub}</Typography>}
    </Panel>
  );
}

function WorkloadTable({ label, noMatches, onClearSearch, ...tableProps }) {
  return (
    <Panel
      flush
      aria-label={label}
      sx={{
        ...whiteSurface,
        containerType: 'inline-size',
        '& table': { width: '100%', tableLayout: 'fixed' },
        '& thead th': {
          py: 0.75,
          fontSize: 11,
          lineHeight: 1.25,
          fontWeight: 600,
          whiteSpace: 'normal',
        },
        '& th, & td': { px: 0.75, overflowWrap: 'anywhere' },
        '& tbody td': { py: 0.5, height: 50, borderColor: 'divider' },
        '& th:last-child, & td:last-child': { px: 0.25 },
        '& .MuiTableSortLabel-icon': { fontSize: 12, mx: 0.25 },
        '& .MuiTableSortLabel-root:not(.Mui-active) .MuiTableSortLabel-icon': { display: 'none' },
        '& > .MuiCard-root': { ...whiteSurface, border: 0, boxShadow: 'none' },
        '& > .MuiCard-root > .MuiTypography-caption': { display: 'none' },
        '@container (max-width: 730px)': {
          '& :is(th, td):nth-child(7)': { display: 'none' },
        },
        '@container (max-width: 590px)': {
          '& :is(th, td):nth-child(2), & :is(th, td):nth-child(3)': { display: 'none' },
        },
        '@container (max-width: 460px)': {
          '& :is(th, td):nth-child(5)': { display: 'none' },
          '& th:nth-child(4), & th:nth-child(6)': { width: '16%' },
          '& th:nth-child(8)': { width: '25%' },
        },
        '@container (max-width: 360px)': {
          '& :is(th, td):nth-child(6)': { display: 'none' },
        },
      }}
    >
      {/* The page holds multiple sections, so this table must keep its natural height. */}
      {noMatches ? (
        <Stack role="status" spacing={0.5} sx={{ p: 2, alignItems: 'center', textAlign: 'center' }}>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            No advisors found.
          </Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            Try searching for another advisor name.
          </Typography>
          <Button size="small" onClick={onClearSearch}>
            Clear Search
          </Button>
        </Stack>
      ) : (
        <DataTable fill={false} pageSize={ADVISOR_PAGE_SIZE} {...tableProps} />
      )}
    </Panel>
  );
}

function Utilization({ value, status }) {
  if (value === null) return 'N/A';
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="caption" sx={{ display: 'block', textAlign: 'center' }}>
        {value}%
      </Typography>
      <Box
        role="progressbar"
        aria-label={`Capacity utilization ${value}%`}
        aria-valuenow={Math.min(value, 100)}
        aria-valuetext={`${value}%`}
        sx={{ bgcolor: 'divider', borderRadius: 99, height: 4, overflow: 'hidden' }}
      >
        <Box
          sx={{
            width: `${Math.min(value, 100)}%`,
            height: '100%',
            borderRadius: 99,
            bgcolor:
              status === 'Overloaded'
                ? 'error.main'
                : ['Near capacity', 'At Capacity'].includes(status)
                  ? 'warning.main'
                  : 'info.main',
          }}
        />
      </Box>
    </Box>
  );
}

const needsRelief = (row) => ['Overloaded', 'Coverage Required'].includes(row.loadStatus);

const comparisonStatus = (row) =>
  row.loadStatus === 'Near capacity' && row.weightedWorkload === row.effectiveCapacity
    ? 'At Capacity'
    : row.loadStatus;
const capacityLabel = (row) => (row.canConfigure ? row.effectiveCapacity : 'N/A');

function AdvisorRowMenu({ advisor, details, configure, resolve }) {
  const [anchor, setAnchor] = useState(null);
  const triggerId = 'advisor-actions-' + advisor._id;
  const open = Boolean(anchor);
  const choose = (action) => {
    setAnchor(null);
    action(advisor._id);
  };
  return (
    <>
      <IconButton
        id={triggerId}
        size="small"
        aria-label={'Actions for ' + advisor.fullName}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? triggerId + '-menu' : undefined}
        onClick={(event) => setAnchor(event.currentTarget)}
      >
        <MoreVertRounded fontSize="small" />
      </IconButton>
      <Menu
        anchorEl={anchor}
        open={open}
        onClose={() => setAnchor(null)}
        slotProps={{
          list: { id: triggerId + '-menu', 'aria-labelledby': triggerId },
          paper: { sx: whiteSurface },
        }}
      >
        {advisor.canConfigure && (
          <MenuItem onClick={() => choose(configure)}>Configure advisor</MenuItem>
        )}
        <MenuItem onClick={() => choose(details)}>View advisor details</MenuItem>
        {advisor.canConfigure && needsRelief(advisor) && (
          <MenuItem onClick={() => choose(resolve)}>Resolve overload</MenuItem>
        )}
      </Menu>
    </>
  );
}

const workloadColumns = (details, configure, resolve) => [
  {
    field: 'fullName',
    headerName: 'Advisor',
    sortable: true,
    render: (row) => (
      <Typography variant="body2" noWrap title={row.fullName}>
        {row.fullName}
      </Typography>
    ),
  },
  {
    field: 'assignedStudentCount',
    headerName: 'Students',
    sortable: true,
    width: '10%',
    numeric: true,
    align: 'center',
  },
  {
    field: 'actionableCaseCount',
    headerName: 'Cases',
    sortable: true,
    width: '8%',
    numeric: true,
    align: 'center',
  },
  {
    field: 'weightedWorkload',
    headerName: 'Load (pts)',
    sortable: true,
    width: '10%',
    numeric: true,
    align: 'center',
  },
  {
    field: 'maximumCapacity',
    headerName: 'Config. / Eff.',
    sortable: true,
    width: '13%',
    numeric: true,
    align: 'center',
    render: (row) => (
      <span
        title={
          row.configuredCapacity === null
            ? 'Default / effective capacity'
            : 'Configured / effective capacity'
        }
      >
        {row.maximumCapacity} / {capacityLabel(row)}
      </span>
    ),
  },
  {
    field: 'utilization',
    headerName: 'Util.',
    sortable: true,
    width: '10%',
    align: 'center',
    render: (row) => <Utilization value={row.utilization} status={comparisonStatus(row)} />,
  },
  {
    field: 'availability',
    headerName: 'Availability',
    width: '12%',
    render: (row) => (
      <Typography variant="body2" title={availabilityLabel(row)}>
        {row.isOnLeave ? 'On leave' : row.availability === 'LIMITED' ? 'Limited' : 'Full'}
      </Typography>
    ),
  },
  {
    field: 'loadStatus',
    headerName: 'Status',
    width: '18%',
    wrap: true,
    render: (row) => {
      const status = comparisonStatus(row);
      return (
        <StatusChip
          size="small"
          label={status}
          status={statusTones[status]}
          sx={{ height: 'auto', maxWidth: '100%', whiteSpace: 'normal', py: 0.5, lineHeight: 1.15 }}
        />
      );
    },
  },
  {
    field: 'actions',
    headerName: '',
    width: 36,
    align: 'center',
    render: (row) => (
      <AdvisorRowMenu advisor={row} details={details} configure={configure} resolve={resolve} />
    ),
  },
];

function AdvisorComparison({ advisors, details, configure, resolve }) {
  const [view, setView] = useState({ search: '', sort: null, page: 1 });
  const query = normalizeAdvisorSearch(view.search);
  const result = advisorComparisonPage(advisors, { ...view, query });
  const changeSearch = (value) => setView((current) => changeAdvisorSearch(current, value));
  const clearSearch = () => changeSearch('');
  return (
    <Box component="section" aria-labelledby="advisor-comparison">
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1}
        sx={{
          alignItems: { sm: 'center' },
          justifyContent: 'space-between',
          my: 1,
        }}
      >
        <Typography id="advisor-comparison" variant="h5" component="h2">
          Advisor comparison
        </Typography>
        <TextField
          size="small"
          placeholder="Search advisors..."
          value={view.search}
          onChange={(event) => changeSearch(event.target.value)}
          sx={{ width: { xs: '100%', sm: 270 } }}
          slotProps={{
            htmlInput: { 'aria-label': 'Search advisors' },
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <SearchRounded fontSize="small" />
                </InputAdornment>
              ),
              endAdornment: view.search && (
                <InputAdornment position="end">
                  <IconButton size="small" aria-label="Clear search" onClick={clearSearch}>
                    <CloseRounded fontSize="small" />
                  </IconButton>
                </InputAdornment>
              ),
            },
          }}
        />
      </Stack>
      <WorkloadTable
        columns={workloadColumns(details, configure, resolve)}
        {...result}
        sort={view.sort}
        onSortChange={(sort) => setView((current) => ({ ...current, sort, page: 1 }))}
        onPageChange={(page) => setView((current) => ({ ...current, page }))}
        label="Advisor workload comparison"
        emptyTitle="No advisor accounts found"
        noMatches={Boolean(query) && result.total === 0}
        onClearSearch={clearSearch}
      />
      {query && result.total > 0 && result.total <= ADVISOR_PAGE_SIZE && (
        <Typography
          role="status"
          variant="caption"
          sx={{ display: 'block', mt: 0.75, color: 'text.secondary' }}
        >
          Showing 1{result.total > 1 ? ' to ' + result.total : ''} of {result.total} matching{' '}
          {result.total === 1 ? 'advisor' : 'advisors'}.
        </Typography>
      )}
    </Box>
  );
}

function AdvisorDetails({ advisor, close, resolve, configure }) {
  return (
    <Dialog
      open
      fullWidth
      maxWidth="xs"
      onClose={close}
      slotProps={{ paper: { sx: whiteSurface } }}
    >
      <DialogTitle>{advisor.fullName}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={0.75}>
          <Typography variant="body2">Assigned students {advisor.assignedStudentCount}</Typography>
          <Typography variant="body2">Actionable cases {advisor.actionableCaseCount}</Typography>
          <Typography variant="body2">
            Configured capacity {advisor.maximumCapacity} pts (
            {advisor.configuredCapacity === null ? 'default' : 'configured'})
          </Typography>
          <Typography variant="body2">
            Effective capacity {advisor.canConfigure ? points(advisor.effectiveCapacity) : 'N/A'}
          </Typography>
          <Typography variant="body2">
            Weighted workload {points(advisor.weightedWorkload)}
          </Typography>
          <Typography variant="body2">
            Capacity utilization {advisor.utilization === null ? 'N/A' : advisor.utilization + '%'}
          </Typography>
          <Typography variant="body2">Availability {availabilityLabel(advisor)}</Typography>
          <Typography variant="body2">Status {comparisonStatus(advisor)}</Typography>
          {advisor.exclusions.map((reason) => (
            <Typography key={reason} variant="body2" sx={{ color: 'text.secondary' }}>
              {reason}
            </Typography>
          ))}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap', gap: 1 }}>
        <Button onClick={close}>Close</Button>
        {advisor.canConfigure && (
          <Button
            variant={needsRelief(advisor) ? 'outlined' : 'contained'}
            startIcon={<SettingsOutlined />}
            onClick={configure}
          >
            Configure Advisor
          </Button>
        )}
        {needsRelief(advisor) && (
          <Button variant="contained" onClick={resolve}>
            Resolve Overload
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

function NeedsAttention({
  advisors,
  configure,
  resolve,
  unallocated,
  expiring,
  openDelegations,
  coverageCounts,
  openCoverageList,
}) {
  const overloaded = advisors.filter((row) =>
    ['Overloaded', 'Coverage Required'].includes(row.loadStatus),
  );
  const available = advisors
    .filter(({ eligible, remainingCapacity }) => eligible && remainingCapacity > 0)
    .sort(
      (a, b) => b.remainingCapacity - a.remainingCapacity || a.fullName.localeCompare(b.fullName),
    );
  const headroom = available.reduce((total, advisor) => total + advisor.remainingCapacity, 0);

  return (
    <Panel sx={whiteSurface} id="attention">
      <PanelTitle color={overloaded.length ? 'gold' : 'green'}>Needs attention</PanelTitle>
      {unallocated > 0 && (
        <Typography variant="body2">
          {unallocated} cases lack an eligible owner.{' '}
          <Button size="small" onClick={resolve.unowned}>
            Review eligible transfers
          </Button>
        </Typography>
      )}
      {expiring > 0 && (
        <Typography variant="body2">
          {caseCount(expiring)} of temporary coverage end within 24 hours.{' '}
          <Button size="small" onClick={openDelegations}>
            Review expiring delegations
          </Button>
        </Typography>
      )}
      {(coverageCounts.waiting > 0 || coverageCounts.authorized > 0) && (
        <Typography variant="body2">
          {coverageCounts.waiting} awaiting permission / {coverageCounts.authorized} with
          authorization.{' '}
          <Button size="small" onClick={openCoverageList}>
            Review coverage requests
          </Button>
        </Typography>
      )}
      <Box
        sx={{
          display: 'grid',
          gap: 2.5,
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' },
        }}
      >
        <Box>
          <Typography
            variant="body2"
            sx={{ display: 'flex', alignItems: 'center', gap: 1, fontWeight: 600 }}
          >
            <WarningAmberRounded fontSize="small" sx={{ color: 'warning.main' }} />
            Overloaded advisors
          </Typography>
          {!overloaded.length ? (
            <Typography variant="body2" sx={{ mt: 0.75, color: 'text.secondary' }}>
              {advisors.length
                ? 'No advisors are over effective capacity.'
                : 'No advisor workload data is available.'}
            </Typography>
          ) : (
            <Stack component="ul" spacing={0.75} sx={{ listStyle: 'none', p: 0, m: 0, mt: 1 }}>
              {overloaded.map((advisor) => (
                <Box
                  component="li"
                  key={advisor._id}
                  sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    columnGap: 1.5,
                    rowGap: 0.5,
                    py: 0.5,
                    borderBottom: 1,
                    borderColor: 'divider',
                  }}
                >
                  <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {advisor.fullName}
                    </Typography>
                    <Typography variant="body2" sx={{ color: 'error.main' }}>
                      {points(advisor.weightedWorkload - advisor.effectiveCapacity)} over capacity
                    </Typography>
                  </Box>
                  <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
                    <Button
                      size="small"
                      variant="contained"
                      onClick={() => resolve.advisor(advisor._id)}
                    >
                      Resolve Overload
                    </Button>
                    {advisor.canConfigure && (
                      <Button
                        size="small"
                        variant="outlined"
                        sx={secondaryButton}
                        aria-label={`Configure ${advisor.fullName} from Needs attention`}
                        onClick={() => configure(advisor._id)}
                      >
                        Configure Advisor
                      </Button>
                    )}
                  </Stack>
                </Box>
              ))}
            </Stack>
          )}
        </Box>
        <Box>
          <Typography
            variant="body2"
            sx={{ display: 'flex', alignItems: 'center', gap: 1, fontWeight: 600 }}
          >
            <CheckCircleOutlineRounded fontSize="small" sx={{ color: 'success.main' }} />
            Available capacity
          </Typography>
          <Typography variant="body2" sx={{ mt: 0.75, color: 'text.secondary' }}>
            {available.length
              ? `${points(headroom)} across ${available.length} eligible ${available.length === 1 ? 'advisor' : 'advisors'}.`
              : 'No eligible advisors have spare capacity.'}
          </Typography>
          {available.length > 0 && (
            <Stack component="ul" spacing={0.5} sx={{ listStyle: 'none', p: 0, m: 0, mt: 1 }}>
              {available.slice(0, 2).map((advisor) => (
                <Box
                  component="li"
                  key={advisor._id}
                  sx={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    gap: 1,
                    overflowWrap: 'anywhere',
                  }}
                >
                  <Typography variant="body2">{advisor.fullName}</Typography>
                  <Typography variant="body2" sx={{ color: 'success.main', flexShrink: 0 }}>
                    {points(advisor.remainingCapacity)}
                  </Typography>
                </Box>
              ))}
            </Stack>
          )}
        </Box>
      </Box>
    </Panel>
  );
}

// EF-39, EF-42, EF-44
export default function AdvisorWorkloadPage() {
  const { data, error, loading, reload } = useFetch(advisorWorkloadApi.overview);
  const [search, setSearch] = useSearchParams();
  const { hash } = useLocation();
  useEffect(() => {
    if (data && hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' });
  }, [data, hash]);
  const coverage = search.get('coverage');
  const focusDelegation = search.get('delegation');
  const optimizer = useRef(null);
  const [reliefAdvisor, setReliefAdvisor] = useState(null);
  function openCoverage(id) {
    setSearch(
      (current) => {
        const params = new URLSearchParams(current);
        if (id) params.set('coverage', id);
        else params.delete('coverage');
        return params;
      },
      { replace: true },
    );
  }
  const management = useRef(null);
  const delegations = useRef(null);
  function openManagement() {
    management.current.open = true;
    management.current.scrollIntoView({ block: 'nearest' });
  }
  function openDelegations() {
    delegations.current.open = true;
    delegations.current.scrollIntoView({ block: 'nearest' });
  }
  const [detailId, setDetailId] = useState(null);
  const advisorDetails = data?.advisors.find((advisor) => advisor._id === detailId);
  const [advisorId, setAdvisorId] = useState(null);
  const [delegationRevision, setDelegationRevision] = useState(0);
  const coverageList = useRef(null);
  const requests = useFetch(advisorWorkloadApi.reliefRequests, [delegationRevision]);
  const coverageCounts = {
    waiting: requests.data?.filter((row) => row.status === 'AWAITING_PERMISSION').length ?? 0,
    authorized:
      requests.data?.filter((row) => ['AUTHORIZED', 'PARTIALLY_AUTHORIZED'].includes(row.status))
        .length ?? 0,
  };
  const toast = useToast();

  function refresh() {
    setDelegationRevision((value) => value + 1);
    reload();
  }

  return (
    <PageLayout
      title={title}
      subtitle="Intelligent advisor workload and capacity management."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: title }]}
      showSearch={false}
      actions={
        <>
          <Button
            component={Link}
            to="/advisor-workload/insights"
            variant="outlined"
            startIcon={<InsightsOutlined />}
          >
            View Insights
          </Button>
          <Button component={Link} to="/" variant="outlined" startIcon={<HomeOutlined />}>
            Back to Home
          </Button>
          <Button
            variant="outlined"
            sx={secondaryButton}
            onClick={refresh}
            disabled={loading}
            startIcon={<RefreshRounded />}
          >
            Refresh
          </Button>
        </>
      }
    >
      {loading && !data && <LoadingState variant="table" />}
      {!loading && error && <ErrorState error={error} onRetry={refresh} />}
      {!error && data && (
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'minmax(0, 1fr)' }}>
          <DepartmentOptimization
            ref={optimizer}
            onApplied={refresh}
            onManage={openManagement}
            onViewDelegations={openDelegations}
            onReviewCoverage={(sourceId) => {
              const current = requests.data?.find(
                (row) =>
                  row.advisor?._id === sourceId &&
                  [
                    'AWAITING_PERMISSION',
                    'PARTIALLY_AUTHORIZED',
                    'AUTHORIZED',
                    'DELEGATED',
                  ].includes(row.status),
              );
              if (current) openCoverage(current._id);
              else if (requests.data) setReliefAdvisor(sourceId);
              else coverageList.current?.scrollIntoView({ block: 'nearest' });
            }}
          />
          <Box component="section" aria-labelledby="department-workload">
            <Typography id="department-workload" variant="h5" component="h2" sx={{ mb: 0.5 }}>
              Department workload
            </Typography>
            <Typography variant="body2" sx={{ mb: 1.5, color: 'text.secondary' }}>
              {data.term
                ? `${data.term.season} ${data.term.academicYear}`
                : 'No current academic term'}
              {' / '}Default capacity {data.defaultCapacity} points per advisor
            </Typography>
            <Box
              sx={{
                display: 'grid',
                gap: 2,
                gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: 'repeat(4, minmax(0, 1fr))' },
              }}
            >
              <SummaryMetric
                label="Overloaded advisors"
                value={
                  data.advisors.filter((row) =>
                    ['Overloaded', 'Coverage Required'].includes(row.loadStatus),
                  ).length
                }
              />
              <SummaryMetric label="Actionable cases" value={data.department.actionableCaseCount} />
              <SummaryMetric
                label="Available capacity"
                value={points(
                  data.advisors
                    .filter((row) => row.eligible)
                    .reduce((sum, row) => sum + row.remainingCapacity, 0),
                )}
              />
              <SummaryMetric label="Active delegations" value={data.activeDelegationCount} />
            </Box>
          </Box>
          <NeedsAttention
            advisors={data.advisors}
            configure={setAdvisorId}
            resolve={{ advisor: setReliefAdvisor, unowned: () => optimizer.current.optimize() }}
            unallocated={data.unallocated.actionableCaseCount}
            openDelegations={openDelegations}
            expiring={data.expiringDelegationCount}
            coverageCounts={coverageCounts}
            openCoverageList={() => coverageList.current.scrollIntoView({ block: 'nearest' })}
          />
          <Panel component="details" sx={whiteSurface}>
            <Typography component="summary" sx={{ cursor: 'pointer', fontWeight: 600 }}>
              Workload details
            </Typography>
            {data.schedulePreparationClosed && (
              <Alert severity="info">
                The advising deadline passed on {formatShortDateTime(data.term.advisingDeadline)}{' '}
                (Cairo). Schedule preparation is closed for this term.
              </Alert>
            )}
            <Panel sx={whiteSurface}>
              <PanelTitle>Weighted workload breakdown</PanelTitle>
              <Box
                sx={{
                  display: 'grid',
                  gap: 1.5,
                  gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, minmax(0, 1fr))' },
                }}
              >
                {Object.entries(data.department.breakdown).map(([kind, totals]) => (
                  <Box key={kind}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {kinds[kind]}
                    </Typography>
                    <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                      {caseCount(totals.cases)} at {points(data.points[kind])} each /{' '}
                      {points(totals.points)} total
                    </Typography>
                  </Box>
                ))}
              </Box>
            </Panel>
          </Panel>
          <Panel
            component="details"
            sx={whiteSurface}
            id="manage-advisors"
            ref={management}
            open={hash === '#manage-advisors' || undefined}
          >
            <Typography component="summary" sx={{ cursor: 'pointer', fontWeight: 600 }}>
              Manage advisors
            </Typography>
            <AdvisorComparison
              advisors={data.advisors}
              details={setDetailId}
              configure={setAdvisorId}
              resolve={setReliefAdvisor}
            />
          </Panel>
          <Panel
            component="details"
            ref={delegations}
            open={Boolean(focusDelegation) || undefined}
            sx={whiteSurface}
          >
            <Typography component="summary" sx={{ cursor: 'pointer', fontWeight: 600 }}>
              Active delegations
            </Typography>
            <DelegationList
              revision={delegationRevision}
              onChanged={refresh}
              activeOnly
              focusId={focusDelegation}
            />
          </Panel>
          <Box ref={coverageList} id="coverage-requests">
            <CoverageRequests
              requestId={coverage}
              onOpen={openCoverage}
              onClose={() => openCoverage(null)}
              onChanged={refresh}
              requests={requests}
            />
          </Box>
          <Panel
            component="details"
            id="delegation-history"
            open={hash === '#delegation-history' || Boolean(focusDelegation) || undefined}
            sx={whiteSurface}
          >
            <Typography component="summary" sx={{ cursor: 'pointer', fontWeight: 600 }}>
              Delegation history
            </Typography>
            <DelegationHistory
              key={focusDelegation ?? 'all'}
              focusId={focusDelegation}
              revision={delegationRevision}
              onCoverage={openCoverage}
            />
          </Panel>
        </Box>
      )}
      {advisorDetails && (
        <AdvisorDetails
          advisor={advisorDetails}
          close={() => setDetailId(null)}
          resolve={() => {
            setDetailId(null);
            setReliefAdvisor(detailId);
          }}
          configure={() => {
            setDetailId(null);
            setAdvisorId(detailId);
          }}
        />
      )}
      {reliefAdvisor && (
        <ResolveOverload
          key={reliefAdvisor}
          advisorId={reliefAdvisor}
          close={() => setReliefAdvisor(null)}
          review={(plan) => {
            setReliefAdvisor(null);
            optimizer.current.reviewPlan(plan);
          }}
          created={(id) => {
            setReliefAdvisor(null);
            refresh();
            openCoverage(id);
          }}
        />
      )}
      {advisorId && (
        <WorkforceConfigurationDialog
          advisorId={advisorId}
          onClose={() => setAdvisorId(null)}
          onSaved={() => {
            setAdvisorId(null);
            toast.success('Advisor configuration saved');
            reload();
          }}
        />
      )}
    </PageLayout>
  );
}
