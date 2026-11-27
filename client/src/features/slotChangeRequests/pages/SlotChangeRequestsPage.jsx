import { useEffect, useState } from 'react';
import AddRounded from '@mui/icons-material/AddRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useSearchParams } from 'react-router-dom';
import ErrorState from '../../../components/common/ErrorState';
import FilterBar from '../../../components/common/FilterBar';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
import PageLayout from '../../../components/layout/PageLayout';
import { Panel } from '../../../components/layout/surfaces';
import { REQUEST_STATUSES } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { formatShortDateTime } from '../../../utils/format';
import WeekBand from '../../registration/components/WeekBand';
import { schedulesApi } from '../../schedules/api';
import { slotChangeRequestsApi } from '../api';
import SlotChangeRequestForm from '../components/SlotChangeRequestForm';
import SlotChangeRequestQueue, {
  SlotChangeQueueLayout,
} from '../components/SlotChangeRequestQueue';
import StudentSlotChangeReview from '../components/StudentSlotChangeReview';
import { slotName } from '../slotLabels';

const LIMIT = 10;
const statuses = Object.values(REQUEST_STATUSES);
const filters = [
  {
    name: 'status',
    label: 'Status',
    emptyValue: 'ALL',
    options: [
      { value: 'ALL', label: 'All statuses' },
      ...statuses.map((value) => ({ value, label: labelFor(value) })),
    ],
  },
  {
    name: 'sort',
    label: 'Submitted',
    emptyValue: '-createdAt',
    options: [
      { value: '-createdAt', label: 'Newest first' },
      { value: 'createdAt', label: 'Oldest first' },
    ],
  },
];

function summarize(row) {
  const slot = row.originalSlot;
  const course = slot?.course;
  return {
    badge: course?.code?.slice(0, 2),
    title: course?.name ?? course?.code ?? 'Course unavailable',
    subtitle: [course?.code, slot && slotName(slot)].filter(Boolean).join(' · '),
    caption: formatShortDateTime(row.createdAt),
  };
}

function NewRequestDialog({ onClose, onSubmitted, pendingSlot, schedule }) {
  const [pickedSlot, setPickedSlot] = useState('');
  const fullScreen = useMediaQuery((theme) => theme.breakpoints.down('sm'));
  const options = useFetch(() => slotChangeRequestsApi.options());
  const { reload } = options;
  const selectedSlot = options.data?.slots?.find((slot) => slot._id === pickedSlot);
  const hasPendingRequest = selectedSlot?.hasPendingRequest;
  const highlightedSlot = pickedSlot ? selectedSlot : pendingSlot;

  // Recheck when a staff decision could unblock the class while the form is open.
  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') reload();
    };
    window.addEventListener('focus', refreshWhenVisible);
    const timer = hasPendingRequest ? window.setInterval(refreshWhenVisible, 15_000) : undefined;
    return () => {
      window.removeEventListener('focus', refreshWhenVisible);
      window.clearInterval(timer);
    };
  }, [reload, hasPendingRequest]);

  return (
    <Dialog
      open
      onClose={onClose}
      fullWidth
      fullScreen={fullScreen}
      maxWidth="md"
      aria-labelledby="new-slot-change-title"
    >
      <DialogTitle
        id="new-slot-change-title"
        sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
      >
        New slot-change request
        <IconButton aria-label="Close new request" onClick={onClose}>
          <CloseRounded />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers sx={{ display: 'grid', gap: 2 }}>
        {options.loading && !options.data ? (
          <LoadingState variant="details" />
        ) : options.error && !options.data ? (
          <ErrorState error={options.error} onRetry={reload} />
        ) : (
          <SlotChangeRequestForm
            options={options.data}
            isChecking={options.loading}
            optionsError={options.error}
            onSubmitted={onSubmitted}
            onRecheck={reload}
            onSlotChange={setPickedSlot}
          />
        )}
        {schedule && !fullScreen && (
          <Panel>
            <Typography component="h2" variant="h6" sx={{ mb: 1 }}>
              Your week
            </Typography>
            <WeekBand
              items={schedule.items}
              highlightSlot={highlightedSlot?._id}
              label="Your current week"
            />
          </Panel>
        )}
      </DialogContent>
    </Dialog>
  );
}

// REQ-40, REQ-41, REQ-42
export default function SlotChangeRequestsPage() {
  const [params, setParams] = useSearchParams();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const compact = useMediaQuery((theme) => theme.breakpoints.down('lg'));
  const status = statuses.includes(params.get('status')) ? params.get('status') : 'ALL';
  const pageParam = Number(params.get('page'));
  const page = Number.isSafeInteger(pageParam) && pageParam > 0 ? pageParam : 1;
  const sort = params.get('sort') === 'createdAt' ? 'createdAt' : '-createdAt';

  function updateList(nextStatus, nextPage, nextSort) {
    setParams({
      ...(nextStatus !== 'ALL' && { status: nextStatus }),
      ...(nextPage !== 1 && { page: nextPage }),
      ...(nextSort === 'createdAt' && { sort: nextSort }),
    });
  }

  function select(id) {
    const query = new URLSearchParams(params);
    query.set('selected', id);
    setParams(query, { replace: true });
  }

  function detailsPath(id) {
    const query = new URLSearchParams(params);
    query.set('selected', id);
    return `/slot-change-requests/${id}?${query.toString()}`;
  }

  const requests = useFetch(
    () =>
      slotChangeRequestsApi.list({
        page,
        limit: LIMIT,
        sort,
        ...(status !== 'ALL' && { status }),
      }),
    [page, sort, status],
  );
  const week = useFetch(async () => {
    try {
      return await schedulesApi.mine();
    } catch {
      return { data: null };
    }
  });
  const workflowStatus = week.data?.student?.studentProfile?.workflowStatus;
  const rows = requests.data ?? [];
  const pending = rows.find((row) => row.status === REQUEST_STATUSES.PENDING);
  const selected = rows.find((row) => row._id === params.get('selected')) ?? pending ?? rows[0];
  const total = requests.meta?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / LIMIT));

  function submitted() {
    setIsFormOpen(false);
    updateList('ALL', 1, '-createdAt');
    requests.reload();
  }

  function requestChanged() {
    if (status === REQUEST_STATUSES.PENDING && rows.length === 1 && page > 1) {
      updateList(status, page - 1, sort);
    }
    requests.reload();
  }

  return (
    <PageLayout
      title="Slot-change requests"
      subtitle="Request a different class group and track your advisor or coordinator’s response."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Slot-change requests' }]}
      showSearch={false}
      actions={
        <>
          {workflowStatus && (
            <StatusChip
              status={workflowStatus}
              label={`Your schedule is ${labelFor(workflowStatus)}`}
            />
          )}
          <Button
            variant="contained"
            startIcon={<AddRounded />}
            onClick={() => setIsFormOpen(true)}
          >
            New request
          </Button>
        </>
      }
    >
      <FilterBar
        values={{ status, sort }}
        onChange={(values) => updateList(values.status, 1, values.sort)}
        filters={filters}
        showSearch={false}
        sx={{ mb: 2 }}
      />
      <SlotChangeQueueLayout>
        <SlotChangeRequestQueue
          rows={rows}
          total={total}
          page={page}
          pages={pages}
          loading={requests.loading}
          error={requests.error}
          reload={requests.reload}
          emptyTitle={
            status === 'ALL'
              ? 'No slot-change requests yet'
              : `No ${labelFor(status).toLowerCase()} slot-change requests`
          }
          emptyAction={
            status !== 'ALL' ? (
              <Button onClick={() => updateList('ALL', 1, sort)}>Show all requests</Button>
            ) : null
          }
          compact={compact}
          selectedId={selected?._id}
          onSelect={select}
          onPageChange={(next) => updateList(status, next, sort)}
          detailsPath={detailsPath}
          summarize={summarize}
        />
        {!compact && !requests.loading && !requests.error && selected && (
          <StudentSlotChangeReview
            key={selected._id}
            requestId={selected._id}
            detailsPath={detailsPath(selected._id)}
            onChanged={requestChanged}
          />
        )}
      </SlotChangeQueueLayout>
      {isFormOpen && (
        <NewRequestDialog
          onClose={() => setIsFormOpen(false)}
          onSubmitted={submitted}
          pendingSlot={pending?.originalSlot}
          schedule={week.data?.schedule}
        />
      )}
    </PageLayout>
  );
}
