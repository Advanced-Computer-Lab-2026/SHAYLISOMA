import AccessTimeRounded from '@mui/icons-material/AccessTimeRounded';
import SchoolRounded from '@mui/icons-material/SchoolRounded';
import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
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
import { formatDateTime } from '../../../utils/format';
import { peerBridgeApi } from '../api';

const REASON_LABELS = {
  FAILED: 'Failed',
  REPEATED: 'Repeated',
  LOW_GRADE: 'Grade at or below the threshold',
  ADVISOR: 'Advisor recommendation',
};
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
  const [matchRetry, setMatchRetry] = useState(0);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [mode, setMode] = useState('ONLINE');
  const [location, setLocation] = useState('');
  const [meetingLink, setMeetingLink] = useState('');
  const [note, setNote] = useState('');
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingMessage, setBookingMessage] = useState('');
  const [bookingError, setBookingError] = useState('');

  useEffect(() => {
    let active = true;
    if (!courseId)
      return () => {
        active = false;
      };
    const loadMatches = async () => {
      try {
        const response = await peerBridgeApi.tutorMatches(courseId, duration);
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
  }, [courseId, duration, matchRetry]);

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
      setMatchRetry((key) => key + 1);
    } catch (failure) {
      setBookingError(failure.message || 'The selected time is no longer available.');
    } finally {
      setBookingBusy(false);
    }
  };

  return (
    <PageLayout
      title="Find a tutor"
      subtitle="Choose a recommended course to compare eligible tutors and conflict-free times."
      breadcrumbs={[{ label: 'Find a tutor' }]}
      maxWidth={1000}
    >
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
        <Card>
          <EmptyState
            icon={SchoolRounded}
            title="No tutoring courses recommended yet"
            description="Recommendations appear when a final result shows a failed, repeated, or challenging course with a currently eligible volunteer tutor."
          />
        </Card>
      ) : (
        <Stack spacing={2.5}>
          <Box>
            <Typography variant="h6" sx={{ mb: 1 }}>
              Recommended courses
            </Typography>
            <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { sm: '1fr 1fr' } }}>
              {recommendations.map((course) => (
                <ButtonBase
                  key={course._id}
                  onClick={() => {
                    setCourseId(String(course._id));
                    setSelectedSlot(null);
                    setBookingError('');
                  }}
                  sx={{ textAlign: 'left', borderRadius: 3 }}
                >
                  <Card
                    variant={courseId === String(course._id) ? 'elevation' : 'outlined'}
                    sx={{
                      width: '100%',
                      border: courseId === String(course._id) ? '1px solid' : undefined,
                      borderColor: courseId === String(course._id) ? 'secondary.main' : undefined,
                    }}
                  >
                    <CardContent>
                      <Stack direction="row" justifyContent="space-between" spacing={1}>
                        <Typography variant="h6">{course.code}</Typography>
                        <Chip
                          size="small"
                          label={`${course.tutorCount} eligible tutor${course.tutorCount === 1 ? '' : 's'}`}
                        />
                      </Stack>
                      <Typography color="text.secondary" sx={{ mt: 0.5 }}>
                        {course.name}
                      </Typography>
                      {course.advisorNote && (
                        <Alert severity="info" sx={{ mt: 1 }}>
                          Advisor note: {course.advisorNote}
                        </Alert>
                      )}
                      <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mt: 1.5 }}>
                        {course.reasons.map((reason) => (
                          <Chip
                            key={reason}
                            size="small"
                            variant="outlined"
                            label={REASON_LABELS[reason] ?? reason}
                          />
                        ))}
                      </Stack>
                    </CardContent>
                  </Card>
                </ButtonBase>
              ))}
            </Box>
          </Box>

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
                      setSelectedSlot(null);
                      setBookingError('');
                    }
                  }}
                  aria-label="Session length"
                >
                  <ToggleButton value={30}>30 minutes</ToggleButton>
                  <ToggleButton value={60}>60 minutes</ToggleButton>
                </ToggleButtonGroup>
              </Stack>
              {matchLoading ? (
                <LoadingState variant="cards" count={2} />
              ) : matchError ? (
                <ErrorState error={matchError} onRetry={() => setMatchRetry((key) => key + 1)} />
              ) : !matchData?.matches?.length ? (
                <Card>
                  <EmptyState
                    icon={AccessTimeRounded}
                    title="No matching times in the next 14 days"
                    description="Try the other session length or check again later."
                  />
                </Card>
              ) : (
                <Stack spacing={1.5}>
                  {matchData.matches.map((match, index) => (
                    <Card key={match.tutor._id}>
                      <CardContent>
                        <Stack
                          direction={{ xs: 'column', md: 'row' }}
                          justifyContent="space-between"
                          spacing={2}
                        >
                          <Box>
                            <Typography variant="h6">
                              {index + 1}. {match.tutor.fullName}
                            </Typography>
                            <Typography color="text.secondary">
                              Student ID {match.tutor.studentProfile?.studentId} ·{' '}
                              {match.completedSessions} completed session
                              {match.completedSessions === 1 ? '' : 's'}
                            </Typography>
                          </Box>
                          <Chip color="primary" label={`Match score ${match.score}/100`} />
                          {String(matchData?.course?.suggestedTutor?._id) ===
                            String(match.tutor._id) && (
                            <Chip color="secondary" label="Suggested by your Advisor" />
                          )}
                        </Stack>
                        <Stack direction="row" flexWrap="wrap" gap={1} sx={{ my: 1.5 }}>
                          {SCORE_LABELS.map(([key, label]) => (
                            <Chip
                              key={key}
                              size="small"
                              variant="outlined"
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
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                          Average rating:{' '}
                          {match.ratingCount
                            ? `${match.averageRating.toFixed(1)}/5 (${match.ratingCount} ratings)`
                            : 'No ratings yet · neutral score'}
                        </Typography>
                        <Divider sx={{ mb: 1.25 }} />
                        <Typography variant="subtitle2" sx={{ mb: 1 }}>
                          Available slots · {duration} minutes
                        </Typography>
                        <Stack direction="row" flexWrap="wrap" gap={1}>
                          {match.availableSlots.slice(0, 12).map((slot) => {
                            const isSelected =
                              selectedSlot?.slot.startsAt === slot.startsAt &&
                              selectedSlot?.tutorId === String(match.tutor._id);
                            return (
                              <Chip
                                key={slot.startsAt}
                                icon={<AccessTimeRounded />}
                                variant={isSelected ? 'filled' : 'outlined'}
                                color={isSelected ? 'primary' : 'default'}
                                clickable
                                aria-pressed={isSelected}
                                aria-label={`Select ${formatDateTime(slot.startsAt)} with ${match.tutor.fullName}`}
                                onClick={() => {
                                  setSelectedSlot({ tutorId: String(match.tutor._id), slot });
                                  setBookingError('');
                                }}
                                label={`${formatDateTime(slot.startsAt)} – ${formatDateTime(slot.endsAt)}`}
                              />
                            );
                          })}
                        </Stack>
                        {selectedSlot?.tutorId === String(match.tutor._id) && (
                          <Stack spacing={1.5} sx={{ mt: 2, maxWidth: 620 }}>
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
                                bookingBusy || (mode === 'ONLINE' ? !meetingLink : !location.trim())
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
    </PageLayout>
  );
}
