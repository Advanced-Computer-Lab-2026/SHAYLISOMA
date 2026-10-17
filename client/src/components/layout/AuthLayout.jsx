import Box from '@mui/material/Box';
import { motion } from 'motion/react';
import { ease, wordIn } from '../../motion';
import { glass, layout, radius } from '../../theme/tokens';
import BrandMark from '../common/BrandMark';
import GlassBackdrop from './GlassBackdrop';

const cardIn = {
  ...wordIn,
  visible: { ...wordIn.visible, transition: { ...wordIn.visible.transition, delay: 0.5 } },
};

// Short laptop screens: tighten the big login so it fits without scrolling
export const SHORT = '@media (max-height: 820px)';

// The login card's glass (handoff "Advisa Glass v5"): brighter and more saturated than glass.card
const loginGlass = {
  background:
    'linear-gradient(140deg, rgba(255,255,255,.50), rgba(255,255,255,.12) 55%, rgba(255,255,255,.28))',
  backdropFilter: 'blur(22px) saturate(240%) brightness(1.06)',
  WebkitBackdropFilter: 'blur(22px) saturate(240%) brightness(1.06)',
  border: '1px solid rgba(255,255,255,.85)',
  boxShadow:
    'inset 0 1.5px 1px rgba(255,255,255,1), inset 0 -1px 1px rgba(255,255,255,.55), inset 0 0 24px rgba(255,255,255,.28), inset 1px 0 1px rgba(255,255,255,.3), 0 30px 60px rgba(30,40,80,.14)',
};

/**
 * Login / forgot password / reset password (AGENTS.md §7.2).
 * Left column: the logo (`mark` → BrandMark props), an optional `headline`, the glass card with
 * the form, and `below` (demo accounts). `aside`: a right column on wide screens (login only).
 * `wide`: the login's large layout (560px form column, 32px card radius, 52px padding).
 * `exiting` fades and scales the page out after a successful login.
 */
export default function AuthLayout({
  children,
  headline,
  below,
  aside,
  mark,
  showMark = true,
  exiting = false,
  wide = false,
}) {
  return (
    <Box sx={{ position: 'relative', minHeight: layout.screenHeight, overflow: 'hidden' }}>
      <GlassBackdrop variant="login" />
      <Box
        component={motion.div}
        animate={exiting ? { opacity: 0, scale: 1.06 } : { opacity: 1, scale: 1 }}
        transition={{ opacity: { duration: 0.6 }, scale: { duration: 0.7, ease: ease.move } }}
        sx={{
          position: 'relative',
          zIndex: 1,
          minHeight: layout.screenHeight,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: wide ? 8 : 6,
          flexWrap: 'wrap',
          px: { xs: 2, sm: wide ? 6 : 3 },
          py: { xs: 3, md: wide ? 5 : 4 },
          boxSizing: 'border-box',
          [SHORT]: { py: 2.5 },
        }}
      >
        <Box
          component="main"
          sx={{
            position: 'relative',
            flex: wide ? '0 1 560px' : '0 1 360px',
            minWidth: { xs: 0, sm: wide ? 320 : 300 },
            width: '100%',
            display: 'flex',
            flexDirection: 'column',
            gap: wide ? 4 : 2.75,
            [SHORT]: { gap: 2.25 },
          }}
        >
          {(showMark || headline) && (
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.75 }}>
              {showMark && <BrandMark size={wide ? 52 : 40} showName={false} animated {...mark} />}
              {headline}
            </Box>
          )}
          <Box
            component={motion.div}
            variants={cardIn}
            initial="hidden"
            animate="visible"
            sx={{
              ...(wide ? loginGlass : glass.card),
              position: 'relative',
              overflow: 'hidden',
              borderRadius: wide ? '32px' : `${radius.card}px`,
              p: wide ? { xs: 3.5, sm: 6.5 } : { xs: 2.75, sm: 3.5 },
              [SHORT]: { p: wide ? { xs: 3, sm: 4.5 } : 3 },
            }}
          >
            {children}
          </Box>
          {below}
        </Box>
        {aside && (
          <Box
            component="aside"
            aria-hidden
            sx={{
              position: 'relative',
              flex: wide ? '1 1 640px' : '1 1 400px',
              maxWidth: wide ? 880 : 500,
              minWidth: 0,
              display: { xs: 'none', md: 'block' },
            }}
          >
            {aside}
          </Box>
        )}
      </Box>
    </Box>
  );
}
