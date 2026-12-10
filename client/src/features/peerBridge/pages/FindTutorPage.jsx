import AccessTimeRounded from '@mui/icons-material/AccessTimeRounded';
import CalendarMonthRounded from '@mui/icons-material/CalendarMonthRounded';
import SearchRounded from '@mui/icons-material/SearchRounded';
import SchoolRounded from '@mui/icons-material/SchoolRounded';
import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import PageLayout from '../../../components/layout/PageLayout';
import { useFetch } from '../../../hooks/useFetch';
import { liquid } from '../../../theme/tokens';
import { formatDateTime } from '../../../utils/format';
import { peerBridgeApi } from '../api';
import MyTutoringSessionsPage from './MyTutoringSessionsPage';

const SCORE_LABELS = [
  ['courseCompatibility', 'Course compatibility'],
  ['availabilityOverlap', 'Availability overlap'],
  ['performance', 'Tutor performance'],
  ['workload', 'Current workload'],
];

// REQ-19/20/21: one Advising Student flow from recommended course to ranked tutor slots.
export default function FindTutorPage() {
  const {
    data: recommendations,
    loading,
    error,
    reload,
  } = useFetch(peerBridgeApi.tutoringRecommendations, []);
  const [courseId, setCourseId] = useState('');
  const [duration, setDuration] = useState(30);
  const [matchData, setMatchData] = useState(null);
  const [matchLoading, setMatchLoading] = useState(false);
  const [matchError, setMatchError] = useState(null);
  const [searchRequest, setSearchRequest] = useState(null);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [mode, setMode] = useState('ONLINE');
  const [location, setLocation] = useState('');
  const [meetingLink, setMeetingLink] = useState('');
  const [note, setNote] = useState('');
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingMessage, setBookingMessage] = useState('');
  const [bookingError, setBookingError] = useState('');
  const selectedRecommendation = recommendations?.find((course) => String(course._id) === courseId);

  useEffect(() => {
    let active = true;
    if (!searchRequest?.courseId)
      return () => {
        active = false;
      };
    const loadMatches = async () => {
      try {
        const response = await peerBridgeApi.tutorMatches(
          searchRequest.courseId,
          searchRequest.duration,
        );
        if (active) setMatchData(response.data);
      } catch (failure) {
        if (active) setMatchError(failure);
      } finally {
        if (active) setMatchLoading(false);
      }
    };
    Promise.resolve().then(() => {
      if (!active) return;
      setMatchLoading(true);
      setMatchError(null);
      return loadMatches();
    });
    return () => {
      active = false;
    };
  }, [searchRequest]);

  const bookSelectedSlot = async () => {
    if (!selectedSlot) return;
    setBookingBusy(true);
    setBookingMessage('');
    setBookingError('');
    try {
      await peerBridgeApi.createTutoringSession({
        tutorId: selectedSlot.tutorId,
        courseId,
        startsAt: selectedSlot.slot.startsAt,
        duration,
        mode,
        note,
        location: mode === 'IN_PERSON' ? location : '',
        meetingLink: mode === 'ONLINE' ? meetingLink : '',
      });
      setBookingMessage('Request sent. You can follow its status in My tutoring sessions.');
      setSelectedSlot(null);
      setNote('');
      setSearchRequest((current) =>
        current ? { ...current, requestId: current.requestId + 1 } : current,
      );
    } catch (failure) {
      setBookingError(failure.message || 'The selected time is no longer available.');
    } finally {
      setBookingBusy(false);
    }
  };

  return (
    <PageLayout
      title="Tutoring"
      subtitle="Find a tutor for your courses and manage your tutoring sessions in one place."
      maxWidth={1600}
    >
      <Box
        sx={{
          display: 'grid',
          gap: 2,
          alignItems: 'stretch',
          gridTemplateColumns: {
            xs: 'minmax(0, 1fr)',
            lg: 'minmax(0, 1.6fr) minmax(360px, 1fr)',
          },
        }}
      >
        <Card
          sx={{
            minWidth: 0,
            borderRadius: 4,
            bgcolor: '#E9EEFC',
            border: '1px solid rgba(177, 192, 232, 0.7)',
            '& .MuiButton-outlined': {
              color: '#4E5A82',
              borderColor: '#B8C7E8',
              bgcolor: 'rgba(255,255,255,0.55)',
              '&:hover': { borderColor: '#9EAFD8', bgcolor: 'rgba(237,242,255,0.85)' },
            },
          }}
        >
          <CardContent>
            <Stack spacing={2} sx={{ minWidth: 0 }}>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <CalendarMonthRounded color="primary" />
                <Box>
                  <Typography variant="h5" fontWeight={700}>
                    My Tutoring Sessions
                  </Typography>
                  <Typography color="text.secondary">
                    View and track your tutoring sessions and requests.
                  </Typography>
                </Box>
              </Stack>
              <MyTutoringSessionsPage embedded />
            </Stack>
          </CardContent>
        </Card>

        <Card
          sx={{
            minWidth: 0,
            borderRadius: 4,
            bgcolor: '#E9EEFC',
            border: '1px solid rgba(177, 192, 232, 0.7)',
            '& .MuiButton-outlined': {
              color: '#594A82',
              borderColor: '#C4B3E4',
              bgcolor: 'rgba(255,255,255,0.55)',
              '&:hover': { borderColor: '#AA96D2', bgcolor: 'rgba(246,241,255,0.9)' },
            },
          }}
        >
          <CardContent sx={{ minWidth: 0 }}>
            <Stack spacing={2} sx={{ minWidth: 0, width: '100%' }}>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Box
                  sx={{
                    width: 44,
                    height: 44,
                    borderRadius: '50%',
                    display: 'grid',
                    placeItems: 'center',
                    bgcolor: '#E5DAF8',
                    color: '#654DA5',
                    flexShrink: 0,
                  }}
                >
                  <SearchRounded />
                </Box>
                <Box>
                  <Typography variant="h5" fontWeight={700}>
                    Find a Tutor
                  </Typography>
                  <Typography color="text.secondary">
                    Choose a recommended course to see eligible tutors and available times.
                  </Typography>
                </Box>
              </Stack>
              {bookingMessage && (
                <Alert severity="success" role="status">
                  {bookingMessage}
                </Alert>
              )}
              {bookingError && (
                <Alert severity="error" role="alert">
                  {bookingError}
                </Alert>
              )}
              {loading ? (
                <LoadingState variant="cards" count={3} />
              ) : error ? (
                <ErrorState error={error} onRetry={reload} />
              ) : !recommendations?.length ? (
                <EmptyState
                  icon={SchoolRounded}
                  title="No tutoring courses recommended yet"
                  description="Recommendations appear when a final result shows a failed, repeated, or challenging course with a currently eligible volunteer tutor."
                />
              ) : (
                <Stack spacing={2.5}>
                  <Stack spacing={1.5}>
                    <TextField
                      select
                      fullWidth
                      label="Course"
                      value={courseId}
                      sx={{
                        '& .MuiOutlinedInput-root': {
                          bgcolor: 'rgba(255,255,255,0.66)',
                          '& fieldset': { borderColor: '#D1C5EA' },
                          '&:hover fieldset': { borderColor: '#B6A2E0' },
                          '&.Mui-focused fieldset': { borderColor: '#8972C9' },
                        },
                      }}
                      sx={{
                        '& .MuiOutlinedInput-root': {
                          bgcolor: 'rgba(255,255,255,0.66)',
                          '& fieldset': { borderColor: '#D1C5EA' },
                          '&:hover fieldset': { borderColor: '#B6A2E0' },
                          '&.Mui-focused fieldset': { borderColor: '#8972C9' },
                        },
                      }}
                      onChange={(event) => {
                        setCourseId(event.target.value);
                        setMatchData(null);
                        setSearchRequest(null);
                        setMatchLoading(false);
                        setMatchError(null);
                        setSelectedSlot(null);
                        setBookingError('');
                      }}
                    >
                      <MenuItem value="" disabled>
                        Select a course
                      </MenuItem>
                      {recommendations.map((course) => (
                        <MenuItem key={course._id} value={String(course._id)}>
                          {course.code} · {course.name} ({course.tutorCount} tutors)
                        </MenuItem>
                      ))}
                    </TextField>
                    {selectedRecommendation && (
                      <Stack spacing={1}>
                        {selectedRecommendation.advisorNote && (
                          <Alert severity="info">
                            Advisor note: {selectedRecommendation.advisorNote}
                          </Alert>
                        )}
                      </Stack>
                    )}
                    {courseId && (
                      <Button
                        variant="contained"
                        fullWidth
                        startIcon={<SearchRounded />}
                        disabled={matchLoading}
                        sx={{
                          bgcolor: '#1D1D1F',
                          color: '#FFFFFF',
                          border: '1px solid #1D1D1F',
                          boxShadow: '0 3px 10px rgba(36, 35, 63, 0.16)',
                          '&:hover': { bgcolor: '#303037', borderColor: '#303037' },
                          '&.Mui-disabled': {
                            bgcolor: '#777782',
                            color: '#FFFFFF',
                            borderColor: '#777782',
                          },
                        }}
                        onClick={() => {
                          setMatchData(null);
                          setMatchError(null);
                          setSearchRequest({ courseId, duration, requestId: Date.now() });
                        }}
                      >
                        {matchLoading ? 'Searching…' : 'Search Tutors'}
                      </Button>
                    )}
                  </Stack>

                  {courseId && (
                    <Box>
                      <Stack
                        direction={{ xs: 'column', sm: 'row' }}
                        alignItems={{ sm: 'center' }}
                        justifyContent="space-between"
                        spacing={1.5}
                        sx={{ mb: 1.5 }}
                      >
                        <Typography variant="h6">Ranked tutors and available times</Typography>
                        <ToggleButtonGroup
                          exclusive
                          size="small"
                          value={duration}
                          onChange={(_event, value) => {
                            if (value) {
                              setDuration(value);
                              setMatchData(null);
                              setSearchRequest(null);
                              setMatchLoading(false);
                              setMatchError(null);
                              setSelectedSlot(null);
                              setBookingError('');
                            }
                          }}
                          aria-label="Session length"
                          sx={{
                            '& .MuiToggleButton-root': {
                              color: '#5C5278',
                              borderColor: '#D3C8E8',
                              bgcolor: 'rgba(255,255,255,0.5)',
                              '&:hover': { bgcolor: 'rgba(225,216,244,0.72)' },
                              '&.Mui-selected': {
                                color: '#493A79',
                                bgcolor: '#E2D8F5',
                                borderColor: '#BFADE2',
                                '&:hover': { bgcolor: '#D9CCF0' },
                              },
                            },
                          }}
                        >
                          <ToggleButton value={30}>30 minutes</ToggleButton>
                          <ToggleButton value={60}>60 minutes</ToggleButton>
                          <ToggleButton value={90}>90 minutes</ToggleButton>
                        </ToggleButtonGroup>
                      </Stack>
                      {matchLoading ? (
                        <LoadingState variant="cards" count={2} />
                      ) : matchError ? (
                        <ErrorState
                          error={matchError}
                          onRetry={() =>
                            setSearchRequest((current) =>
                              current ? { ...current, requestId: Date.now() } : current,
                            )
                          }
                        />
                      ) : !searchRequest ? (
                        <Typography color="text.secondary">
                          Choose a session length, then search for tutors and available times.
                        </Typography>
                      ) : !matchData?.matches?.length ? (
                        <Card
                          sx={{
                            ...liquid.tile,
                            borderRadius: 3,
                            background: 'rgba(242, 237, 251, 0.82)',
                            borderColor: 'rgba(203, 190, 230, 0.9)',
                          }}
                        >
                          <EmptyState
                            icon={AccessTimeRounded}
                            title="No matching times in the next 14 days"
                            description="Try the other session length or check again later."
                          />
                        </Card>
                      ) : (
                        <Stack spacing={1.5} sx={{ minWidth: 0, width: '100%' }}>
                          {matchData.matches.map((match, index) => (
                            <Card
                              key={match.tutor._id}
                              sx={{
                                minWidth: 0,
                                width: '100%',
                                boxSizing: 'border-box',
                                ...liquid.tile,
                                borderRadius: 3,
                                background:
                                  'linear-gradient(135deg, rgba(255,255,255,0.8), rgba(233,240,255,0.76) 62%, rgba(244,238,255,0.74))',
                                backdropFilter: 'blur(14px) saturate(140%)',
                                WebkitBackdropFilter: 'blur(14px) saturate(140%)',
                                border: '1px solid rgba(255,255,255,0.92)',
                                boxShadow:
                                  'inset 0 1px 1px rgba(255,255,255,0.96), 0 5px 16px rgba(79,91,153,0.08)',
                              }}
                            >
                              <CardContent sx={{ minWidth: 0, width: '100%', boxSizing: 'border-box' }}>
                                <Stack
                                  direction={{ xs: 'column', sm: 'row' }}
                                  alignItems={{ sm: 'flex-start' }}
                                  justifyContent="space-between"
                                  flexWrap="wrap"
                                  gap={1.25}
                                  sx={{ minWidth: 0, width: '100%' }}
                                >
                                  <Box sx={{ minWidth: 0, flex: '1 1 180px' }}>
                                    <Typography
                                      variant="h6"
                                      sx={{ overflowWrap: 'break-word', wordBreak: 'normal' }}
                                    >
                                      {index + 1}. {match.tutor.fullName}
                                    </Typography>
                                    <Typography
                                      color="text.secondary"
                                      sx={{ overflowWrap: 'break-word', wordBreak: 'normal' }}
                                    >
                                      Student ID {match.tutor.studentProfile?.studentId} ·{' '}
                                      {match.completedSessions} completed session
                                      {match.completedSessions === 1 ? '' : 's'}
                                    </Typography>
                                  </Box>
                                  <Stack
                                    direction="row"
                                    flexWrap="wrap"
                                    gap={0.75}
                                    sx={{ minWidth: 0, maxWidth: '100%', flex: '0 1 auto' }}
                                  >
                                    <Chip
                                      color="primary"
                                      label={`Match score ${match.score}/100`}
                                      sx={{
                                        maxWidth: '100%',
                                        height: 'auto',
                                        '& .MuiChip-label': {
                                          whiteSpace: 'normal',
                                          overflowWrap: 'break-word',
                                          py: 0.5,
                                        },
                                      }}
                                    />
                                    {String(matchData?.course?.suggestedTutor?._id) ===
                                      String(match.tutor._id) && (
                                      <Chip
                                        color="secondary"
                                        label="Suggested by your Advisor"
                                        sx={{
                                          maxWidth: '100%',
                                          height: 'auto',
                                          '& .MuiChip-label': {
                                            whiteSpace: 'normal',
                                            overflowWrap: 'break-word',
                                            py: 0.5,
                                          },
                                        }}
                                      />
                                    )}
                                  </Stack>
                                </Stack>
                                <Stack
                                  direction="row"
                                  flexWrap="wrap"
                                  gap={1}
                                  sx={{ my: 1.5, minWidth: 0, width: '100%' }}
                                >
                                  {SCORE_LABELS.map(([key, label]) => (
                                    <Chip
                                      key={key}
                                      size="small"
                                      variant="outlined"
                                      sx={{
                                        maxWidth: '100%',
                                        height: 'auto',
                                        bgcolor: 'rgba(245,247,255,0.82)',
                                        borderColor: 'rgba(180,194,229,0.85)',
                                        '& .MuiChip-label': {
                                          whiteSpace: 'normal',
                                          display: 'block',
                                          overflowWrap: 'break-word',
                                          wordBreak: 'normal',
                                          py: 0.45,
                                        },
                                      }}
                                      label={
                                        `${label}: ${match.breakdown[key]}/` +
                                        {
                                          courseCompatibility: 40,
                                          availabilityOverlap: 30,
                                          performance: 20,
                                          workload: 10,
                                        }[key]
                                      }
                                    />
                                  ))}
                                </Stack>
                                <Typography
                                  variant="body2"
                                  color="text.secondary"
                                  sx={{ mb: 1, overflowWrap: 'break-word', wordBreak: 'normal' }}
                                >
                                  Average rating:{' '}
                                  {match.ratingCount
                                    ? `${match.averageRating.toFixed(1)}/5.0 (${match.ratingCount} ratings)`
                                    : 'No ratings yet · neutral score'}
                                </Typography>
                                <Divider sx={{ mb: 1.25 }} />
                                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                                  Available slots · {duration} minutes
                                </Typography>
                                <Stack
                                  direction="column"
                                  alignItems="stretch"
                                  gap={1}
                                  sx={{ minWidth: 0, width: '100%' }}
                                >
                                  {match.availableSlots.slice(0, 12).map((slot) => {
                                    const isSelected =
                                      selectedSlot?.slot.startsAt === slot.startsAt &&
                                      selectedSlot?.tutorId === String(match.tutor._id);
                                    return (
                                      <Button
                                        key={slot.startsAt}
                                        variant={isSelected ? 'contained' : 'outlined'}
                                        startIcon={<AccessTimeRounded />}
                                        aria-pressed={isSelected}
                                        sx={{
                                          flex: 'none',
                                          width: '100%',
                                          minWidth: 0,
                                          maxWidth: '100%',
                                          minHeight: 42,
                                          height: 'auto',
                                          px: 1.25,
                                          py: 0.75,
                                          justifyContent: 'flex-start',
                                          alignItems: 'center',
                                          textAlign: 'left',
                                          textTransform: 'none',
                                          whiteSpace: 'normal',
                                          wordBreak: 'normal',
                                          overflowWrap: 'normal',
                                          lineHeight: 1.35,
                                          fontWeight: 500,
                                          bgcolor: isSelected
                                            ? 'primary.main'
                                            : 'rgba(247,248,255,0.82)',
                                          color: isSelected ? 'primary.contrastText' : 'text.primary',
                                          borderColor: isSelected
                                            ? 'primary.main'
                                            : 'rgba(183,194,226,0.9)',
                                          '& .MuiButton-startIcon': { flexShrink: 0 },
                                          '&:hover': {
                                            bgcolor: isSelected
                                              ? 'primary.dark'
                                              : 'rgba(232,238,255,0.95)',
                                            borderColor: isSelected
                                              ? 'primary.dark'
                                              : 'rgba(151,169,214,0.95)',
                                          },
                                        }}
                                        aria-label={`Select ${formatDateTime(slot.startsAt)} with ${match.tutor.fullName}`}
                                        onClick={() => {
                                          setSelectedSlot({
                                            tutorId: String(match.tutor._id),
                                            slot,
                                          });
                                          setBookingError('');
                                        }}
                                      >
                                        <Box
                                          component="span"
                                          sx={{
                                            minWidth: 0,
                                            wordBreak: 'normal',
                                            overflowWrap: 'normal',
                                          }}
                                        >
                                          {formatDateTime(slot.startsAt)} – {formatDateTime(slot.endsAt)}
                                        </Box>
                                      </Button>
                                    );
                                  })}
                                </Stack>
                                {selectedSlot?.tutorId === String(match.tutor._id) && (
                                  <Stack
                                    spacing={1.5}
                                    sx={{ mt: 2, maxWidth: '100%', minWidth: 0 }}
                                  >
                                    <Typography variant="subtitle2">Request this time</Typography>
                                    <TextField
                                      select
                                      label="Session mode"
                                      value={mode}
                                      onChange={(event) => setMode(event.target.value)}
                                    >
                                      <MenuItem value="ONLINE">Online</MenuItem>
                                      <MenuItem value="IN_PERSON">In person</MenuItem>
                                    </TextField>
                                    {mode === 'ONLINE' ? (
                                      <TextField
                                        label="Meeting link"
                                        type="url"
                                        required
                                        value={meetingLink}
                                        onChange={(event) => setMeetingLink(event.target.value)}
                                        helperText="Add a valid URL for the online meeting."
                                      />
                                    ) : (
                                      <TextField
                                        label="Location"
                                        required
                                        value={location}
                                        onChange={(event) => setLocation(event.target.value)}
                                      />
                                    )}
                                    <TextField
                                      label="Optional note for the tutor"
                                      multiline
                                      minRows={2}
                                      value={note}
                                      onChange={(event) => setNote(event.target.value)}
                                    />
                                    <Button
                                      variant="contained"
                                      onClick={bookSelectedSlot}
                                      disabled={
                                        bookingBusy ||
                                        (mode === 'ONLINE' ? !meetingLink : !location.trim())
                                      }
                                    >
                                      {bookingBusy ? 'Sending request…' : 'Request session'}
                                    </Button>
                                  </Stack>
                                )}
                              </CardContent>
                            </Card>
                          ))}
                        </Stack>
                      )}
                    </Box>
                  )}
                </Stack>
              )}
            </Stack>
          </CardContent>
        </Card>
      </Box>
    </PageLayout>
  );
}
