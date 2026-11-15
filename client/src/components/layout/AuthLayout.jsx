import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import { ThemeProvider } from '@mui/material/styles';
import { motion } from 'motion/react';
import { Link as RouterLink } from 'react-router-dom';
import { ease, wordIn } from '../../motion';
import { authTheme } from '../../theme/authTheme';
import { displayFamily, layout, liquid } from '../../theme/tokens';
import BrandMark from '../common/BrandMark';
import AuthScene from './AuthScene';

const cardIn = {
  ...wordIn,
  visible: { ...wordIn.visible, transition: { ...wordIn.visible.transition, delay: 0.15 } },
};

// Short laptop screens: tighten so the card fits without scrolling
export const SHORT = '@media (max-height: 760px)';

/**
 * Login / forgot password / reset password (docs/approved-designs/Login): a neutral page with a
 * dot grid and one red → gold beam (AuthScene), a top bar with
 * an optional Back pill and the logo (`mark` → BrandMark props, so it reacts to typing), and one
 * flat liquid-glass card in the middle: an optional solid ink `icon` tile, the form (`children`) and `below`
 * (demo accounts). `exiting` fades the page out after a successful login.
 *
 * Back pill: `backTo` (path), `backLabel` (visible text, default "Back"), `backState` (router
 * state, e.g. the typed email) and `backAriaLabel`.
 */
export default function AuthLayout({
  children,
  below,
  mark,
  icon: Icon,
  backTo,
  backLabel = 'Back',
  backState,
  backAriaLabel,
  exiting = false,
}) {
  return (
    <Box
      sx={{
        position: 'relative',
        minHeight: layout.screenHeight,
        overflow: 'hidden',
        bgcolor: '#ECECEE',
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
            state={backState}
            aria-label={backAriaLabel}
            sx={{
              // A flat clear-glass pill: tint + hairline, whiter on hover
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
              background: 'rgba(255,255,255,.7)',
              transition: 'background-color 200ms, border-color 200ms, transform 200ms',
              '&:hover': { background: '#FFFFFF', borderColor: 'rgba(17,17,17,.14)' },
              '&:active': { transform: 'scale(.98)' },
              '&:focus-visible': {
                outline: '2px solid',
                outlineColor: 'accent.500',
                outlineOffset: 2,
              },
            }}
          >
            <ArrowBackRounded sx={{ fontSize: 17 }} />
            {backLabel}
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
        animate={exiting ? { opacity: 0, scale: 1.02 } : { opacity: 1, scale: 1 }}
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
        <Box
          sx={{
            display: 'grid',
            gap: '18px',
            width: '100%',
            maxWidth: { xs: 420, lg: 978 },
            alignItems: 'stretch',
            gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 560px) 400px' },
          }}
        >
          <AuthShowcase />
          <ThemeProvider theme={authTheme}>
            <Box
              component={motion.main}
              variants={cardIn}
              initial="hidden"
              animate="visible"
              sx={{
                position: 'relative',
                width: '100%',
                maxWidth: { xs: 420, lg: 400 },
                justifySelf: 'center',
                boxSizing: 'border-box',
                display: 'flex',
                flexDirection: 'column',
                gap: 2.5,
                p: { xs: '28px 22px', sm: '34px 32px' },
                [SHORT]: { p: { xs: '24px 20px', sm: '26px 30px 24px' }, gap: 2 },
                borderRadius: '28px',
                // Flat liquid glass: a white tint over a blur and a hairline edge. No sheen, rim or
                // shadow; white enough to keep the form readable over the beam behind it.
                background: 'rgba(255,255,255,.82)',
                backdropFilter: 'blur(24px) saturate(180%)',
                WebkitBackdropFilter: 'blur(24px) saturate(180%)',
                border: '1px solid rgba(17,17,17,.07)',
                boxShadow: 'none',
              }}
            >
              {Icon && (
                <Box
                  aria-hidden
                  sx={{
                    // A solid ink tile with a white icon (the approved designs' icon tiles)
                    alignSelf: 'flex-start',
                    width: 48,
                    height: 48,
                    borderRadius: '14px',
                    display: 'grid',
                    placeItems: 'center',
                    color: '#FFFFFF',
                    background: '#111111',
                    // Short laptop screens: drop the tile so the longest form still fits
                    [SHORT]: { display: 'none' },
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
    </Box>
  );
}

const WEEK = [
  ['Sat', ['LECTURE', 'TUTORIAL', null, null]],
  ['Sun', [null, 'NEXT', 'LAB', null]],
  ['Mon', ['LECTURE', null, null, 'TUTORIAL']],
  ['Tue', [null, 'LAB', 'LECTURE', null]],
];
const BLOCK = {
  LECTURE: '#E2001A',
  TUTORIAL: '#F5A3AD',
  LAB: '#FFC20E',
  NEXT: '#FFFFFF',
};

// The focal black panel beside the form (wide screens): the brand, a bold promise and a small
// preview of Home (the coloured week and the next step). It takes the form card's height.
// Decorative, so hidden from readers.
function AuthShowcase() {
  return (
    <Box
      aria-hidden
      component={motion.div}
      variants={cardIn}
      initial="hidden"
      animate="visible"
      sx={{
        display: { xs: 'none', lg: 'flex' },
        flexDirection: 'column',
        p: '34px',
        borderRadius: '28px',
        bgcolor: '#111111',
        color: '#FFFFFF',
        boxSizing: 'border-box',
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
        <BrandMark size={28} showName={false} />
        <Box component="span" sx={{ fontFamily: displayFamily, fontWeight: 600, fontSize: 16 }}>
          Advisa
        </Box>
      </Box>
      <Box
        sx={{
          fontFamily: displayFamily,
          fontWeight: 600,
          fontSize: 44,
          lineHeight: 1.05,
          letterSpacing: '-0.045em',
          mt: 'auto',
          pt: 4,
        }}
      >
        Your semester,{' '}
        <Box
          component="span"
          sx={{
            background: 'linear-gradient(90deg, #FF3347, #FF7A00 55%, #FFC20E)',
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
            color: 'transparent',
          }}
        >
          planned in one place.
        </Box>
      </Box>
      <Box sx={{ color: 'rgba(255,255,255,.65)', fontSize: 14, mt: 1.5, mb: 2.75 }}>
        Schedule, advisor, transcript and every step until registration is confirmed.
      </Box>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) 180px',
          gap: 1.5,
          p: 1.5,
          borderRadius: '18px',
          bgcolor: 'rgba(255,255,255,.07)',
        }}
      >
        <Box sx={{ display: 'grid', gap: '5px', alignContent: 'center' }}>
          {WEEK.map(([day, cells]) => (
            <Box
              key={day}
              sx={{ display: 'grid', gridTemplateColumns: '30px repeat(4, 1fr)', gap: '5px' }}
            >
              <Box sx={{ fontSize: 11, color: 'rgba(255,255,255,.6)', alignSelf: 'center' }}>
                {day}
              </Box>
              {cells.map((type, i) => (
                <Box
                  key={i}
                  sx={{
                    height: 20,
                    borderRadius: '6px',
                    bgcolor: type ? BLOCK[type] : 'rgba(255,255,255,.1)',
                  }}
                />
              ))}
            </Box>
          ))}
        </Box>
        <Box
          sx={{
            borderRadius: '14px',
            p: 1.5,
            color: '#FFFFFF',
            background: 'linear-gradient(160deg, #E2001A, #5A0010)',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <Box sx={{ fontSize: 11, opacity: 0.8 }}>To do · step 2 of 5</Box>
          <Box
            sx={{
              mt: 0.5,
              mb: 1,
              fontFamily: displayFamily,
              fontWeight: 600,
              fontSize: 15,
              lineHeight: 1.2,
            }}
          >
            Review your schedule
          </Box>
          <Box
            sx={{
              alignSelf: 'flex-start',
              bgcolor: '#FFFFFF',
              color: '#111111',
              fontSize: 11.5,
              fontWeight: 600,
              borderRadius: 99,
              px: 1.25,
              py: 0.4,
            }}
          >
            Accept
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
