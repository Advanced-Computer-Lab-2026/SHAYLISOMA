import { useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import AccountTreeRounded from '@mui/icons-material/AccountTreeRounded';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Divider from '@mui/material/Divider';
import Pagination from '@mui/material/Pagination';
import Stack from '@mui/material/Stack';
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

function groupStudents(students) {
  const grouped = new Map();
  for (const student of students ?? []) {
    const typeGroup = grouped.get(student.studentType) ?? new Map();
    grouped.set(student.studentType, typeGroup);
    const workGroup = typeGroup.get(student.requestTypeLabel) ?? new Map();
    typeGroup.set(student.requestTypeLabel, workGroup);
    const advisorKey = student.assignedAdvisor?._id ?? 'unassigned';
    const advisorGroup = workGroup.get(advisorKey) ?? {
      advisor: student.assignedAdvisor,
      students: [],
    };
    advisorGroup.students.push(student);
    workGroup.set(advisorKey, advisorGroup);
  }
  return grouped;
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
        <StatusChip status={student.workflowStatus} size="small" />
        <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.5 }}>
          Blocking: {student.blockingStep ? labelFor(student.blockingStep) : 'No blocking step'}
        </Typography>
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
  const groups = useMemo(() => groupStudents(data), [data]);

  function updateFilters(next) {
    setFilters(next);
    setPage(1);
  }

  return (
    <PageLayout
      title="Pending work"
      subtitle="Students grouped by type, current workflow step, and assigned Advisor."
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
                {[...workGroups.entries()].map(([workType, advisorGroups]) => {
                  const count = [...advisorGroups.values()].reduce(
                    (sum, group) => sum + group.students.length,
                    0,
                  );
                  return (
                    <Box key={workType}>
                      <Typography variant="overline" sx={{ color: 'text.secondary' }}>
                        {workType} · {count}
                      </Typography>
                      <Divider sx={{ mt: 0.5, mb: 1 }} />
                      <Stack spacing={1.5}>
                        {[...advisorGroups.values()].map(({ advisor, students }) => (
                          <Box key={advisor?._id ?? 'unassigned'}>
                            <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.25 }}>
                              Advisor: {advisor?.fullName ?? 'Unassigned'}
                              {advisor?.email ? ` · ${advisor.email}` : ''}
                            </Typography>
                            {students.map((student) => (
                              <StudentWorkRow key={student._id} student={student} />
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
