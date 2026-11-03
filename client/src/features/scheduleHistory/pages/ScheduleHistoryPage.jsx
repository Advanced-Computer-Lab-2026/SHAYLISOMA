import PageLayout from '../../../components/layout/PageLayout';
import ScheduleActivityHistory from '../components/ScheduleActivityHistory';

// REQ-123–126
export default function ScheduleHistoryPage() {
  return (
    <PageLayout
      title="Schedule activity history"
      subtitle="Processing and reopening events for advising students."
      breadcrumbs={[{ label: 'Home', to: '/' }, { label: 'Schedule history' }]}
    >
      <ScheduleActivityHistory />
    </PageLayout>
  );
}
