import { useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import AddRounded from '@mui/icons-material/AddRounded';
import Button from '@mui/material/Button';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import ErrorState from '../../../components/common/ErrorState';
import StatusChip from '../../../components/common/StatusChip';
import DenseTable from '../../../components/layout/DenseTable';
import FilterBar from '../../../components/common/FilterBar';
import PageLayout from '../../../components/layout/PageLayout';
import {
  BarSlot,
  Chip,
  InkNumber,
  InkPanel,
  InkRow,
  NameCode,
  Panel,
  PanelTitle,
  Progress,
} from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { STUDENT_TYPES } from '../../../constants/enums';
import { monoFamily, palette, sessionTone } from '../../../theme/tokens';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { formatDate } from '../../../utils/format';
import { studentsApi } from '../../students/api';
import { advisorsApi } from '../api';
import AddAdvisorDialog from '../components/AddAdvisorDialog';
import RemoveAdvisorCard from '../components/RemoveAdvisorCard';
import RemoveAdvisorDialog from '../components/RemoveAdvisorDialog';

// Where each advising student's schedule stands, grouped the way the workload chart shows it
const STAGES = [
  {
    key: 'notStarted',
    label: 'Not started',
    color: 'rgba(17,17,17,.18)',
    statuses: ['NOT_STARTED'],
  },
  {
    key: 'draft',
    label: 'Draft',
    color: palette.ember[500],
    statuses: ['DRAFT', 'REOPENED', 'CHANGE_REQUEST_PENDING'],
  },
  {
    key: 'student',
    label: 'With student',
    color: sessionTone('TUTORIAL').bg,
    statuses: ['READY_FOR_STUDENT_REVIEW', 'AWAITING_PAYMENT_CHOICE'],
  },
  {
    key: 'approval',
    label: 'Approval',
    color: palette.accent[600],
    statuses: ['PENDING_APPROVAL', 'DEFERRED_TO_NEXT_INSTALLMENT', 'READY_TO_PROCESS'],
  },
  { key: 'processed', label: 'Processed', color: palette.successSolid, statuses: ['PROCESSED'] },
];
const stageOf = (status) => STAGES.find((stage) => stage.statuses.includes(status))?.key;
// The advisor's turn: nothing drafted yet, or a draft they still have to finish
const ADVISOR_TURN = ['notStarted', 'draft'];

// Every advising student with their advisor, read from the existing student directory API
// (100 a page). The populated advisor carries no id, so students are grouped by GUC email.
async function loadWorkload() {
  const students = [];
  let page = 1;
  let result;
  do {
    result = await studentsApi.list({
      studentType: STUDENT_TYPES.ADVISING,
      page: page++,
      limit: 100,
    });
    students.push(...(result.data ?? []));
  } while (students.length < (result.meta?.total ?? 0) && result.data?.length > 0);
  return { data: students };
}

function summarize(students) {
  const byEmail = new Map();
  const statusById = new Map();
  let unassigned = 0;
  for (const student of students ?? []) {
    const status = student.studentProfile?.workflowStatus;
    statusById.set(student._id, status);
    const email = student.studentProfile?.assignedAdvisor?.email;
    if (!email) {
      unassigned += 1;
      continue;
    }
    const entry = byEmail.get(email) ?? { total: 0 };
    entry.total += 1;
    const stage = stageOf(status);
    if (stage) entry[stage] = (entry[stage] ?? 0) + 1;
    byEmail.set(email, entry);
  }
  return { byEmail, statusById, unassigned, total: students?.length ?? 0 };
}

const waitingOn = (load) => ADVISOR_TURN.reduce((sum, key) => sum + (load?.[key] ?? 0), 0);

// REQ-11
// REQ-12
// REQ-13
export default function AdvisorsPage() {
  const [page, setPage] = useState(1);
  const [isAdding, setIsAdding] = useState(false);
  // false = closed, null = find by email (dialog)
  const [removing, setRemoving] = useState(false);
  // The row's advisor, looked up and waiting for confirmation in the black card
  const [confirming, setConfirming] = useState(null);
  const [lookingUp, setLookingUp] = useState('');
  const [filters, setFilters] = useState({ search: '' });
  const toast = useToast();
  const [notificationMessage, setNotificationMessage] = useState('');
  const { data, meta, loading, error, reload } = useFetch(
    () => advisorsApi.list(page, filters.search),
    [page, filters.search],
  );
  const workload = useFetch(loadWorkload, []);
  const summary = useMemo(() => summarize(workload.data), [workload.data]);
  const loadFor = (advisor) => (workload.data ? summary.byEmail.get(advisor.email) : undefined);
  const allShown = (data?.length ?? 0) >= (meta?.total ?? 0);

  // REQ-12: the row's Remove button loads who would become unassigned, then asks to confirm
  async function removeFromRow(advisor) {
    setLookingUp(advisor._id);
    try {
      const { data: found } = await advisorsApi.lookup(advisor.email);
      setConfirming(found);
    } catch (lookupError) {
      toast.error(lookupError);
    } finally {
      setLookingUp('');
    }
  }

  function afterChange(message) {
    setNotificationMessage(message);
    setRemoving(false);
    setConfirming(null);
    setPage(1);
    reload();
    workload.reload();
  }

  const workloadCell = (advisor, render) => {
    if (workload.loading && !workload.data) return '…';
    if (workload.error) return '—';
    return render(loadFor(advisor));
  };

  const columns = [
    {
      field: 'fullName',
      headerName: 'Advisor',
      render: (advisor) => <NameCode name={advisor.fullName} code={advisor.email} />,
    },
    {
      field: 'students',
      headerName: 'Students',
      align: 'right',
      numeric: true,
      render: (advisor) => workloadCell(advisor, (load) => load?.total ?? 0),
    },
    {
      field: 'done',
      headerName: 'Schedules done',
      minWidth: 140,
      render: (advisor) =>
        workloadCell(advisor, (load) =>
          load?.total ? (
            <Box sx={{ width: 120 }}>
              <Progress value={(load.processed ?? 0) / load.total} />
              <Box sx={{ fontSize: 13, color: 'text.secondary', mt: 0.5 }}>
                {load.processed ?? 0} of {load.total}
              </Box>
            </Box>
          ) : (
            <Box component="span" sx={{ color: 'text.secondary', fontSize: 13 }}>
              No students
            </Box>
          ),
        ),
    },
    {
      field: 'waiting',
      headerName: 'Waiting on them',
      render: (advisor) =>
        workloadCell(advisor, (load) => {
          const count = waitingOn(load);
          if (!count) return <Chip>0</Chip>;
          const notStarted = load?.notStarted ?? 0;
          return (
            <Tooltip title="Schedules not started yet or still in draft">
              <span>
                <Chip tone={notStarted === count ? 'red' : 'orange'}>
                  {notStarted === count ? `${count} · not started` : count}
                </Chip>
              </span>
            </Tooltip>
          );
        }),
    },
    {
      field: 'addedAt',
      headerName: 'Added',
      render: (advisor) => (
        <Box
          component="span"
          sx={{ fontFamily: monoFamily, fontSize: 13, color: 'text.secondary' }}
        >
          {formatDate(advisor.advisorProfile?.addedAt)}
        </Box>
      ),
    },
    {
      field: 'isActive',
      headerName: 'Account',
      render: (advisor) => (
        <StatusChip status={advisor.isActive ? 'ACTIVE' : 'INACTIVE'} size="small" />
      ),
    },
    {
      field: 'actions',
      headerName: '',
      align: 'right',
      render: (advisor) => (
        <Box sx={{ display: 'inline-flex', gap: 0.75 }}>
          <Button size="small" variant="outlined" href={`mailto:${advisor.email}`}>
            Email
          </Button>
          <Button
            size="small"
            color="error"
            variant="outlined"
            loading={lookingUp === advisor._id}
            disabled={Boolean(lookingUp)}
            onClick={() => removeFromRow(advisor)}
            aria-label={`Remove ${advisor.fullName}`}
          >
            Remove
          </Button>
        </Box>
      ),
    },
  ];

  const assignedHere = (data ?? []).reduce(
    (sum, advisor) => sum + (loadFor(advisor)?.total ?? 0),
    0,
  );

  return (
    <PageLayout
      title="Advisors"
      subtitle="Advisors currently in the advising system."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Advisors' }]}
      showSearch={false}
      actions={
        <>
          <BarSlot sx={{ width: { xs: '100%', sm: 320 } }}>
            <FilterBar
              values={filters}
              onChange={(next) => {
                setFilters(next);
                setPage(1);
              }}
              searchPlaceholder="Search advisors by name or GUC email"
            />
          </BarSlot>
          <Button variant="contained" startIcon={<AddRounded />} onClick={() => setIsAdding(true)}>
            Add advisor
          </Button>
        </>
      }
    >
      {notificationMessage && (
        <Alert severity="info" onClose={() => setNotificationMessage('')} sx={{ mb: 2 }}>
          {notificationMessage}
        </Alert>
      )}
      <Box
        className="page-fill"
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) 380px' },
        }}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, minHeight: 0 }}>
          <Panel flush aria-label="Advisors" sx={{ flex: '0 1 auto', minHeight: 0 }}>
            <DenseTable
              columns={columns}
              rows={data}
              loading={loading}
              error={error}
              onRetry={reload}
              page={page}
              total={meta?.total}
              onPageChange={setPage}
              serverPageSize={meta?.limit ?? 20}
              selectedId={confirming?._id}
              summary={
                typeof meta?.total === 'number'
                  ? `${meta.total} ${meta.total === 1 ? 'advisor' : 'advisors'} in the advising system${
                      workload.data && allShown ? ` · ${assignedHere} students` : ''
                    }`
                  : undefined
              }
              emptyTitle="No advisors in the advising system"
              emptyDescription="Add an advisor using their existing GUC email account."
            />
          </Panel>
          <WorkloadChart
            advisors={data ?? []}
            loadFor={loadFor}
            loading={workload.loading && !workload.data}
            error={workload.error}
            onRetry={workload.reload}
          />
        </Box>

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
          {confirming ? (
            <RemoveAdvisorCard
              key={confirming._id}
              advisor={confirming}
              statusById={summary.statusById}
              onCancel={() => setConfirming(null)}
              onRemoved={afterChange}
              onGone={() => {
                setConfirming(null);
                reload();
              }}
            />
          ) : (
            // The focal card: how many advisors the system has, and who can log in
            <InkPanel>
              <InkNumber label="Advisors in the system" value={meta?.total ?? 0} />
              <Box sx={{ mt: 1.5 }}>
                <InkRow
                  label={allShown ? 'Active accounts' : 'Active on this page'}
                  value={(data ?? []).filter((advisor) => advisor.isActive).length}
                  tone="green"
                />
                <InkRow
                  label={allShown ? 'Inactive accounts' : 'Inactive on this page'}
                  value={(data ?? []).filter((advisor) => !advisor.isActive).length}
                  tone="gold"
                />
                {workload.data && (
                  <>
                    <InkRow label="Advising students" value={summary.total} />
                    <InkRow
                      label="Without an advisor"
                      value={summary.unassigned}
                      tone={summary.unassigned ? 'red' : 'green'}
                    />
                  </>
                )}
              </Box>
            </InkPanel>
          )}
          <Panel>
            <PanelTitle>{confirming ? 'After removing' : 'Adding and removing'}</PanelTitle>
            <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
              {confirming
                ? `${confirming.fullName} gets an email and loses the advising pages. Their students become unassigned, with their history kept, until you assign a new advisor from Students.`
                : 'Add an advisor with their existing GUC email. Removing one keeps their history and emails them the outcome.'}
            </Typography>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: 1.5 }}>
              {confirming ? (
                <Button size="small" variant="outlined" component={RouterLink} to="/students">
                  Reassign students first
                </Button>
              ) : (
                <Button size="small" variant="outlined" onClick={() => setRemoving(null)}>
                  Remove advisor by email
                </Button>
              )}
            </Box>
          </Panel>
        </Box>
      </Box>
      {isAdding && (
        <AddAdvisorDialog
          onClose={() => setIsAdding(false)}
          onAdded={(message) => {
            setIsAdding(false);
            afterChange(message);
          }}
        />
      )}
      {removing !== false && (
        <RemoveAdvisorDialog
          key={removing?._id ?? 'find'}
          initialAdvisor={removing}
          onClose={() => setRemoving(false)}
          onRemoved={afterChange}
        />
      )}
    </PageLayout>
  );
}

/** Each advisor's students as one bar, split by where their schedules stand. */
function WorkloadChart({ advisors, loadFor, loading, error, onRetry }) {
  const rows = advisors
    .map((advisor) => ({ advisor, load: loadFor(advisor) }))
    .sort((a, b) => (b.load?.total ?? 0) - (a.load?.total ?? 0));
  const most = Math.max(1, ...rows.map((row) => row.load?.total ?? 0));
  return (
    <Panel
      className="page-fill"
      aria-label="Workload"
      sx={{ flex: '1 1 0', minHeight: 200, display: 'flex', flexDirection: 'column' }}
    >
      <PanelTitle
        action={
          <Box
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 1.5,
              fontSize: 13,
              color: 'text.secondary',
            }}
          >
            {STAGES.map((stage) => (
              <Box key={stage.key} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
                <Box sx={{ width: 10, height: 10, borderRadius: '3px', bgcolor: stage.color }} />
                {stage.label}
              </Box>
            ))}
          </Box>
        }
      >
        Workload
      </PanelTitle>
      {error ? (
        <ErrorState title="We couldn't load the workload" error={error} onRetry={onRetry} />
      ) : loading ? (
        <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
          Loading the workload…
        </Typography>
      ) : !rows.length ? (
        <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>
          No advisors to show on this page.
        </Typography>
      ) : (
        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            overflowY: 'auto',
          }}
        >
          {rows.map(({ advisor, load }, index) => (
            <Box
              key={advisor._id}
              sx={{
                flex: '1 1 0',
                minHeight: 44,
                display: 'grid',
                gridTemplateColumns: '130px minmax(0, 1fr) 36px',
                alignItems: 'center',
                gap: 1.5,
                borderTop: index ? rowRule : 0,
              }}
            >
              <Typography noWrap sx={{ fontSize: 14, fontWeight: 600 }}>
                {advisor.fullName}
              </Typography>
              {load?.total ? (
                <Box
                  role="img"
                  aria-label={STAGES.map((stage) => `${stage.label} ${load[stage.key] ?? 0}`).join(
                    ', ',
                  )}
                  sx={{
                    display: 'flex',
                    gap: '3px',
                    height: '60%',
                    maxHeight: 36,
                    minHeight: 16,
                    width: `${(load.total / most) * 100}%`,
                  }}
                >
                  {STAGES.filter((stage) => load[stage.key]).map((stage) => (
                    <Tooltip key={stage.key} title={`${stage.label}: ${load[stage.key]}`}>
                      <Box
                        sx={{ flex: load[stage.key], bgcolor: stage.color, borderRadius: '6px' }}
                      />
                    </Tooltip>
                  ))}
                </Box>
              ) : (
                <Typography sx={{ fontSize: 13, color: 'text.secondary' }}>No students</Typography>
              )}
              <Typography
                sx={{ fontWeight: 600, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}
              >
                {load?.total ?? 0}
              </Typography>
            </Box>
          ))}
        </Box>
      )}
    </Panel>
  );
}
