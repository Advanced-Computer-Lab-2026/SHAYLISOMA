import { useState } from 'react';
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import PageLayout from '../../../components/layout/PageLayout';
import FilterBar from '../../../components/common/FilterBar';
import ErrorState from '../../../components/common/ErrorState';
import DenseTable from '../../../components/layout/DenseTable';
import { BarSlot, NameCode, Panel } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { REQUEST_STATUSES } from '../../../constants/enums';
import { labelFor, optionsFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { toneFor } from '../../../theme/statusTones';
import { formatMoney, formatShortDateTime } from '../../../utils/format';
import { extraHoursReviewApi } from '../../extraHoursReview/api';
import { canRecordDecision } from '../../extraHoursReview/coordinatorDecision';
import { extraHoursApi } from '../api';
import RequestReview from '../components/RequestReview';
import { listCoordinatorRequests } from '../coordinatorRequests';

const PAGE_SIZE = 20;
const settlementStatuses = [
  'NOT_APPLICABLE',
  'AWAITING_PAYMENT_CHOICE',
  'PAID',
  'DEFERRED_TO_NEXT_INSTALLMENT',
  'FAILED',
  'CANCELLED',
  'REFUNDED',
];
const settlementOptions = [
  { value: 'UNSELECTED', label: 'Not selected' },
  ...['PAY_NOW', 'NEXT_INSTALLMENT'].map((value) => ({ value, label: labelFor(value) })),
];
const initialQuery = {
  search: '',
  advisor: '',
  decision: '',
  settlementOption: '',
  settlementStatus: '',
  page: 1,
};
const endpoints = { listRequests: extraHoursApi.list, filterRequests: extraHoursReviewApi.list };

const columns = [
  {
    field: 'student',
    headerName: 'Student',
    wrap: true,
    minWidth: 130,
    render: (row) => (
      <NameCode name={row.student?.fullName} code={row.student?.studentProfile?.studentId} />
    ),
  },
  {
    field: 'advisor',
    headerName: 'Advisor',
    wrap: true,
    render: (row) => row.advisor?.fullName ?? '—',
  },
  { field: 'requestedHours', headerName: 'Hours', align: 'right', numeric: true },
  {
    field: 'totalCost',
    headerName: 'Cost',
    align: 'right',
    numeric: true,
    render: (row) => (
      <Box component="span" sx={{ fontWeight: 600 }}>
        {formatMoney(row.totalCost)}
      </Box>
    ),
  },
  {
    field: 'createdAt',
    headerName: 'Submitted',
    numeric: true,
    render: (row) => formatShortDateTime(row.createdAt),
  },
  {
    field: 'decision',
    headerName: 'Decision / status',
    render: (row) => (
      <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
        <Box
          component="span"
          aria-hidden="true"
          sx={{
            width: 7,
            height: 7,
            flexShrink: 0,
            borderRadius: '50%',
            bgcolor: toneFor(row.decision === 'WITHDRAWN' ? 'CANCELLED' : row.decision).solid,
          }}
        />
        {labelFor(row.decision === 'WITHDRAWN' ? 'CANCELLED' : row.decision)}
      </Box>
    ),
  },
  {
    field: 'settlementOption',
    headerName: 'Pay option',
    wrap: true,
    render: (row) => (row.settlementOption ? labelFor(row.settlementOption) : 'Not selected'),
  },
  {
    field: 'settlementStatus',
    headerName: 'Settlement',
    wrap: true,
    render: (row) => labelFor(row.settlementStatus),
  },
];

// REQ-84, REQ-85, REQ-86, REQ-87
export default function ExtraHoursRequestsPage() {
  const [query, setQuery] = useState(initialQuery);
  const [reviewId, setReviewId] = useState(null);
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const linkedId = id ?? searchParams.get('selected');
  const activeId = reviewId ?? linkedId;
  const requests = useFetch(async () => {
    const response = await listCoordinatorRequests({ ...query, limit: PAGE_SIZE }, endpoints);
    const lastPage = Math.max(1, Math.ceil(response.meta.total / PAGE_SIZE));
    return query.page > lastPage
      ? listCoordinatorRequests({ ...query, page: lastPage, limit: PAGE_SIZE }, endpoints)
      : response;
  }, [query]);
  const advisors = useFetch(() => extraHoursReviewApi.advisors(), []);
  const hasFilters = Object.entries(query).some(([key, value]) => key !== 'page' && Boolean(value));

  function closeReview() {
    setReviewId(null);
    if (id) {
      navigate('/extra-hours-requests', { replace: true });
    } else if (linkedId) {
      const next = new URLSearchParams(searchParams);
      next.delete('selected');
      setSearchParams(next, { replace: true });
    }
  }

  const actions = {
    field: 'actions',
    headerName: 'Actions',
    render: (row) => {
      const actionable = canRecordDecision(row);
      return (
        <Button
          size="small"
          variant={actionable ? 'contained' : 'outlined'}
          endIcon={actionable ? <ChevronRightRounded /> : <VisibilityOutlined />}
          onClick={() => setReviewId(row._id)}
          sx={{ minWidth: 136, whiteSpace: 'nowrap' }}
        >
          {actionable ? 'Review request' : 'View details'}
        </Button>
      );
    },
  };

  return (
    <PageLayout
      title="Extra-hours requests"
      subtitle="Review the extra hours Advisors ask for, then approve or reject each request."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Extra-hours requests' }]}
      showSearch={false}
      actions={
        <Button component={RouterLink} to="/extra-hours-history" variant="outlined">
          History
        </Button>
      }
    >
      <Panel
        flush
        aria-label="Extra-hours requests"
        onScrollCapture={(event) => {
          const scroller = event.target;
          if (scroller.matches('.table-fill > div')) {
            scroller.toggleAttribute('data-header-scrolled', scroller.scrollTop > 0);
          }
        }}
        sx={{
          '& :is(th, td)': { px: 1.5, py: 1.75 },
          '& thead': {
            position: 'sticky',
            top: 0,
            zIndex: 1,
          },
          '& [data-header-scrolled] thead': {
            backdropFilter: 'blur(24px)',
          },
          '& thead th': {
            color: 'text.secondary',
            fontSize: '0.875rem',
            fontWeight: 600,
            letterSpacing: '0.025em',
            textTransform: 'uppercase',
            whiteSpace: 'normal',
          },
        }}
      >
        <BarSlot
          sx={{
            p: 2,
            borderBottom: rowRule,
            '& .MuiTextField-root': { flex: { xs: '1 1 140px', sm: '0 1 auto' } },
          }}
        >
          <FilterBar
            values={query}
            onChange={(values) => setQuery({ ...values, page: 1 })}
            searchPlaceholder="Search by student ID"
            filters={[
              {
                name: 'advisor',
                label: 'Requesting Advisor',
                minWidth: 145,
                options: (advisors.data ?? []).map((advisor) => ({
                  value: advisor._id,
                  label: advisor.fullName,
                })),
              },
              {
                name: 'decision',
                label: 'Coordinator decision',
                minWidth: 155,
                options: optionsFor(REQUEST_STATUSES).map((option) =>
                  option.value === 'WITHDRAWN'
                    ? { ...option, label: labelFor('CANCELLED') }
                    : option,
                ),
              },
              {
                name: 'settlementOption',
                label: 'Settlement option',
                minWidth: 145,
                options: settlementOptions,
              },
              {
                name: 'settlementStatus',
                label: 'Settlement status',
                minWidth: 145,
                options: settlementStatuses.map((value) => ({ value, label: labelFor(value) })),
              },
            ]}
          />
          {advisors.error && <ErrorState error={advisors.error} onRetry={advisors.reload} />}
          <Typography role="status" variant="body2" sx={{ color: 'text.secondary', mt: 1 }}>
            {requests.loading
              ? 'Loading requests…'
              : requests.meta && !requests.error
                ? `${requests.meta.total.toLocaleString()} matching ${requests.meta.total === 1 ? 'request' : 'requests'}`
                : ''}
          </Typography>
          {requests.data?.length > 0 && (
            <Typography variant="body2" sx={{ display: { xl: 'none' }, color: 'text.secondary' }}>
              Scroll the table to view all columns and actions.
            </Typography>
          )}
        </BarSlot>
        <DenseTable
          columns={[...columns, actions]}
          rows={requests.data}
          loading={requests.loading}
          error={requests.error}
          onRetry={requests.reload}
          total={requests.meta?.total}
          page={requests.meta?.page ?? query.page}
          pageSize={PAGE_SIZE}
          serverPageSize={PAGE_SIZE}
          onPageChange={(page) => setQuery((current) => ({ ...current, page }))}
          emptyTitle={hasFilters ? 'No matching requests' : 'No extra-hours requests'}
          emptyDescription={
            hasFilters
              ? 'Try another student ID or clear the filters.'
              : 'Requests will appear here when an Advisor submits them.'
          }
        />
      </Panel>
      {activeId && (
        <RequestReview
          key={activeId}
          requestId={activeId}
          onClose={closeReview}
          onDecided={() => {
            closeReview();
            requests.reload();
          }}
        />
      )}
    </PageLayout>
  );
}
