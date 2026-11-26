import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import StatusChip from '../../../components/common/StatusChip';
import PageLayout from '../../../components/layout/PageLayout';
import DenseTable from '../../../components/layout/DenseTable';
import FilterBar from '../../../components/common/FilterBar';
import { BarSlot, NameCode, Panel, PanelBar, PillTabs } from '../../../components/layout/surfaces';
import { MAJORS, ROLES, STUDENT_TYPES } from '../../../constants/enums';
import { optionsFor, labelFor } from '../../../constants/labels';
import { useAuth } from '../../../hooks/useAuth';
import { useFetch } from '../../../hooks/useFetch';
import { studentsApi } from '../../students/api';
import { schedulesApi } from '../api';
import ScheduleRowActions from '../components/ScheduleRowActions';

// REQ-31: this roster is a schedule-view entry point, not the REQ-50 advising editor.
// The dense roster of the Students board: the search in the header, student-type tabs and the
// major filter on top of a table that fills the screen.
export default function StudentSchedulesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [filters, setFilters] = useState({ search: '', major: '', studentType: '' });
  const [page, setPage] = useState(1);
  const isAdvisor = user.role === ROLES.ADVISOR;
  // The Coordinator's list is the start of every scheduling action, so it needs each student's
  // workflow status: the student directory (REQ-6) returns it with the same search (ID, name,
  // email), filters and pages. Advisors and Administrators keep the schedule roster.
  const isCoordinator = user.role === ROLES.COORDINATOR;
  const { data, meta, loading, error, reload } = useFetch(
    () =>
      isCoordinator
        ? studentsApi.list({ ...filters, page })
        : schedulesApi.students({ ...filters, page }),
    [filters, page, isCoordinator],
  );
  const update = (next) => {
    setFilters(next);
    setPage(1);
  };
  const open = (student) => navigate(`/student-schedules/${student._id}`);

  return (
    <PageLayout
      title="Student schedules"
      subtitle={
        isAdvisor
          ? 'Read-only weekly schedules for Advising Students.'
          : isCoordinator
            ? 'Build, continue, process and reopen advising schedules, and view every weekly schedule.'
            : 'Read-only weekly schedules for the current academic term.'
      }
      showSearch={false}
      actions={
        <BarSlot sx={{ minWidth: { md: 320 } }}>
          <FilterBar
            values={{ search: filters.search }}
            onChange={(next) => update({ ...filters, search: next.search })}
            searchPlaceholder="Search by student ID, name or email"
          />
        </BarSlot>
      }
    >
      <Panel flush aria-label="Students">
        <PanelBar
          end={
            <BarSlot>
              <FilterBar
                values={filters}
                onChange={(next) =>
                  update({ ...filters, major: next.major, studentType: next.studentType })
                }
                showSearch={false}
                actionFilterNames={isAdvisor ? [] : ['studentType']}
                filters={[{ name: 'major', label: 'Major', options: optionsFor(MAJORS) }]}
              />
            </BarSlot>
          }
        >
          {isAdvisor ? (
            <Box component="span" sx={{ fontSize: 14, fontWeight: 600, px: 1 }}>
              Advising Students
              <Box component="span" sx={{ color: 'text.secondary', fontWeight: 400, ml: 0.75 }}>
                {meta?.total ?? ''}
              </Box>
            </Box>
          ) : (
            <PillTabs
              label="Student type"
              value={filters.studentType}
              onChange={(studentType) => update({ ...filters, studentType })}
              items={[{ value: '', label: 'All' }, ...optionsFor(STUDENT_TYPES)].map((tab) => ({
                ...tab,
                label: tab.value ? labelFor(tab.value).replace(' Student', '') : tab.label,
                count: tab.value === filters.studentType ? meta?.total : undefined,
              }))}
            />
          )}
        </PanelBar>
        <DenseTable
          rows={data}
          loading={loading}
          error={error}
          onRetry={reload}
          page={page}
          total={meta?.total}
          onPageChange={setPage}
          serverPageSize={meta?.limit ?? 20}
          onRowClick={open}
          emptyTitle="No students found"
          emptyDescription="Try clearing the search or filters."
          columns={[
            {
              field: 'fullName',
              headerName: 'Student',
              render: (student) => (
                <NameCode name={student.fullName} code={student.studentProfile?.studentId} />
              ),
            },
            {
              field: 'studentType',
              headerName: 'Student type',
              render: (s) => labelFor(s.studentProfile?.studentType),
            },
            {
              field: 'major',
              headerName: 'Major · sem',
              render: (s) =>
                `${s.studentProfile?.major ?? '—'} · ${s.studentProfile?.currentSemester ?? '—'}`,
            },
            // REQ-6: the status the next action follows from
            ...(isCoordinator
              ? [
                  {
                    field: 'workflowStatus',
                    headerName: 'Status',
                    render: (s) =>
                      s.studentProfile?.workflowStatus ? (
                        <StatusChip status={s.studentProfile.workflowStatus} size="small" />
                      ) : (
                        '—'
                      ),
                  },
                ]
              : []),
            {
              field: 'actions',
              headerName: 'Schedule',
              align: 'right',
              render: (s) =>
                isCoordinator ? (
                  <ScheduleRowActions student={s} onChanged={reload} />
                ) : (
                  <Button
                    variant="outlined"
                    size="small"
                    onClick={(event) => {
                      event.stopPropagation();
                      open(s);
                    }}
                    onKeyDown={(event) => event.stopPropagation()}
                  >
                    View schedule
                  </Button>
                ),
            },
          ]}
        />
      </Panel>
    </PageLayout>
  );
}
