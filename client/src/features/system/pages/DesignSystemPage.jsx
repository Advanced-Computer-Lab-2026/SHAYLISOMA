// Living style guide — development builds only (/design-system).
// Every block here is a copy-paste example of the shared components (AGENTS.md §7).
import AccountBalanceWalletRounded from '@mui/icons-material/AccountBalanceWalletRounded';
import AddRounded from '@mui/icons-material/AddRounded';
import PendingActionsRounded from '@mui/icons-material/PendingActionsRounded';
import SchoolRounded from '@mui/icons-material/SchoolRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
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
import LoadingState from '../../../components/common/LoadingState';
import StatCard from '../../../components/common/StatCard';
import StatusChip from '../../../components/common/StatusChip';
import PageLayout from '../../../components/layout/PageLayout';
import { MAJORS, WORKFLOW_STATUSES } from '../../../constants/enums';
import { labelFor, optionsFor } from '../../../constants/labels';
import { useToast } from '../../../hooks/useToast';
import { HoverLift, Stagger, StaggerItem, useShake } from '../../../motion';
import { palette, slotTones, tones } from '../../../theme/tokens';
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
  { field: 'studentId', headerName: 'Student ID', sortable: true, numeric: true },
  { field: 'fullName', headerName: 'Full name', sortable: true },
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

function Section({ title, description, children }) {
  return (
    <Box component="section" sx={{ mb: 5 }}>
      <Typography variant="h6">{title}</Typography>
      {description && (
        <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>
          {description}
        </Typography>
      )}
      {children}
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
      subtitle="Shared components, tokens and motion. Development builds only."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Design system' }]}
      actions={
        <Button variant="contained" startIcon={<AddRounded />} onClick={() => setFormOpen(true)}>
          Primary action
        </Button>
      }
    >
      <Section
        title="Colour"
        description="From theme/tokens.js. Never hard-code colours in components."
      >
        <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 1 }}>
          {Object.entries(palette.primary).map(([step, hex]) => (
            <Box key={step} sx={{ width: 84 }}>
              <Box
                sx={{
                  height: 48,
                  borderRadius: 2,
                  bgcolor: hex,
                  border: 1,
                  borderColor: 'divider',
                }}
              />
              <Typography variant="caption" sx={{ display: 'block', mt: 0.5 }}>
                primary.{step}
              </Typography>
              <Typography sx={{ color: 'text.secondary' }} variant="caption">
                {hex}
              </Typography>
            </Box>
          ))}
          {[
            ['secondary', palette.secondary.main],
            ['success', palette.success],
            ['warning', palette.warning],
            ['error', palette.error],
            ['info', palette.info],
          ].map(([name, hex]) => (
            <Box key={name} sx={{ width: 84 }}>
              <Box sx={{ height: 48, borderRadius: 2, bgcolor: hex }} />
              <Typography variant="caption" sx={{ display: 'block', mt: 0.5 }}>
                {name}
              </Typography>
              <Typography sx={{ color: 'text.secondary' }} variant="caption">
                {hex}
              </Typography>
            </Box>
          ))}
        </Stack>
      </Section>

      <Section title="Typography" description="Inter Variable. Use variants, not font sizes.">
        <Card>
          <CardContent sx={{ display: 'grid', gap: 1 }}>
            <Typography variant="h4">h4 · Login headline, dashboard greeting</Typography>
            <Typography variant="h5">h5 · Page titles</Typography>
            <Typography variant="h6">h6 · Card and section titles</Typography>
            <Typography sx={{ color: 'text.secondary' }} variant="overline">
              overline · table group headers
            </Typography>
            <Typography variant="body1">
              body1 · Body text for paragraphs and descriptions.
            </Typography>
            <Typography variant="body2">body2 · Tables, forms and secondary text.</Typography>
            <Typography sx={{ color: 'text.secondary' }} variant="caption">
              caption · meta information, timestamps
            </Typography>
          </CardContent>
        </Card>
      </Section>

      <Section
        title="Buttons"
        description="Primary action top-right of the page header. Sentence-case verbs."
      >
        <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
          <Button variant="contained">Save draft</Button>
          <Button variant="outlined">Export</Button>
          <Button>Cancel</Button>
          <Button variant="contained" color="error">
            Delete course
          </Button>
          <Button variant="contained" size="small">
            Small
          </Button>
          <Button variant="contained" disabled>
            Disabled
          </Button>
        </Stack>
      </Section>

      <Section
        title="Status chips"
        description="Soft pills. Click the first chip to watch it crossfade."
      >
        <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', gap: 1, mb: 2 }}>
          <Box
            onClick={() => setStatusIndex((i) => (i + 1) % cycle.length)}
            sx={{ cursor: 'pointer' }}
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
        <Stack direction="row" spacing={1}>
          {Object.entries(slotTones).map(([type, tone]) => (
            <Box
              key={type}
              sx={{
                px: 1.5,
                py: 1,
                borderRadius: 1.5,
                bgcolor: tone.bg,
                color: tone.fg,
                borderLeft: `3px solid ${tone.border}`,
                fontSize: 13,
                fontWeight: 600,
              }}
            >
              {labelFor(type)} block
            </Box>
          ))}
          {Object.keys(tones).map((tone) => (
            <Box
              key={tone}
              sx={{
                px: 1.5,
                py: 1,
                borderRadius: 1.5,
                bgcolor: tones[tone].bg,
                color: tones[tone].fg,
                fontSize: 13,
              }}
            >
              {tone}
            </Box>
          ))}
        </Stack>
      </Section>

      <Section title="Stat cards" description="Numbers count up (AnimatedNumber).">
        <Box
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
          }}
        >
          <StatCard
            icon={SchoolRounded}
            label="Registered credit hours"
            value={28}
            sub="of 34 allowed"
          />
          <StatCard
            icon={AccountBalanceWalletRounded}
            label="Wallet balance"
            value={2400}
            format={formatMoney}
            tone="teal"
          />
          <StatCard
            icon={PendingActionsRounded}
            label="Requests awaiting action"
            value={7}
            tone="warning"
          />
        </Box>
      </Section>

      <Section
        title="Lists: FilterBar + DataTable"
        description="Search is debounced; rows stagger on first load only."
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

      <Section title="Details" description="DetailsCard for profile / course / offering pages.">
        <DetailsCard
          title="Student"
          action={<StatusChip status="GOOD_STANDING" />}
          items={[
            { label: 'Student ID', value: '64-12345' },
            { label: 'Major', value: 'CS' },
            { label: 'Current semester', value: 5 },
            { label: 'Assigned Advisor', value: 'Mona Hassan' },
            { label: 'Schedule status', value: <StatusChip status="PROCESSED" size="small" /> },
            { label: 'Notes', value: '' },
          ]}
        />
      </Section>

      <Section title="States" description="Every page shows one of these instead of a blank area.">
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

      <Section title="Feedback" description="Toasts, dialogs and the shake for rejected input.">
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
        description="Stagger + HoverLift. Hover the cards; replay the entrance."
      >
        <Button size="small" onClick={() => setReplayKey((k) => k + 1)} sx={{ mb: 1.5 }}>
          Replay
        </Button>
        <Stagger
          key={replayKey}
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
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
              <HoverLift>
                <CardContent>
                  <Typography variant="subtitle2">{label}</Typography>
                  <Typography sx={{ color: 'text.secondary' }} variant="caption">
                    Hover me
                  </Typography>
                </CardContent>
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
