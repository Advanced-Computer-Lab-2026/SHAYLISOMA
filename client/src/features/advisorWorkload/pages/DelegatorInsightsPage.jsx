import { useReducer, useState } from 'react';
import { changeAssumptions, initialAssumptions } from '../components/businessValue';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  LinearProgress,
  Menu,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import AssignmentOutlined from '@mui/icons-material/AssignmentOutlined';
import DonutSmallRounded from '@mui/icons-material/DonutSmallRounded';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import ScheduleOutlined from '@mui/icons-material/ScheduleOutlined';
import SpeedOutlined from '@mui/icons-material/SpeedOutlined';
import SwapHorizRounded from '@mui/icons-material/SwapHorizRounded';
import TaskAltOutlined from '@mui/icons-material/TaskAltOutlined';
import CoverageEffectiveness from '../components/CoverageEffectiveness';
import MetricInfo from '../components/MetricInfo';
import InsightsCards from '../components/InsightsCards';
import { DelegationOutcomes, WorkforceActivity } from '../components/InsightsCharts';
import {
  completionTime,
  utilizationDisplay,
  formatNumber as number,
  outcomeLabels as statusLabels,
} from '../components/insightsPresentation';
import { Link } from 'react-router-dom';
import dayjs from 'dayjs';
import DataTable from '../../../components/common/DataTable';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import PageLayout from '../../../components/layout/PageLayout';
import { Facts, Panel, PanelTitle } from '../../../components/layout/surfaces';
import { TIMEZONE } from '../../../constants/app';
import { formatDateTime } from '../../../utils/format';
import { useFetch } from '../../../hooks/useFetch';
import { advisorWorkloadApi } from '../api';
import BusinessValue from '../components/BusinessValue.jsx';
import { definitions, downloadInsights } from '../components/insightsReport';
import { whiteSurface } from '../components/workforceUi';

const facts = (entries) => entries.map(([label, value]) => ({ label, value }));
const kindLabels = {
  SCHEDULE_PREPARATION: 'Schedule preparation',
  GRADUATION_DRAFT: 'Graduation draft',
  SLOT_CHANGE: 'Slot change',
};

const comparisonColumns = [
  ['name', 'Advisor', 'Advisor', '19%'],
  ['students', 'Assigned students', 'Students', '8%'],
  ['cases', 'Actionable cases', 'Cases', '8%'],
  ['workload', 'Current points', 'Points', '8%'],
  ['capacity', 'Effective capacity', 'Capacity', '9%'],
  ['utilization', 'Utilization', 'Use', '10%'],
  ['incoming', 'Incoming', 'Incoming', '9%'],
  ['outgoing', 'Outgoing', 'Outgoing', '9%'],
  ['completed', 'Completed', 'Completed', '9%'],
  ['averageHours', 'Average Completion Time', 'Avg. time', '11%'],
];

function ComparisonValue({ field, row, workforce }) {
  if (field === 'utilization') {
    const { value, note } = utilizationDisplay(row, workforce);
    return (
      <Stack spacing={0.25}>
        <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center' }}>
          {value}
          {note && <MetricInfo heading={row.name + ' utilization'} description={note} />}
        </Box>
        {Number.isFinite(row.utilization) && (
          <LinearProgress
            variant="determinate"
            value={Math.min(100, row.utilization)}
            color={row.utilization > 100 ? 'error' : row.utilization === 100 ? 'warning' : 'info'}
            aria-label={row.name + ' utilization ' + value}
            sx={{ height: 4, borderRadius: 2, maxWidth: 64 }}
          />
        )}
      </Stack>
    );
  }
  if (field === 'averageHours') {
    const { value, note } = completionTime(row.averageHours, row.completed);
    return (
      <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center' }}>
        {value}
        {note && <MetricInfo heading={row.name + ' completion time'} description={note} />}
      </Box>
    );
  }
  if (field === 'name') return <Typography variant="body2">{row.name}</Typography>;
  if (field === 'completed')
    return (
      <Box
        component="span"
        sx={{ fontWeight: 700, color: row.completed ? 'success.main' : 'text.secondary' }}
      >
        {row.completed}
      </Box>
    );
  return row[field];
}

function WorkforceHealth({ data }) {
  const row = data.workforce;
  return (
    <Stack spacing={1}>
      <Typography variant="h5" component="h2">
        Current Workforce Status
      </Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        Department snapshot / {formatDateTime(data.generatedAt)} (Cairo)
      </Typography>
      <InsightsCards
        cards={[
          {
            label: 'Overloaded Advisors',
            value: number(row.overloaded),
            icon: GroupsOutlined,
            tone: row.overloaded ? 'error.main' : 'success.main',
            note: row.overloaded
              ? 'Advisors above effective capacity.'
              : 'All advisors are within effective capacity.',
          },
          {
            label: 'Available Capacity',
            value: number(row.receivingCapacity, ' pts'),
            icon: SpeedOutlined,
            note: 'Spare workload points across eligible advisors.',
          },
          {
            label: 'Pending Academic Cases',
            value: number(row.actionableCases),
            icon: AssignmentOutlined,
            tone: row.actionableCases ? 'warning.main' : 'success.main',
            note: 'Academic cases currently ready for advisor action.',
          },
          {
            label: 'Active Delegations',
            value: number(row.active),
            icon: SwapHorizRounded,
            note: 'Cases currently under temporary coverage.',
          },
        ]}
      />
      <Panel component="details" sx={whiteSurface}>
        <Typography component="summary" sx={{ cursor: 'pointer', fontWeight: 600 }}>
          Department totals
        </Typography>
        <Facts
          items={facts([
            ['Eligible advisors', row.eligible],
            ['Currently available', row.available],
            ['On leave', row.onLeave],
            ['Assigned students', row.assignedStudents],
            ['Current weighted workload', number(row.workload, ' pts')],
            ['Effective capacity', number(row.effectiveCapacity, ' pts')],
            ['Excess', number(row.excess, ' pts')],
            ['Cases without an eligible owner', row.withoutEligibleOwner],
            ['Outstanding coverage requests', row.outstandingRequests],
          ])}
        />
      </Panel>
    </Stack>
  );
}

function ManagementInsights({ data }) {
  const insights = data.insights.map((item) => ({
    ...item,
    tone: item.target === 'delegation-history' ? 'success' : 'info',
  }));
  if (!data.workforce.overloaded && data.workforce.eligible > 0)
    insights.unshift({
      text: 'All advisors are within their effective workload capacity.',
      tone: 'success',
    });
  if (data.workforce.receivingCapacity > 0 && !data.workforce.overloaded)
    insights.push({
      text:
        number(data.workforce.receivingCapacity) +
        ' points of available capacity could support new academic coverage, subject to case eligibility.',
      action: 'Manage Advisors',
      target: 'manage-advisors',
      tone: 'info',
    });
  return (
    <Panel sx={whiteSurface}>
      <PanelTitle>Management insights</PanelTitle>
      <Stack spacing={0.75}>
        {insights.length ? (
          insights.map((item) => (
            <Alert
              key={item.text}
              severity={item.tone}
              sx={{ alignItems: 'center', '& .MuiAlert-action': { alignItems: 'center' } }}
              action={
                item.action && (
                  <Button
                    size="small"
                    component={Link}
                    to={'/advisor-workload#' + item.target}
                    sx={{ whiteSpace: 'normal', textAlign: 'center' }}
                  >
                    {item.action}
                  </Button>
                )
              }
            >
              {item.text}
            </Alert>
          ))
        ) : (
          <Typography variant="body2">
            No additional actions are indicated by these results.
          </Typography>
        )}
      </Stack>
    </Panel>
  );
}

function workloadMetric(metric) {
  return {
    value: number(metric.points, ' recorded points'),
    note: metric.missingPoints
      ? number(metric.missingPoints) +
        ' older delegation ' +
        (metric.missingPoints === 1 ? 'record has' : 'records have') +
        ' no recorded workload weight.'
      : undefined,
  };
}

function OperationalImpact({ activity: row }) {
  return (
    <Stack spacing={1}>
      <Typography variant="h5" component="h2">
        Operational impact
      </Typography>
      {!row.events && (
        <Typography variant="body2">No recorded delegation events match these filters.</Typography>
      )}
      <InsightsCards
        cards={[
          {
            label: 'Workload Redistributed',
            ...workloadMetric(row.redistributed),
            icon: SwapHorizRounded,
          },
          {
            label: 'Delegated Work Completed',
            ...workloadMetric(row.completedWork),
            icon: TaskAltOutlined,
            tone: 'success.main',
          },
          {
            label: 'Delegation Completion Rate',
            value: number(row.completionRate, '%'),
            icon: DonutSmallRounded,
            note: row.knownOutcomes ? undefined : 'No approvals with a known cutoff status.',
          },
          {
            label: 'Average Completion Time',
            ...completionTime(row.meanHours, row.completed),
            icon: ScheduleOutlined,
          },
        ]}
      />
      {row.approved > 0 && (
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Of {row.approved} approvals: {row.outcomes.COMPLETED} completed, {row.outcomes.ACTIVE}{' '}
          active, {row.outcomes.EXPIRED} expired, {row.outcomes.REVOKED} revoked
          {row.outcomes.WITHDRAWN ? ', ' + row.outcomes.WITHDRAWN + ' withdrawn' : ''}
          {row.outcomes.UNKNOWN ? ', ' + row.outcomes.UNKNOWN + ' unknown' : ''}.
        </Typography>
      )}
      <Panel component="details" sx={whiteSurface}>
        <Typography component="summary" sx={{ cursor: 'pointer', fontWeight: 600 }}>
          Activity and performance details
        </Typography>
        <Facts
          items={facts([
            ['Approved', row.approved],
            ['Active at period end', row.activeAtEnd],
            ['Completed in period', row.completed],
            ['Revoked in period', row.revoked],
            ['Expired in period', row.expired],
            ['Withdrawn in period', row.withdrawn],
            ['Recorded events', row.events],
            ['Unique cases', row.uniqueCases],
            ['Missing case identities', row.missingCaseIds],
            ['Median completion', completionTime(row.medianHours, row.completed).value],
            ['Timed completions', row.timedCompletions],
            ['Approvals with known outcomes', row.knownOutcomes],
            ['Expiry rate', number(row.expiryRate, '%')],
            ['Revocation rate', number(row.revocationRate, '%')],
            ['Graduation approvals', row.caseTypes.GRADUATION_DRAFT],
            ['Slot-change approvals', row.caseTypes.SLOT_CHANGE],
            ['Confirmed bulk grants', row.bulk],
            ['Approval mode unavailable', row.approvalModeUnknown],
            ['Historical leave coverage', 'Not recorded'],
            ['Recorded manual overrides', row.overrides],
            ['Missing override audit', row.overrideAuditMissing],
          ])}
        />
      </Panel>
    </Stack>
  );
}

function AdvisorComparison({ data }) {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('name');
  const { data: workforce } = useFetch(advisorWorkloadApi.overview);
  const advisors = new Map(workforce?.advisors.map((row) => [row._id, row]));
  const rows = data.comparisons
    .filter((row) => row.name.toLowerCase().includes(search.trim().toLowerCase()))
    .toSorted((a, b) =>
      sort === 'name'
        ? a.name.localeCompare(b.name)
        : (b[sort] ?? -Infinity) - (a[sort] ?? -Infinity) || a.name.localeCompare(b.name),
    );
  const columns = comparisonColumns.map(([field, label, heading, width]) => ({
    field,
    width,
    wrap: true,
    headerName: (
      <Box component="span" sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap' }}>
        {heading}
        {field !== 'name' && <MetricInfo label={label} />}
      </Box>
    ),
    render: (row) => <ComparisonValue field={field} row={row} workforce={advisors.get(row.id)} />,
  }));
  return (
    <Panel component="details" sx={whiteSurface}>
      <Typography component="summary" sx={{ cursor: 'pointer', fontWeight: 600 }}>
        Advisor comparison
      </Typography>
      <Typography variant="body2" sx={{ my: 1, color: 'text.secondary' }}>
        Current workload alongside delegation activity for the selected period.
      </Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mb: 1.25 }}>
        <TextField
          size="small"
          label="Search advisors"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <TextField
          select
          size="small"
          label="Sort advisors by"
          value={sort}
          onChange={(event) => setSort(event.target.value)}
        >
          <MenuItem value="name">Advisor name</MenuItem>
          <MenuItem value="workload">Highest workload</MenuItem>
          <MenuItem value="utilization">Highest utilization</MenuItem>
          <MenuItem value="completed">Most completions</MenuItem>
        </TextField>
      </Stack>
      <Box
        sx={{
          '& table': { width: '100%', tableLayout: 'fixed', minWidth: 650 },
          '& th, & td': { px: 0.75, overflowWrap: 'anywhere' },
          '& thead th': { py: 0.75, fontSize: 11, lineHeight: 1.25 },
          '& tbody td': {
            height: 44,
            py: 0.5,
            borderColor: 'divider',
            fontVariantNumeric: 'tabular-nums',
          },
          '& > .MuiCard-root': { ...whiteSurface, boxShadow: 'none' },
        }}
      >
        <DataTable
          key={search + ':' + sort}
          columns={columns}
          rows={rows}
          getRowId={(row) => row.id}
          fill={false}
          emptyTitle="No matching advisors"
        />
      </Box>
    </Panel>
  );
}

// EF-50
export default function DelegatorInsightsPage() {
  const today = dayjs().tz(TIMEZONE).format('YYYY-MM-DD');
  const initialFrom = dayjs.utc(today).subtract(29, 'day').format('YYYY-MM-DD');
  const [range, setRange] = useState({ from: initialFrom, to: today });
  const [preset, setPreset] = useState(30);
  const [assumptions, change] = useReducer(changeAssumptions, undefined, initialAssumptions);
  const [methodologyOpen, setMethodologyOpen] = useState(false);
  const [exportAnchor, setExportAnchor] = useState(null);
  const [exportError, setExportError] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [filters, setFilters] = useState({ advisorId: '', kind: '', status: '' });
  const { data, loading, error, reload } = useFetch(
    () =>
      advisorWorkloadApi.analytics(
        Object.fromEntries(Object.entries({ ...range, ...filters }).filter(([, value]) => value)),
      ),
    [range, filters],
  );

  async function exportWorkbook(report) {
    setExportAnchor(null);
    setExportError(false);
    setExporting(true);
    try {
      const { managementWorkbook, businessValueWorkbook, downloadWorkbook } =
        await import('../components/insightsManagementReport.js');
      if (report === 'business') {
        downloadWorkbook(
          businessValueWorkbook(data, assumptions),
          'advisa-delegator-business-value.xlsx',
        );
      } else {
        downloadWorkbook(managementWorkbook(data), 'advisa-delegator-management.xlsx');
      }
    } catch {
      setExportError(true);
    } finally {
      setExporting(false);
    }
  }

  return (
    <Box
      sx={{
        minWidth: 0,
        '& h1': { flex: '0 1 auto' },
        '& h1 + div': { flex: '1 1 auto', justifyContent: 'space-between' },
      }}
    >
      <PageLayout
        title="Delegator Insights"
        subtitle="Workforce performance and operational impact."
        showSearch={false}
        breadcrumbs={[
          { label: 'Advisa Delegator', to: '/advisor-workload' },
          { label: 'Insights' },
        ]}
        actions={
          <>
            <IconButton
              aria-label="Delegator Insights methodology"
              aria-haspopup="dialog"
              onClick={() => setMethodologyOpen(true)}
            >
              <InfoOutlined fontSize="small" />
            </IconButton>
            <Button
              id="insights-export-button"
              variant="contained"
              startIcon={<FileDownloadOutlined />}
              disabled={!data || loading || exporting || Boolean(error)}
              aria-haspopup="menu"
              aria-expanded={Boolean(exportAnchor)}
              onClick={(event) => setExportAnchor(event.currentTarget)}
            >
              Export
            </Button>
            <Menu
              anchorEl={exportAnchor}
              open={Boolean(exportAnchor)}
              onClose={() => setExportAnchor(null)}
              slotProps={{ list: { 'aria-labelledby': 'insights-export-button' } }}
            >
              <MenuItem onClick={() => exportWorkbook('management')}>
                Management Performance Report (.xlsx)
              </MenuItem>
              <MenuItem onClick={() => exportWorkbook('business')}>Business Value Report</MenuItem>
              <MenuItem
                onClick={() => {
                  setExportAnchor(null);
                  downloadInsights(data);
                }}
              >
                Raw Data (.csv)
              </MenuItem>
            </Menu>
          </>
        }
      >
        <Stack spacing={2} sx={{ minWidth: 0 }}>
          {exportError && (
            <Alert severity="error">
              The report could not be downloaded. Try exporting it again.
            </Alert>
          )}
          <Panel sx={whiteSurface}>
            <PanelTitle>Reporting period</PanelTitle>
            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', mb: 1 }}>
              {[
                [1, 'Today'],
                [7, 'Last 7 days'],
                [30, 'Last 30 days'],
              ].map(([days, label]) => (
                <Button
                  key={days}
                  size="small"
                  variant={preset === days ? 'contained' : 'text'}
                  aria-pressed={preset === days}
                  onClick={() => {
                    setPreset(days);
                    setRange({
                      from: dayjs
                        .utc(today)
                        .subtract(days - 1, 'day')
                        .format('YYYY-MM-DD'),
                      to: today,
                    });
                  }}
                >
                  {label}
                </Button>
              ))}
              {data?.termRange && data.termRange.from <= data.termRange.to && (
                <Button
                  size="small"
                  variant={preset === 'term' ? 'contained' : 'text'}
                  aria-pressed={preset === 'term'}
                  onClick={() => {
                    setPreset('term');
                    setRange(data.termRange);
                  }}
                >
                  Current academic term
                </Button>
              )}
            </Stack>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              {preset === 'custom'
                ? 'Custom date range selected'
                : 'Edit either date to use a custom range'}
            </Typography>
            <Box
              sx={{
                display: 'grid',
                gap: 1.25,
                gridTemplateColumns: {
                  xs: '1fr',
                  sm: 'repeat(2, minmax(0, 1fr))',
                  lg: 'repeat(5, minmax(0, 1fr))',
                },
              }}
            >
              {[
                ['from', 'From (Cairo)'],
                ['to', 'Through (Cairo)'],
              ].map(([field, label]) => (
                <TextField
                  key={field}
                  type="date"
                  size="small"
                  label={label}
                  value={range[field]}
                  slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: today } }}
                  onChange={(event) => {
                    setPreset('custom');
                    setRange({ ...range, [field]: event.target.value });
                  }}
                />
              ))}
              {[
                [
                  'advisorId',
                  'Advisor',
                  'All Advisors',
                  data?.advisorOptions?.map((row) => [row.id, row.name]) ?? [],
                ],
                ['kind', 'Case type', 'All Case Types', Object.entries(kindLabels)],
                [
                  'status',
                  'Status at period end',
                  'All Statuses',
                  Object.entries(statusLabels).filter(([key]) => key !== 'UNKNOWN'),
                ],
              ].map(([field, label, all, options]) => (
                <TextField
                  key={field}
                  select
                  size="small"
                  label={label}
                  value={filters[field]}
                  onChange={(event) => setFilters({ ...filters, [field]: event.target.value })}
                  slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
                >
                  <MenuItem value="">{all}</MenuItem>
                  {options.map(([value, text]) => (
                    <MenuItem key={value} value={value}>
                      {text}
                    </MenuItem>
                  ))}
                </TextField>
              ))}
            </Box>
            <Typography variant="body2" sx={{ mt: 1, color: 'text.secondary' }}>
              Filters apply to recorded activity. Workforce health is a current department snapshot.
              Status at period end applies to delegations.
            </Typography>
          </Panel>
          {loading && <LoadingState variant="details" />}
          {error && <ErrorState error={error} onRetry={reload} />}
          {!error && !loading && data && (
            <>
              <WorkforceHealth data={data} />
              <ManagementInsights data={data} />
              <OperationalImpact activity={data.activity} />
              <DelegationOutcomes outcomes={data.activity.outcomes} />
              <CoverageEffectiveness data={data} />
              <WorkforceActivity trends={data.trends} period={data.period} />
              <AdvisorComparison data={data} />
              <BusinessValue
                cases={data.activity.uniqueCases}
                period={data.period}
                state={assumptions}
                update={change}
              />
            </>
          )}
        </Stack>
        <Dialog
          open={methodologyOpen}
          onClose={() => setMethodologyOpen(false)}
          aria-labelledby="insights-methodology-title"
          fullWidth
          maxWidth="sm"
          slotProps={{ paper: { sx: whiteSurface } }}
        >
          <DialogTitle id="insights-methodology-title">Insights methodology</DialogTitle>
          <DialogContent dividers>
            <Stack spacing={1.25}>
              {definitions.map(([label, description]) => (
                <Typography key={label} variant="body2">
                  <strong>{label}.</strong> {description}
                </Typography>
              ))}
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setMethodologyOpen(false)}>Close</Button>
          </DialogActions>
        </Dialog>
      </PageLayout>
    </Box>
  );
}
