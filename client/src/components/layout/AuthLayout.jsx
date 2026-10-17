import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import { ThemeProvider } from '@mui/material/styles';
import { motion } from 'motion/react';
import { Link as RouterLink } from 'react-router-dom';
import { ease, wordIn } from '../../motion';
import { authTheme } from '../../theme/authTheme';
import { displayFamily, layout, liquid, liquidInset } from '../../theme/tokens';
import BrandMark from '../common/BrandMark';
import AuthScene from './AuthScene';

const cardIn = {
  ...wordIn,
  visible: { ...wordIn.visible, transition: { ...wordIn.visible.transition, delay: 0.15 } },
};

// Short laptop screens: tighten so the card fits without scrolling
export const SHORT = '@media (max-height: 760px)';

/**
 * Login / forgot password / reset password (AGENTS.md §7.2): floating timetable blocks
 * (AuthScene), a top bar with an optional Back pill (`backTo`) and the logo (`mark` → BrandMark
 * props, so it reacts to typing), and one liquid-glass card in the middle: an optional `icon` bead,
 * the form (`children`) and `below` (demo accounts). `exiting` fades and scales the page out
 * after a successful login.
 */
export default function AuthLayout({ children, below, mark, icon: Icon, backTo, exiting = false }) {
  return (
    <Box
      sx={{
        position: 'relative',
        minHeight: layout.screenHeight,
        overflow: 'hidden',
        bgcolor: '#FBF5EC',
      }}
    >
      <AuthScene />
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
        {backTo && (
          <ButtonBase
            component={RouterLink}
            to={backTo}
            aria-label="Back to the Advisa home page"
            sx={{
              ...liquid.tile,
              height: 36,
              pl: 1.25,
              pr: 1.75,
              mr: 0.75,
              gap: 0.5,
              borderRadius: 999,
              fontSize: 13,
              fontWeight: 500,
              color: 'text.primary',
              // A clear glass pill, warm shadow to match the scene
              background:
                'linear-gradient(180deg, rgba(255,255,255,.85), rgba(255,255,255,.45) 60%, rgba(255,255,255,.62))',
              border: '1px solid rgba(255,255,255,.8)',
              boxShadow:
                'inset 0 1px 0 #FFFFFF, inset 0 -6px 12px -8px rgba(120,70,40,.14), 0 4px 14px rgba(120,70,40,.12)',
              transition: 'background .2s, transform .2s',
              '&::after': liquid.rim(0.9),
              '&:hover': { background: '#FFFFFF' },
              '&:active': { transform: 'scale(.96)' },
            }}
          >
            <ArrowBackRounded sx={{ fontSize: 17 }} />
            Back
          </ButtonBase>
        )}
        <BrandMark size={30} showName={false} animated {...mark} />
        <Box
          component="span"
          sx={{
            fontFamily: displayFamily,
            fontSize: 17,
            fontWeight: 600,
            letterSpacing: '-0.04em',
          }}
        >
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
              // Liquid glass, warm at the top like light catching it: a specular sheen in the
              // top-left, light pooling along the bottom and a rim of light (`::after`). Clear
              // enough for the blocks behind to tint it, white enough to keep the form readable.
              background: [
                'radial-gradient(120% 70% at 0% 0%, rgba(255,255,255,.7), rgba(255,255,255,0) 50%)',
                'linear-gradient(180deg, rgba(255,233,214,.8) 0%, rgba(255,255,255,.8) 32%, rgba(255,255,255,.76) 100%)',
              ].join(', '),
              backdropFilter: 'blur(26px) saturate(180%) brightness(1.04)',
              WebkitBackdropFilter: 'blur(26px) saturate(180%) brightness(1.04)',
              border: '1px solid rgba(255,255,255,.5)',
              boxShadow: `${liquidInset}, 0 2px 6px rgba(120,70,40,.05), 0 30px 80px rgba(120,70,40,.16)`,
              '&::after': liquid.rim(1),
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
                  color: '#111111',
                  // A glass bead
                  ...liquid.tile,
                  background:
                    'linear-gradient(160deg, #FFFFFF, rgba(255,255,255,.7) 60%, rgba(255,255,255,.9))',
                  border: '1px solid rgba(255,255,255,.9)',
                  boxShadow:
                    'inset 0 1px 0 #FFFFFF, inset 0 -8px 14px -10px rgba(120,70,40,.18), 0 8px 20px rgba(120,70,40,.14), 0 0 0 1px rgba(17,17,17,.04)',
                  '&::after': liquid.rim(1),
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
