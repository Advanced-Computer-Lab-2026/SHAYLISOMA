import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import useMediaQuery from '@mui/material/useMediaQuery';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import PageLayout from '../../../components/layout/PageLayout';
import { Pager } from '../../../components/layout/DenseTable';
import { Panel } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import EmptyState from '../../../components/common/EmptyState';
import StatusChip from '../../../components/common/StatusChip';
import FilterBar from '../../../components/common/FilterBar';
import LoadingState from '../../../components/common/LoadingState';
import ErrorState from '../../../components/common/ErrorState';
import { REQUEST_STATUSES } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { palette } from '../../../theme/tokens';
import { formatShortDateTime, initials } from '../../../utils/format';
import { slotChangeRequestsApi } from '../api';
import StaffSlotChangeReview from '../components/StaffSlotChangeReview';
import { slotName } from '../slotLabels';

const filterNames = ['search', 'status', 'advisor', 'course', 'submittedOn'];
const PAGE_SIZE = 20;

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
      <Box
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 3fr) minmax(0, 7fr)' },
          alignItems: 'start',
        }}
      >
        <Panel flush aria-label="Slot-change requests" sx={{ minWidth: 0 }}>
          <Typography component="h2" variant="h6" sx={{ px: 2, py: 1.5, borderBottom: rowRule }}>
            Requests
          </Typography>
          {error ? (
            <ErrorState error={error} onRetry={reload} sx={{ m: 2 }} />
          ) : loading ? (
            <Box sx={{ p: 2 }}>
              <LoadingState variant="details" rows={5} />
            </Box>
          ) : !rows.length ? (
            <EmptyState
              title={
                page > pages
                  ? 'This page has no results'
                  : filtered
                    ? 'No matching slot-change requests'
                    : `No ${statusFilter === 'ALL' ? '' : `${labelFor(statusFilter).toLowerCase()} `}slot-change requests`
              }
              action={
                page > pages ? (
                  <Button onClick={() => setPage(pages)}>Go to last page</Button>
                ) : filtered ? (
                  <Button onClick={() => changeFilters({ status: 'ALL' })}>
                    Clear search and filters
                  </Button>
                ) : statusFilter !== 'ALL' ? (
                  <Button onClick={() => changeFilters({ status: 'ALL' })}>
                    Show all requests
                  </Button>
                ) : null
              }
              sx={{ py: 4 }}
            />
          ) : (
            <Box
              role="list"
              sx={{
                flex: 1,
                minHeight: 0,
                display: 'flex',
                flexDirection: 'column',
                gap: 0.5,
                p: 1,
              }}
            >
              {rows.map((row) => {
                const active = !compact && row._id === selectedId;
                const slot = row.originalSlot;
                return (
                  <Box
                    key={row._id}
                    role="listitem"
                    sx={{ '& + &': { borderTop: rowRule, pt: 0.5 } }}
                  >
                    <ButtonBase
                      {...(compact
                        ? { component: RouterLink, to: detailsPath(row._id) }
                        : { onClick: () => select(row._id), 'aria-pressed': active })}
                      sx={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 0.5,
                        textAlign: 'left',
                        font: 'inherit',
                        px: 1.5,
                        py: 1.25,
                        borderRadius: '12px',
                        border: '1px solid transparent',
                        borderColor: active ? 'ember.500' : 'transparent',
                        bgcolor: active ? 'ember.50' : 'transparent',
                        '&:hover': { bgcolor: active ? 'ember.50' : 'action.hover' },
                        '&.Mui-focusVisible': {
                          outline: `2px solid ${palette.accent[600]}`,
                          outlineOffset: 2,
                        },
                      }}
                    >
                      <Box
                        aria-hidden
                        sx={{
                          width: 34,
                          height: 34,
                          flexShrink: 0,
                          borderRadius: '50%',
                          display: 'grid',
                          placeItems: 'center',
                          fontSize: 12,
                          fontWeight: 600,
                          bgcolor: 'ember.100',
                          color: 'ember.700',
                        }}
                      >
                        {initials(row.student?.fullName)}
                      </Box>
                      <Box sx={{ flex: 1, minWidth: 0, ml: 0.5 }}>
                        <Typography
                          sx={{ fontWeight: 600, fontSize: 15, overflowWrap: 'anywhere' }}
                        >
                          {row.student?.fullName ?? 'Student unavailable'}
                        </Typography>
                        <Typography
                          variant="body2"
                          sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}
                        >
                          {[
                            row.student?.studentProfile?.studentId,
                            slot?.course?.name ?? slot?.course?.code,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                          {!slot && 'Slot information is unavailable.'}
                        </Typography>
                        <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.25 }}>
                          {slot ? `${slotName(slot)} · ` : ''}
                          {formatShortDateTime(row.createdAt)}
                        </Typography>
                      </Box>
                      <StatusChip status={row.status} size="small" sx={{ flexShrink: 0 }} />
                      <ChevronRightRounded sx={{ flexShrink: 0, color: 'text.secondary' }} />
                    </ButtonBase>
                  </Box>
                );
              })}
            </Box>
          )}

          {!error && !loading && rows.length > 0 && (
            <Box
              sx={{
                mt: 'auto',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 1.5,
                flexWrap: 'wrap',
                px: 2,
                py: 1,
                borderTop: rowRule,
                fontSize: 14,
                color: 'text.secondary',
              }}
            >
              <span>
                {total.toLocaleString('en-US')} request{total === 1 ? '' : 's'}
              </span>
              {pages > 1 && <Pager page={page} pages={pages} onChange={setPage} />}
            </Box>
          )}
        </Panel>

        {!compact && !loading && !error && selectedId && (
          <StaffSlotChangeReview
            key={selectedId}
            requestId={selectedId}
            onChanged={reload}
            detailsPath={detailsPath(selectedId)}
          />
        )}
      </Box>
    </PageLayout>
  );
}
