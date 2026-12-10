import { Component, Suspense } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import { Link, useLocation } from 'react-router-dom';
import LoadingState from '../../../components/common/LoadingState';
import PageLayout from '../../../components/layout/PageLayout';

class PlanRenderBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const { delegated } = this.props;
    const label = delegated ? 'Delegated Work' : 'Graduation plans';
    const destination = delegated ? '/delegated-work' : '/graduation-plans';
    return (
      <PageLayout
        title="Graduation plan unavailable"
        showSearch={false}
        breadcrumbs={[{ label, to: destination }, { label: 'Plan' }]}
      >
        <Alert severity="error">
          The editor could not open. Reload the page to try again or return to {label}.
        </Alert>
        <Button onClick={() => window.location.reload()}>Reload editor</Button>
        <Button component={Link} to={destination}>
          Back to {label}
        </Button>
      </PageLayout>
    );
  }
}

export default function GraduationPlanBoundary({ children }) {
  const { key, search } = useLocation();
  const delegated = new URLSearchParams(search).get('from') === 'delegated';
  return (
    <PlanRenderBoundary key={key} delegated={delegated}>
      <Suspense
        fallback={
          <PageLayout title="Graduation plan" showSearch={false}>
            <LoadingState variant="details" />
          </PageLayout>
        }
      >
        {children}
      </Suspense>
    </PlanRenderBoundary>
  );
}
