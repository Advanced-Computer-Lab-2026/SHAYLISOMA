import Box from '@mui/material/Box';
import { ThemeProvider } from '@mui/material/styles';
import { motion } from 'motion/react';
import { ease, wordIn } from '../../motion';
import { authTheme } from '../../theme/authTheme';
import { displayFamily, layout } from '../../theme/tokens';
import BrandMark from '../common/BrandMark';

// The light scene behind the auth pages: client/public/auth-scene.jpg (16:9) when it exists, over a
// warm cream / pale gold sky with soft cloud light that shows until then.
const BACKGROUND = '/auth-scene.jpg';
const SKY = [
  'radial-gradient(60% 40% at 50% 112%, rgba(255,255,255,.95), rgba(255,255,255,0) 70%)',
  'radial-gradient(45% 30% at 12% 92%, rgba(255,255,255,.9), rgba(255,255,255,0) 70%)',
  'radial-gradient(45% 30% at 90% 88%, rgba(255,255,255,.85), rgba(255,255,255,0) 70%)',
  'radial-gradient(70% 50% at 50% -10%, rgba(255,214,150,.55), rgba(255,214,150,0) 70%)',
  'linear-gradient(180deg, #F6E3CF 0%, #FBEFE3 45%, #FFF8F1 100%)',
].join(', ');

const cardIn = {
  ...wordIn,
  visible: { ...wordIn.visible, transition: { ...wordIn.visible.transition, delay: 0.15 } },
};

// Short laptop screens: tighten so the card fits without scrolling
export const SHORT = '@media (max-height: 760px)';

/**
 * Login / forgot password / reset password (AGENTS.md §7.2): a light scene with the logo in the
 * top-left corner (`mark` → BrandMark props, so it reacts to typing) and one frosted card in the
 * middle: an optional `icon` tile, the form (`children`) and `below` (demo accounts).
 * `exiting` fades and scales the page out after a successful login.
 */
export default function AuthLayout({ children, below, mark, icon: Icon, exiting = false }) {
  return (
    <Box
      sx={{
        position: 'relative',
        minHeight: layout.screenHeight,
        overflow: 'hidden',
        background: `url(${BACKGROUND}) center / cover no-repeat, ${SKY}`,
        bgcolor: '#FBEFE3',
      }}
    >
      {/* Faint arcs centred behind the card */}
      <Box aria-hidden sx={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
        {[760, 1080, 1400].map((size) => (
          <Box
            key={size}
            sx={{
              position: 'absolute',
              left: '50%',
              top: '58%',
              width: size,
              height: size,
              translate: '-50% -50%',
              borderRadius: '50%',
              border: '1px solid rgba(255,255,255,.7)',
              maskImage: 'linear-gradient(180deg, #000 0%, #000 45%, transparent 60%)',
              WebkitMaskImage: 'linear-gradient(180deg, #000 0%, #000 45%, transparent 60%)',
            }}
          />
        ))}
      </Box>

      <Box
        sx={{
          position: 'absolute',
          top: { xs: 18, sm: 26 },
          left: { xs: 18, sm: 32 },
          zIndex: 2,
          display: 'flex',
          alignItems: 'center',
          gap: 1.25,
        }}
      >
        <BrandMark size={30} showName={false} animated {...mark} />
        <Box component="span" sx={{ fontFamily: displayFamily, fontSize: 17, fontWeight: 600, letterSpacing: '-0.04em' }}>
          Advisa
        </Box>
      </Box>

      <Box
        component={motion.div}
        animate={exiting ? { opacity: 0, scale: 1.04 } : { opacity: 1, scale: 1 }}
        transition={{ opacity: { duration: 0.6 }, scale: { duration: 0.7, ease: ease.move } }}
        sx={{
          position: 'relative',
          zIndex: 1,
          minHeight: layout.screenHeight,
          display: 'grid',
          placeItems: 'center',
          p: { xs: '76px 16px 24px', sm: '88px 24px 40px' },
          boxSizing: 'border-box',
          [SHORT]: { pt: '72px', pb: 2 },
        }}
      >
        <ThemeProvider theme={authTheme}>
          <Box
            component={motion.main}
            variants={cardIn}
            initial="hidden"
            animate="visible"
            sx={{
              position: 'relative',
              width: '100%',
              maxWidth: 420,
              boxSizing: 'border-box',
              display: 'flex',
              flexDirection: 'column',
              gap: 2.5,
              p: { xs: '28px 22px', sm: '32px 32px 28px' },
              [SHORT]: { p: { xs: '24px 20px', sm: '26px 30px 24px' }, gap: 2 },
              borderRadius: '28px',
              // Frosted glass, warm at the top like light catching it
              background:
                'linear-gradient(180deg, rgba(255,233,214,.88) 0%, rgba(255,255,255,.86) 32%, rgba(255,255,255,.8) 100%)',
              backdropFilter: 'blur(24px) saturate(160%)',
              WebkitBackdropFilter: 'blur(24px) saturate(160%)',
              border: '1px solid rgba(255,255,255,.95)',
              boxShadow:
                'inset 0 1px 0 #FFFFFF, inset 0 -1px 0 rgba(255,255,255,.6), 0 2px 6px rgba(120,70,40,.05), 0 30px 80px rgba(120,70,40,.16)',
            }}
          >
            {Icon && (
              <Box
                aria-hidden
                sx={{
                  alignSelf: 'center',
                  width: 52,
                  height: 52,
                  borderRadius: '16px',
                  display: 'grid',
                  placeItems: 'center',
                  bgcolor: '#FFFFFF',
                  color: '#111111',
                  boxShadow: '0 1px 0 #FFFFFF inset, 0 8px 20px rgba(120,70,40,.14), 0 0 0 1px rgba(17,17,17,.04)',
                }}
              >
                <Icon sx={{ fontSize: 22 }} />
              </Box>
            )}
            {children}
            {below}
          </Box>
        </ThemeProvider>
      </Box>
    </Box>
  );
}
