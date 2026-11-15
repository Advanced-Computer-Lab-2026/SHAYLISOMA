import { useState } from 'react';
import { Box, Button, Stack, TablePagination, Typography, useMediaQuery } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import PageLayout from '../../../components/layout/PageLayout';
import DenseTable from '../../../components/layout/DenseTable';
import { NameCode, Panel, PanelBar, PillTabs } from '../../../components/layout/surfaces';
import StatusChip from '../../../components/common/StatusChip';
import LoadingState from '../../../components/common/LoadingState';
import ErrorState from '../../../components/common/ErrorState';
import StackedRows from '../../schedules/components/StackedRows';
import { useFetch } from '../../../hooks/useFetch';
import { REQUEST_STATUSES } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { formatDateTime, formatShortDateTime } from '../../../utils/format';
import { schedulesApi } from '../../schedules/api';
import ClassChip from '../../registration/components/ClassChip';
import WeekBand from '../../registration/components/WeekBand';
import { slotChangeRequestsApi } from '../api';
import SlotChangeRequestForm from '../components/SlotChangeRequestForm';
import WithdrawRequestButton from '../components/WithdrawRequestButton';

// One server page holds a student's whole history in practice; the status tabs filter it
const LIMIT = 100;
const TABS = [
  'ALL',
  REQUEST_STATUSES.PENDING,
  REQUEST_STATUSES.APPROVED,
  REQUEST_STATUSES.REJECTED,
  REQUEST_STATUSES.WITHDRAWN,
];

// REQ-41, REQ-42
function RequestActions({ request, onChanged }) {
  return (
    <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
      <WithdrawRequestButton request={request} onChanged={onChanged} />
      <Button
        component={RouterLink}
        to={`/slot-change-requests/${request._id}`}
        variant="outlined"
        size="small"
      >
        Details
      </Button>
    </Stack>
  );
}

// A slot as its colour chip, then when it meets
function SlotCell({ slot }) {
  if (!slot) return '—';
  const first = slot.meetings?.[0];
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
      <ClassChip type={slot.type} group={slot.groupNumber} />
      {first && (
        <Typography component="span" sx={{ fontSize: 13, color: 'text.secondary' }}>
          {labelFor(first.day).slice(0, 3)} {first.startTime}
          {slot.meetings.length > 1 ? ` +${slot.meetings.length - 1}` : ''}
        </Typography>
      )}
    </Box>
  );
}

const columns = (onChanged) => [
  {
    field: 'course',
    headerName: 'Course',
    render: (row) =>
      row.originalSlot?.course ? (
        <NameCode
          name={row.originalSlot.course.name || row.originalSlot.course.code}
          code={row.originalSlot.course.code}
        />
      ) : (
        'Unavailable'
      ),
  },
  { field: 'from', headerName: 'From', render: (row) => <SlotCell slot={row.originalSlot} /> },
  {
    field: 'to',
    headerName: 'To',
    render: (row) =>
      row.status === REQUEST_STATUSES.APPROVED ? <SlotCell slot={row.replacementSlot} /> : '—',
  },
  {
    field: 'status',
    headerName: 'Status',
    wrap: true,
    render: (row) => (
      <>
        <StatusChip status={row.status} size="small" />
        {/* Why it was turned down, under the chip */}
        {row.status === REQUEST_STATUSES.REJECTED && row.responseNote && (
          <Typography
            sx={{ fontSize: 12.5, color: 'text.secondary', mt: 0.5, maxWidth: 180 }}
            noWrap
            title={row.responseNote}
          >
            {row.responseNote}
          </Typography>
        )}
      </>
    ),
  },
  {
    field: 'createdAt',
    headerName: 'Submitted',
    sortable: true,
    render: (row) => (
      <Typography component="span" sx={{ fontSize: 13, color: 'text.secondary' }}>
        {formatShortDateTime(row.createdAt)}
      </Typography>
    ),
  },
  {
    field: 'details',
    headerName: '',
    align: 'right',
    render: (row) => <RequestActions request={row} onChanged={onChanged} />,
  },
];

// REQ-40, REQ-41, REQ-42
// One screen (docs/approved-designs/SlotChanges): the requests and the week on the left, the
// "Move a class" form as the black panel on the right.
export default function SlotChangeRequestsPage() {
  const [page, setPage] = useState(1);
  const [tab, setTab] = useState('ALL');
  const [pickedSlot, setPickedSlot] = useState('');
  const phone = useMediaQuery((theme) => theme.breakpoints.down('sm'));
  const options = useFetch(() => slotChangeRequestsApi.options());
  const requests = useFetch(
    () => slotChangeRequestsApi.list({ page, limit: phone ? 20 : LIMIT, sort: '-createdAt' }),
    [page, phone],
  );
  // The week is context only; the page works without it
  const week = useFetch(() => schedulesApi.mine().catch(() => ({ data: null })));
  const schedule = week.data?.schedule;
  const workflowStatus = week.data?.student?.studentProfile?.workflowStatus;

  function submitted() {
    setPage(1);
    requests.reload();
    options.reload();
  }

  const all = requests.data ?? [];
  const total = requests.meta?.total ?? 0;
  // Past one server page the tabs could miscount, so the table pages on the server instead
  const serverPaged = total > LIMIT;
  const counts = Object.fromEntries(
    TABS.map((status) => [
      status,
      status === 'ALL' ? all.length : all.filter((r) => r.status === status).length,
    ]),
  );
  const shown = tab === 'ALL' || serverPaged ? all : all.filter((r) => r.status === tab);
  // The week rings the class being asked about: the one picked in the form, else the newest pending
  const pending = all.find((r) => r.status === REQUEST_STATUSES.PENDING);
  const ringed = pickedSlot
    ? options.data?.slots?.find((slot) => slot._id === pickedSlot)
    : pending?.originalSlot;

  const form = options.loading ? (
    <LoadingState />
  ) : options.error ? (
    <ErrorState error={options.error} onRetry={options.reload} />
  ) : (
    <SlotChangeRequestForm
      options={options.data}
      onSubmitted={submitted}
      onRecheck={options.reload}
      onSlotChange={setPickedSlot}
    />
  );

  return (
    <PageLayout
      title="Slot-change requests"
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Slot-change requests' }]}
      actions={
        workflowStatus && (
          <StatusChip
            status={workflowStatus}
            label={`Your schedule is ${labelFor(workflowStatus)}`}
          />
        )
      }
    >
      {phone ? (
        <Stack spacing={2}>
          {form}
          <Typography variant="h6" component="h2">
            My submitted requests
          </Typography>
          {requests.loading ? (
            <LoadingState />
          ) : requests.error ? (
            <ErrorState error={requests.error} onRetry={requests.reload} />
          ) : (
            <>
              <StackedRows
                label="My submitted requests"
                rows={all}
                renderRow={(request) => (
                  <Stack spacing={1}>
                    <Typography variant="mono">
                      {request.originalSlot?.course?.code ?? 'Course unavailable'}
                    </Typography>
                    <StatusChip status={request.status} sx={{ alignSelf: 'flex-start' }} />
                    <Typography variant="body2">{formatDateTime(request.createdAt)}</Typography>
                    <RequestActions request={request} onChanged={requests.reload} />
                  </Stack>
                )}
              />
              <TablePagination
                component="div"
                count={total}
                page={page - 1}
                rowsPerPage={20}
                rowsPerPageOptions={[20]}
                onPageChange={(_event, next) => setPage(next + 1)}
              />
            </>
          )}
        </Stack>
      ) : (
        <Box
          className="page-fill"
          sx={{
            display: 'grid',
            gap: 2,
            gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) 380px' },
            gridTemplateRows: { lg: 'minmax(0, 1fr)' },
          }}
        >
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, minHeight: 0 }}>
            <Panel flush sx={{ flex: '0 1 auto', minHeight: 0 }}>
              <PanelBar end="You can ask to move a class until your schedule is processed">
                {!serverPaged && (
                  <PillTabs
                    label="Request status"
                    value={tab}
                    onChange={setTab}
                    items={TABS.filter((status) => status === 'ALL' || counts[status]).map(
                      (status) => ({
                        value: status,
                        label: status === 'ALL' ? 'All' : labelFor(status),
                        count: counts[status],
                      }),
                    )}
                  />
                )}
              </PanelBar>
              <DenseTable
                columns={columns(requests.reload)}
                rows={shown}
                loading={requests.loading}
                error={requests.error}
                onRetry={requests.reload}
                {...(serverPaged && {
                  page,
                  total,
                  onPageChange: setPage,
                  serverPageSize: LIMIT,
                })}
                emptyTitle={
                  tab === 'ALL'
                    ? 'No slot-change requests yet'
                    : `No ${labelFor(tab).toLowerCase()} requests`
                }
                emptyDescription="Your submitted requests and their responses will appear here."
              />
            </Panel>
            {schedule && (
              <Panel
                sx={{
                  flex: '1 1 0',
                  minHeight: 230,
                  display: 'flex',
                  flexDirection: 'column',
                  p: '14px 20px 16px',
                }}
              >
                <Box
                  sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 1, flexWrap: 'wrap' }}
                >
                  <Typography component="h2" sx={{ fontSize: 16, fontWeight: 600 }}>
                    Your week
                  </Typography>
                  <Typography sx={{ fontSize: 12.5, color: 'text.secondary' }}>
                    {ringed
                      ? `${ringed.course?.name || ringed.course?.code} ${labelFor(ringed.type).toLowerCase()} ${ringed.groupNumber} is highlighted${pickedSlot ? '' : ' · your pending request'}`
                      : 'Pick a class on the right to see where it sits'}
                  </Typography>
                </Box>
                <WeekBand
                  items={schedule.items}
                  highlightSlot={ringed?._id}
                  label="Your current week"
                />
              </Panel>
            )}
          </Box>
          {form}
        </Box>
      )}
    </PageLayout>
  );
}
