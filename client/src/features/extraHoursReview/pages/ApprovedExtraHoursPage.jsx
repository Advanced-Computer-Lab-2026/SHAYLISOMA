import { useState } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import PageLayout from '../../../components/layout/PageLayout';
import DenseTable from '../../../components/layout/DenseTable';
import { NameCode, Panel, PanelBar } from '../../../components/layout/surfaces';
import StatusChip from '../../../components/common/StatusChip';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { monoFamily } from '../../../theme/tokens';
import { formatDate, formatMoney } from '../../../utils/format';
import { extraHoursReviewApi } from '../api';
import CostExplanation from '../components/CostExplanation';
import PaymentPanel from '../components/PaymentPanel';

const WAITING = 'AWAITING_PAYMENT_CHOICE';

const columns = [
  {
    field: 'term',
    headerName: 'Term',
    render: (row) => (
      <Box component="span" sx={{ fontWeight: 600 }}>
        {labelFor(row.term?.season)} {row.term?.academicYear}
      </Box>
    ),
  },
  {
    field: 'courses',
    headerName: 'Courses',
    wrap: true,
    render: (row) =>
      row.courses.length === 1 ? (
        <NameCode name={row.courses[0].name} code={row.courses[0].code} />
      ) : (
        <NameCode
          name={`${row.courses.length} courses`}
          code={row.courses.map((course) => course.code).join(', ')}
        />
      ),
  },
  {
    field: 'requestedHours',
    headerName: 'Extra hours',
    align: 'right',
    numeric: true,
    render: (row) => <b>{row.requestedHours}</b>,
  },
  {
    field: 'totalCost',
    headerName: 'Total cost',
    align: 'right',
    render: (row) => (
      <Box component="span" sx={{ fontFamily: monoFamily, fontSize: 13 }}>
        {formatMoney(row.totalCost)}
      </Box>
    ),
  },
  {
    field: 'settlementStatus',
    headerName: 'Payment',
    render: (row) => (
      <StatusChip
        size="small"
        status={row.settlementStatus}
        label={row.settlementStatus === WAITING ? 'Choose how to pay' : undefined}
      />
    ),
  },
  {
    field: 'decidedAt',
    headerName: 'Approved',
    render: (row) => (
      <Box component="span" sx={{ fontSize: 13, color: 'text.secondary' }}>
        {formatDate(row.decidedAt)}
      </Box>
    ),
  },
];

// REQ-88: only the authenticated Advising Student's approved requests.
// One screen (docs/approved-designs/ApprovedExtraHours): the approved requests and why the picked
// one costs what it does on the left; how to pay for it (black) on the right. The picked request
// is kept in the URL as ?request=; the full record stays one click away.
export default function ApprovedExtraHoursPage() {
  const [page, setPage] = useState(1);
  const [searchParams, setSearchParams] = useSearchParams();
  const { data, meta, loading, error, reload } = useFetch(
    () => extraHoursReviewApi.mine({ page }),
    [page],
  );
  const rows = data ?? [];
  const waiting = rows.filter((row) => row.settlementStatus === WAITING);
  // The picked request, else the one waiting for a payment choice, else the newest
  const selected =
    rows.find((row) => String(row._id) === searchParams.get('request')) ?? waiting[0] ?? rows[0];
  const pick = (row) =>
    setSearchParams(
      (params) => {
        const next = new URLSearchParams(params);
        next.set('request', String(row._id));
        return next;
      },
      { replace: true },
    );

  return (
    <PageLayout
      title="Approved extra hours"
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Approved extra hours' }]}
      actions={
        <>
          {waiting.length > 0 && (
            <StatusChip
              status={WAITING}
              label={`${waiting.length} payment ${waiting.length === 1 ? 'choice' : 'choices'} waiting`}
            />
          )}
          <Button component={RouterLink} to="/" variant="outlined">
            Back to Home
          </Button>
        </>
      }
    >
      <Box
        className={selected ? 'page-fill' : undefined}
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: { xs: '1fr', lg: selected ? 'minmax(0, 1fr) 380px' : '1fr' },
          gridTemplateRows: { lg: 'minmax(0, 1fr)' },
        }}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, minHeight: 0 }}>
          <Panel flush sx={{ flex: '0 1 auto', minHeight: 0 }}>
            <PanelBar end="Your advisor asked, the coordinator approved">
              <Box component="h2" sx={{ m: 0, fontSize: 16, fontWeight: 600 }}>
                Approved requests
              </Box>
            </PanelBar>
            <DenseTable
              rows={data}
              loading={loading}
              error={error}
              onRetry={reload}
              total={meta?.total ?? 0}
              page={page}
              onPageChange={setPage}
              onRowClick={pick}
              selectedId={selected?._id}
              emptyTitle="No approved extra-hours requests"
              emptyDescription="Your requests will appear here after Coordinator approval."
              columns={columns}
            />
          </Panel>
          {selected && (
            <CostExplanation request={selected} sx={{ flex: '1 1 0', minHeight: 220 }} />
          )}
        </Box>
        {selected && <PaymentPanel key={selected._id} request={selected} onChanged={reload} />}
      </Box>
    </PageLayout>
  );
}
