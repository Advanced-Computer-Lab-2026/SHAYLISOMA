import { useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import AccountTreeRounded from '@mui/icons-material/AccountTreeRounded';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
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

// One student in a lane: who, where they are stuck and who has to act
function StudentWorkRow({ student }) {
  const waiting = student.awaitingActions ?? [];
  return (
    <Box
      component={RouterLink}
      to={`/students/${student._id}`}
      sx={{
        display: 'block',
        p: 1.5,
        borderRadius: '14px',
        bgcolor: '#FFFFFF',
        color: 'text.primary',
        textDecoration: 'none',
        transition: 'box-shadow 150ms',
        '&:hover': { textDecoration: 'none', boxShadow: 'inset 0 0 0 1.5px rgba(17,17,17,.6)' },
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1 }}>
        <Typography sx={{ fontWeight: 600, fontSize: 14, minWidth: 0 }} noWrap>
          {student.fullName}
        </Typography>
        <Typography variant="mono" sx={{ color: 'text.secondary', fontSize: 12 }}>
          {student.studentId}
        </Typography>
      </Box>
      <Typography sx={{ fontSize: 12.5, color: 'text.secondary', mt: 0.25 }}>
        {waiting.length
          ? waiting
              .map((action) => `${action.type} · ${awaitingActionTargetLabel(action.waitingOn)}`)
              .join(' · ')
          : student.blockingStep
            ? `Waiting on: ${labelFor(student.blockingStep)}`
            : 'Nothing is blocking this student'}
      </Typography>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 1 }}>
        <StatusChip status={student.workflowStatus} size="small" />
        <Typography variant="mono" sx={{ ml: 'auto', color: 'text.disabled', fontSize: 12 }}>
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
        sx={{ alignItems: { sm: 'center' }, mb: 1.5, mt: -0.5 }}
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
        <>
          {/* One lane per student type and step (or request type), with its advisors inside. The
              lanes share one screen: each scrolls on its own, and the board scrolls sideways */}
          <Box
            className="page-fill"
            sx={{
              display: 'flex',
              gap: 1.75,
              overflowX: 'auto',
              alignItems: 'flex-start',
              pb: 0.5,
            }}
          >
            {[...groups.entries()].flatMap(([studentType, workGroups]) =>
              [...workGroups.entries()].map(([workType, workGroup], laneIndex) => {
                const count = [...workGroup.advisors.values()].reduce(
                  (sum, group) => sum + group.students.length,
                  0,
                );
                const lead = laneIndex === 0;
                return (
                  <Box
                    key={`${studentType}-${workType}`}
                    component="section"
                    aria-label={`${labelFor(studentType)}: ${workGroup.label}`}
                    sx={{
                      flex: '1 0 290px',
                      maxWidth: 380,
                      maxHeight: '100%',
                      display: 'flex',
                      flexDirection: 'column',
                      borderRadius: '22px',
                      p: 1.75,
                      // the first lane of each student type is the ink one
                      bgcolor: lead ? 'grey.900' : 'rgba(255,255,255,.6)',
                      color: lead ? '#FFFFFF' : 'text.primary',
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.25 }}>
                      <Typography sx={{ fontWeight: 600, fontSize: 15, minWidth: 0 }} noWrap>
                        {workGroup.label}
                      </Typography>
                      <Box
                        component="span"
                        sx={{
                          ml: 'auto',
                          px: 1,
                          borderRadius: 999,
                          fontSize: 12,
                          fontWeight: 600,
                          bgcolor: lead ? 'ember.500' : 'grey.900',
                          color: lead ? 'grey.900' : '#FFFFFF',
                        }}
                      >
                        {count}
                      </Box>
                    </Box>
                    <Typography sx={{ fontSize: 12, mb: 1, opacity: 0.7 }}>
                      {labelFor(studentType)}
                    </Typography>
                    <Stack spacing={1} sx={{ overflowY: 'auto', minHeight: 0 }}>
                      {[...workGroup.advisors.values()].map(({ advisor, students }) => (
                        <Stack key={advisor?._id ?? 'unassigned'} spacing={0.75}>
                          <Typography sx={{ fontSize: 12, fontWeight: 600, opacity: 0.75 }} noWrap>
                            Advisor: {advisor?.fullName ?? 'Unassigned'}
                          </Typography>
                          {students.map((student, index) => (
                            <StudentWorkRow key={`${student._id}-${index}`} student={student} />
                          ))}
                        </Stack>
                      ))}
                    </Stack>
                  </Box>
                );
              }),
            )}
          </Box>
          {(meta?.total ?? 0) > PAGE_SIZE && (
            <Pagination
              count={Math.ceil(meta.total / meta.limit)}
              page={page}
              onChange={(_event, nextPage) => setPage(nextPage)}
              sx={{ alignSelf: 'center', mt: 1.5 }}
            />
          )}
        </>
      )}
    </PageLayout>
  );
}
