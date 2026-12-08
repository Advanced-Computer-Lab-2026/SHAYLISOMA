import AccessTimeRounded from '@mui/icons-material/AccessTimeRounded';
import SchoolRounded from '@mui/icons-material/SchoolRounded';
import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import Stack from '@mui/material/Stack';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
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

  return (
    <PageLayout
      title="Find a tutor"
      subtitle="Choose a recommended course to compare eligible tutors and conflict-free times."
      breadcrumbs={[{ label: 'Find a tutor' }]}
      maxWidth={1000}
    >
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
                  onClick={() => setCourseId(String(course._id))}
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
                  onChange={(_event, value) => value && setDuration(value)}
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
                          {match.availableSlots.slice(0, 12).map((slot) => (
                            <Chip
                              key={slot.startsAt}
                              icon={<AccessTimeRounded />}
                              variant="outlined"
                              label={`${formatDateTime(slot.startsAt)} – ${formatDateTime(slot.endsAt)}`}
                            />
                          ))}
                        </Stack>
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
