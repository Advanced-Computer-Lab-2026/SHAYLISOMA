import HourglassTopRounded from '@mui/icons-material/HourglassTopRounded';
import Button from '@mui/material/Button';
import { Link as RouterLink } from 'react-router-dom';
import EmptyState from '../../../components/common/EmptyState';

// REQ-31/32: shown instead of an error while the student's schedule isn't visible yet
// (see isScheduleNotReady in scheduleErrors.js).
export default function ScheduleNotReady() {
  return (
    <EmptyState
      icon={HourglassTopRounded}
      title="Your schedule isn't ready yet"
      description="It will appear here as soon as it's ready for you to view. If you think it should be ready, contact your Advisor or the Coordinator."
      action={
        <Button component={RouterLink} to="/">
          Return home
        </Button>
      }
    />
  );
}
