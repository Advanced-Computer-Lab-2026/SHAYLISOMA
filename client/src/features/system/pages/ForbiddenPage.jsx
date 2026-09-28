import LockOutlined from '@mui/icons-material/LockOutlined';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import { Link as RouterLink } from 'react-router-dom';
import EmptyState from '../../../components/common/EmptyState';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';

export default function ForbiddenPage() {
  useDocumentTitle('No access');
  return (
    <Card sx={{ mt: 4 }}>
      <EmptyState
        icon={LockOutlined}
        title="You don't have access to this page"
        description="This page is only available to other roles. If you think this is a mistake, contact the administrator."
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
