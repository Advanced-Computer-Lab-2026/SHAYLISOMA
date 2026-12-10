import AddRounded from '@mui/icons-material/AddRounded';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import CalendarMonthRounded from '@mui/icons-material/CalendarMonthRounded';
import CheckRounded from '@mui/icons-material/CheckRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import MailOutlineRounded from '@mui/icons-material/MailOutlineRounded';
import SchoolRounded from '@mui/icons-material/SchoolRounded';
import { useEffect, useMemo, useState } from 'react';
import Accordion from '@mui/material/Accordion';
import AccordionDetails from '@mui/material/AccordionDetails';
import AccordionSummary from '@mui/material/AccordionSummary';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Checkbox from '@mui/material/Checkbox';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import PageLayout from '../../../components/layout/PageLayout';
import { useFetch } from '../../../hooks/useFetch';
import { useToast } from '../../../hooks/useToast';
import { formatDateTime } from '../../../utils/format';
import { peerBridgeApi } from '../api';
import MyContributionsPage from './MyContributionsPage';
import SessionFeedback from './SessionFeedback';

const DAYS = ['SAT', 'SUN', 'MON', 'TUE', 'WED', 'THU'];
const blankWindow = () => ({ day: 'SAT', startTime: '09:00', duration: 30 });
const toEditableWindow = (window) => {
  if ([30, 60, 90].includes(window.duration)) return window;
  const [startHour, startMinute] = window.startTime.split(':').map(Number);
  const [endHour, endMinute] = window.endTime.split(':').map(Number);
  const span = endHour * 60 + endMinute - (startHour * 60 + startMinute);
  const duration = span >= 90 ? 90 : span >= 60 ? 60 : 30;
  return { day: window.day, startTime: window.startTime, duration };
};
const now = () => Date.now();
const SESSION_STATUS_STYLES = {
  PENDING: { bgcolor: '#FFF0D5', color: '#815416', border: '1px solid #F1D39C' },
  ACCEPTED: { bgcolor: '#E3ECFF', color: '#385A94', border: '1px solid #BFCFF1' },
  COMPLETED: { bgcolor: '#DDF3E4', color: '#27643C', border: '1px solid #A8D8B5' },
  CANCELLED: { bgcolor: '#FCE2E2', color: '#9A3540', border: '1px solid #F0B5BA' },
  DECLINED: { bgcolor: '#EEEAF7', color: '#5B4D7B', border: '1px solid #D6CDEA' },
};
const HUB_TAB_SX = {
  minHeight: 44,
  minWidth: 'auto',
  mx: 0.25,
  px: 2,
  border: '1px solid transparent',
  borderRadius: 999,
  '&:hover': { bgcolor: 'rgba(137, 109, 222, 0.08)' },
  '&.Mui-selected': {
    color: '#4D3A98',
    bgcolor: 'rgba(143, 113, 226, 0.18)',
    border: '1px solid rgba(125, 95, 204, 0.42)',
    fontWeight: 700,
  },
  '&.Mui-selected:hover': { bgcolor: 'rgba(143, 113, 226, 0.24)' },
  '&.Mui-focusVisible': { outline: '2px solid #8065C4', outlineOffset: 2 },
};

function SummaryCard({ icon: Icon, title, value, detail, color }) {
  return (
    <Card sx={{ height: '100%', background: color }}>
      <CardContent>
        <Stack direction="row" alignItems="center" spacing={1.5}>
          <Box
            sx={{
              width: 44,
              height: 44,
              borderRadius: '50%',
              display: 'grid',
              placeItems: 'center',
              bgcolor: 'background.paper',
              color: 'primary.main',
              flexShrink: 0,
            }}
          >
            <Icon />
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="body2" color="text.secondary">
              {title}
            </Typography>
            <Typography variant="h5" fontWeight={700}>
              {value}
            </Typography>
            {detail && (
              <Typography variant="caption" color="text.secondary">
                {detail}
              </Typography>
            )}
          </Box>
        </Stack>
      </CardContent>
    </Card>
  );
}

export default function TutoringHubPage() {
  const {
    data: eligibility,
    loading: eligibilityLoading,
    error: eligibilityError,
    reload: reloadEligibility,
  } = useFetch(peerBridgeApi.myEligibility, []);
  const {
    data: sessionsData,
    loading: sessionsLoading,
    error: sessionsError,
    reload: reloadSessions,
  } = useFetch(peerBridgeApi.tutorSessions, []);
  const [profile, setProfile] = useState(null);
  const [profileError, setProfileError] = useState(null);
  const [profileLoading, setProfileLoading] = useState(true);
  const [profileReloadKey, setProfileReloadKey] = useState(0);
  const [profileExpanded, setProfileExpanded] = useState(true);
  const [courses, setCourses] = useState([]);
  const [availability, setAvailability] = useState([blankWindow()]);
  const [profileBusy, setProfileBusy] = useState(false);
  const [confirmStop, setConfirmStop] = useState(false);
  const [contributionsOpen, setContributionsOpen] = useState(false);
  const [tab, setTab] = useState('requests');
  const [busyId, setBusyId] = useState('');
  const [reasonDialog, setReasonDialog] = useState(null);
  const [reason, setReason] = useState('');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const toast = useToast();

  useEffect(() => {
    let active = true;
    const loadProfile = async () => {
      setProfileLoading(true);
      try {
        const response = await peerBridgeApi.tutorProfile();
        if (!active) return;
        const currentProfile = response.data ?? null;
        setProfile(currentProfile);
        setCourses(currentProfile?.preferredCourses.map((course) => String(course._id)) ?? []);
        setAvailability(currentProfile?.availability.map(toEditableWindow) ?? [blankWindow()]);
        setProfileExpanded(!currentProfile);
        setProfileLoading(false);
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

  const sessions = useMemo(() => sessionsData ?? [], [sessionsData]);
  const groups = useMemo(() => {
    const items = sessions;
    return {
      requests: items.filter(
        (item) => item.status === 'PENDING' || item.rescheduleRequest?.status === 'PENDING',
      ),
      upcoming: items.filter(
        (item) => item.status === 'ACCEPTED' && new Date(item.endsAt).getTime() > now(),
      ),
      past: items.filter(
        (item) =>
          item.status === 'COMPLETED' ||
          (item.status === 'ACCEPTED' && new Date(item.endsAt).getTime() <= now()) ||
          ['DECLINED', 'CANCELLED'].includes(item.status),
      ),
    };
  }, [sessions]);

  const updateWindow = (index, field, value) =>
    setAvailability((items) =>
      items.map((item, i) => (i === index ? { ...item, [field]: value } : item)),
    );
  const toggleCourse = (id) =>
    setCourses((items) =>
      items.includes(id) ? items.filter((item) => item !== id) : [...items, id],
    );

  const saveProfile = async (event) => {
    event.preventDefault();
    setProfileBusy(true);
    try {
      const response = await peerBridgeApi.volunteer({ preferredCourses: courses, availability });
      setProfile(response.data);
      setProfileExpanded(false);
      toast.success('Your tutor profile is saved');
    } catch (failure) {
      toast.error(failure);
    } finally {
      setProfileBusy(false);
    }
  };

  const stopVolunteering = async () => {
    setProfileBusy(true);
    try {
      await peerBridgeApi.stopVolunteering();
      setProfile(null);
      setCourses([]);
      setAvailability([blankWindow()]);
      setProfileExpanded(true);
      setConfirmStop(false);
      toast.success('You stopped volunteering as a tutor');
    } catch (failure) {
      toast.error(failure);
    } finally {
      setProfileBusy(false);
    }
  };

  const act = async (id, action, payload) => {
    setBusyId(id);
    setActionError('');
    try {
      await action(id, payload);
      setReasonDialog(null);
      setCancelTarget(null);
      setReason('');
      setNotice('Session updated.');
      await reloadSessions();
    } catch (failure) {
      setActionError(failure.message);
    } finally {
      setBusyId('');
    }
  };

  const sessionCard = (item, actions) => (
    <Card key={item._id}>
      <CardContent>
        <Stack spacing={1.25}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            justifyContent="space-between"
            alignItems={{ sm: 'center' }}
            gap={1}
          >
            <Box>
              <Typography variant="subtitle1" fontWeight={650}>
                {item.course?.code} · {item.course?.name}
              </Typography>
              <Typography color="text.secondary">Student: {item.student?.fullName}</Typography>
            </Box>
            <Chip
              label={item.status}
              aria-label={`Status: ${item.status}`}
              sx={{ fontWeight: 650, ...SESSION_STATUS_STYLES[item.status] }}
            />
          </Stack>
          <Typography>
            {formatDateTime(item.startsAt)} – {formatDateTime(item.endsAt)} · {item.duration}{' '}
            minutes
          </Typography>
          <Typography>
            {item.mode === 'ONLINE'
              ? `Online · ${item.meetingLink}`
              : `In person · ${item.location}`}
          </Typography>
          {item.note && <Typography color="text.secondary">Student note: {item.note}</Typography>}
          {item.declineReason && (
            <Typography color="text.secondary">Decline reason: {item.declineReason}</Typography>
          )}
          {item.cancelReason && (
            <Typography color="text.secondary">Cancellation reason: {item.cancelReason}</Typography>
          )}
          {item.rescheduleRequest?.status === 'PENDING' && (
            <>
              <Alert severity="info">
                Student suggested new times. The current session time remains reserved until you decide.
              </Alert>
              <Stack spacing={1} alignItems="flex-start">
                <Typography fontWeight={600}>Suggested times</Typography>
                {item.rescheduleRequest.options.map((option) => (
                  <Button
                    key={option.startsAt}
                    variant="contained"
                    startIcon={<CheckRounded />}
                    disabled={busyId === item._id}
                    sx={{
                      justifyContent: 'flex-start',
                      width: 'fit-content',
                      maxWidth: '100%',
                      whiteSpace: 'normal',
                      textAlign: 'left',
                      bgcolor: '#DDF3E4',
                      color: '#27643C',
                      border: '1px solid #A8D8B5',
                      boxShadow: 'none',
                      '&:hover': { bgcolor: '#CDEBD7', boxShadow: 'none' },
                    }}
                    onClick={() =>
                      act(
                        item._id,
                        peerBridgeApi.acceptRescheduleTutoringSession,
                        option.startsAt,
                      )
                    }
                  >
                    Accept this time: {formatDateTime(option.startsAt)} - {formatDateTime(option.endsAt)}
                  </Button>
                ))}
                <Button
                  variant="contained"
                  startIcon={<CloseRounded />}
                  disabled={busyId === item._id}
                  sx={{
                    alignSelf: 'flex-start',
                    bgcolor: '#FCE2E2',
                    color: '#9A3540',
                    border: '1px solid #F0B5BA',
                    boxShadow: 'none',
                    '&:hover': { bgcolor: '#F8D2D5', boxShadow: 'none' },
                  }}
                  onClick={() => {
                    setReason('');
                    setReasonDialog({ item, kind: 'rejectReschedule' });
                  }}
                >
                  Decline all suggested times
                </Button>
              </Stack>
            </>
          )}
          {actions(item)}
        </Stack>
      </CardContent>
    </Card>
  );

  const sessionList = (items, emptyTitle, actions) =>
    items.length ? (
      <Stack spacing={1.5}>{items.map((item) => sessionCard(item, actions))}</Stack>
    ) : (
      <Card>
        <EmptyState
          title={emptyTitle}
          description="Tutoring sessions will appear here when they match this tab."
        />
      </Card>
    );

  const tutorStatus = profile
    ? { label: 'Active', detail: 'Eligible to volunteer', color: 'success' }
    : eligibility?.eligible
      ? { label: 'Eligible', detail: 'Not currently volunteering', color: 'info' }
      : { label: 'Not eligible', detail: 'Review your eligibility below', color: 'default' };

  const compactAvailability = (profile?.availability ?? []).map(
    (window) => {
      const editableWindow = toEditableWindow(window);
      return `${editableWindow.day} ${editableWindow.startTime} · ${editableWindow.duration} min`;
    },
  );

  return (
    <PageLayout
      title="Tutoring Hub"
      subtitle="Manage your tutoring profile, requests, and sessions."
      breadcrumbs={[{ label: 'Tutoring Hub' }]}
      maxWidth={1180}
      actions={
        <Button
          onClick={() => setContributionsOpen(true)}
          variant="outlined"
          startIcon={<SchoolRounded />}
        >
          My contributions
        </Button>
      }
    >
      <Stack spacing={2.5}>
        {notice && (
          <Alert severity="success" role="status" onClose={() => setNotice('')}>
            {notice}
          </Alert>
        )}
        {actionError && (
          <Alert severity="error" role="alert">
            {actionError}
          </Alert>
        )}

        <Box
          sx={{
            display: 'grid',
            gap: 1.5,
            gridTemplateColumns: {
              xs: '1fr',
              sm: 'repeat(2, minmax(0, 1fr))',
              md: 'repeat(3, minmax(0, 1fr))',
            },
          }}
        >
          <SummaryCard
            icon={SchoolRounded}
            title="Tutor status"
            value={eligibilityLoading || profileLoading ? '…' : tutorStatus.label}
            detail={eligibilityLoading || profileLoading ? '' : tutorStatus.detail}
            color="linear-gradient(135deg, rgba(46, 204, 113, 0.12), rgba(255,255,255,0.72))"
          />
          <SummaryCard
            icon={MailOutlineRounded}
            title="Pending requests"
            value={sessionsLoading ? '…' : groups.requests.length}
            detail="Waiting for your response"
            color="linear-gradient(135deg, rgba(94, 129, 244, 0.12), rgba(255,255,255,0.72))"
          />
          <SummaryCard
            icon={CalendarMonthRounded}
            title="Upcoming sessions"
            value={sessionsLoading ? '…' : groups.upcoming.length}
            detail="Accepted sessions ahead"
            color="linear-gradient(135deg, rgba(162, 104, 244, 0.12), rgba(255,255,255,0.72))"
          />
        </Box>

        <Accordion
          expanded={profileExpanded}
          onChange={(_, expanded) => setProfileExpanded(expanded)}
          disableGutters
          sx={{ borderRadius: 3, '&:before': { display: 'none' }, overflow: 'hidden' }}
        >
          <AccordionSummary
            expandIcon={
              profile && !profileExpanded ? (
                <Button
                  onClick={(event) => {
                    event.stopPropagation();
                    setProfileExpanded(true);
                  }}
                  onFocus={(event) => event.stopPropagation()}
                >
                  Edit Profile
                </Button>
              ) : (
                <ExpandMoreRounded />
              )
            }
          >
            <Stack
              direction={{ xs: 'column', md: 'row' }}
              spacing={1.5}
              alignItems={{ md: 'center' }}
              justifyContent="space-between"
              sx={{ width: '100%', pr: 1 }}
            >
              <Stack direction="row" spacing={1.5} alignItems="center" sx={{ minWidth: 0 }}>
                <SchoolRounded color="primary" />
                <Box sx={{ minWidth: 0 }}>
                  <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                    <Typography variant="h6">Tutor Profile</Typography>
                    <Chip
                      size="small"
                      label={
                        eligibilityLoading
                          ? 'Checking eligibility'
                          : eligibility?.eligible
                            ? 'Eligible'
                            : 'Not eligible'
                      }
                      color={eligibility?.eligible ? 'success' : 'default'}
                    />
                  </Stack>
                  {!profileExpanded && profile && (
                    <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mt: 0.75 }}>
                      {(profile.preferredCourses ?? []).map((course) => (
                        <Chip key={course._id} size="small" label={course.code} />
                      ))}
                      {compactAvailability.map((window) => (
                        <Chip key={window} size="small" variant="outlined" label={window} />
                      ))}
                    </Stack>
                  )}
                  {(!profile || !profileExpanded) && !profile && (
                    <Typography variant="body2" color="text.secondary">
                      Review your eligibility and set up your tutoring preferences.
                    </Typography>
                  )}
                </Box>
              </Stack>
            </Stack>
          </AccordionSummary>
          <AccordionDetails>
            {eligibilityLoading || profileLoading ? (
              <LoadingState variant="details" rows={2} />
            ) : eligibilityError || profileError ? (
              <ErrorState
                error={eligibilityError ?? profileError}
                onRetry={() => {
                  setProfileError(null);
                  setProfileReloadKey((key) => key + 1);
                  reloadEligibility();
                }}
              />
            ) : (
              <Stack spacing={2}>
                <Card variant="outlined">
                  <CardContent>
                    <Stack spacing={0.5}>
                      <Typography fontWeight={650}>
                        {eligibility?.eligible
                          ? `You have ${eligibility.completedPeriods} completed academic periods and meet the current tutor criteria.`
                          : `You need at least ${eligibility?.minimumCompletedPeriods ?? 2} completed academic periods and a qualifying final grade in a course before you can volunteer.`}
                      </Typography>
                      {!eligibility?.eligible && (
                        <Typography variant="body2" color="text.secondary">
                          Eligibility is calculated from your final course results and the
                          Coordinator’s current criteria.
                        </Typography>
                      )}
                    </Stack>
                  </CardContent>
                </Card>
                {eligibility?.eligible ? (
                  <Stack component="form" onSubmit={saveProfile} spacing={2}>
                    <Card variant="outlined">
                      <CardContent>
                        <Typography variant="h6">Preferred courses</Typography>
                        <Typography color="text.secondary" sx={{ mb: 1 }}>
                          Choose courses where your final grade meets the tutor criteria.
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
                              label={`${course.code} · ${course.name} · Grade ${course.grade}`}
                            />
                          ))}
                        </Stack>
                      </CardContent>
                    </Card>
                    <Card variant="outlined">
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
                                onChange={(event) =>
                                  updateWindow(index, 'startTime', event.target.value)
                                }
                                slotProps={{
                                  inputLabel: { shrink: true },
                                  htmlInput: { step: 1800 },
                                }}
                              />
                              <TextField
                                select
                                label="Session length"
                                value={window.duration ?? 30}
                                onChange={(event) =>
                                  updateWindow(index, 'duration', Number(event.target.value))
                                }
                                sx={{ minWidth: 150 }}
                              >
                                <MenuItem value={30}>30 minutes</MenuItem>
                                <MenuItem value={60}>60 minutes</MenuItem>
                                <MenuItem value={90}>90 minutes</MenuItem>
                              </TextField>
                              <Button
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
                          sx={{ mt: 1.5 }}
                          startIcon={<AddRounded />}
                          onClick={() => setAvailability((items) => [...items, blankWindow()])}
                        >
                          Add availability window
                        </Button>
                      </CardContent>
                    </Card>
                    <Stack direction="row" spacing={1.5} flexWrap="wrap">
                      <Button
                        variant="contained"
                        type="submit"
                        disabled={profileBusy || !courses.length || !availability.length}
                      >
                        {profileBusy ? 'Saving…' : profile ? 'Save Profile' : 'Start Volunteering'}
                      </Button>
                      {profile && (
                        <Button
                          color="error"
                          onClick={() => setConfirmStop(true)}
                          disabled={profileBusy}
                        >
                          Stop Volunteering
                        </Button>
                      )}
                    </Stack>
                  </Stack>
                ) : profile ? (
                  <Button
                    color="error"
                    onClick={() => setConfirmStop(true)}
                    disabled={profileBusy}
                  >
                    Stop Volunteering
                  </Button>
                ) : null}
              </Stack>
            )}
          </AccordionDetails>
        </Accordion>

        <Card>
          <CardContent>
            <Stack spacing={2}>
              <Box>
                <Typography variant="h5" fontWeight={700}>
                  Manage Tutoring
                </Typography>
                <Typography color="text.secondary">
                  Handle requests and view your sessions.
                </Typography>
              </Box>
              <Tabs
                value={tab}
                onChange={(_, value) => setTab(value)}
                variant="scrollable"
                allowScrollButtonsMobile
                aria-label="Manage tutoring sections"
                sx={{
                  '& .MuiTabs-indicator': { display: 'none !important' },
                }}
              >
                <Tab
                  value="requests"
                  label={`Requests (${groups.requests.length})`}
                  id="hub-tab-requests"
                  aria-controls="hub-panel-requests"
                  sx={HUB_TAB_SX}
                />
                <Tab
                  value="upcoming"
                  label={`Upcoming (${groups.upcoming.length})`}
                  id="hub-tab-upcoming"
                  aria-controls="hub-panel-upcoming"
                  sx={HUB_TAB_SX}
                />
                <Tab
                  value="past"
                  label="Past Sessions"
                  id="hub-tab-past"
                  aria-controls="hub-panel-past"
                  sx={HUB_TAB_SX}
                />
              </Tabs>
              <Box role="tabpanel" id={`hub-panel-${tab}`} aria-labelledby={`hub-tab-${tab}`}>
                {sessionsLoading ? (
                  <LoadingState variant="cards" count={2} />
                ) : sessionsError ? (
                  <ErrorState error={sessionsError} onRetry={reloadSessions} />
                ) : tab === 'requests' ? (
                  sessionList(
                    groups.requests,
                    'No pending requests',
                    (item) =>
                      item.status === 'PENDING' &&
                      !['PENDING', 'REJECTED'].includes(item.rescheduleRequest?.status) ? (
                        <Stack direction="row" spacing={1} flexWrap="wrap">
                          <Button
                            variant="contained"
                            disabled={busyId === item._id}
                            sx={{
                              bgcolor: '#DDF3E4',
                              color: '#27643C',
                              border: '1px solid #A8D8B5',
                              boxShadow: 'none',
                              '&:hover': { bgcolor: '#CDEBD7', boxShadow: 'none' },
                            }}
                            onClick={() => act(item._id, peerBridgeApi.acceptTutoringRequest)}
                          >
                            Accept
                          </Button>
                          <Button
                            variant="contained"
                            disabled={busyId === item._id}
                            sx={{
                              bgcolor: '#FCE2E2',
                              color: '#9A3540',
                              border: '1px solid #F0B5BA',
                              boxShadow: 'none',
                              '&:hover': { bgcolor: '#F8D2D5', boxShadow: 'none' },
                            }}
                            onClick={() => {
                              setReason('');
                              setReasonDialog({ item, kind: 'decline' });
                            }}
                          >
                            Decline
                          </Button>
                        </Stack>
                      ) : null,
                  )
                ) : tab === 'upcoming' ? (
                  sessionList(groups.upcoming, 'No upcoming sessions', (item) => (
                    <Button
                      color="error"
                      sx={{ alignSelf: 'flex-start' }}
                      disabled={busyId === item._id}
                      onClick={() => setCancelTarget(item)}
                    >
                      Cancel session
                    </Button>
                  ))
                ) : (
                  sessionList(groups.past, 'No past sessions', (item) =>
                    item.status === 'ACCEPTED' ? (
                      <Button
                        variant="contained"
                        sx={{ alignSelf: 'flex-start' }}
                        disabled={busyId === item._id}
                        onClick={() => act(item._id, peerBridgeApi.completeTutoringSession)}
                      >
                        Mark completed
                      </Button>
                    ) : item.status === 'COMPLETED' ? (
                      <Stack spacing={1}>
                        <Typography color="text.secondary">Completed</Typography>
                        <SessionFeedback session={item} onSubmitted={reloadSessions} />
                      </Stack>
                    ) : null,
                  )
                )}
              </Box>
            </Stack>
          </CardContent>
        </Card>
      </Stack>

      <Dialog
        open={Boolean(reasonDialog)}
        onClose={() => setReasonDialog(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>
          {reasonDialog?.kind === 'decline'
            ? 'Decline request'
            : reasonDialog?.kind === 'rejectReschedule'
              ? 'Decline suggested times'
              : 'Cancel session'}
        </DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            fullWidth
            multiline
            minRows={2}
            label={
              reasonDialog?.kind === 'cancel'
                ? 'Reason for cancelling'
                : 'Reason (optional)'
            }
            required={reasonDialog?.kind === 'cancel'}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            sx={{ mt: 1 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setReasonDialog(null)} disabled={Boolean(busyId)}>
            Back
          </Button>
          <Button
            variant="contained"
            disabled={Boolean(busyId) || (reasonDialog?.kind === 'cancel' && !reason.trim())}
            onClick={() =>
              reasonDialog?.kind === 'decline'
                ? act(reasonDialog.item._id, peerBridgeApi.declineTutoringRequest, reason)
                : reasonDialog?.kind === 'rejectReschedule'
                  ? act(
                      reasonDialog.item._id,
                      peerBridgeApi.rejectRescheduleTutoringSession,
                      reason,
                    )
                  : act(reasonDialog.item._id, peerBridgeApi.cancelTutorSession, reason)
            }
          >
            Confirm
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={contributionsOpen}
        onClose={() => setContributionsOpen(false)}
        maxWidth="md"
        fullWidth
        aria-labelledby="tutor-contributions-title"
      >
        <DialogTitle id="tutor-contributions-title" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
          My contributions
          <Button onClick={() => setContributionsOpen(false)} startIcon={<ArrowBackRounded />}>
            Back to Tutoring Hub
          </Button>
        </DialogTitle>
        <DialogContent dividers>
          {contributionsOpen && <MyContributionsPage embedded />}
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel this session?"
        message="The student will be notified. You will be asked for a reason."
        confirmLabel="Continue"
        destructive
        loading={Boolean(busyId)}
        onConfirm={() => {
          setReason('');
          setReasonDialog({ item: cancelTarget, kind: 'cancel' });
          setCancelTarget(null);
        }}
        onClose={() => setCancelTarget(null)}
      />
      <ConfirmDialog
        open={confirmStop}
        title="Stop volunteering?"
        message="Your profile will no longer be available for tutoring matches. You can volunteer again later."
        confirmLabel="Stop volunteering"
        destructive
        loading={profileBusy}
        onConfirm={stopVolunteering}
        onClose={() => setConfirmStop(false)}
      />
    </PageLayout>
  );
}
