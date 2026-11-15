import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useSearchParams } from 'react-router-dom';
import PageLayout from '../../../components/layout/PageLayout';
import { Pager } from '../../../components/layout/DenseTable';
import { BarSlot, Panel, PanelBar, PillTabs } from '../../../components/layout/surfaces';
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
import { formatRelative, formatShortDateTime } from '../../../utils/format';
import { slotChangeRequestsApi } from '../api';
import StaffSlotChangeReview from '../components/StaffSlotChangeReview';
import { slotName } from '../slotLabels';

const filterNames = ['search', 'status', 'advisor', 'course', 'submittedOn'];
const PAGE_SIZE = 20;

// REQ-43, REQ-44, REQ-45, REQ-46, REQ-47, REQ-48: the requests on the left (status tabs, search
// and filters in the header), the selected request's comparison, checks and decision on the
// right. Search, filters, page and the selected request live in the URL, so returning from the
// full details page keeps them.
export default function StaffSlotChangeRequestsPage() {
  const [params, setParams] = useSearchParams();
  const filters = Object.fromEntries(filterNames.map((name) => [name, params.get(name) ?? '']));
  const page = Math.max(1, Number(params.get('page')) || 1);
  const selectedParam = params.get('selected') ?? '';
  // The Pending tab is the default; `status=ALL` is the All tab (no status filter)
  const statusTab = filters.status || REQUEST_STATUSES.PENDING;
  const apiStatus = statusTab === 'ALL' ? '' : statusTab;
  // The list query ignores the selected request, so picking one does not reload the list
  const listQuery = new URLSearchParams(
    Object.entries({ ...filters, page: page > 1 ? String(page) : '' }).filter(([, v]) => v),
  ).toString();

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
    () =>
      slotChangeRequestsApi.staffList({
        ...Object.fromEntries(
          Object.entries({ ...filters, status: apiStatus }).filter(([, value]) => value),
        ),
        page,
        limit: PAGE_SIZE,
      }),
    [listQuery],
  );

  const rows = data ?? [];
  // The selected request, else the first pending one on this page, else the first one
  const selectedId =
    (rows.some((row) => row._id === selectedParam) && selectedParam) ||
    rows.find((row) => row.status === REQUEST_STATUSES.PENDING)?._id ||
    rows[0]?._id ||
    '';
  const detailsQuery = new URLSearchParams(params);
  if (selectedId) detailsQuery.set('selected', selectedId);
  const total = meta?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / (meta?.limit ?? PAGE_SIZE)));
  const filtered = Object.values(filters).some(Boolean);

  return (
    <PageLayout
      title="Slot-change requests"
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Slot-change requests' }]}
      showSearch={false}
      actions={
        choices.loading ? null : choices.error ? null : (
          <BarSlot sx={{ maxWidth: { md: 860 } }}>
            <FilterBar
              values={filters}
              onChange={changeFilters}
              searchPlaceholder="Search by student ID, name or course code"
              filters={[
                {
                  name: 'course',
                  label: 'Course',
                  minWidth: 120,
                  options: choices.data.courses.map((course) => ({
                    value: course._id,
                    label: `${course.code} · ${course.name}`,
                  })),
                },
                {
                  name: 'advisor',
                  label: 'Advisor',
                  minWidth: 120,
                  options: choices.data.advisors.map((advisor) => ({
                    value: advisor._id,
                    label: advisor.fullName,
                  })),
                },
              ]}
              actionFilterNames={['status', 'submittedOn']}
              actions={
                <TextField
                  type="date"
                  size="small"
                  label="Submitted on (Cairo)"
                  value={filters.submittedOn}
                  onChange={(event) =>
                    changeFilters({ ...filters, submittedOn: event.target.value })
                  }
                  slotProps={{ inputLabel: { shrink: true } }}
                />
              }
            />
          </BarSlot>
        )
      }
    >
      {choices.error && (
        <Panel sx={{ mb: 2 }}>
          <ErrorState
            title="We couldn't load the filters"
            error={choices.error}
            onRetry={choices.reload}
          />
        </Panel>
      )}
      <Box
        className="page-fill"
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: { xs: '1fr', lg: '400px minmax(0, 1fr)' },
          gridTemplateRows: { lg: 'minmax(0, 1fr)' },
        }}
      >
        <Panel flush aria-label="Slot-change requests" sx={{ minHeight: { xs: 360, lg: 0 } }}>
          <PanelBar>
            <PillTabs
              label="Request status"
              value={statusTab}
              onChange={(status) =>
                changeFilters({
                  ...filters,
                  status: status === REQUEST_STATUSES.PENDING ? '' : status,
                })
              }
              items={[
                ...Object.values(REQUEST_STATUSES).map((status) => ({
                  value: status,
                  label: labelFor(status),
                })),
                { value: 'ALL', label: 'All' },
              ].map((tab) => ({ ...tab, count: tab.value === statusTab ? total : undefined }))}
            />
          </PanelBar>

          {error ? (
            <ErrorState error={error} onRetry={reload} sx={{ m: 2 }} />
          ) : loading && !rows.length ? (
            <Box sx={{ p: 2 }}>
              <LoadingState variant="details" rows={5} />
            </Box>
          ) : !rows.length ? (
            <EmptyState
              title={
                filtered ? 'No matching slot-change requests' : 'No student slot-change requests'
              }
              description="Requests from Advising Students you are authorized to view will appear here."
              sx={{ py: 4 }}
            />
          ) : (
            <Box
              role="list"
              sx={{
                flex: 1,
                minHeight: 0,
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: 0.5,
                p: 1,
                opacity: loading ? 0.6 : 1,
                transition: 'opacity 150ms',
              }}
            >
              {rows.map((row) => {
                const active = row._id === selectedId;
                const slot = row.originalSlot;
                const pending = row.status === REQUEST_STATUSES.PENDING;
                return (
                  <ButtonBase
                    key={row._id}
                    role="listitem"
                    aria-current={active ? 'true' : undefined}
                    onClick={() => select(row._id)}
                    sx={{
                      flex: '1 0 auto',
                      maxHeight: 92,
                      display: 'block',
                      textAlign: 'left',
                      font: 'inherit',
                      px: 1.5,
                      py: 1.25,
                      borderRadius: '16px',
                      border: active
                        ? `1.5px solid ${palette.ink[900]}`
                        : '1.5px solid transparent',
                      bgcolor: active ? '#FFFFFF' : 'transparent',
                      borderBottom: active ? undefined : rowRule,
                      '&:hover': { bgcolor: active ? '#FFFFFF' : 'rgba(255,255,255,.6)' },
                      '&.Mui-focusVisible': {
                        outline: `2px solid ${palette.accent[600]}`,
                        outlineOffset: 2,
                      },
                    }}
                  >
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 1,
                      }}
                    >
                      <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 600, fontSize: 15 }} noWrap>
                          {row.student?.fullName ?? 'Student unavailable'}
                        </Typography>
                      </Box>
                      <StatusChip
                        status={row.status}
                        label={
                          pending
                            ? `Waiting ${formatRelative(row.createdAt).replace(/ ago$/, '')}`
                            : undefined
                        }
                        size="small"
                        sx={{ flexShrink: 0 }}
                      />
                    </Box>
                    <Typography sx={{ fontSize: 13, color: 'text.secondary', mt: 0.25 }} noWrap>
                      {slot
                        ? `${slot.course?.name ?? slot.course?.code ?? 'Course unavailable'} · ${slotName(slot)}`
                        : 'Slot information is unavailable.'}{' '}
                      · {formatShortDateTime(row.createdAt)}
                    </Typography>
                  </ButtonBase>
                );
              })}
            </Box>
          )}

          {!error && rows.length > 0 && (
            <Box
              sx={{
                mt: 'auto',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 1.5,
                px: '22px',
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

        {selectedId ? (
          <StaffSlotChangeReview
            key={selectedId}
            requestId={selectedId}
            onChanged={reload}
            detailsPath={`/advising-slot-change-requests/${selectedId}?${detailsQuery.toString()}`}
          />
        ) : (
          !loading &&
          !error && (
            <Panel sx={{ alignSelf: 'start' }}>
              <Typography sx={{ fontSize: 15, color: 'text.secondary' }}>
                Pick a request on the left to compare groups and decide.
              </Typography>
            </Panel>
          )
        )}
      </Box>
    </PageLayout>
  );
}
