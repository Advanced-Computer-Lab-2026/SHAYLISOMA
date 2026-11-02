import { useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import AccountTreeRounded from '@mui/icons-material/AccountTreeRounded';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Divider from '@mui/material/Divider';
import Pagination from '@mui/material/Pagination';
import Stack from '@mui/material/Stack';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import FilterBar from '../../../components/common/FilterBar';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
import PageLayout from '../../../components/layout/PageLayout';
import { STUDENT_TYPES } from '../../../constants/enums';
import { labelFor, optionsFor } from '../../../constants/labels';
import { useDebounce } from '../../../hooks/useDebounce';
import { useFetch } from '../../../hooks/useFetch';
import { formatDateTime } from '../../../utils/format';
import { workflowDashboardApi } from '../api';

const PAGE_SIZE = 20;
const studentTypeOptions = optionsFor(STUDENT_TYPES);
const GROUP_SWAP_WORK_ITEMS = new Set([
  'OPEN_GROUP_SWAP',
  'COMPLETED_GROUP_SWAP',
  'WITHDRAWN_GROUP_SWAP',
  'EXPIRED_GROUP_SWAP',
]);

function requestEntriesFor(student) {
  if (student.awaitingActions?.length) {
    return student.awaitingActions.map((action) => ({
      groupKey: action.type,
      groupLabel: action.type,
    }));
  }

  if (GROUP_SWAP_WORK_ITEMS.has(student.requestType)) {
    return [
      {
        groupKey: student.requestType,
        groupLabel: student.requestTypeLabel ?? 'Group swap',
      },
    ];
  }
  return [{ groupKey: 'NO_LINKED_REQUEST', groupLabel: 'No linked request' }];
}

function groupStudents(students, groupBy) {
  const grouped = new Map();
  for (const student of students ?? []) {
    const typeGroup = grouped.get(student.studentType) ?? new Map();
    grouped.set(student.studentType, typeGroup);
    const entries =
      groupBy === 'requestType'
        ? requestEntriesFor(student)
        : [
            {
              groupKey: student.workflowStatus ?? 'UNKNOWN',
              groupLabel: student.workflowStatus
                ? labelFor(student.workflowStatus)
                : 'Unknown workflow step',
            },
          ];

    for (const entry of entries) {
      const workGroup = typeGroup.get(entry.groupKey) ?? {
        label: entry.groupLabel,
        advisors: new Map(),
      };
      typeGroup.set(entry.groupKey, workGroup);
      const advisorKey = student.assignedAdvisor?._id ?? 'unassigned';
      const advisorGroup = workGroup.advisors.get(advisorKey) ?? {
        advisor: student.assignedAdvisor,
        students: [],
      };
      advisorGroup.students.push(student);
      workGroup.advisors.set(advisorKey, advisorGroup);
    }
  }
  return grouped;
}

function awaitingActionTargetLabel(target) {
  if (!target) return 'Actor not specified';
  const role = target.label ?? labelFor(target.role);
  return target.fullName ? `${role}: ${target.fullName}` : role;
}

function StudentWorkRow({ student }) {
  return (
    <Box
      component={RouterLink}
      to={`/students/${student._id}`}
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: 'minmax(220px, 1.5fr) minmax(150px, 1fr) auto' },
        gap: 1.5,
        alignItems: 'center',
        py: 1.5,
        color: 'text.primary',
        textDecoration: 'none',
        '&:hover': { bgcolor: 'action.hover' },
        borderRadius: 2,
        px: 1,
      }}
    >
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ fontWeight: 600 }}>{student.fullName}</Typography>
        <Typography variant="mono" sx={{ color: 'text.secondary', overflowWrap: 'anywhere' }}>
          {student.studentId} · {student.email}
        </Typography>
      </Box>
      <Box>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Typography variant="body2">Status:</Typography>
          <StatusChip status={student.workflowStatus} size="small" />
        </Stack>
        <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
          Blocking: {student.blockingStep ? labelFor(student.blockingStep) : 'None'}
        </Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
          Awaiting action:
        </Typography>
        {student.awaitingActions?.length ? (
          student.awaitingActions.map((action, index) => (
            <Typography
              key={`${action.type}-${action.waitingOn?.userId ?? index}`}
              variant="body2"
              sx={{ color: 'text.secondary', mt: 0.25 }}
            >
              {action.type} — {awaitingActionTargetLabel(action.waitingOn)}
            </Typography>
          ))
        ) : (
          <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
            None
          </Typography>
        )}
      </Box>
      <Box sx={{ justifySelf: { md: 'end' }, textAlign: { md: 'right' } }}>
        <Typography variant="caption" sx={{ display: 'block', color: 'text.disabled' }}>
          Workflow updated
        </Typography>
        <Typography variant="mono" sx={{ color: 'text.disabled' }}>
          {formatDateTime(student.workflowUpdatedAt)}
        </Typography>
      </Box>
    </Box>
  );
}

// REQ-122
export default function WorkflowDashboardPage() {
  const [filters, setFilters] = useState({ search: '', studentType: '' });
  const [groupBy, setGroupBy] = useState('workflowStep');
  const [page, setPage] = useState(1);
  const search = useDebounce(filters.search);
  const { data, meta, loading, error, reload } = useFetch(
    () =>
      workflowDashboardApi.list({
        search,
        studentType: filters.studentType,
        page,
        limit: PAGE_SIZE,
      }),
    [search, filters.studentType, page],
  );
  const groups = useMemo(() => groupStudents(data, groupBy), [data, groupBy]);

  function updateFilters(next) {
    setFilters(next);
    setPage(1);
  }

  return (
    <PageLayout
      title="Pending work"
      subtitle="Group each student type by workflow step or request type, with Advisors inside."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Pending work' }]}
    >
      <FilterBar
        values={filters}
        onChange={updateFilters}
        searchPlaceholder="Search by student ID, name or GUC email"
        filters={[
          {
            name: 'studentType',
            label: 'Student type',
            segmented: true,
            options: studentTypeOptions,
          },
        ]}
        resultCount={meta?.total}
        resultLabel="students"
      />

      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1}
        sx={{ alignItems: { sm: 'center' }, mb: 2 }}
      >
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Group by
        </Typography>
        <ToggleButtonGroup
          exclusive
          size="small"
          value={groupBy}
          onChange={(_event, next) => next && setGroupBy(next)}
          aria-label="Group pending work by"
        >
          <ToggleButton value="workflowStep">Workflow step</ToggleButton>
          <ToggleButton value="requestType">Request type</ToggleButton>
        </ToggleButtonGroup>
      </Stack>

      {loading && !data ? (
        <LoadingState variant="table" columns={4} />
      ) : error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !data?.length ? (
        <Card>
          <EmptyState
            icon={AccountTreeRounded}
            title="No student work found"
            description="Try another search or clear the student type filter."
          />
        </Card>
      ) : (
        <Stack spacing={2}>
          {[...groups.entries()].map(([studentType, workGroups]) => (
            <Card key={studentType} sx={{ p: { xs: 1.5, sm: 2.5 } }}>
              <Typography variant="h6" sx={{ mb: 1 }}>
                {labelFor(studentType)}
              </Typography>
              <Stack spacing={2}>
                {[...workGroups.entries()].map(([workType, workGroup]) => {
                  const count = [...workGroup.advisors.values()].reduce(
                    (sum, group) => sum + group.students.length,
                    0,
                  );
                  return (
                    <Box key={workType}>
                      <Typography variant="overline" sx={{ color: 'text.secondary' }}>
                        {workGroup.label} · {count}
                      </Typography>
                      <Divider sx={{ mt: 0.5, mb: 1 }} />
                      <Stack spacing={1.5}>
                        {[...workGroup.advisors.values()].map(({ advisor, students }) => (
                          <Box key={advisor?._id ?? 'unassigned'}>
                            <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.25 }}>
                              Advisor: {advisor?.fullName ?? 'Unassigned'}
                              {advisor?.email ? ` · ${advisor.email}` : ''}
                            </Typography>
                            {students.map((student, index) => (
                              <StudentWorkRow
                                key={`${student._id}-${index}`}
                                student={student}
                              />
                            ))}
                          </Box>
                        ))}
                      </Stack>
                    </Box>
                  );
                })}
              </Stack>
            </Card>
          ))}
          {(meta?.total ?? 0) > PAGE_SIZE && (
            <Pagination
              count={Math.ceil(meta.total / meta.limit)}
              page={page}
              onChange={(_event, nextPage) => setPage(nextPage)}
              sx={{ alignSelf: 'center' }}
            />
          )}
        </Stack>
      )}
    </PageLayout>
  );
}
