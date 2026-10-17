import LockOutlined from '@mui/icons-material/LockOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import { Link as RouterLink } from 'react-router-dom';
import EmptyState from '../../../components/common/EmptyState';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import { FadeIn } from '../../../motion';
import { displayFamily } from '../../../theme/tokens';

// A role opened a page it can't use: the glass orb with a lock, over a faint 403.
export default function ForbiddenPage() {
  useDocumentTitle('No access');
  return (
    <FadeIn variant="drop" sx={{ maxWidth: 680, mx: 'auto', mt: { xs: 2, md: 8 } }}>
      <Card sx={{ overflow: 'hidden' }}>
        {/* The status code, etched faintly into the glass behind the orb */}
        <Box
          aria-hidden
          sx={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            justifyContent: 'center',
            pt: { xs: 1, md: 0.5 },
            pointerEvents: 'none',
            fontFamily: displayFamily,
            fontSize: { xs: 132, md: 196 },
            fontWeight: 700,
            letterSpacing: '-0.06em',
            lineHeight: 1,
            color: 'transparent',
            backgroundImage: 'linear-gradient(180deg, rgba(17,17,17,.08), rgba(17,17,17,0) 70%)',
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
            userSelect: 'none',
          }}
        >
          403
        </Box>
        <EmptyState
          icon={LockOutlined}
          title="You don't have access to this page"
          description="This page is only available to other roles. If you think this is a mistake, contact the administrator."
          action={
            <Button variant="contained" component={RouterLink} to="/">
              Go to home
            </Button>
          }
          sx={{ position: 'relative', py: { xs: 6, md: 8 } }}
        />
      </Card>
    </FadeIn>
  );
}
