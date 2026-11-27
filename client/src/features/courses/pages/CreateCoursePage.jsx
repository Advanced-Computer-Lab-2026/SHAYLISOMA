import { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import Button from '@mui/material/Button';
import PageLayout from '../../../components/layout/PageLayout';
import CourseForm from '../components/CourseForm';

// REQ-18
export default function CreateCoursePage() {
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  return (
    <PageLayout
      title="Create course"
      subtitle="Add core, elective, and humanities courses to the catalogue."
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Course catalogue', to: '/courses' },
        { label: 'Create course' },
      ]}
      actions={
        <>
          <Button component={RouterLink} to="/courses" variant="outlined" disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="course-form" variant="contained" loading={saving}>
            Create course
          </Button>
        </>
      }
    >
      <CourseForm
        onSavingChange={setSaving}
        onCreated={(course) => navigate(`/courses/${course._id}`)}
      />
    </PageLayout>
  );
}
