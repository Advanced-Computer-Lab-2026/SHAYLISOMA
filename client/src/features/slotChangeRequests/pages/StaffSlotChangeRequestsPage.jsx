import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useSearchParams } from 'react-router-dom';
import PageLayout from '../../../components/layout/PageLayout';
import FilterBar from '../../../components/common/FilterBar';
import ErrorState from '../../../components/common/ErrorState';
import { REQUEST_STATUSES } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { formatShortDateTime, initials } from '../../../utils/format';
import { slotChangeRequestsApi } from '../api';
import SlotChangeRequestQueue, {
  SlotChangeQueueLayout,
} from '../components/SlotChangeRequestQueue';
import StaffSlotChangeReview from '../components/StaffSlotChangeReview';
import { slotName } from '../slotLabels';

const filterNames = ['search', 'status', 'advisor', 'course', 'submittedOn'];
const PAGE_SIZE = 20;

function summarize(row) {
  const slot = row.originalSlot;
  const subtitle = [
    row.student?.studentProfile?.studentId,
    slot?.course?.code ?? slot?.course?.name,
    !slot && 'Slot information is unavailable.',
  ]
    .filter(Boolean)
    .join(' · ');

  return {
    badge: initials(row.student?.fullName),
    title: row.student?.fullName ?? 'Student unavailable',
    subtitle,
    caption: [slot && slotName(slot), formatShortDateTime(row.createdAt)]
      .filter(Boolean)
      .join(' · '),
  };
}

// REQ-43, REQ-44, REQ-45, REQ-46, REQ-47, REQ-48: keep the applied query, page and
// selected request in the URL so returning from full details restores the review context.
export default function StaffSlotChangeRequestsPage() {
  const [params, setParams] = useSearchParams();
  const compact = useMediaQuery((theme) => theme.breakpoints.down('lg'));
  const filters = Object.fromEntries(filterNames.map((name) => [name, params.get(name) ?? '']));
  const pageParam = Number(params.get('page'));
  const page = Number.isSafeInteger(pageParam) && pageParam > 0 ? pageParam : 1;
  const selectedParam = params.get('selected') ?? '';
  // An untouched queue shows Pending. An explicit All shows the full authorized scope.
  const statusFilter = ['ALL', ...Object.values(REQUEST_STATUSES)].includes(filters.status)
    ? filters.status
    : REQUEST_STATUSES.PENDING;
  // The list query ignores the selected request, so picking one does not reload the list
  const listFilters = Object.fromEntries(
    Object.entries({ ...filters, status: statusFilter === 'ALL' ? '' : statusFilter }).filter(
      ([, value]) => value,
    ),
  );
  const listQuery = new URLSearchParams({ ...listFilters, page }).toString();

  const changeFilters = (values) =>
    setParams(
      Object.fromEntries(
        filterNames.filter((name) => values[name]).map((name) => [name, values[name]]),
      ),
    );
  const setPage = (next) => {
    const values = new URLSearchParams(params);
    values.set('page', next);
    values.delete('selected');
    setParams(values);
  };
  const select = (id) => {
    const values = new URLSearchParams(params);
    values.set('selected', id);
    setParams(values, { replace: true });
  };

  const choices = useFetch(() => slotChangeRequestsApi.staffOptions());
  const { data, meta, loading, error, reload } = useFetch(
    () => slotChangeRequestsApi.staffList({ ...listFilters, page, limit: PAGE_SIZE }),
    [listQuery],
  );

  const rows = data ?? [];
  // The selected request, else the first pending one on this page, else the first one
  const selectedId =
    (rows.some((row) => row._id === selectedParam) && selectedParam) ||
    rows.find((row) => row.status === REQUEST_STATUSES.PENDING)?._id ||
    rows[0]?._id ||
    '';
  function detailsPath(id) {
    const query = new URLSearchParams(params);
    query.set('selected', id);
    return `/advising-slot-change-requests/${id}?${query.toString()}`;
  }
  const total = meta?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / (meta?.limit ?? PAGE_SIZE)));
  const filtered = ['search', 'advisor', 'course', 'submittedOn'].some((name) => filters[name]);

  return (
    <PageLayout
      title="Slot-change requests"
      subtitle="Review advising students’ requests to move to a different class group."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Slot-change requests' }]}
      showSearch={false}
    >
      <Box sx={{ mb: 2 }}>
        <FilterBar
          sx={{ mb: 0 }}
          values={{ ...filters, status: statusFilter }}
          onChange={changeFilters}
          clearValues={{ status: 'ALL' }}
          searchPlaceholder="Search by student ID, name or course code"
          filters={[
            {
              name: 'course',
              label: 'Course',
              options: (choices.data?.courses ?? []).map((course) => ({
                value: course._id,
                label: `${course.code} · ${course.name}`,
                short: course.code,
              })),
            },
            {
              name: 'advisor',
              label: 'Advisor',
              options: (choices.data?.advisors ?? []).map((advisor) => ({
                value: advisor._id,
                label: advisor.fullName,
              })),
            },
            {
              name: 'status',
              label: 'Status',
              emptyValue: 'ALL',
              options: [
                { value: 'ALL', label: 'All statuses' },
                ...Object.values(REQUEST_STATUSES).map((value) => ({
                  value,
                  label: labelFor(value),
                })),
              ],
            },
            { name: 'submittedOn', label: 'Submitted on (Cairo)', type: 'date' },
          ]}
        />
        {choices.error && (
          <ErrorState
            title="We couldn't load the filters"
            error={choices.error}
            onRetry={choices.reload}
            sx={{ mt: 1 }}
          />
        )}
      </Box>
      <SlotChangeQueueLayout>
        <SlotChangeRequestQueue
          rows={rows}
          total={total}
          page={page}
          pages={pages}
          loading={loading}
          error={error}
          reload={reload}
          emptyTitle={
            filtered
              ? 'No matching slot-change requests'
              : `No ${statusFilter === 'ALL' ? '' : `${labelFor(statusFilter).toLowerCase()} `}slot-change requests`
          }
          emptyAction={
            filtered || statusFilter !== 'ALL' ? (
              <Button onClick={() => changeFilters({ status: 'ALL' })}>
                {filtered ? 'Clear search and filters' : 'Show all requests'}
              </Button>
            ) : null
          }
          compact={compact}
          selectedId={selectedId}
          onSelect={select}
          onPageChange={setPage}
          detailsPath={detailsPath}
          summarize={summarize}
        />

        {!compact && !loading && !error && selectedId && (
          <StaffSlotChangeReview
            key={selectedId}
            requestId={selectedId}
            onChanged={reload}
            detailsPath={detailsPath(selectedId)}
          />
        )}
      </SlotChangeQueueLayout>
    </PageLayout>
  );
}
