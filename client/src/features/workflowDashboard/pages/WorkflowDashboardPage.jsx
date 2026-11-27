import { useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import AccountTreeRounded from '@mui/icons-material/AccountTreeRounded';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Pagination from '@mui/material/Pagination';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import FilterBar from '../../../components/common/FilterBar';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
import PageLayout from '../../../components/layout/PageLayout';
import { Panel } from '../../../components/layout/surfaces';
import { STUDENT_TYPES } from '../../../constants/enums';
import { labelFor, optionsFor } from '../../../constants/labels';
import { useDebounce } from '../../../hooks/useDebounce';
import { useFetch } from '../../../hooks/useFetch';
import { palette } from '../../../theme/tokens';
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
      const workGroup = grouped.get(entry.groupKey) ?? {
        label: entry.groupLabel,
        advisors: new Map(),
        directStudents: [],
      };
      grouped.set(entry.groupKey, workGroup);
      if (student.studentType === STUDENT_TYPES.NORMAL) {
        workGroup.directStudents.push(student);
        continue;
      }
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
function awaitingText(student) {
  const waiting = student.awaitingActions ?? [];
  return waiting.length
    ? waiting
        .map((action) => `${action.type} · ${awaitingActionTargetLabel(action.waitingOn)}`)
        .join(' · ')
    : student.blockingStep
      ? `Waiting on: ${labelFor(student.blockingStep)}`
      : 'Nothing is blocking this student';
}

function StudentWorkTableRow({ student }) {
  const awaiting = awaitingText(student);
  const updated = formatDateTime(student.workflowUpdatedAt);
  return (
    <TableRow hover>
      <TableCell sx={{ width: { md: '28%' }, overflowWrap: 'anywhere' }}>
        <Box
          component={RouterLink}
          to={`/students/${student._id}`}
          aria-label={`Open ${student.fullName}, student ID ${student.studentId}`}
          sx={{
            color: 'text.primary',
            fontWeight: 600,
            textDecoration: 'none',
            '&:hover': { textDecoration: 'underline' },
            '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main' },
          }}
        >
          {student.fullName}
        </Box>
        <Typography variant="mono" sx={{ color: 'text.secondary', fontSize: 12 }}>
          {student.studentId}
        </Typography>
        <Typography
          sx={{ display: { xs: 'none', md: 'block' }, fontSize: 12, color: 'text.secondary' }}
        >
          {labelFor(student.studentType)}
        </Typography>
        <Box sx={{ display: { xs: 'grid', md: 'none' }, gap: 0.75, mt: 1 }}>
          <Typography variant="body2">{labelFor(student.studentType)}</Typography>
          <StatusChip status={student.workflowStatus} size="small" />
          <Typography variant="body2">
            Blocking step: {student.blockingStep ? labelFor(student.blockingStep) : '—'}
          </Typography>
          <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
            Awaiting action: {awaiting}
          </Typography>
          <Typography variant="mono" sx={{ color: 'text.secondary', fontSize: 12 }}>
            Updated: {updated}
          </Typography>
        </Box>
      </TableCell>
      <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, width: '15%' }}>
        <StatusChip status={student.workflowStatus} size="small" />
      </TableCell>
      <TableCell
        sx={{ display: { xs: 'none', md: 'table-cell' }, width: '18%', overflowWrap: 'anywhere' }}
      >
        {student.blockingStep ? labelFor(student.blockingStep) : '—'}
      </TableCell>
      <TableCell
        sx={{ display: { xs: 'none', md: 'table-cell' }, width: '24%', overflowWrap: 'anywhere' }}
      >
        {awaiting}
      </TableCell>
      <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, width: '15%' }}>
        <Typography variant="mono" sx={{ color: 'text.secondary', fontSize: 12 }}>
          {updated}
        </Typography>
      </TableCell>
    </TableRow>
  );
}

// REQ-122
export default function WorkflowDashboardPage() {
  const [filters, setFilters] = useState({ search: '', studentType: '' });
  const [page, setPage] = useState(1);
  const search = useDebounce(filters.search);
  const groupBy = filters.groupBy || 'requestType';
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
  const currentPage = meta?.page ?? page;
  const currentLimit = meta?.limit ?? PAGE_SIZE;
  const firstStudent = meta?.total ? (currentPage - 1) * currentLimit + 1 : 0;
  const lastStudent = Math.min(currentPage * currentLimit, meta?.total ?? 0);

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
            options: studentTypeOptions,
          },
          {
            name: 'groupBy',
            label: 'Group by',
            options: [
              { value: '', label: 'Request type' },
              { value: 'workflowStep', label: 'Workflow step' },
            ],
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
        <>
          {(meta?.total ?? 0) > PAGE_SIZE && (
            <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1 }} aria-live="polite">
              Showing students {firstStudent}–{lastStudent} of {meta.total}. Group counts below
              cover this page only.
            </Typography>
          )}
          <Stack spacing={2}>
            {[...groups.entries()].map(([workType, workGroup]) => {
              const requestStudents = new Set(
                [
                  ...workGroup.directStudents.map((student) => student._id),
                  ...[...workGroup.advisors.values()].flatMap(({ students }) =>
                    students.map((student) => student._id),
                  ),
                ],
              );
              const groupLabel =
                groupBy === 'requestType'
                  ? `Request type: ${workGroup.label}`
                  : `Workflow step: ${workGroup.label}`;
              return (
                <Panel
                  flush
                  key={workType}
                  aria-label={`${groupLabel}, ${requestStudents.size} students`}
                >
                  <Box
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 1,
                      px: 2.5,
                      py: 1.5,
                      bgcolor: 'grey.900',
                      color: 'common.white',
                    }}
                  >
                    <Typography component="h2" sx={{ fontWeight: 600, fontSize: 16 }}>
                      {groupLabel}
                    </Typography>
                    <Typography
                      variant="mono"
                      sx={{
                        px: 1,
                        py: 0.25,
                        borderRadius: 999,
                        bgcolor: 'ember.500',
                        color: 'grey.900',
                        fontSize: 12,
                        fontWeight: 600,
                      }}
                    >
                      {requestStudents.size}
                    </Typography>
                  </Box>
                  <Table
                    aria-label={`${groupLabel}, grouped by Advisor when assigned`}
                    sx={{ width: '100%', tableLayout: 'fixed' }}
                  >
                    <TableHead>
                      <TableRow>
                        <TableCell sx={{ width: { xs: '100%', md: '28%' } }}>
                          <Box sx={{ display: { xs: 'none', md: 'block' } }}>Student</Box>
                          <Box sx={{ display: { xs: 'block', md: 'none' } }}>
                            Student and workflow
                          </Box>
                        </TableCell>
                        <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, width: '15%' }}>
                          Status
                        </TableCell>
                        <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, width: '18%' }}>
                          Blocking step
                        </TableCell>
                        <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, width: '24%' }}>
                          Awaiting action
                        </TableCell>
                        <TableCell sx={{ display: { xs: 'none', md: 'table-cell' }, width: '15%' }}>
                          Updated
                        </TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {[
                        ...[...workGroup.advisors.entries()].flatMap(
                          ([advisorKey, { advisor, students }]) => [
                            <TableRow key={`advisor-${workType}-${advisorKey}`}>
                              <TableCell
                                colSpan={5}
                                sx={{ borderBottom: 0, px: 1.5, py: 0.75 }}
                              >
                                <Box
                                  sx={{
                                    borderRadius: '12px',
                                    bgcolor: palette.ember[50],
                                    color: palette.ember[700],
                                    px: 1.5,
                                    py: 0.75,
                                    fontWeight: 600,
                                  }}
                                >
                                  Advisor: {advisor?.fullName ?? 'Unassigned'}
                                </Box>
                              </TableCell>
                            </TableRow>,
                            ...students.map((student, index) => (
                              <StudentWorkTableRow
                                key={`${student._id}-${workType}-${advisorKey}-${index}`}
                                student={student}
                              />
                            )),
                          ],
                        ),
                        ...workGroup.directStudents.map((student, index) => (
                          <StudentWorkTableRow
                            key={`${student._id}-${workType}-direct-${index}`}
                            student={student}
                          />
                        )),
                      ]}
                    </TableBody>
                  </Table>
                </Panel>
              );
            })}
          </Stack>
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
