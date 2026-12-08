import AddRounded from '@mui/icons-material/AddRounded';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import { useEffect, useState } from 'react';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import PageLayout from '../../../components/layout/PageLayout';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { peerBridgeApi } from '../api';

const DAYS = ['SAT', 'SUN', 'MON', 'TUE', 'WED', 'THU'];
const blankWindow = () => ({ day: 'SAT', startTime: '09:00', endTime: '10:00' });

// REQ-18: eligible Normal Students volunteer, choose courses and manage weekly availability.
export default function VolunteerAsTutorPage() {
  const { data: eligibility, loading, error, reload } = useFetch(peerBridgeApi.myEligibility, []);
  const [profile, setProfile] = useState(null);
  const [profileError, setProfileError] = useState(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileReloadKey, setProfileReloadKey] = useState(0);
  const [courses, setCourses] = useState([]);
  const [availability, setAvailability] = useState([blankWindow()]);
  const [busy, setBusy] = useState(false);
  const [confirmStop, setConfirmStop] = useState(false);
  const toast = useToast();

  useEffect(() => {
    let active = true;
    const loadProfile = async () => {
      try {
        const response = await peerBridgeApi.tutorProfile();
        if (active) setProfileLoading(false);
        if (!active || !response.data) return;
        setProfile(response.data);
        setCourses(response.data.preferredCourses.map((course) => String(course._id)));
        setAvailability(response.data.availability);
      } catch (failure) {
        if (active) {
          setProfileLoading(false);
          setProfileError(failure);
        }
      }
    };
    loadProfile();
    return () => {
      active = false;
    };
  }, [profileReloadKey]);

  const updateWindow = (index, field, value) =>
    setAvailability((items) =>
      items.map((item, i) => (i === index ? { ...item, [field]: value } : item)),
    );
  const toggleCourse = (id) =>
    setCourses((items) =>
      items.includes(id) ? items.filter((item) => item !== id) : [...items, id],
    );

  const save = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      const response = await peerBridgeApi.volunteer({ preferredCourses: courses, availability });
      setProfile(response.data);
      toast.success('Your tutor profile is saved');
    } catch (failure) {
      toast.error(failure);
    } finally {
      setBusy(false);
    }
  };

  const stop = async () => {
    setBusy(true);
    try {
      await peerBridgeApi.stopVolunteering();
      setProfile(null);
      setCourses([]);
      setAvailability([blankWindow()]);
      setConfirmStop(false);
      toast.success('You stopped volunteering as a tutor');
    } catch (failure) {
      toast.error(failure);
    } finally {
      setBusy(false);
    }
  };

  return (
    <PageLayout
      title="Volunteer as a tutor"
      subtitle="Choose the courses you can tutor and the times you are regularly available."
      breadcrumbs={[{ label: 'Volunteer as a tutor' }]}
      maxWidth={900}
    >
      {loading || profileLoading ? (
        <LoadingState variant="details" rows={3} />
      ) : error || profileError ? (
        <ErrorState
          error={error ?? profileError}
          onRetry={() => {
            setProfileError(null);
            setProfileReloadKey((key) => key + 1);
            reload();
          }}
        />
      ) : !eligibility?.eligible ? (
        <Card>
          <CardContent>
            <Typography variant="h6">You are not currently eligible to volunteer</Typography>
            <Typography color="text.secondary" sx={{ mt: 1 }}>
              Eligibility is based on your final course results and the Coordinator’s current
              criteria.
            </Typography>
          </CardContent>
        </Card>
      ) : (
        <Stack component="form" onSubmit={save} spacing={2}>
          <Card>
            <CardContent>
              <Typography variant="h6">Preferred courses</Typography>
              <Typography color="text.secondary" sx={{ mb: 1 }}>
                Select at least one course where your latest final grade meets the tutor criteria.
              </Typography>
              <Stack direction="row" flexWrap="wrap">
                {eligibility.eligibleCourses.map((course) => (
                  <FormControlLabel
                    key={course._id}
                    control={
                      <Checkbox
                        checked={courses.includes(String(course._id))}
                        onChange={() => toggleCourse(String(course._id))}
                      />
                    }
                    label={`${course.code} · ${course.name}`}
                  />
                ))}
              </Stack>
            </CardContent>
          </Card>
          <Card>
            <CardContent>
              <Typography variant="h6" sx={{ mb: 1.5 }}>
                Weekly availability
              </Typography>
              <Stack spacing={1.5}>
                {availability.map((window, index) => (
                  <Stack
                    key={index}
                    direction={{ xs: 'column', sm: 'row' }}
                    spacing={1.5}
                    alignItems={{ sm: 'center' }}
                  >
                    <TextField
                      select
                      label="Day"
                      value={window.day}
                      onChange={(event) => updateWindow(index, 'day', event.target.value)}
                      sx={{ minWidth: 120 }}
                    >
                      {DAYS.map((day) => (
                        <MenuItem key={day} value={day}>
                          {day}
                        </MenuItem>
                      ))}
                    </TextField>
                    <TextField
                      type="time"
                      label="Start"
                      value={window.startTime}
                      onChange={(event) => updateWindow(index, 'startTime', event.target.value)}
                      slotProps={{ inputLabel: { shrink: true }, htmlInput: { step: 1800 } }}
                    />
                    <TextField
                      type="time"
                      label="End"
                      value={window.endTime}
                      onChange={(event) => updateWindow(index, 'endTime', event.target.value)}
                      slotProps={{ inputLabel: { shrink: true }, htmlInput: { step: 1800 } }}
                    />
                    <Button
                      type="button"
                      aria-label={`Remove availability window ${index + 1}`}
                      color="inherit"
                      startIcon={<DeleteOutlineRounded />}
                      onClick={() =>
                        setAvailability((items) => items.filter((_, i) => i !== index))
                      }
                    >
                      Remove
                    </Button>
                  </Stack>
                ))}
              </Stack>
              <Button
                type="button"
                sx={{ mt: 1.5 }}
                startIcon={<AddRounded />}
                onClick={() => setAvailability((items) => [...items, blankWindow()])}
              >
                Add availability window
              </Button>
            </CardContent>
          </Card>
          {profile && <Typography role="status">You are volunteering as a tutor.</Typography>}
          <Stack direction="row" spacing={1.5}>
            <Button
              variant="contained"
              type="submit"
              disabled={busy || !courses.length || !availability.length}
            >
              {busy ? 'Saving…' : profile ? 'Save tutor profile' : 'Start volunteering'}
            </Button>
            {profile && (
              <Button color="error" onClick={() => setConfirmStop(true)} disabled={busy}>
                Stop volunteering
              </Button>
            )}
          </Stack>
        </Stack>
      )}
      <ConfirmDialog
        open={confirmStop}
        title="Stop volunteering?"
        message="Your profile will no longer be available for tutoring matches. You can volunteer again later."
        confirmLabel="Stop volunteering"
        destructive
        loading={busy}
        onConfirm={stop}
        onClose={() => setConfirmStop(false)}
      />
    </PageLayout>
  );
}
