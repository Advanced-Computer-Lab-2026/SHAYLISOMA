import { useState } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import PageLayout from '../../../components/layout/PageLayout';
import EmptyState from '../../../components/common/EmptyState';
import FilterBar from '../../../components/common/FilterBar';
import ErrorState from '../../../components/common/ErrorState';
import { Pager } from '../../../components/layout/DenseTable';
import { BarSlot, Chip, Panel, PillTabs } from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { monoFamily, palette } from '../../../theme/tokens';
import { formatMoney, formatRelative } from '../../../utils/format';
import { extraHoursApi } from '../api';
import { extraHoursReviewApi } from '../../extraHoursReview/api';
import { listCoordinatorRequests } from '../coordinatorRequests';
import { ApproveImpactCard, DecisionPanel, RequestSummary } from '../components/RequestReview';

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
// The Coordinator decision is the card's tab row (REQ-86 decision filter)
const decisionTabs = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'WITHDRAWN', label: 'Withdrawn' },
  { value: '', label: 'All' },
];
const DAY = 24 * 60 * 60 * 1000;

// REQ-84–87: one Coordinator screen: the request list, what approving means, the request and the decision.
export default function ExtraHoursRequestsPage() {
  const [query, setQuery] = useState({
    search: '',
    advisor: '',
    decision: 'PENDING',
    settlementOption: '',
    settlementStatus: '',
    page: 1,
  });
  const [searchParams, setSearchParams] = useSearchParams();
  // When the page opened: how long a request has waited
  const [now] = useState(() => Date.now());
  const { data, meta, loading, error, reload } = useFetch(
    () =>
      listCoordinatorRequests(
        { ...query, limit: PAGE_SIZE },
        { listRequests: extraHoursApi.list, filterRequests: extraHoursReviewApi.list },
      ),
    [query],
  );
  const advisors = useFetch(() => extraHoursReviewApi.advisors());
  const selectedId = searchParams.get('selected') ?? data?.[0]?._id ?? null;
  const fromList = data?.find((row) => row._id === selectedId);
  const details = useFetch(
    () => (selectedId ? extraHoursApi.get(selectedId) : Promise.resolve({ data: null })),
    [selectedId],
  );
  const request = details.data?._id === selectedId ? details.data : fromList;

  const select = (id) => setSearchParams({ selected: id }, { replace: true });
  const total = meta?.total;
  const allShown = (data?.length ?? 0) >= (total ?? 0);
  const asked = (data ?? []).reduce((sum, row) => sum + (row.totalCost ?? 0), 0);
  const pages = Math.max(1, Math.ceil((total ?? 0) / PAGE_SIZE));

  return (
    <PageLayout
      title="Extra-hours requests"
      subtitle="Review the extra hours Advisors ask for, then approve or reject each request."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Extra-hours requests' }]}
      showSearch={false}
      actions={
        <>
          <BarSlot>
            <FilterBar
              values={query}
              onChange={(values) => setQuery({ ...values, page: 1 })}
              searchPlaceholder="Search by student ID"
              filters={[
                {
                  name: 'advisor',
                  label: 'Requesting Advisor',
                  minWidth: 150,
                  options: (advisors.data ?? []).map((advisor) => ({
                    value: advisor._id,
                    label: advisor.fullName,
                  })),
                },
                {
                  name: 'settlementOption',
                  label: 'Settlement option',
                  minWidth: 150,
                  options: [
                    { value: 'UNSELECTED', label: 'Not selected' },
                    { value: 'PAY_NOW', label: 'Pay now' },
                    { value: 'NEXT_INSTALLMENT', label: 'Next installment' },
                  ],
                },
                {
                  name: 'settlementStatus',
                  label: 'Settlement status',
                  minWidth: 150,
                  options: settlementStatuses.map((value) => ({ value, label: labelFor(value) })),
                },
              ]}
              actionFilterNames={['decision']}
            />
          </BarSlot>
          <Button component={RouterLink} to="/extra-hours-history" variant="outlined">
            History
          </Button>
        </>
      }
    >
      {advisors.error && <ErrorState error={advisors.error} onRetry={advisors.reload} />}
      <Box
        className="page-fill"
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: { xs: '1fr', lg: '380px minmax(0, 1fr)' },
        }}
      >
        {/* Left: the requests, then what approving the selected one means */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minHeight: 0, minWidth: 0 }}>
          <Panel
            aria-label="Extra-hours requests"
            sx={{
              display: 'flex',
              flexDirection: 'column',
              minHeight: 0,
              flex: '0 1 auto',
              pb: 1.5,
            }}
          >
            <PillTabs
              label="Coordinator decision"
              value={query.decision}
              onChange={(decision) => setQuery({ ...query, decision, page: 1 })}
              items={decisionTabs.map((tab) => ({
                ...tab,
                count: tab.value === query.decision ? total : undefined,
              }))}
              sx={{ mb: 1 }}
            />
            <Box sx={{ minHeight: 0, overflowY: 'auto', mx: -1, px: 1 }}>
              {error ? (
                <ErrorState error={error} onRetry={reload} />
              ) : loading && !data ? (
                [0, 1, 2].map((row) => <Skeleton key={row} height={60} />)
              ) : !data?.length ? (
                <EmptyState
                  title="No extra-hours requests"
                  description="Submitted requests matching the search and filters will appear here."
                  sx={{ py: 3 }}
                />
              ) : (
                data.map((row) => {
                  const selected = row._id === selectedId;
                  const age = now - new Date(row.createdAt).getTime();
                  return (
                    <ButtonBase
                      key={row._id}
                      onClick={() => select(row._id)}
                      aria-pressed={selected}
                      sx={{
                        width: '100%',
                        display: 'block',
                        textAlign: 'left',
                        fontFamily: 'inherit',
                        px: 1.5,
                        py: 1.25,
                        borderRadius: '14px',
                        borderTop: selected ? 0 : rowRule,
                        ...(selected
                          ? {
                              bgcolor: '#FFFFFF',
                              boxShadow: `inset 0 0 0 1.5px ${palette.ink[900]}`,
                            }
                          : { '&:hover': { bgcolor: 'rgba(255,255,255,.55)' } }),
                      }}
                    >
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}>
                        <Typography noWrap sx={{ fontWeight: 600, fontSize: 15 }}>
                          {row.student?.fullName ?? 'Student'}
                        </Typography>
                        <Chip tone={row.decision === 'PENDING' && age > 2 * DAY ? 'red' : 'gray'}>
                          {formatRelative(row.createdAt)}
                        </Chip>
                      </Box>
                      <Typography noWrap sx={{ fontSize: 13, color: 'text.secondary' }}>
                        {row.requestedHours} {row.requestedHours === 1 ? 'hour' : 'hours'} ·{' '}
                        {formatMoney(row.totalCost)} · {row.advisor?.fullName ?? '—'}
                      </Typography>
                    </ButtonBase>
                  );
                })
              )}
            </Box>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 1,
                pt: 1.25,
                mt: 1,
                borderTop: rowRule,
                fontSize: 14,
                color: 'text.secondary',
              }}
            >
              <span>
                {(total ?? 0).toLocaleString('en-US')}{' '}
                {query.decision ? labelFor(query.decision).toLowerCase() : 'requests'}
              </span>
              {total > PAGE_SIZE ? (
                <Pager
                  page={query.page}
                  pages={pages}
                  onChange={(page) => setQuery({ ...query, page })}
                />
              ) : (
                <span>
                  {allShown ? 'Total asked: ' : 'This page: '}
                  <Box component="b" sx={{ fontFamily: monoFamily, color: 'text.primary' }}>
                    {formatMoney(asked)}
                  </Box>
                </span>
              )}
            </Box>
          </Panel>
          {request && (
            <ApproveImpactCard request={request} sx={{ flex: '1 1 auto', minHeight: 0 }} />
          )}
        </Box>

        {/* Right: the request and its costs, then the decision */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minHeight: 0, minWidth: 0 }}>
          {details.error && !fromList ? (
            <ErrorState error={details.error} onRetry={details.reload} />
          ) : !request ? (
            <Panel>
              <Typography sx={{ color: 'text.secondary', fontSize: 14 }}>
                {loading ? 'Loading requests…' : 'Pick a request on the left to review it.'}
              </Typography>
            </Panel>
          ) : (
            <>
              <RequestSummary request={request} />
              <DecisionPanel
                key={request._id}
                request={request}
                onDecided={() => {
                  details.reload();
                  reload();
                }}
                sx={{ flex: '1 1 auto', minHeight: 0 }}
              />
            </>
          )}
        </Box>
      </Box>
    </PageLayout>
  );
}
