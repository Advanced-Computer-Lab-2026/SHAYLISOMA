import { useState } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { useToast } from '../../../hooks/useToast';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Box from '@mui/material/Box';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import PageLayout from '../../../components/layout/PageLayout';
import { Chip, Facts, Panel, PanelTitle } from '../../../components/layout/surfaces';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
import { displayFamily, monoFamily, sessionTone } from '../../../theme/tokens';
import { coursesApi } from '../api';
import { SelectedCourse, ThisTerm } from '../components/CourseGlance';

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
  // The catalogue, for the courses this one opens up
  const { data: catalogue } = useFetch(() => coursesApi.listAll(), []);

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
          // The name is the page title. As on the catalogue: the course's facts on the left (the
          // hours as tiles in the session colours), the black card and this term on the right.
          <Box
            sx={{
              display: 'grid',
              gap: 2,
              alignItems: 'start',
              gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1fr) 340px' },
            }}
          >
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
              <Panel>
                <PanelTitle color="ink">Hours a week</PanelTitle>
                <Box
                  sx={{
                    display: 'grid',
                    gap: 1.5,
                    gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, minmax(0, 1fr))' },
                  }}
                >
                  {[
                    ['Credit hours', course.creditHours, null],
                    ['Lecture', course.lectureHours, sessionTone('LECTURE')],
                    ['Tutorial', course.tutorialHours, sessionTone('TUTORIAL')],
                    ['Lab', course.labHours, sessionTone('LAB')],
                  ].map(([label, value, tone]) => (
                    <Box
                      key={label}
                      sx={{
                        borderRadius: '16px',
                        px: 1.75,
                        py: 1.25,
                        bgcolor: tone ? tone.bg : 'rgba(255,255,255,.8)',
                        color: tone ? tone.fg : 'text.primary',
                        border: '1px solid rgba(17,17,17,.07)',
                      }}
                    >
                      <Box sx={{ fontSize: 13, opacity: 0.85 }}>{label}</Box>
                      <Box
                        sx={{
                          fontFamily: displayFamily,
                          fontWeight: 600,
                          fontSize: 26,
                          letterSpacing: '-0.03em',
                        }}
                      >
                        {value ?? 0}
                      </Box>
                    </Box>
                  ))}
                </Box>
                <Box sx={{ fontSize: 13, color: 'text.secondary', mt: 1 }}>
                  2 hours make one weekly session.
                </Box>
              </Panel>
              <Panel>
                <PanelTitle color="gold">Planning</PanelTitle>
                <Facts
                  columns={4}
                  items={[
                    { label: 'Type', value: labelFor(course.type) },
                    { label: 'Faculty', value: course.faculty },
                    { label: 'Majors', value: course.majors.map(labelFor).join(', ') },
                    { label: 'Recommended semester', value: course.recommendedSemester },
                    {
                      label: 'Offering seasons',
                      value: course.offeringSeasons.map(labelFor).join(', '),
                      span: 2,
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
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
              <SelectedCourse course={course} catalogue={catalogue} actions={false} />
              <ThisTerm course={course} />
            </Box>
          </Box>
        )
      )}
    </PageLayout>
  );
}
