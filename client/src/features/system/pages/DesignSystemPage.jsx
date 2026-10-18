// Living style guide — development builds only (/design-system).
// Every block here is a copy-paste example of the shared components (AGENTS.md §7).
import AccountBalanceWalletRounded from '@mui/icons-material/AccountBalanceWalletRounded';
import AddRounded from '@mui/icons-material/AddRounded';
import PendingActionsRounded from '@mui/icons-material/PendingActionsRounded';
import SchoolRounded from '@mui/icons-material/SchoolRounded';
import SearchOffRounded from '@mui/icons-material/SearchOffRounded';
import TaskAltRounded from '@mui/icons-material/TaskAltRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import { useSearchParams } from 'react-router';
import DesignDirection from '../components/DesignDirection';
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
import { FadeIn, HoverLift, Stagger, StaggerItem, useShake } from '../../../motion';
import { liquid, liveGradient, palette } from '../../../theme/tokens';
import { formatMoney } from '../../../utils/format';

const FIRST = [
  'Ali',
  'Farida',
  'Omar',
  'Laila',
  'Youssef',
  'Nour',
  'Hana',
  'Karim',
  'Mariam',
  'Seif',
  'Salma',
  'Ziad',
  'Jana',
  'Hassan',
];
const LAST = [
  'Hamdy',
  'Samir',
  'Khaled',
  'Mahmoud',
  'Adel',
  'Hesham',
  'Tarek',
  'Fouad',
  'Nabil',
  'Ezzat',
];
const STATUSES = [
  'SCHEDULE_ASSIGNED',
  'READY_FOR_STUDENT_REVIEW',
  'DRAFT',
  'PENDING_APPROVAL',
  'PROCESSED',
  'REOPENED',
  'AWAITING_PAYMENT_CHOICE',
];
// 34 made-up students, so the list pages (10 a page)
const SAMPLE_STUDENTS = Array.from({ length: 34 }, (_, i) => [
  `${55 + (i % 8)}-${String(1001 + i * 137).padStart(4, '0')}`,
  `${FIRST[i % FIRST.length]} ${LAST[(i * 3) % LAST.length]}`,
  i % 3 ? 'CS' : 'DMET',
  3 + (i % 6),
  STATUSES[i % STATUSES.length],
]).map(([studentId, fullName, major, currentSemester, workflowStatus]) => ({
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

// Sample week for the grid: [day index, slot index (0–4), span, type, name, code, room, state]
const WEEK = [
  [0, 0, 1, 'LECTURE', 'Visualization and Animation', 'DMET 702', 'H14'],
  [0, 1, 1, 'TUTORIAL', 'Visualization and Animation', 'DMET 702', 'C7.203'],
  [1, 1, 1, 'LECTURE', 'Video and Audio Technology', 'DMET 703', 'H13'],
  [1, 2, 1, 'LECTURE', 'Multimedia & Networking', 'DMET 704', 'H12'],
  [2, 2, 2, 'LAB', 'Advanced Media Lab', 'DMET 706', 'C7.02'],
  [3, 0, 1, 'LAB', 'Visualization and Animation', 'DMET 702', 'C6.05', 'past'],
  [3, 3, 1, 'TUTORIAL', 'Multimedia & Networking', 'DMET 704', 'C3.201', 'next'],
  [5, 0, 1, 'LECTURE', 'Video and Audio Technology', 'DMET 703', 'H13'],
];
const DAYS = ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'];
const SLOTS = [
  ['1st', '08:15'],
  ['2nd', '10:00'],
  ['3rd', '11:45'],
  ['4th', '13:45'],
  ['5th', '15:45'],
];
const TODAY = 3; // Tuesday
const DAY_OFF = 4; // Wednesday

function Section({ title, description, children }) {
  const [params] = useSearchParams();
  if (params.get('tab') !== title.toLowerCase().replaceAll(' ', '-')) return null;
  return (
    <Box component="section" sx={{ mb: 3 }}>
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
  const [params, setParams] = useSearchParams();
  const sections = [
    'Direction',
    'Colour',
    'Type',
    'Actions',
    'Status',
    'The rail',
    'The grid',
    'Numbers',
    'Lists',
    'Details',
    'States',
    'Feedback',
    'Motion',
  ];
  const selected = sections
    .map((label) => label.toLowerCase().replaceAll(' ', '-'))
    .includes(params.get('tab'))
    ? params.get('tab')
    : 'direction';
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
      subtitle="Flat glass, confident colour. Review the visual direction, then explore the components."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Design system' }]}
      actions={
        <Button variant="contained" startIcon={<AddRounded />} onClick={() => setFormOpen(true)}>
          Primary action
        </Button>
      }
    >
      <Tabs
        value={selected}
        variant="scrollable"
        scrollButtons="auto"
        aria-label="Design system sections"
        onChange={(_, value) =>
          setParams((current) => {
            const next = new URLSearchParams(current);
            next.set('tab', value);
            return next;
          })
        }
        sx={{ mb: 3 }}
      >
        {sections.map((label) => (
          <Tab key={label} label={label} value={label.toLowerCase().replaceAll(' ', '-')} />
        ))}
      </Tabs>
      {selected === 'direction' && <DesignDirection />}
      <Section
        title="Colour"
        description="Ink and greys carry the interface; primary buttons are ink. GUC red marks links, focus, the active page and anything new; gold is warm punctuation; the red → gold gradient marks progress. Every surface is liquid glass over a neutral page lit with faint red, gold and rose."
      >
        <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 2 }}>
          <Swatch name="Ink" value={palette.ink[900]} dark />
          <Swatch name="Surface" value={palette.background} />
          <Swatch name="Liquid glass" value={liquid.card.background} />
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
        description="Flat liquid glass, no 3D: a see-through tint over a blur with a hairline edge. No gloss, bevel, shadow or lift; hover deepens the tint, press dips to 0.98. One ink primary per page, top right; clear glass for the rest."
      >
        <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
          <Button variant="contained">Process schedule</Button>
          <Button variant="outlined">Save draft</Button>
          <Button>Cancel</Button>
          <Button variant="contained" color="secondary" startIcon={<AddRounded />}>
            Add offering
          </Button>
          <Button variant="contained" color="error">
            Delete course
          </Button>
          <Button variant="contained" color="success">
            Approve
          </Button>
          <Button variant="outlined" color="error">
            Reject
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
        description="Flat tinted pills with a dot. Anything waiting on someone (in review, pending) pulses. Click the first one to watch the colour crossfade."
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
        description="Progress through time. A flat track fills red → gold up to the current step; every step is a flat circle, and the current one sends out ripples."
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
        description="Days down the left, GUC's five slots across. Every block shows the course name, with its code smaller underneath; blocks are coloured by session type: lecture red, tutorial rose, lab gold."
      >
        <Card sx={{ p: { xs: 2, md: 3 }, overflowX: 'auto' }}>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: '112px repeat(5, minmax(150px, 1fr))',
              gridTemplateRows: '44px repeat(6, 76px)',
              gap: 1,
              minWidth: 880,
            }}
          >
            {SLOTS.map(([slot, time], i) => (
              <Box
                key={slot}
                sx={{ gridColumn: i + 2, gridRow: 1, alignSelf: 'center', textAlign: 'center' }}
              >
                <Typography sx={{ fontSize: '0.875rem', fontWeight: 600 }}>{slot}</Typography>
                <Typography variant="mono" sx={{ color: 'text.secondary' }}>
                  {time}
                </Typography>
              </Box>
            ))}
            {DAYS.map((day, i) => (
              <Box
                key={day}
                sx={{
                  ...(i === TODAY && liquid.tile),
                  gridColumn: 1,
                  gridRow: i + 2,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1,
                  px: 1.5,
                  borderRadius: '14px',
                }}
              >
                {i === TODAY && (
                  <Box
                    sx={{
                      width: 7,
                      height: 7,
                      borderRadius: '50%',
                      background: liveGradient,
                      flexShrink: 0,
                    }}
                  />
                )}
                <Typography
                  sx={{
                    fontSize: '0.9375rem',
                    fontWeight: i === TODAY ? 700 : 500,
                    color: i === TODAY ? 'accent.700' : 'text.primary',
                  }}
                >
                  {day}
                </Typography>
              </Box>
            ))}
            {/* Empty slots: faint glass wells */}
            {DAYS.flatMap((day, d) =>
              d === DAY_OFF
                ? []
                : SLOTS.map(([slot], i) => (
                    <Box
                      key={`${day}-${slot}`}
                      sx={{
                        gridColumn: i + 2,
                        gridRow: d + 2,
                        borderRadius: '14px',
                        ...liquid.groove,
                        opacity: 0.55,
                      }}
                    />
                  )),
            )}
            <Box
              sx={{
                ...liquid.tile,
                gridColumn: '2 / span 5',
                gridRow: DAY_OFF + 2,
                borderRadius: '14px',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary', fontWeight: 500 }}>
                Day off
              </Typography>
            </Box>
            {WEEK.map(([day, slot, span, type, name, code, room, state], index) => (
              <FadeIn
                key={`${day}-${slot}`}
                variant="pop"
                delay={0.1 + index * 0.05}
                sx={{ gridColumn: `${slot + 2} / span ${span}`, gridRow: day + 2, display: 'grid' }}
              >
                <SlotBlock
                  name={name}
                  code={code}
                  type={type}
                  room={room}
                  time={SLOTS[slot][1]}
                  state={state}
                />
              </FadeIn>
            ))}
          </Box>
        </Card>
      </Section>

      <Section
        title="Numbers"
        description="Flat liquid-glass stat cards: a soft tint of the tone sits behind the glass and drifts toward the cursor; numbers count up and progress fills a flat track."
      >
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
            sub="Oldest waiting 2 days"
          />
          <StatCard
            icon={TaskAltRounded}
            label="Schedules processed"
            value={128}
            suffix="/ 140"
            progress={128 / 140}
            tone="success"
          />
        </Box>
      </Section>

      <Section
        title="Lists"
        description="FilterBar (search is debounced) + DataTable in liquid glass, with larger type. Long lists are split into pages of 10 with a flat pager; rows stagger in on the first load only."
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

      <Section
        title="Details"
        description="Every field is its own glass tile; values are large enough to read at a glance."
      >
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
        description="Never a blank page. Empty and error states float a flat glass circle with dots orbiting it (the error one is tinted red and wobbles as it arrives); loading shows glass skeletons with light sweeping across."
      >
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { md: '1fr 1fr 1fr' } }}>
          <Card>
            <EmptyState
              icon={SearchOffRounded}
              title="No students match"
              description="Try a different search or clear the filters."
            />
          </Card>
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
        <Box sx={{ mt: 2, display: 'grid', gap: 2, gridTemplateColumns: { md: '3fr 2fr' } }}>
          <LoadingState variant="table" rows={3} />
          <LoadingState variant="details" rows={4} />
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
        description='Cards land like drops of liquid (Stagger with variant="drop"). Everything stays flat (2D): hover one and the glass brightens, a soft glare follows the cursor and the edge turns faintly red; press it and it dips.'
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
          {['Course catalogue', 'Offerings', 'Tutorials', 'Students', 'Advisors', 'Transcript'].map(
            (label, index) => (
              <StaggerItem key={label} index={index} variant="drop">
                <HoverLift sx={{ p: 2.75, minHeight: 110 }}>
                  <Typography variant="h6">{label}</Typography>
                  <Typography variant="mono" sx={{ fontSize: 11, color: 'text.secondary' }}>
                    HOVER ME
                  </Typography>
                </HoverLift>
              </StaggerItem>
            ),
          )}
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
