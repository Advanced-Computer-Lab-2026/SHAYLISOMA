import Button from '@mui/material/Button';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import { useLocation, useNavigate, useNavigationType, useParams } from 'react-router-dom';
import PageLayout from '../../../components/layout/PageLayout';
import StaffSlotChangeReview from '../components/StaffSlotChangeReview';
import StudentSlotChangeReview from '../components/StudentSlotChangeReview';

// REQ-41, REQ-46: direct links fall back to the role's queue. An in-app arrival
// can return to its actual origin, including Home or Notifications.
export default function SlotChangeRequestDetailsPage({ staff = false }) {
  const { id } = useParams();
  const { search } = useLocation();
  const navigate = useNavigate();
  const hasInAppOrigin = useNavigationType() === 'PUSH';
  const fromDelegated = staff && new URLSearchParams(search).get('from') === 'delegated';
  const listPath = fromDelegated
    ? '/delegated-work'
    : `${staff ? '/advising-slot-change-requests' : '/slot-change-requests'}${search}`;

  return (
    <PageLayout
      title="Slot-change request"
      breadcrumbs={[
        { label: 'Home', to: '/' },
        { label: fromDelegated ? 'Delegated work' : 'Slot-change requests', to: listPath },
        { label: 'Request details' },
      ]}
      backTo={hasInAppOrigin ? false : listPath}
      actions={
        hasInAppOrigin && (
          <Button variant="outlined" startIcon={<ArrowBackRounded />} onClick={() => navigate(-1)}>
            Back
          </Button>
        )
      }
    >
      {staff ? (
        <StaffSlotChangeReview
          key={id}
          requestId={id}
          onChanged={fromDelegated ? () => navigate('/delegated-work') : undefined}
        />
      ) : (
        <StudentSlotChangeReview key={id} requestId={id} />
      )}
    </PageLayout>
  );
}
