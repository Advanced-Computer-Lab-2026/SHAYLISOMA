import { useState } from 'react';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useNavigate } from 'react-router-dom';
import FilterBar from '../../../components/common/FilterBar';
import DenseTable from '../../../components/layout/DenseTable';
import PageLayout from '../../../components/layout/PageLayout';
import {
  BarSlot,
  Chip,
  NameCode,
  Panel,
  PanelBar,
  PillTabs,
} from '../../../components/layout/surfaces';
import { rowRule } from '../../../components/layout/surfaceTokens';
import { ROLES } from '../../../constants/enums';
import { labelFor, optionsFor } from '../../../constants/labels';
import { useAuth } from '../../../hooks/useAuth';
import { useFetch } from '../../../hooks/useFetch';
import { glass, radius, tones } from '../../../theme/tokens';
import { usersApi } from '../api';
import AccountStatusDialog from '../components/AccountStatusDialog';

function roleCell(account) {
  const label = labelFor(account.role);
  if (account.role === ROLES.ADVISOR && account.advisorProfile?.isInAdvisingSystem)
    return `${label} · in advising system`;
  return label;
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

// REQ-10: the account actions open a confirmation dialog, and the row opens the account.
export default function UsersPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ search: '', role: '', accountStatus: '' });
  const [selected, setSelected] = useState(null);
  const { data, meta, loading, error, reload } = useFetch(async () => {
    const response = await usersApi.list({ ...filters, page });
    const lastPage = Math.max(1, Math.ceil(response.meta.total / response.meta.limit));
    return page > lastPage ? usersApi.list({ ...filters, page: lastPage }) : response;
  }, [page, filters.search, filters.role, filters.accountStatus]);
  const update = (next) => {
    setFilters(next);
    setPage(1);
  };
  const isAdmin = user?.role === ROLES.ADMIN;
  const rows = data ?? [];
  const allShown = rows.length >= (meta?.total ?? 0);
  const stats = [
    { label: 'Total accounts', value: meta?.total },
    {
      label: allShown ? 'Active accounts' : 'Active on this page',
      value: rows.filter((account) => account.isActive).length,
      tone: tones.green.fg,
    },
    {
      label: allShown ? 'Inactive accounts' : 'Inactive on this page',
      value: rows.filter((account) => !account.isActive).length,
      tone: 'text.secondary',
    },
  ];

  const columns = [
    {
      field: 'fullName',
      headerName: 'User',
      width: '42%',
      wrap: true,
      render: (account) => (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Avatar
            aria-hidden="true"
            sx={{
              width: 32,
              height: 32,
              fontSize: 12,
              bgcolor: tones.blue.bg,
              color: tones.blue.fg,
            }}
          >
            {account.fullName
              .trim()
              .split(/\s+/)
              .slice(0, 2)
              .map((part) => part[0])
              .join('')
              .toUpperCase()}
          </Avatar>
          <NameCode
            name={account.fullName}
            code={[account.email, account.studentProfile?.studentId].filter(Boolean).join(' · ')}
          />
        </Box>
      ),
    },
    {
      field: 'role',
      headerName: 'Role',
      width: '28%',
      wrap: true,
      render: (account) => <Chip sx={{ bgcolor: 'action.hover' }}>{roleCell(account)}</Chip>,
    },
    {
      field: 'isActive',
      headerName: 'Status',
      width: '15%',
      render: (account) => (
        <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
          <Box
            component="span"
            aria-hidden="true"
            sx={{
              width: 7,
              height: 7,
              borderRadius: '50%',
              bgcolor: account.isActive ? tones.green.solid : tones.gray.solid,
            }}
          />
          {labelFor(account.isActive ? 'ACTIVE' : 'INACTIVE')}
        </Box>
      ),
    },
    {
      field: 'actions',
      headerName: 'Action',
      width: '15%',
      align: 'right',
      render: (account) => {
        if (account._id === user?._id)
          return (
            <Typography component="span" variant="body2" sx={{ color: 'text.secondary' }}>
              You
            </Typography>
          );
        if (!isAdmin) return null;
        return (
          <Button
            size="small"
            variant="text"
            aria-label={`${account.isActive ? 'Deactivate' : 'Activate'} ${account.fullName}`}
            sx={{
              color: 'text.secondary',
              textDecoration: 'underline',
              textUnderlineOffset: '0.2em',
              '&:hover': { color: 'text.primary', textDecoration: 'underline' },
            }}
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
      subtitle="Manage accounts and access for students, advisors and staff."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Users' }]}
      showSearch={false}
      actions={
        <Box
          component="dl"
          aria-label="Account statistics"
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            m: 0,
            gap: 1,
          }}
        >
          {stats.map(({ label, value, tone }) => (
            <Box
              key={label}
              sx={{
                ...glass.tile,
                borderRadius: radius.tile + 'px',
                px: { xs: 1, sm: 2 },
                py: 1,
                display: 'flex',
                flexDirection: 'column-reverse',
              }}
            >
              <Typography component="dt" variant="body2" sx={{ color: 'text.secondary' }}>
                {label}
              </Typography>
              <Typography
                component="dd"
                sx={{
                  m: 0,
                  color: tone,
                  fontWeight: 600,
                  fontSize: '1.125rem',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {error || !meta ? '—' : value}
              </Typography>
            </Box>
          ))}
        </Box>
      }
    >
      <Panel
        flush
        aria-label="Users"
        sx={{
          ...glass.sheet,
          '& th': { fontWeight: 600, letterSpacing: '0.025em', textTransform: 'uppercase' },
          '& :is(th, td)': { verticalAlign: 'middle' },
        }}
      >
        <PanelBar
          sx={{ borderBottom: rowRule, '& > :last-child': { minWidth: 0, maxWidth: '100%' } }}
          end={
            <BarSlot sx={{ '& .MuiInputBase-root': { minWidth: 0 } }}>
              <FilterBar
                values={filters}
                onChange={update}
                filters={statusFilter}
                actionFilterNames={['role']}
                searchPlaceholder="Search name, email or student ID"
              />
            </BarSlot>
          }
        >
          <PillTabs
            label="Role"
            sx={{
              gap: 0.25,
              p: 0.5,
              bgcolor: 'action.hover',
              borderRadius: radius.pill + 'px',
              '& [role="tab"]': { height: 32, px: 1.5, fontSize: '0.8125rem' },
              '& [aria-selected="true"]': {
                bgcolor: 'background.paper',
                color: 'text.primary',
                '& span': { color: 'text.secondary' },
              },
            }}
            value={filters.role}
            onChange={(role) => update({ ...filters, role })}
            items={roleTabs.map((tab) => ({
              ...tab,
              count:
                tab.value === filters.role
                  ? meta?.total
                  : !filters.role && allShown && meta && !loading && !error
                    ? rows.filter((account) => account.role === tab.value).length
                    : undefined,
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
          page={meta?.page ?? page}
          total={meta?.total}
          onPageChange={setPage}
          serverPageSize={meta?.limit ?? 20}
          summary
          emptyTitle="No users found"
          emptyDescription="Try clearing the search or account filters."
        />
      </Panel>
      <Box component="details" sx={{ maxWidth: 560, mt: 2 }}>
        <Box component="summary" sx={{ cursor: 'pointer', color: 'text.primary', fontWeight: 600 }}>
          Good to know
        </Box>
        <Typography variant="body2" sx={{ mt: 0.75, color: 'text.secondary' }}>
          Accounts come from the university list. There is no public sign-up. Administrators can
          activate or deactivate accounts here. To take an Advisor out of advising while preserving
          their login access, the Coordinator removes them on the Advisors page.
        </Typography>
      </Box>
      {selected && (
        <AccountStatusDialog
          key={selected._id}
          account={selected}
          onClose={() => setSelected(null)}
          onUpdated={reload}
        />
      )}
    </PageLayout>
  );
}
