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
 * Login / forgot password / reset password: floating timetable blocks (AuthScene), a top bar with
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
            gap: 3,
            width: '100%',
            maxWidth: { xs: 420, lg: 1080 },
            alignItems: 'stretch',
            gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1.15fr) 420px' },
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
                maxWidth: 420,
                alignSelf: 'center',
                boxSizing: 'border-box',
                display: 'flex',
                flexDirection: 'column',
                gap: 2.5,
                p: { xs: '28px 22px', sm: '32px 32px 28px' },
                [SHORT]: { p: { xs: '24px 20px', sm: '26px 30px 24px' }, gap: 2 },
                borderRadius: '24px',
                // Flat liquid glass: a white tint over a blur and a hairline edge. No sheen, rim or
                // shadow; white enough to keep the form readable over the blocks behind it.
                background: 'rgba(255,255,255,.74)',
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
                    alignSelf: 'center',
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
// preview of Home (the coloured week and the next step). Decorative, so hidden from readers.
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
        gap: 2.5,
        p: '36px 36px 32px',
        borderRadius: '28px',
        bgcolor: '#111111',
        color: '#FFFFFF',
        minHeight: 560,
        boxSizing: 'border-box',
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
        <BrandMark size={30} showName={false} />
        <Box component="span" sx={{ fontFamily: displayFamily, fontWeight: 600, fontSize: 18 }}>
          Advisa
        </Box>
      </Box>
      <Box
        sx={{
          fontFamily: displayFamily,
          fontWeight: 600,
          fontSize: 44,
          lineHeight: 1.05,
          letterSpacing: '-0.05em',
          mt: 'auto',
        }}
      >
        Your semester,{' '}
        <Box
          component="span"
          sx={{
            background: 'linear-gradient(90deg, #E2001A, #FFB000)',
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
            color: 'transparent',
          }}
        >
          planned in one place.
        </Box>
      </Box>
      <Box sx={{ color: '#A6A6A6', fontSize: 15, maxWidth: 420 }}>
        Schedule, advisor, transcript and every step until registration is confirmed.
      </Box>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) 170px',
          gap: 1.5,
          p: 1.5,
          borderRadius: '20px',
          bgcolor: 'rgba(255,255,255,.06)',
          border: '1px solid rgba(255,255,255,.08)',
        }}
      >
        <Box sx={{ display: 'grid', gap: 0.75 }}>
          {WEEK.map(([day, cells]) => (
            <Box
              key={day}
              sx={{ display: 'grid', gridTemplateColumns: '34px repeat(4, 1fr)', gap: 0.75 }}
            >
              <Box sx={{ fontSize: 11.5, color: '#A6A6A6', alignSelf: 'center' }}>{day}</Box>
              {cells.map((type, i) => (
                <Box
                  key={i}
                  sx={{
                    height: 26,
                    borderRadius: '8px',
                    bgcolor: type ? BLOCK[type] : 'rgba(255,255,255,.07)',
                    outline: type === 'NEXT' ? '2px solid #FFC20E' : 'none',
                    outlineOffset: -2,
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
            background: 'linear-gradient(160deg, #E2001A, #3A0008 90%)',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <Box sx={{ fontSize: 11, opacity: 0.8 }}>To do · step 2 of 5</Box>
          <Box
            sx={{
              mt: 'auto',
              fontFamily: displayFamily,
              fontWeight: 600,
              fontSize: 16,
              lineHeight: 1.2,
            }}
          >
            Review your schedule
          </Box>
          <Box
            sx={{
              mt: 1,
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
