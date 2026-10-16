import ArrowForwardRounded from '@mui/icons-material/ArrowForwardRounded';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { keyframes } from '@emotion/react';
import { Link as RouterLink } from 'react-router-dom';
import {
  displayFamily,
  dotGrid,
  gradient,
  liveTextGradient,
  palette,
  shadows,
} from '../../../theme/tokens';
import { enter, loop, pulse } from '../welcomeMotion';
import ProductFrame from './ProductFrame';

// The beam breathes slowly; reduced-motion users get it still
const breathe = keyframes`
  0%, 100% { opacity: .8; transform: translateX(-50%) scaleX(1); }
  50% { opacity: 1; transform: translateX(-50%) scaleX(1.1); }
`;

/**
 * Huly-style hero on a light canvas: status pill, a big left-aligned display headline, lead,
 * a white pill call to action with an ember halo, and the iris→ember aurora beam landing on a
 * framed preview of the app.
 */
export default function WelcomeHero({ status, onJump }) {
  return (
    <Box
      component="section"
      sx={{ position: 'relative', overflow: 'hidden', pb: { xs: 6, md: 10 } }}
    >
      {/* texture + aurora (decorative) */}
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          inset: 0,
          ...dotGrid,
          maskImage: 'radial-gradient(55% 60% at 65% 30%, #000 0%, transparent 75%)',
          WebkitMaskImage: 'radial-gradient(55% 60% at 65% 30%, #000 0%, transparent 75%)',
        }}
      />
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          left: { xs: '78%', md: '66%' },
          top: -60,
          width: { xs: 80, md: 150 },
          height: { xs: 520, md: 640 },
          background: gradient.aurora,
          borderRadius: '50%',
          filter: 'blur(30px)',
          ...loop(`${breathe} 9s ease-in-out infinite`),
        }}
      />
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          left: { xs: '78%', md: '66%' },
          top: -60,
          width: 3,
          height: { xs: 500, md: 610 },
          transform: 'translateX(-50%)',
          background:
            'linear-gradient(180deg, rgba(86,131,218,0), #5683DA 40%, #FF8964 80%, #FFFFFF)',
        }}
      />
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          left: { xs: '78%', md: '66%' },
          top: { xs: 470, md: 570 },
          width: { xs: 380, md: 760 },
          height: { xs: 160, md: 260 },
          transform: 'translate(-50%, -50%)',
          background: gradient.sunburst,
          filter: 'blur(12px)',
        }}
      />

      <Box
        sx={{
          position: 'relative',
          maxWidth: 1200,
          mx: 'auto',
          px: { xs: 2.5, md: 4 },
          pt: { xs: 7, md: 12 },
        }}
      >
        {status && (
          <Box
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 1,
              height: 30,
              px: '14px',
              mb: 3,
              borderRadius: 999,
              bgcolor: '#FFFFFF',
              border: `1px solid ${palette.ink[200]}`,
              fontSize: 13,
              color: 'text.secondary',
              ...enter('rise', 100),
            }}
          >
            <Box
              sx={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                bgcolor: status.open ? 'success.main' : 'ember.500',
                ...loop(`${pulse} 2.4s ease-out infinite`),
              }}
            />
            {status.label}
          </Box>
        )}
        <Typography
          component="h1"
          sx={{
            fontFamily: displayFamily,
            fontWeight: 600,
            fontSize: { xs: 46, sm: 64, md: 84 },
            lineHeight: 0.95,
            letterSpacing: { xs: '-0.04em', md: '-0.055em' },
            maxWidth: 760,
            m: 0,
            ...enter('word', 150),
          }}
        >
          Your semester,
          <Box
            component="span"
            sx={{
              display: 'block',
              background: liveTextGradient,
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
              color: 'transparent',
              pb: '0.06em', // keeps the descenders inside the gradient clip
            }}
          >
            in one place.
          </Box>
        </Typography>
        <Typography
          sx={{
            mt: 3,
            maxWidth: 520,
            fontSize: { xs: 16, md: 18 },
            lineHeight: 1.5,
            letterSpacing: '-0.02em',
            color: 'text.secondary',
            ...enter('rise', 350),
          }}
        >
          Advisa is where GUC students see their schedule, work with their advisor, swap tutorials
          and follow every step until the semester is confirmed.
        </Typography>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, mt: 4, ...enter('rise', 450) }}>
          <Box
            component={RouterLink}
            to="/login"
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 1,
              height: 48,
              px: 3,
              borderRadius: 999,
              bgcolor: '#FFFFFF',
              color: 'text.primary',
              border: `1px solid ${palette.ember[300]}`,
              boxShadow: shadows.ember,
              fontSize: 13,
              fontWeight: 600,
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
              textDecoration: 'none',
              transition: 'transform .2s, box-shadow .2s',
              '&:hover': {
                transform: 'translateY(-2px)',
                boxShadow: '0 0 34px rgba(255,137,100,.6)',
                textDecoration: 'none',
              },
            }}
          >
            Log in with GUC email <ArrowForwardRounded sx={{ fontSize: 18 }} />
          </Box>
          <Box
            component="button"
            type="button"
            onClick={() => onJump('how')}
            sx={{
              height: 48,
              px: 3,
              borderRadius: 999,
              border: `1px solid ${palette.ink[300]}`,
              bgcolor: 'transparent',
              color: 'text.primary',
              font: 'inherit',
              fontSize: 14,
              fontWeight: 500,
              cursor: 'pointer',
              transition: 'background-color .2s, border-color .2s',
              '&:hover': { bgcolor: '#FFFFFF', borderColor: palette.ink[400] },
            }}
          >
            See how it works
          </Box>
        </Box>
      </Box>

      <Box
        sx={{
          position: 'relative',
          maxWidth: 1200,
          mx: 'auto',
          px: { xs: 2, md: 4 },
          mt: { xs: 6, md: 9 },
        }}
      >
        <ProductFrame />
      </Box>
    </Box>
  );
}
