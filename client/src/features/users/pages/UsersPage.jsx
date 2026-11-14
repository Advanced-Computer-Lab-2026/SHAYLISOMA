import { useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useNavigate } from 'react-router-dom';
import FilterBar from '../../../components/common/FilterBar';
import StatusChip from '../../../components/common/StatusChip';
import DenseTable from '../../../components/layout/DenseTable';
import PageLayout from '../../../components/layout/PageLayout';
import {
  BarSlot,
  InkNumber,
  InkPanel,
  InkRow,
  NameCode,
  Panel,
  PanelBar,
  PillTabs,
} from '../../../components/layout/surfaces';
import { ROLES } from '../../../constants/enums';
import { labelFor, optionsFor } from '../../../constants/labels';
import { useAuth } from '../../../hooks/useAuth';
import { useFetch } from '../../../hooks/useFetch';
import { usersApi } from '../api';
import AccountStatusCard from '../components/AccountStatusCard';

// The role, with what else the account is under it (student type and ID, advising membership)
function roleCell(account) {
  if (account.role === ROLES.STUDENT) {
    const type = account.studentProfile?.studentType;
    return (
      <NameCode
        name={
          <Box component="span" sx={{ fontWeight: 400 }}>
            {type ? labelFor(type) : labelFor(account.role)}
          </Box>
        }
        code={account.studentProfile?.studentId}
      />
    );
  }
  if (account.role === ROLES.ADVISOR && account.advisorProfile?.isInAdvisingSystem)
    return `${labelFor(account.role)} · in advising system`;
  return labelFor(account.role);
}

const statusFilter = [
  {
    name: 'accountStatus',
    label: 'Account status',
    options: ['ACTIVE', 'INACTIVE'].map((value) => ({ value, label: labelFor(value) })),
  },
];
const PLURAL = {
  STUDENT: 'Students',
  ADVISOR: 'Advisors',
  COORDINATOR: 'Coordinators',
  ADMIN: 'Administrators',
};
const roleTabs = [
  { value: '', label: 'All' },
  ...optionsFor(ROLES).map((option) => ({
    ...option,
    label: PLURAL[option.value] ?? option.label,
  })),
];

// REQ-10: includes staff accounts as well as students.
// Role tabs and the paged list on the left; the activate/deactivate confirmation is the black
// card on the right (a row's button opens it there, the row itself opens the account).
export default function UsersPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ search: '', role: '', accountStatus: '' });
  const [selected, setSelected] = useState(null);
  const { data, meta, loading, error, reload } = useFetch(
    () => usersApi.list({ ...filters, page }),
    [page, filters.search, filters.role, filters.accountStatus],
  );
  const update = (next) => {
    setFilters(next);
    setPage(1);
  };
  const isAdmin = user?.role === ROLES.ADMIN;
  const rows = data ?? [];
  const allShown = rows.length >= (meta?.total ?? 0);

  const columns = [
    {
      field: 'fullName',
      headerName: 'User',
      render: (account) => <NameCode name={account.fullName} code={account.email} />,
    },
    { field: 'role', headerName: 'Role', render: roleCell },
    {
      field: 'isActive',
      headerName: 'Status',
      render: (account) => (
        <StatusChip status={account.isActive ? 'ACTIVE' : 'INACTIVE'} size="small" />
      ),
    },
    {
      field: 'actions',
      headerName: '',
      align: 'right',
      render: (account) => {
        // REQ-10: no self-deactivation, matching the server protection
        if (account._id === user?._id)
          return (
            <Box component="span" sx={{ color: 'text.secondary', fontSize: 14 }}>
              You
            </Box>
          );
        if (!isAdmin) return null;
        return (
          <Button
            size="small"
            variant={account.isActive ? 'outlined' : 'contained'}
            color={account.isActive && selected?._id === account._id ? 'error' : 'primary'}
            aria-label={`${account.isActive ? 'Deactivate' : 'Activate'} ${account.fullName}`}
            onClick={(event) => {
              event.stopPropagation();
              setSelected(account);
            }}
            onKeyDown={(event) => event.stopPropagation()}
          >
            {account.isActive ? 'Deactivate' : 'Activate'}
          </Button>
        );
      },
    },
  ];

  return (
    <PageLayout
      title="Users"
      subtitle="Activate or deactivate an account from its row; select a row to open the account."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Users' }]}
      showSearch={false}
      actions={
        <BarSlot sx={{ minWidth: { md: 320 } }}>
          <FilterBar
            values={{ search: filters.search }}
            onChange={(next) => update({ ...filters, search: next.search })}
            searchPlaceholder="Search by name, GUC email or student ID"
          />
        </BarSlot>
      }
    >
      <Box
        sx={{
          display: 'grid',
          gap: 2,
          alignItems: 'start',
          gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) 360px' },
        }}
      >
        <Panel flush aria-label="Users">
          <PanelBar
            end={
              <BarSlot>
                <FilterBar
                  values={{ accountStatus: filters.accountStatus, role: filters.role }}
                  onChange={(next) =>
                    update({ ...filters, accountStatus: next.accountStatus, role: next.role })
                  }
                  filters={statusFilter}
                  actionFilterNames={['role']}
                  showSearch={false}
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
            selectedId={selected?._id}
            page={page}
            total={meta?.total}
            onPageChange={setPage}
            serverPageSize={meta?.limit ?? 20}
            emptyTitle="No users found"
            emptyDescription="Try clearing the search or account filters."
          />
        </Panel>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
          {selected ? (
            <AccountStatusCard
              key={selected._id}
              account={selected}
              onClose={() => setSelected(null)}
              onUpdated={reload}
            />
          ) : (
            <InkPanel aria-label="Accounts">
              <InkNumber
                label={filters.role ? `${labelFor(filters.role)} accounts` : 'Accounts'}
                value={meta?.total ?? 0}
              />
              <Box sx={{ mt: 1.5 }}>
                <InkRow
                  label={allShown ? 'Active' : 'Active on this page'}
                  value={rows.filter((account) => account.isActive).length}
                  tone="green"
                />
                <InkRow
                  label={allShown ? 'Inactive' : 'Inactive on this page'}
                  value={rows.filter((account) => !account.isActive).length}
                  tone="gold"
                />
              </Box>
              {isAdmin && (
                <Box sx={{ mt: 1.5, fontSize: 13, color: 'rgba(255,255,255,.72)' }}>
                  Press Deactivate or Activate on a row: what it changes is shown here before you
                  confirm.
                </Box>
              )}
            </InkPanel>
          )}
          <Panel>
            <Typography component="h2" sx={{ fontSize: 15, fontWeight: 600 }}>
              Good to know
            </Typography>
            <Typography sx={{ fontSize: 13, color: 'text.secondary', mt: 0.75 }}>
              There is no sign-up. Accounts come from the university list, and you can only activate
              or deactivate them. To take an advisor out of advising without blocking their login,
              the coordinator removes them on the Advisors page.
            </Typography>
          </Panel>
        </Box>
      </Box>
    </PageLayout>
  );
}
