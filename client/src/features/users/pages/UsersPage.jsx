import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Typography from '@mui/material/Typography';
import DataTable from '../../../components/common/DataTable';
import FilterBar from '../../../components/common/FilterBar';
import StatusChip from '../../../components/common/StatusChip';
import PageLayout from '../../../components/layout/PageLayout';
import { ROLES } from '../../../constants/enums';
import { labelFor, optionsFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { usersApi } from '../api';

const columns = [
  {
    field: 'fullName',
    headerName: 'Full name',
    render: (row) => (
      <Typography sx={{ fontWeight: 600, fontSize: '0.9375rem' }}>{row.fullName}</Typography>
    ),
  },
  {
    field: 'email',
    headerName: 'GUC email',
    render: (account) => <Typography variant="mono">{account.email}</Typography>,
  },
  { field: 'role', headerName: 'Role', render: (account) => labelFor(account.role) },
  {
    field: 'studentId',
    headerName: 'Student ID',
    render: (account) => (
      <Typography variant="mono">{account.studentProfile?.studentId ?? '—'}</Typography>
    ),
  },
  {
    field: 'isActive',
    headerName: 'Account status',
    render: (account) => (
      <StatusChip status={account.isActive ? 'ACTIVE' : 'INACTIVE'} size="small" />
    ),
  },
];
const filtersConfig = [
  { name: 'role', label: 'Role', options: optionsFor(ROLES) },
  {
    name: 'accountStatus',
    label: 'Account status',
    options: ['ACTIVE', 'INACTIVE'].map((value) => ({ value, label: labelFor(value) })),
  },
];

// REQ-10: includes staff accounts as well as students.
export default function UsersPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ search: '', role: '', accountStatus: '' });
  const { data, meta, loading, error, reload } = useFetch(
    () => usersApi.list({ ...filters, page }),
    [page, filters.search, filters.role, filters.accountStatus],
  );

  return (
    <PageLayout
      title="Users"
      subtitle="Select an account to activate or deactivate it."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Users' }]}
    >
      <FilterBar
        values={filters}
        onChange={(next) => {
          setFilters(next);
          setPage(1);
        }}
        filters={filtersConfig}
        searchPlaceholder="Search by name, GUC email or student ID"
        resultCount={meta?.total}
        resultLabel="users"
      />
      <DataTable
        columns={columns}
        rows={data}
        loading={loading}
        error={error}
        onRetry={reload}
        onRowClick={(account) => navigate(`/users/${account._id}`)}
        page={page}
        total={meta?.total}
        onPageChange={setPage}
        emptyTitle="No users found"
        emptyDescription="Try clearing the search or account filters."
      />
    </PageLayout>
  );
}
