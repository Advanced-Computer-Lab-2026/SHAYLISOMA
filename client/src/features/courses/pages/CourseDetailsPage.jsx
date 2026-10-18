import { useState } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { useToast } from '../../../hooks/useToast';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import PageLayout from '../../../components/layout/PageLayout';
import {
  Chip,
  Facts,
  InkNumber,
  InkPanel,
  InkRow,
  Metric,
  MetricRow,
  Panel,
  PanelTitle,
} from '../../../components/layout/surfaces';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { monoFamily, sessionTone } from '../../../theme/tokens';
import { coursesApi } from '../api';

// REQ-19
// REQ-21
export default function CourseDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const { data: course, loading, error, reload } = useFetch(() => coursesApi.getById(id), [id]);

  async function deleteCourse() {
    if (isDeleting) return;
    setIsDeleting(true);
    setDeleteError('');
    try {
      await coursesApi.remove(id);
      toast.success('Course deleted');
      navigate('/courses', { replace: true });
    } catch (failure) {
      setIsConfirmingDelete(false);
      setDeleteError(failure.message);
    } finally {
      setIsDeleting(false);
    }
  }
  return (
    <PageLayout
      title={course?.name ?? 'Course details'}
      actions={
        !loading &&
        !error &&
        course && (
          <>
            <Button
              color="error"
              variant="outlined"
              disabled={isDeleting}
              onClick={() => setIsConfirmingDelete(true)}
            >
              Delete course
            </Button>
            <Button
              component={RouterLink}
              to={`/courses/${id}/edit`}
              variant="contained"
              disabled={isDeleting}
            >
              Edit course
            </Button>
          </>
        )
      }
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Course catalogue', to: '/courses' },
        { label: course?.code ?? 'Course details' },
      ]}
    >
      {deleteError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {deleteError}
        </Alert>
      )}
      <ConfirmDialog
        open={isConfirmingDelete}
        title="Delete this course?"
        message={`Delete ${course?.code ?? ''} — ${course?.name ?? ''} from the catalogue? This cannot be undone.`}
        confirmLabel="Delete course"
        destructive
        loading={isDeleting}
        onConfirm={deleteCourse}
        onClose={() => setIsConfirmingDelete(false)}
      />
      {loading ? (
        <LoadingState variant="details" rows={6} />
      ) : error?.status === 404 || error?.status === 400 ? (
        <Card>
          <EmptyState
            title="Course not found"
            description="The course may have been removed or the link is invalid."
            action={
              <Button variant="contained" component={RouterLink} to="/courses">
                Return to catalogue
              </Button>
            }
          />
        </Card>
      ) : error ? (
        <Card>
          <ErrorState error={error} onRetry={reload} />
        </Card>
      ) : (
        course && (
          // The name is the page title. The black card is the course at a glance; the three
          // hour cards use the session colours; planning and prerequisites sit side by side.
          <Stack spacing={2}>
            <MetricRow lead count={4}>
              <InkPanel sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}>
                  <Box
                    component="span"
                    sx={{ fontFamily: monoFamily, fontSize: 13, color: '#A6A6A6' }}
                  >
                    {course.code}
                  </Box>
                  <Box
                    component="span"
                    sx={{
                      fontSize: 12,
                      fontWeight: 600,
                      bgcolor: 'rgba(255,255,255,.14)',
                      borderRadius: 99,
                      px: 1.25,
                      py: 0.25,
                    }}
                  >
                    {labelFor(course.type)}
                  </Box>
                </Box>
                <InkNumber value={course.creditHours} suffix="credit hours" />
                <InkRow label="Faculty" value={course.faculty} />
              </InkPanel>
              <Metric
                label="Lecture hours"
                value={course.lectureHours}
                tile={sessionTone('LECTURE').bg}
                sub="Per week"
              />
              <Metric
                label="Tutorial hours"
                value={course.tutorialHours}
                tile={sessionTone('TUTORIAL').bg}
                sub="Per week"
              />
              <Metric
                label="Lab hours"
                value={course.labHours}
                tile={sessionTone('LAB').bg}
                sub="Per week"
              />
            </MetricRow>
            <Box
              sx={{
                display: 'grid',
                gap: 2,
                gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1.4fr) minmax(0, 1fr)' },
              }}
            >
              <Panel>
                <PanelTitle color="gold">Planning</PanelTitle>
                <Facts
                  columns={3}
                  items={[
                    { label: 'Majors', value: course.majors.map(labelFor).join(', ') },
                    { label: 'Recommended semester', value: course.recommendedSemester },
                    {
                      label: 'Offering seasons',
                      value: course.offeringSeasons.map(labelFor).join(', '),
                    },
                  ]}
                />
              </Panel>
              <Panel>
                <PanelTitle>Prerequisites</PanelTitle>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                  {course.prerequisites.length ? (
                    course.prerequisites.map((code) => (
                      <Chip key={code} sx={{ fontFamily: monoFamily }}>
                        {code}
                      </Chip>
                    ))
                  ) : (
                    <Chip tone="green">None: open to every student</Chip>
                  )}
                </Box>
              </Panel>
            </Box>
          </Stack>
        )
      )}
    </PageLayout>
  );
}
