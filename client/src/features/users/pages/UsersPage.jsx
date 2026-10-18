import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import FilterBar from '../../../components/common/FilterBar';
import StatusChip from '../../../components/common/StatusChip';
import DenseTable from '../../../components/layout/DenseTable';
import PageLayout from '../../../components/layout/PageLayout';
import { BarSlot, NameCode, Panel, PanelBar, PillTabs } from '../../../components/layout/surfaces';
import { ROLES } from '../../../constants/enums';
import { labelFor, optionsFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { monoFamily } from '../../../theme/tokens';
import { usersApi } from '../api';

const columns = [
  {
    field: 'fullName',
    headerName: 'User',
    render: (account) => <NameCode name={account.fullName} code={account.email} />,
  },
  { field: 'role', headerName: 'Role', render: (account) => labelFor(account.role) },
  {
    field: 'studentId',
    headerName: 'Student ID',
    render: (account) => (
      <span style={{ fontFamily: monoFamily, fontSize: 13 }}>
        {account.studentProfile?.studentId ?? '—'}
      </span>
    ),
  },
  {
    field: 'isActive',
    headerName: 'Account status',
    align: 'right',
    render: (account) => (
      <StatusChip status={account.isActive ? 'ACTIVE' : 'INACTIVE'} size="small" />
    ),
  },
];
const statusFilter = [
  {
    name: 'accountStatus',
    label: 'Account status',
    options: ['ACTIVE', 'INACTIVE'].map((value) => ({ value, label: labelFor(value) })),
  },
];
const roleTabs = [{ value: '', label: 'All' }, ...optionsFor(ROLES)];

// REQ-10: includes staff accounts as well as students.
// One card: role tabs (the role filter) with search and status beside them, then the paged list.
export default function UsersPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ search: '', role: '', accountStatus: '' });
  const { data, meta, loading, error, reload } = useFetch(
    () => usersApi.list({ ...filters, page }),
    [page, filters.search, filters.role, filters.accountStatus],
  );
  const update = (next) => {
    setFilters(next);
    setPage(1);
  };

  return (
    <PageLayout
      title="Users"
      subtitle="Select an account to activate or deactivate it."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Users' }]}
    >
      <Panel flush aria-label="Users">
        <PanelBar
          end={
            <BarSlot>
              <FilterBar
                values={filters}
                onChange={update}
                filters={statusFilter}
                actionFilterNames={['role']}
                searchPlaceholder="Search by name, GUC email or student ID"
              />
            </BarSlot>
          }
        >
          <PillTabs
            label="Role"
            value={filters.role}
            onChange={(role) => update({ ...filters, role })}
            items={roleTabs.map((tab) => ({
              ...tab,
              count: tab.value === filters.role ? meta?.total : undefined,
            }))}
          />
        </PanelBar>
        <DenseTable
          columns={columns}
          rows={data}
          loading={loading}
          error={error}
          onRetry={reload}
          onRowClick={(account) => navigate(`/users/${account._id}`)}
          page={page}
          total={meta?.total}
          onPageChange={setPage}
          serverPageSize={meta?.limit ?? 20}
          emptyTitle="No users found"
          emptyDescription="Try clearing the search or account filters."
        />
      </Panel>
    </PageLayout>
  );
}
