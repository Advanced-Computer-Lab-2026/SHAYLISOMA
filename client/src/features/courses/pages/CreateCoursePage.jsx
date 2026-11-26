import { useNavigate } from 'react-router-dom';
import PageLayout from '../../../components/layout/PageLayout';
import CourseForm from '../components/CourseForm';

// REQ-18
export default function CreateCoursePage() {
  const navigate = useNavigate();
  return (
    <PageLayout
      title="Create course"
      subtitle="Add core, elective, and humanities courses to the catalogue."
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Course catalogue', to: '/courses' },
        { label: 'Create course' },
      ]}
    >
      <CourseForm onCreated={(course) => navigate(`/courses/${course._id}`)} />
    </PageLayout>
  );
}
