import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { keyframes } from '@emotion/react';
import { motion, useReducedMotion } from 'motion/react';
import { APP_NAME } from '../../constants/app';
import { spring } from '../../motion';
import { liveGradient, palette } from '../../theme/tokens';
import BrandMark from '../common/BrandMark';

// Slow ribbon drift (§7.5: the login background is one of the few allowed infinite animations)
const driftA = keyframes`
  0%, 100% { transform: rotate(-17deg) translate3d(0, 0, 0); }
  50%      { transform: rotate(-15deg) translate3d(40px, -24px, 0); }
`;
const driftB = keyframes`
  0%, 100% { transform: rotate(-24deg) translate3d(0, 0, 0); }
  50%      { transform: rotate(-26deg) translate3d(-50px, 18px, 0); }
`;
const driftC = keyframes`
  0%, 100% { transform: rotate(-31deg) translate3d(0, 0, 0); }
  50%      { transform: rotate(-29deg) translate3d(30px, 30px, 0); }
`;

const RIBBONS = [
  {
    left: '-18%',
    top: '52%',
    width: '105%',
    height: 190,
    animation: driftA,
    duration: 26,
    opacity: 0.92,
    background: 'linear-gradient(90deg, #5B4BF5 0%, #4C7DF7 40%, #9DB8FF 68%, #6E5CF8 100%)',
  },
  {
    left: '26%',
    top: '68%',
    width: '98%',
    height: 150,
    animation: driftB,
    duration: 32,
    opacity: 0.85,
    background: 'linear-gradient(90deg, #3B6CF2 0%, #7C9CFF 45%, #5846EE 100%)',
  },
  {
    left: '48%',
    top: '6%',
    width: '78%',
    height: 130,
    animation: driftC,
    duration: 29,
    opacity: 0.7,
    background: 'linear-gradient(90deg, #8FA9FF 0%, #5C4FF2 55%, #3E73F5 100%)',
  },
];

const glass = {
  bgcolor: 'rgba(255,255,255,0.76)',
  border: '1px solid rgba(255,255,255,0.92)',
  backdropFilter: 'blur(26px) saturate(160%)',
  boxShadow: '0 40px 90px -30px rgba(30,27,75,0.45), inset 0 1px 0 rgba(255,255,255,0.9)',
};

function Background() {
  return (
    <Box
      aria-hidden
      sx={{
        position: 'fixed',
        inset: 0,
        zIndex: 0,
        overflow: 'hidden',
        background: 'linear-gradient(160deg, #EEF0FB 0%, #E6E9F8 45%, #F3F1FB 100%)',
      }}
    >
      {RIBBONS.map((ribbon) => (
        <Box
          key={ribbon.top}
          sx={{
            position: 'absolute',
            left: ribbon.left,
            top: ribbon.top,
            width: ribbon.width,
            height: ribbon.height,
            borderRadius: 999,
            opacity: ribbon.opacity,
            background: ribbon.background,
            boxShadow:
              'inset 0 26px 46px rgba(255,255,255,0.45), inset 0 -34px 54px rgba(22,18,90,0.38)',
            animation: `${ribbon.animation} ${ribbon.duration}s ease-in-out infinite`,
            willChange: 'transform',
            '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
          }}
        />
      ))}
      <Box
        sx={{
          position: 'absolute',
          left: '-12%',
          top: '-18%',
          width: 760,
          height: 760,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(124,92,255,0.26) 0%, rgba(124,92,255,0) 65%)',
        }}
      />
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          backgroundImage:
            'radial-gradient(circle at 0 0, rgba(17,17,24,0.22) 1.2px, transparent 1.8px), linear-gradient(rgba(17,17,24,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(17,17,24,0.05) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
          maskImage: 'radial-gradient(ellipse at 50% 42%, #000 22%, transparent 72%)',
          WebkitMaskImage: 'radial-gradient(ellipse at 50% 42%, #000 22%, transparent 72%)',
        }}
      />
    </Box>
  );
}

/** Decorative preview cards floating beside the form (wide screens only). */
function FloatingCard({ children, delay, floatDelay, sx }) {
  const reduceMotion = useReducedMotion();
  return (
    <Box
      aria-hidden
      component={motion.div}
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...spring.gentle, delay }}
      sx={{ position: 'fixed', zIndex: 1, display: { xs: 'none', lg: 'block' }, ...sx }}
    >
      <Box
        component={motion.div}
        animate={reduceMotion ? undefined : { y: [0, -8, 0] }}
        transition={{ duration: 6.5, repeat: Infinity, ease: 'easeInOut', delay: floatDelay }}
        sx={{
          width: 272,
          p: 2.25,
          borderRadius: '20px',
          boxSizing: 'border-box',
          ...glass,
          boxShadow: '0 24px 48px -20px rgba(30,27,75,0.35)',
        }}
      >
        {children}
      </Box>
    </Box>
  );
}

/**
 * Login / forgot password / reset password (AGENTS.md §7.2): animated ribbon background,
 * a frosted card in the middle holding the page's form.
 */
export default function AuthLayout({ children }) {
  return (
    <Box sx={{ position: 'relative', minHeight: '100vh' }}>
      <Background />

      <Box
        component="header"
        sx={{
          position: 'absolute',
          zIndex: 3,
          top: 32,
          left: 40,
          right: 40,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <BrandMark size={38} animated />
        <Typography
          variant="overline"
          sx={{ display: { xs: 'none', md: 'block' }, color: 'grey.700' }}
        >
          Advising · Schedules · Requests
        </Typography>
      </Box>

      <FloatingCard
        delay={0.55}
        floatDelay={0}
        sx={{ left: 'max(40px, calc(50% - 600px))', bottom: '14%' }}
      >
        <Box
          component="span"
          sx={{
            display: 'inline-block',
            px: 1.25,
            py: 0.5,
            borderRadius: 999,
            bgcolor: 'next.main',
            color: 'next.contrastText',
            fontFamily: (t) => t.typography.mono.fontFamily,
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: '0.06em',
          }}
        >
          UP NEXT · IN 25 MIN
        </Box>
        <Typography
          variant="mono"
          component="p"
          sx={{ fontSize: 22, fontWeight: 600, letterSpacing: '-0.02em', mt: 1.25 }}
        >
          DMET 704
        </Typography>
        <Typography
          variant="mono"
          component="p"
          sx={{ fontSize: 12, color: 'text.secondary', mt: 0.25 }}
        >
          TUTORIAL · 13:45 · C3.201
        </Typography>
      </FloatingCard>

      <FloatingCard
        delay={0.7}
        floatDelay={1.4}
        sx={{ right: 'max(40px, calc(50% - 600px))', top: '20%' }}
      >
        <Typography variant="overline" component="p" sx={{ color: 'text.secondary' }}>
          Schedule status
        </Typography>
        <Box
          sx={{
            position: 'relative',
            height: 18,
            my: 1.5,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Box
            sx={{ position: 'absolute', left: 8, right: 8, top: 8, height: 2, bgcolor: 'grey.200' }}
          />
          <Box
            sx={{
              position: 'absolute',
              left: 8,
              width: '50%',
              top: 8,
              height: 2,
              background: `linear-gradient(90deg, ${palette.ink[900]}, ${palette.accent[500]})`,
            }}
          />
          <Box
            sx={{
              position: 'relative',
              width: 16,
              height: 16,
              borderRadius: '50%',
              bgcolor: 'primary.main',
            }}
          />
          <Box
            sx={{
              position: 'relative',
              width: 16,
              height: 16,
              borderRadius: '50%',
              background: liveGradient,
              boxShadow: '0 0 0 5px rgba(124,92,255,0.18)',
            }}
          />
          <Box
            sx={{
              position: 'relative',
              width: 16,
              height: 16,
              borderRadius: '50%',
              bgcolor: '#fff',
              border: `2px solid ${palette.ink[300]}`,
              boxSizing: 'border-box',
            }}
          />
        </Box>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          Ready for Student Review
        </Typography>
      </FloatingCard>

      <Box
        sx={{
          position: 'relative',
          zIndex: 2,
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          px: 2,
          py: { xs: 14, md: 12 },
          boxSizing: 'border-box',
        }}
      >
        <Box
          component={motion.main}
          initial={{ opacity: 0, y: 18, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ ...spring.gentle, delay: 0.1 }}
          sx={{
            width: '100%',
            maxWidth: 448,
            p: { xs: 3.5, sm: 5 },
            boxSizing: 'border-box',
            borderRadius: '28px',
            ...glass,
          }}
        >
          <BrandMark size={60} showName={false} animated sx={{ mb: 3 }} />
          {children}
        </Box>
      </Box>

      <Typography
        variant="overline"
        component="footer"
        sx={{
          position: 'absolute',
          zIndex: 3,
          bottom: 20,
          left: 0,
          right: 0,
          textAlign: 'center',
          color: 'grey.600',
          display: { xs: 'none', md: 'block' },
        }}
      >
        © 2026 {APP_NAME} · ACL Winter 2026
      </Typography>
    </Box>
  );
}
