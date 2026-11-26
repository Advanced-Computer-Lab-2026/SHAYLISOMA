import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Pagination from '@mui/material/Pagination';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import PageLayout from '../../../components/layout/PageLayout';
import { NameCode, Panel } from '../../../components/layout/surfaces';
import DataTable from '../../../components/common/DataTable';
import EmptyState from '../../../components/common/EmptyState';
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
import RequestStatusTabs from '../components/RequestStatusTabs';

const LIMIT = 10;
const statuses = Object.values(REQUEST_STATUSES);

// REQ-41, REQ-42
function RequestActions({ request, onChanged, search, align = 'flex-end' }) {
  return (
    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', justifyContent: align }}>
      <Button
        component={RouterLink}
        to={`/slot-change-requests/${request._id}${search}`}
        variant="outlined"
        size="small"
      >
        Details
      </Button>
      <WithdrawRequestButton request={request} onChanged={onChanged} />
    </Box>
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

const columns = (onChanged, search) => [
  {
    field: 'course',
    headerName: 'Course',
    wrap: true,
    render: (row) => (
      <Stack spacing={0.75} sx={{ overflowWrap: 'anywhere' }}>
        {row.originalSlot?.course ? (
          <NameCode
            name={row.originalSlot.course.name || row.originalSlot.course.code}
            code={row.originalSlot.course.code}
          />
        ) : (
          'Course unavailable'
        )}
        <RequestActions request={row} onChanged={onChanged} search={search} align="flex-start" />
      </Stack>
    ),
  },
  {
    field: 'slots',
    headerName: 'Original / replacement',
    wrap: true,
    render: (row) => (
      <Stack spacing={0.5}>
        <SlotCell slot={row.originalSlot} />
        {row.status === REQUEST_STATUSES.APPROVED && <SlotCell slot={row.replacementSlot} />}
      </Stack>
    ),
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
            sx={{ fontSize: 12.5, color: 'text.secondary', mt: 0.5, maxWidth: 120 }}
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
];

// REQ-40, REQ-41, REQ-42
// One screen (docs/approved-designs/SlotChanges): the requests and the week on the left, the
// "Move a class" form as the black panel on the right.
export default function SlotChangeRequestsPage() {
  const [params, setParams] = useSearchParams();
  const [pickedSlot, setPickedSlot] = useState('');
  const compact = useMediaQuery((theme) => theme.breakpoints.down('md'));
  const tab = statuses.includes(params.get('status')) ? params.get('status') : 'ALL';
  const pageParam = Number(params.get('page'));
  const page = Number.isSafeInteger(pageParam) && pageParam > 0 ? pageParam : 1;
  const sort = params.get('sort') === 'createdAt' ? 'createdAt' : '-createdAt';
  const search = params.size ? `?${params.toString()}` : '';

  function updateList(nextTab, nextPage, nextSort) {
    setParams({
      ...(nextTab !== 'ALL' && { status: nextTab }),
      ...(nextPage !== 1 && { page: nextPage }),
      ...(nextSort === 'createdAt' && { sort: nextSort }),
    });
  }

  const options = useFetch(() => slotChangeRequestsApi.options());
  const { reload: reloadOptions } = options;
  const selectedSlotPending = options.data?.slots?.some(
    (slot) => slot._id === pickedSlot && slot.hasPendingRequest,
  );

  // A staff decision can arrive while the student is still looking at the warning.
  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') reloadOptions();
    };
    window.addEventListener('focus', refreshWhenVisible);
    const timer = selectedSlotPending ? window.setInterval(refreshWhenVisible, 15_000) : undefined;
    return () => {
      window.removeEventListener('focus', refreshWhenVisible);
      window.clearInterval(timer);
    };
  }, [reloadOptions, selectedSlotPending]);

  const requests = useFetch(
    () =>
      slotChangeRequestsApi.list({
        page,
        limit: LIMIT,
        sort,
        ...(tab !== 'ALL' && { status: tab }),
      }),
    [page, sort, tab],
  );
  // The week is context only; the page works without it
  const week = useFetch(() => schedulesApi.mine().catch(() => ({ data: null })));
  const schedule = week.data?.schedule;
  const workflowStatus = week.data?.student?.studentProfile?.workflowStatus;

  function submitted() {
    updateList('ALL', 1, '-createdAt');
    requests.reload();
    options.reload();
  }

  const rows = requests.data ?? [];
  const total = requests.meta?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / LIMIT));
  const emptyTitle =
    tab === 'ALL' ? 'No slot-change requests yet' : `No ${labelFor(tab).toLowerCase()} requests`;
  const emptyAction =
    page > pages ? (
      <Button onClick={() => updateList(tab, pages, sort)}>Go to last page</Button>
    ) : tab !== 'ALL' ? (
      <Button onClick={() => updateList('ALL', 1, sort)}>Show all requests</Button>
    ) : null;
  function requestChanged() {
    if (tab === REQUEST_STATUSES.PENDING && rows.length === 1 && page > 1) {
      updateList(tab, page - 1, sort);
    }
    requests.reload();
    reloadOptions();
  }
  // The week rings the class being asked about: the one picked in the form, else the newest pending
  const pending = rows.find((r) => r.status === REQUEST_STATUSES.PENDING);
  const ringed = pickedSlot
    ? options.data?.slots?.find((slot) => slot._id === pickedSlot)
    : pending?.originalSlot;

  const form =
    options.loading && !options.data ? (
      <LoadingState />
    ) : options.error && !options.data ? (
      <ErrorState error={options.error} onRetry={options.reload} />
    ) : (
      <SlotChangeRequestForm
        options={options.data}
        isChecking={options.loading}
        optionsError={options.error}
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
      <Box
        sx={{
          display: 'grid',
          gap: 2,
          alignItems: 'start',
          gridTemplateColumns: 'minmax(0, 1fr)',
          gridTemplateAreas: '"form" "history"',
          '@media (min-width: 1350px)': {
            gridTemplateColumns: 'minmax(0, 1fr) 380px',
            gridTemplateAreas: '"history form"',
          },
        }}
      >
        <Box sx={{ gridArea: 'form', minWidth: 0 }}>{form}</Box>
        <Stack spacing={2} sx={{ gridArea: 'history', minWidth: 0 }}>
          <Typography variant="h6" component="h2">
            My submitted requests
          </Typography>
          <RequestStatusTabs
            value={tab}
            onChange={(value) => updateList(value, 1, sort)}
            total={requests.loading ? undefined : total}
          />
          {requests.loading ? (
            <LoadingState />
          ) : requests.error ? (
            <ErrorState error={requests.error} onRetry={requests.reload} />
          ) : !rows.length ? (
            <EmptyState
              title={page > pages ? 'This page has no results' : emptyTitle}
              description={
                tab === 'ALL' ? 'Your requests and their responses appear here.' : undefined
              }
              action={emptyAction}
            />
          ) : compact ? (
            <>
              <StackedRows
                label="My submitted requests"
                rows={rows}
                renderRow={(request) => (
                  <Stack spacing={1}>
                    <Typography variant="mono">
                      {request.originalSlot?.course?.code ?? 'Course unavailable'}
                    </Typography>
                    <StatusChip status={request.status} sx={{ alignSelf: 'flex-start' }} />
                    <Typography variant="body2">{formatDateTime(request.createdAt)}</Typography>
                    <RequestActions request={request} onChanged={requestChanged} search={search} />
                  </Stack>
                )}
              />
              {pages > 1 && (
                <Pagination
                  aria-label="Request history pages"
                  count={pages}
                  page={page}
                  onChange={(_event, next) => updateList(tab, next, sort)}
                />
              )}
            </>
          ) : (
            <DataTable
              fill={false}
              columns={columns(requestChanged, search)}
              rows={rows}
              total={total}
              page={page}
              pageSize={LIMIT}
              onPageChange={(next) => updateList(tab, next, sort)}
              sort={sort}
              onSortChange={(next) => updateList(tab, 1, next)}
            />
          )}
          {schedule && !compact && (
            <Panel
              sx={{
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
                    : 'Select an assigned class to highlight it here.'}
                </Typography>
              </Box>
              <WeekBand
                items={schedule.items}
                highlightSlot={ringed?._id}
                label="Your current week"
              />
            </Panel>
          )}
        </Stack>
      </Box>
    </PageLayout>
  );
}
