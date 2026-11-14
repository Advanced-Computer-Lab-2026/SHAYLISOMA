import { useState } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import EmptyState from '../../../components/common/EmptyState';
import ErrorState from '../../../components/common/ErrorState';
import LoadingState from '../../../components/common/LoadingState';
import PageLayout from '../../../components/layout/PageLayout';
import { useFetch } from '../../../hooks/useFetch';
import { coursesApi } from '../api';
import CourseForm from '../components/CourseForm';

// REQ-20
export default function EditCoursePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const { data: course, loading, error, reload } = useFetch(() => coursesApi.getById(id), [id]);
  return (
    <PageLayout
      title="Edit course"
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Course catalogue', to: '/courses' },
        { label: 'Course details', to: `/courses/${id}` },
        { label: 'Edit course' },
      ]}
      actions={
        course &&
        !loading &&
        !error && (
          <>
            <Button
              component={RouterLink}
              to={`/courses/${course._id}`}
              variant="outlined"
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="submit" form="course-form" variant="contained" loading={saving}>
              Save changes
            </Button>
          </>
        )
      }
    >
      {loading ? (
        <LoadingState variant="details" rows={6} />
      ) : error?.status === 400 || error?.status === 404 ? (
        <Card>
          <EmptyState
            title="Course not found"
            description="The course may have been removed or the link is invalid."
            action={
              <Button component={RouterLink} to="/courses">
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
          <CourseForm
            key={course._id}
            course={course}
            onSavingChange={setSaving}
            onSaved={(saved) => navigate(`/courses/${saved._id}`)}
          />
        )
      )}
    </PageLayout>
  );
}
