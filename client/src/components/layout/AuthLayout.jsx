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

/**
 * Login / forgot password / reset password (AGENTS.md §7.2).
 * Left column: the logo (`mark` → BrandMark props), an optional `headline`, the glass card with
 * the form, and `below` (demo accounts). `aside`: a right column on wide screens (login only).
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
          gap: 6,
          flexWrap: 'wrap',
          px: { xs: 2, sm: 3 },
          py: { xs: 3, md: 4 },
          boxSizing: 'border-box',
          // Laptops at 100% zoom show ~640px of page: tighten so nothing scrolls
          '@media (max-height: 700px)': { py: 2 },
        }}
      >
        <Box
          component="main"
          sx={{
            position: 'relative',
            flex: '0 1 360px',
            minWidth: { xs: 0, sm: 300 },
            width: '100%',
            display: 'flex',
            flexDirection: 'column',
            gap: 2.75,
            '@media (max-height: 700px)': { gap: 2 },
          }}
        >
          {(showMark || headline) && (
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.75 }}>
              {showMark && <BrandMark size={40} showName={false} animated {...mark} />}
              {headline}
            </Box>
          )}
          <Box
            component={motion.div}
            variants={cardIn}
            initial="hidden"
            animate="visible"
            sx={{
              ...glass.card,
              boxShadow:
                'inset 0 1.5px 1px rgba(255,255,255,1), inset 0 -1px 1px rgba(255,255,255,.55), inset 0 0 24px rgba(255,255,255,.28), 0 30px 60px rgba(30,40,80,.14)',
              border: '1px solid rgba(255,255,255,.85)',
              borderRadius: `${radius.card}px`,
              p: { xs: 2.75, sm: 3.5 },
              '@media (max-height: 700px)': { py: 3 },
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
              flex: '1 1 400px',
              maxWidth: 500,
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
