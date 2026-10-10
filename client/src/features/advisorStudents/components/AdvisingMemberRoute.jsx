import PersonOffOutlined from '@mui/icons-material/PersonOffOutlined';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import { useEffect, useState } from 'react';
import { Link as RouterLink, Outlet } from 'react-router-dom';
import EmptyState from '../../../components/common/EmptyState';
import LoadingState from '../../../components/common/LoadingState';
import { isInAdvisingSystem } from '../../../constants/navigation';
import { useAuth } from '../../../hooks/useAuth';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';

/**
 * REQ-11/12: advising pages (student lists, schedules, transcripts, drafts) need advising-system
 * membership. A removed Advisor gets one clear message here instead of the page and its failed
 * requests; their Inbox stays available (REQ-13). Other roles pass straight through.
 * The server checks this too (requireAdvisingMember).
 *
 *   <Route element={<AdvisingMemberRoute />}>…advising pages…</Route>
 */
export default function AdvisingMemberRoute({ children }) {
  const { user, refreshUser } = useAuth();
  const member = isInAdvisingSystem(user);
  // The user in memory is from login: a Coordinator may have added this advisor since, so ask
  // the server once before showing the "not in the advising system" message (REQ-11)
  const [checked, setChecked] = useState(false);
  useEffect(() => {
    if (member || checked) return;
    let active = true;
    refreshUser()
      .catch(() => {})
      .finally(() => active && setChecked(true));
    return () => {
      active = false;
    };
  }, [member, checked, refreshUser]);

  if (member) return children ?? <Outlet />;
  if (!checked) return <LoadingState rows={4} />;
  return <NotInAdvisingSystem />;
}

function NotInAdvisingSystem() {
  useDocumentTitle('Not in the advising system');
  return (
    <Card sx={{ mt: 4 }}>
      <EmptyState
        icon={PersonOffOutlined}
        title="You are not in the advising system"
        description="Ask a coordinator to add you back. You can still read your inbox."
        action={
          <Stack
            direction="row"
            spacing={1}
            useFlexGap
            sx={{ justifyContent: 'center', flexWrap: 'wrap' }}
          >
            <Button variant="contained" component={RouterLink} to="/inbox">
              Open inbox
            </Button>
            <Button variant="outlined" component={RouterLink} to="/">
              Go to home
            </Button>
          </Stack>
        }
        sx={{ py: 8 }}
      />
    </Card>
  );
}
