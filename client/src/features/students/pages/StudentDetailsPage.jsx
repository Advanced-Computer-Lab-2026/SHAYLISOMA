import Typography from '@mui/material/Typography';
import { useParams } from 'react-router-dom';
import PageLayout from '../../../components/layout/PageLayout';

export default function StudentDetailsPage() {
  const { id } = useParams();

  return (
    <PageLayout
      title="Student details"
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: 'Students', to: '/students' },
        { label: 'Student details' },
      ]}
    >
      <Typography color="text.secondary">
        Student details will be available in the next implementation step. Student ID: {id}
      </Typography>
    </PageLayout>
  );
}
