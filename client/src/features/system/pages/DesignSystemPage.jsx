// Living style guide — development builds only (/design-system).
// Every block here is a copy-paste example of the shared components (AGENTS.md §7).
import AccountBalanceWalletRounded from '@mui/icons-material/AccountBalanceWalletRounded';
import AddRounded from '@mui/icons-material/AddRounded';
import PendingActionsRounded from '@mui/icons-material/PendingActionsRounded';
import SchoolRounded from '@mui/icons-material/SchoolRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useMemo, useState } from 'react';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import DataTable from '../../../components/common/DataTable';
import DetailsCard from '../../../components/common/DetailsCard';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import FilterBar from '../../../components/common/FilterBar';
import FormDialog from '../../../components/common/FormDialog';
import GradientText from '../../../components/common/GradientText';
import HistoryRail from '../../../components/common/HistoryRail';
import LoadingState from '../../../components/common/LoadingState';
import Rail from '../../../components/common/Rail';
import SlotBlock from '../../../components/common/SlotBlock';
import StatCard from '../../../components/common/StatCard';
import StatusChip from '../../../components/common/StatusChip';
import PageLayout from '../../../components/layout/PageLayout';
import { MAJORS, WORKFLOW_STATUSES } from '../../../constants/enums';
import { optionsFor } from '../../../constants/labels';
import { useToast } from '../../../hooks/useToast';
import { HoverLift, Stagger, StaggerItem, useShake } from '../../../motion';
import { glass, liveGradient, palette } from '../../../theme/tokens';
import { formatMoney } from '../../../utils/format';

const SAMPLE_STUDENTS = [
  ['58-1001', 'Ali Hamdy', 'CS', 5, 'SCHEDULE_ASSIGNED'],
  ['55-2001', 'Farida Samir', 'DMET', 7, 'READY_FOR_STUDENT_REVIEW'],
  ['61-3102', 'Omar Khaled', 'CS', 3, 'DRAFT'],
  ['59-4410', 'Laila Mahmoud', 'DMET', 6, 'PENDING_APPROVAL'],
  ['57-1287', 'Youssef Adel', 'CS', 8, 'PROCESSED'],
  ['62-0931', 'Nour Hesham', 'CS', 4, 'REOPENED'],
  ['60-5561', 'Hana Tarek', 'DMET', 5, 'AWAITING_PAYMENT_CHOICE'],
].map(([studentId, fullName, major, currentSemester, workflowStatus]) => ({
  _id: studentId,
  studentId,
  fullName,
  major,
  currentSemester,
  workflowStatus,
}));

const columns = [
  {
    field: 'studentId',
    headerName: 'Student ID',
    sortable: true,
    render: (row) => <Typography variant="mono">{row.studentId}</Typography>,
  },
  {
    field: 'fullName',
    headerName: 'Full name',
    sortable: true,
    render: (row) => (
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {row.fullName}
      </Typography>
    ),
  },
  { field: 'major', headerName: 'Major', sortable: true },
  {
    field: 'currentSemester',
    headerName: 'Semester',
    sortable: true,
    align: 'right',
    numeric: true,
  },
  {
    field: 'workflowStatus',
    headerName: 'Workflow status',
    render: (row) => <StatusChip status={row.workflowStatus} size="small" />,
  },
];

// Sample week for the SlotBlock demo: [day column, slot row, span, type, code, room, state]
const WEEK = [
  [2, 2, 1, 'LECTURE', 'DMET 702', 'H14'],
  [2, 3, 1, 'TUTORIAL', 'DMET 702', 'C7.203'],
  [3, 3, 1, 'LECTURE', 'DMET 703', 'H13'],
  [3, 4, 1, 'LECTURE', 'DMET 704', 'H12'],
  [4, 4, 2, 'LAB', 'DMET 706', 'C7.02'],
  [5, 2, 1, 'LAB', 'DMET 702', 'C6.05', 'past'],
  [5, 5, 1, 'TUTORIAL', 'DMET 704', 'C3.201', 'next'],
  [7, 2, 1, 'LECTURE', 'DMET 703', 'H13'],
];
const DAYS = ['SAT', 'SUN', 'MON', 'TUE', 'WED', 'THU'];
const TIMES = ['08:15', '10:00', '11:45', '13:45', '15:45'];

function Section({ title, description, children }) {
  return (
    <Box component="section" sx={{ mb: 7 }}>
      <Typography variant="overline" component="h2" sx={{ color: 'text.secondary' }}>
        {title}
      </Typography>
      {description && (
        <Typography sx={{ color: 'text.secondary', mt: 0.5, mb: 2.5 }}>{description}</Typography>
      )}
      {children}
    </Box>
  );
}

function Swatch({ name, value, dark }) {
  return (
    <Box sx={{ width: 104 }}>
      <Box
        sx={{
          height: 60,
          borderRadius: '16px',
          background: value,
          border: dark ? 0 : 1,
          borderColor: 'divider',
        }}
      />
      <Typography variant="body2" sx={{ fontWeight: 600, mt: 1 }}>
        {name}
      </Typography>
      <Typography variant="mono" sx={{ fontSize: 11, color: 'text.secondary' }}>
        {value.startsWith('#') ? value : 'gradient'}
      </Typography>
    </Box>
  );
}

export default function DesignSystemPage() {
  const toast = useToast();
  const [filters, setFilters] = useState({ search: '', major: '', workflowStatus: '' });
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [statusIndex, setStatusIndex] = useState(0);
  const [replayKey, setReplayKey] = useState(0);
  const [shakeScope, shake] = useShake();

  const cycle = ['DRAFT', 'READY_FOR_STUDENT_REVIEW', 'PENDING_APPROVAL', 'PROCESSED', 'REOPENED'];

  const rows = useMemo(() => {
    const term = filters.search.toLowerCase();
    return SAMPLE_STUDENTS.filter(
      (s) =>
        (!term || `${s.fullName} ${s.studentId}`.toLowerCase().includes(term)) &&
        (!filters.major || s.major === filters.major) &&
        (!filters.workflowStatus || s.workflowStatus === filters.workflowStatus),
    );
  }, [filters]);

  return (
    <PageLayout
      title="Design system"
      subtitle="GUC Glass: every shared component, token and motion pattern. Development builds only. Full style guide: the Advisa projects in Claude Design."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Design system' }]}
      actions={
        <Button variant="contained" startIcon={<AddRounded />} onClick={() => setFormOpen(true)}>
          Primary action
        </Button>
      }
    >
      <Section
        title="Colour"
        description="Ink and greys carry the interface; primary buttons are ink. GUC red marks links, focus, the active page and anything new; gold is warm punctuation; the red → gold gradient marks progress. Every surface is frosted glass over a neutral grey page."
      >
        <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 2 }}>
          <Swatch name="Ink" value={palette.ink[900]} dark />
          <Swatch name="Surface" value={palette.background} />
          <Swatch name="Glass" value={glass.card.background} />
          <Swatch name="Text 2" value={palette.text.secondary} dark />
          <Swatch name="GUC red" value={palette.accent[500]} dark />
          <Swatch name="Gold" value={palette.ember[500]} />
          <Swatch name="Link" value={palette.accent.link} dark />
          <Swatch name="Progress" value={liveGradient} dark />
        </Stack>
      </Section>

      <Section
        title="Type"
        description="Geist for words, Geist Mono for data: codes, rooms, times, IDs, money."
      >
        <Card sx={{ p: 4, display: 'grid', gap: 2 }}>
          <Typography variant="h1">
            Advising, <GradientText>simplified.</GradientText>
          </Typography>
          <Typography variant="h3">h3 · Greeting and hero lines</Typography>
          <Typography variant="h4">h4 · Page titles</Typography>
          <Typography variant="h6">h6 · Card titles</Typography>
          <Typography>body1 · Descriptions and paragraphs stay calm and readable.</Typography>
          <Typography variant="body2">body2 · Tables, forms and secondary text.</Typography>
          <Typography variant="overline" sx={{ color: 'text.secondary' }}>
            overline · section labels and table headers
          </Typography>
          <Typography variant="mono" sx={{ fontSize: 20, fontWeight: 600 }}>
            CSEN 301 · H14 · 08:15 · 64-12345 · {formatMoney(2400)}
          </Typography>
        </Card>
      </Section>

      <Section
        title="Actions"
        description="Pill buttons: hover lifts 1px, press sinks to 0.97. One ink primary per page, top right."
      >
        <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
          <Button variant="contained">Process schedule</Button>
          <Button variant="outlined">Save draft</Button>
          <Button>Cancel</Button>
          <Button variant="contained" color="error">
            Delete course
          </Button>
          <Button variant="contained" size="small">
            Small
          </Button>
          <Button variant="contained" size="large">
            Large
          </Button>
          <Button variant="contained" disabled>
            Disabled
          </Button>
        </Stack>
      </Section>

      <Section
        title="Status"
        description="Soft pills. Click the first one to watch the colour crossfade."
      >
        <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 1 }}>
          <Box
            component="button"
            type="button"
            onClick={() => setStatusIndex((i) => (i + 1) % cycle.length)}
            sx={{ all: 'unset', cursor: 'pointer', borderRadius: 999 }}
          >
            <StatusChip status={cycle[statusIndex]} />
          </Box>
          {Object.values(WORKFLOW_STATUSES).map((status) => (
            <StatusChip key={status} status={status} />
          ))}
          {['PENDING', 'APPROVED', 'REJECTED', 'ACTIVE', 'INACTIVE', 'PROBATION', 'REFUNDED'].map(
            (s) => (
              <StatusChip key={s} status={s} />
            ),
          )}
        </Stack>
      </Section>

      <Section
        title="The rail"
        description="Progress through time. The line draws in; the current step breathes."
      >
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: '3fr 2fr' } }}>
          <Card sx={{ p: 3.5, display: 'grid', gap: 4 }}>
            <Rail
              key={`a-${replayKey}`}
              steps={[
                { label: 'Draft', caption: '24 SEP', state: 'done' },
                { label: 'Ready for review', caption: 'NOW', state: 'current' },
                { label: 'Pending approval', state: 'upcoming' },
                { label: 'Processed', state: 'upcoming' },
              ]}
            />
            <Rail
              key={`b-${replayKey}`}
              steps={[
                { label: 'Term start', caption: '19 SEP', state: 'done' },
                { label: 'Today', caption: '29 SEP', state: 'current' },
                { label: 'Advising deadline', caption: '12 OCT', state: 'deadline' },
                { label: 'Teaching ends', caption: 'JAN', state: 'upcoming' },
              ]}
            />
            <Button
              size="small"
              onClick={() => setReplayKey((k) => k + 1)}
              sx={{ justifySelf: 'start' }}
            >
              Replay
            </Button>
          </Card>
          <Card sx={{ p: 3.5 }}>
            <Typography variant="h6" sx={{ mb: 2.5 }}>
              History
            </Typography>
            <HistoryRail
              key={`h-${replayKey}`}
              items={[
                {
                  title: 'Schedule processed · v2',
                  meta: 'KARIM MANSOUR · 26 SEP 14:02',
                  tone: 'ink',
                },
                {
                  title: 'Slot change approved',
                  detail: 'Lab moved to group 4.',
                  meta: 'MONA HASSAN · 25 SEP 09:12',
                  tone: 'success',
                },
                {
                  title: 'Reopened: wrong lab group',
                  meta: 'MONA HASSAN · 24 SEP 10:31',
                  tone: 'special',
                },
              ]}
            />
          </Card>
        </Box>
      </Section>

      <Section
        title="The grid"
        description="Timetable blocks are coloured by session type: lecture red, tutorial rose, lab gold. The GUC week runs Sat–Thu."
      >
        <Card sx={{ p: 3 }}>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: '56px repeat(6, minmax(0, 1fr))',
              gridTemplateRows: '28px repeat(5, 48px)',
              gap: 0.75,
            }}
          >
            <Box
              sx={{
                gridColumn: 5,
                gridRow: '1 / span 6',
                borderRadius: '14px',
                bgcolor: 'accent.50',
              }}
            />
            <Box
              sx={{
                gridColumn: 6,
                gridRow: '2 / span 5',
                borderRadius: '14px',
                border: '1px dashed',
                borderColor: 'grey.200',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              <Typography variant="overline" sx={{ color: 'text.secondary' }}>
                Day off
              </Typography>
            </Box>
            {DAYS.map((day, i) => (
              <Typography
                key={day}
                variant="overline"
                sx={{
                  gridColumn: i + 2,
                  gridRow: 1,
                  textAlign: 'center',
                  alignSelf: 'center',
                  color: i === 3 ? 'accent.700' : 'text.secondary',
                  fontWeight: i === 3 ? 600 : 500,
                }}
              >
                {day}
              </Typography>
            ))}
            {TIMES.map((time, i) => (
              <Typography
                key={time}
                variant="mono"
                sx={{
                  gridColumn: 1,
                  gridRow: i + 2,
                  alignSelf: 'center',
                  fontSize: 11,
                  color: 'text.secondary',
                }}
              >
                {time}
              </Typography>
            ))}
            {WEEK.map(([col, row, span, type, code, room, state]) => (
              <SlotBlock
                key={`${col}-${row}`}
                code={code}
                type={type}
                room={room}
                state={state}
                sx={{ gridColumn: col, gridRow: `${row} / span ${span}` }}
              />
            ))}
          </Box>
        </Card>
      </Section>

      <Section title="Numbers" description="StatCard counts up; progress bars grow in.">
        <Box
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))',
          }}
        >
          <StatCard
            icon={SchoolRounded}
            label="Registered credit hours"
            value={19}
            suffix="/ 21"
            progress={19 / 21}
            sub="Probation allowance, semester 7"
            tone="live"
          />
          <StatCard
            icon={AccountBalanceWalletRounded}
            label="Wallet balance"
            value={2400}
            format={formatMoney}
            tone="ink"
          />
          <StatCard
            icon={PendingActionsRounded}
            label="Requests awaiting you"
            value={7}
            tone="warning"
          />
        </Box>
      </Section>

      <Section
        title="Lists"
        description="FilterBar (search is debounced) + DataTable (rows stagger on first load only)."
      >
        <FilterBar
          values={filters}
          onChange={setFilters}
          searchPlaceholder="Search by name or student ID"
          filters={[
            { name: 'major', label: 'Major', options: optionsFor(MAJORS) },
            {
              name: 'workflowStatus',
              label: 'Workflow status',
              options: optionsFor(WORKFLOW_STATUSES),
              minWidth: 200,
            },
          ]}
          resultCount={rows.length}
          resultLabel="students"
        />
        <DataTable
          columns={columns}
          rows={rows}
          onRowClick={(row) => toast.info(`Open ${row.fullName}`)}
          emptyTitle="No students match these filters"
          emptyDescription="Try a different search or clear the filters."
        />
      </Section>

      <Section title="Details">
        <DetailsCard
          title="Student"
          action={<StatusChip status="GOOD_STANDING" />}
          items={[
            { label: 'Student ID', value: <Typography variant="mono">64-12345</Typography> },
            { label: 'Major', value: 'CS' },
            { label: 'Current semester', value: 5 },
            { label: 'Assigned Advisor', value: 'Mona Hassan' },
            { label: 'Schedule status', value: <StatusChip status="PROCESSED" size="small" /> },
            { label: 'Notes', value: '' },
          ]}
        />
      </Section>

      <Section
        title="States"
        description="Never a blank page: empty, error and loading all have a designed state."
      >
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: '1fr 1fr' } }}>
          <Card>
            <EmptyState
              title="No offerings yet"
              description="Create the first course offering for this term."
              action={
                <Button variant="contained" size="small">
                  Add offering
                </Button>
              }
            />
          </Card>
          <Card>
            <ErrorState
              message="The server didn't respond."
              onRetry={() => toast.info('Retrying…')}
            />
          </Card>
        </Box>
        <Box sx={{ mt: 2 }}>
          <LoadingState variant="table" rows={3} />
        </Box>
      </Section>

      <Section
        title="Feedback"
        description="Dark glass toasts, glass-sheet dialogs, and the shake for rejected input."
      >
        <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
          <Button variant="outlined" onClick={() => toast.success('Course created')}>
            Success toast
          </Button>
          <Button variant="outlined" onClick={() => toast.error('This slot is full')}>
            Error toast
          </Button>
          <Button variant="outlined" onClick={() => setConfirmOpen(true)}>
            Confirm dialog
          </Button>
          <Button variant="outlined" onClick={() => setFormOpen(true)}>
            Form dialog
          </Button>
          <Box ref={shakeScope}>
            <Button variant="outlined" color="error" onClick={shake}>
              Shake me
            </Button>
          </Box>
        </Stack>
      </Section>

      <Section
        title="Motion"
        description="Stagger + HoverLift. Hover the cards: they lift and a soft light follows the cursor."
      >
        <Button size="small" onClick={() => setReplayKey((k) => k + 1)} sx={{ mb: 1.5 }}>
          Replay
        </Button>
        <Stagger
          key={replayKey}
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
          }}
        >
          {[
            'Course catalogue',
            'Offerings',
            'Schedule groups',
            'Students',
            'Advisors',
            'Transcript',
          ].map((label, index) => (
            <StaggerItem key={label} index={index}>
              <HoverLift sx={{ p: 2.75 }}>
                <Typography variant="h6">{label}</Typography>
                <Typography variant="mono" sx={{ fontSize: 11, color: 'text.secondary' }}>
                  HOVER ME
                </Typography>
              </HoverLift>
            </StaggerItem>
          ))}
        </Stagger>
      </Section>

      <ConfirmDialog
        open={confirmOpen}
        title="Deactivate this account?"
        message="Ali Hamdy won't be able to log in until the account is activated again."
        confirmLabel="Deactivate"
        destructive
        onConfirm={() => {
          setConfirmOpen(false);
          toast.success('Account deactivated');
        }}
        onClose={() => setConfirmOpen(false)}
      />
      <FormDialog
        open={formOpen}
        title="Add course"
        description="Courses appear in the catalogue immediately."
        submitLabel="Add course"
        onSubmit={() => {
          setFormOpen(false);
          toast.success('Course created');
        }}
        onClose={() => setFormOpen(false)}
      >
        <TextField label="Course code" placeholder="CSEN 301" helperText=" " required />
        <TextField label="Course name" helperText=" " required />
      </FormDialog>
    </PageLayout>
  );
}
