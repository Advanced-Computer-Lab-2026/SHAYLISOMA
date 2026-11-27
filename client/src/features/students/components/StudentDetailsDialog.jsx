import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Typography from '@mui/material/Typography';
import { Link } from 'react-router-dom';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import StatusChip from '../../../components/common/StatusChip';
import { STUDENT_TYPES } from '../../../constants/enums';
import { labelFor } from '../../../constants/labels';
import { advisingScheduleLabel } from '../advisingScheduleLabel';
import { useFetch } from '../../../hooks/useFetch';
import { formatDateTime } from '../../../utils/format';
import AssignAdvisorAction from '../../advisors/components/AssignAdvisorAction';
import { studentsApi } from '../api';

// REQ-9: keep the selected student in the URL while their details are open.
export default function StudentDetailsDialog({
  studentId,
  position,
  previousId,
  nextId,
  onSelect,
  onClose,
  onUpdated,
}) {
  const {
    data: student,
    loading,
    error,
    reload,
  } = useFetch(() => studentsApi.getById(studentId), [studentId]);
  const profile = student?.studentProfile;
  const advisor = profile?.assignedAdvisor;
  const isAdvising = profile?.studentType === STUDENT_TYPES.ADVISING;
  const facts = [
    ['GUC email', student?.email],
    ['Major · semester', `${labelFor(profile?.major)} · ${profile?.currentSemester ?? '—'}`],
    [
      'Assigned Advisor',
      advisor
        ? [advisor.fullName, advisor.email].filter(Boolean).join(' · ')
        : isAdvising
          ? 'Unassigned'
          : '—',
    ],
    ['Workflow status', labelFor(profile?.workflowStatus)],
    ['Waiting on', labelFor(profile?.blockingStep)],
    ['Last updated', formatDateTime(profile?.workflowUpdatedAt)],
  ];

  return (
    <Dialog
      open
      fullWidth
      maxWidth="sm"
      aria-labelledby="selected-student-title"
      onClose={onClose}
      slotProps={{
        paper: {
          onKeyDown: (event) => {
            const id =
              event.key === 'ArrowUp' ? previousId : event.key === 'ArrowDown' ? nextId : null;
            if (
              !id ||
              event.defaultPrevented ||
              event.altKey ||
              event.ctrlKey ||
              event.metaKey ||
              event.shiftKey ||
              event.target.closest('[role="dialog"]') !== event.currentTarget
            )
              return;
            event.preventDefault();
            onSelect(id);
          },
        },
      }}
    >
      <DialogTitle id="selected-student-title" sx={{ overflowWrap: 'anywhere' }}>
        {student?.fullName ?? 'Student details'}
        {student && (
          <Typography component="div" variant="mono" sx={{ color: 'text.secondary', mt: 0.5 }}>
            {[profile?.studentId, position].filter(Boolean).join(' · ')}
          </Typography>
        )}
      </DialogTitle>
      <DialogContent>
        {error?.status === 404 || error?.status === 400 ? (
          <EmptyState
            title="Student not found"
            description="This student record may have been removed or the link may be invalid."
          />
        ) : error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : !student && loading ? (
          <LoadingState />
        ) : (
          student && (
            <>
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 1.5 }}>
                <Typography variant="body2">{labelFor(profile?.studentType)}</Typography>
                <StatusChip status={profile?.academicStanding} size="small" />
                <StatusChip status={student.isActive ? 'ACTIVE' : 'INACTIVE'} size="small" />
              </Box>
              <Box component="dl" sx={{ m: 0 }}>
                {facts.map(([label, value]) => (
                  <Box
                    key={label}
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: { xs: '1fr', sm: '1fr 2fr' },
                      columnGap: 2,
                      py: 1,
                      borderTop: 1,
                      borderColor: 'divider',
                    }}
                  >
                    <Typography component="dt" variant="body2" sx={{ color: 'text.secondary' }}>
                      {label}
                    </Typography>
                    <Typography
                      component="dd"
                      variant="body2"
                      sx={{ m: 0, overflowWrap: 'anywhere' }}
                    >
                      {value ?? '—'}
                    </Typography>
                  </Box>
                ))}
              </Box>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 2 }}>
                {isAdvising && (
                  <>
                    <Button
                      component={Link}
                      to={`/advising-schedules/${studentId}`}
                      variant="contained"
                    >
                      {advisingScheduleLabel(profile?.workflowStatus)}
                    </Button>
                    <Button
                      component={Link}
                      to={`/student-transcript/${studentId}`}
                      variant="outlined"
                    >
                      View transcript
                    </Button>
                  </>
                )}
                <AssignAdvisorAction
                  student={student}
                  onUpdated={() => {
                    reload();
                    onUpdated();
                  }}
                />
                <Button component={Link} to={`/students/${studentId}`} variant="outlined">
                  Full page
                </Button>
              </Box>
            </>
          )
        )}
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap' }}>
        <Button disabled={!previousId} onClick={() => onSelect(previousId)}>
          Previous
        </Button>
        <Button disabled={!nextId} onClick={() => onSelect(nextId)}>
          Next
        </Button>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}
