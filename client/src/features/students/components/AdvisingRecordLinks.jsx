import DescriptionRounded from '@mui/icons-material/DescriptionRounded';
import EditCalendarRounded from '@mui/icons-material/EditCalendarRounded';
import Button from '@mui/material/Button';
import { Link as RouterLink } from 'react-router-dom';
import { ROLES, STUDENT_TYPES } from '../../../constants/enums';
import { useAuth } from '../../../hooks/useAuth';
import { advisingScheduleLabel } from '../advisingScheduleLabel';

/**
 * REQ-54–56, 58, 61 are "Advisor / Coordinator": staff open an advising student's academic
 * history and advising draft from the student list too, not only from the advisor pages.
 */
export default function AdvisingRecordLinks({ student }) {
  const { user } = useAuth();
  if (student?.studentProfile?.studentType !== STUDENT_TYPES.ADVISING) return null;

  return (
    <>
      <Button
        variant="outlined"
        component={RouterLink}
        to={`/student-transcript/${student._id}`}
        startIcon={<DescriptionRounded sx={{ fontSize: 16 }} />}
      >
        View transcript
      </Button>
      {user?.role === ROLES.COORDINATOR && (
        <Button
          variant="contained"
          component={RouterLink}
          to={`/advising-schedules/${student._id}`}
          startIcon={<EditCalendarRounded sx={{ fontSize: 16 }} />}
        >
          {advisingScheduleLabel(student.studentProfile.workflowStatus)}
        </Button>
      )}
    </>
  );
}
