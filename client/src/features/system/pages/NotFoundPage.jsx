import SearchOffRounded from '@mui/icons-material/SearchOffRounded';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import { Link as RouterLink } from 'react-router-dom';
import EmptyState from '../../../components/common/EmptyState';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';

export default function NotFoundPage() {
  useDocumentTitle('Page not found');
  return (
    <Card sx={{ mt: 4 }}>
      <EmptyState
        icon={SearchOffRounded}
        title="We can't find that page"
        description="The link may be wrong, or the page may have moved."
        action={
          <Button variant="contained" component={RouterLink} to="/">
            Go to home
          </Button>
        }
        sx={{ py: 8 }}
      />
    </Card>
  );
}
