import { useState } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import ConfirmDialog from '../../../components/common/ConfirmDialog';
import { useToast } from '../../../hooks/useToast';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Typography from '@mui/material/Typography';
import DetailsCard from '../../../components/common/DetailsCard';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import PageLayout from '../../../components/layout/PageLayout';
import { labelFor } from '../../../constants/labels';
import { useFetch } from '../../../hooks/useFetch';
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
  const mono = (value) => (
    <Typography component="span" variant="mono">
      {value}
    </Typography>
  );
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
          // The name is the page title; three rows: identity, hours, then planning
          <DetailsCard
            columns={4}
            items={[
              { label: 'Code', value: mono(course.code) },
              { label: 'Type', value: labelFor(course.type) },
              { label: 'Faculty', value: course.faculty },
              { label: 'Majors', value: course.majors.map(labelFor).join(', ') },
              { label: 'Credit hours', value: mono(course.creditHours) },
              { label: 'Lecture hours', value: mono(course.lectureHours) },
              { label: 'Tutorial hours', value: mono(course.tutorialHours) },
              { label: 'Lab hours', value: mono(course.labHours) },
              { label: 'Recommended semester', value: course.recommendedSemester },
              { label: 'Offering seasons', value: course.offeringSeasons.map(labelFor).join(', ') },
              { label: 'Prerequisites', value: mono(course.prerequisites.join(', ') || 'None') },
            ]}
          />
        )
      )}
    </PageLayout>
  );
}
