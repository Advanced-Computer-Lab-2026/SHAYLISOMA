import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router-dom';
import { palette } from '../../../theme/tokens';

/** Ink call-to-action band and the meta line. */
export default function WelcomeFooter() {
  return (
    <Box component="footer" sx={{ maxWidth: 1120, mx: 'auto', px: 2, pt: 5, pb: 6 }}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 2,
          flexWrap: 'wrap',
          p: { xs: '24px', sm: '28px 32px' },
          borderRadius: '28px',
          bgcolor: palette.ink[900],
          color: '#fff',
        }}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          <Typography sx={{ fontSize: 24, fontWeight: 600, letterSpacing: '-0.03em' }}>
            Ready to plan your semester?
          </Typography>
          <Typography sx={{ fontSize: 13, color: palette.ink[400] }}>
            Log in with the GUC email the university gave you.
          </Typography>
        </Box>
        <Box
          component={RouterLink}
          to="/login"
          sx={{
            height: 44,
            px: '22px',
            display: 'inline-flex',
            alignItems: 'center',
            borderRadius: 999,
            bgcolor: '#fff',
            color: palette.ink[900],
            fontSize: 14,
            fontWeight: 500,
            textDecoration: 'none',
            transition: 'transform .2s',
            '&:hover': { transform: 'translateY(-2px)', color: palette.ink[900] },
          }}
        >
          Log in
        </Box>
      </Box>
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          gap: 1.5,
          flexWrap: 'wrap',
          pt: '18px',
          px: 1,
          fontSize: 12,
          color: palette.ink[500],
        }}
      >
        <span>Advisa · German University in Cairo</span>
        <span>Built by SHAYLISOMA · ACL Winter 2026</span>
      </Box>
    </Box>
  );
}
