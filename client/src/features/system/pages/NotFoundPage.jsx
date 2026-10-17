import SearchOffRounded from '@mui/icons-material/SearchOffRounded';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import { Link as RouterLink } from 'react-router-dom';
import EmptyState from '../../../components/common/EmptyState';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import { FadeIn } from '../../../motion';
import { displayFamily } from '../../../theme/tokens';

// Unknown address: the glass orb, over a faint 404.
export default function NotFoundPage() {
  useDocumentTitle('Page not found');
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
          404
        </Box>
        <EmptyState
          icon={SearchOffRounded}
          title="We can't find that page"
          description="The link may be wrong, or the page may have moved."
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
