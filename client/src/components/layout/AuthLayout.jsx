import Box from '@mui/material/Box';
import { ThemeProvider } from '@mui/material/styles';
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { ease, wordIn } from '../../motion';
import { authTheme } from '../../theme/authTheme';
import { displayFamily, layout } from '../../theme/tokens';
import BrandMark from '../common/BrandMark';

// The scene behind the auth pages (client/public/auth-background.jpg, 16:9). Until it loads the
// red/gold dusk gradient shows instead.
const BACKGROUND = '/auth-background.jpg';
// Where the CRT screen is in that image, as fractions of its width/height (centre). The Advisa
// mark glows on it like a boot screen. Update these if the image changes.
const SCREEN = { x: 0.585, y: 0.476 };
const DUSK = [
  'radial-gradient(60% 45% at 68% 58%, rgba(255,190,90,.55), rgba(255,120,40,.18) 45%, transparent 70%)',
  'radial-gradient(120% 60% at 30% 108%, #1F140E 0%, #2B1A10 40%, transparent 70%)',
  'radial-gradient(140% 70% at 80% 118%, #160E0A 0%, #24150D 45%, transparent 72%)',
  'linear-gradient(180deg, #1C1A22 0%, #4A1E1E 30%, #A3301C 58%, #D9531E 74%, #3A1A10 100%)',
].join(', ');

const cardIn = {
  ...wordIn,
  visible: { ...wordIn.visible, transition: { ...wordIn.visible.transition, delay: 0.2 } },
};

// Short laptop screens: tighten so the card fits without scrolling
export const SHORT = '@media (max-height: 760px)';

/**
 * Login / forgot password / reset password (AGENTS.md §7.2): a full-screen photo with one glass
 * card on it. The left panel is dark smoked glass holding the logo (`mark` → BrandMark props),
 * the form (`children`) and `below` (demo accounts); everything in it uses the dark auth theme.
 * `split` (login): the card is wide and its right half is clear glass showing the photo, with
 * `caption` at its foot. `exiting` fades and scales the page out after a successful login.
 */
export default function AuthLayout({
  children,
  below,
  mark,
  showMark = true,
  exiting = false,
  split = false,
  caption,
}) {
  return (
    <Box
      sx={{
        position: 'relative',
        minHeight: layout.screenHeight,
        overflow: 'hidden',
        background: DUSK,
        bgcolor: '#1C1A22',
      }}
    >
      <Scene mark={mark} />
      {/* A soft vignette so the card's edges read on any photo */}
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          inset: 0,
          background: 'radial-gradient(120% 90% at 50% 50%, transparent 40%, rgba(8,5,5,.55) 100%)',
        }}
      />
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
          p: { xs: 2, sm: 4 },
          boxSizing: 'border-box',
          [SHORT]: { py: 2 },
        }}
      >
        <Box
          component={motion.div}
          variants={cardIn}
          initial="hidden"
          animate="visible"
          sx={{
            position: 'relative',
            width: '100%',
            maxWidth: split ? 1120 : 480,
            minHeight: split ? { md: `min(680px, calc(${layout.screenHeight} - 64px))` } : 0,
            display: 'grid',
            gridTemplateColumns: split ? { xs: 'minmax(0, 1fr)', md: 'minmax(380px, 46%) minmax(0, 1fr)' } : 'minmax(0, 1fr)',
            borderRadius: '28px',
            overflow: 'hidden',
            // The card's glass edge: a bright hairline, an inner top highlight and a deep shadow
            border: '1px solid rgba(255,255,255,.22)',
            boxShadow:
              'inset 0 1px 0 rgba(255,255,255,.28), inset 0 0 0 1px rgba(255,255,255,.04), 0 40px 120px rgba(0,0,0,.5)',
            background: 'linear-gradient(135deg, rgba(255,255,255,.10), rgba(255,255,255,.02) 45%, rgba(255,255,255,.06))',
          }}
        >
          <ThemeProvider theme={authTheme}>
            <Box
              component="main"
              sx={{
                position: 'relative',
                minWidth: 0,
                display: 'flex',
                flexDirection: 'column',
                gap: 3,
                p: { xs: '28px 24px', sm: '36px 48px' },
                [SHORT]: { p: { xs: '24px 22px', sm: '28px 44px' }, gap: 2.25 },
                color: 'text.primary',
                // Smoked glass: dark, blurred and a little warm, with its own soft top light
                background:
                  'linear-gradient(180deg, rgba(255,255,255,.06), rgba(255,255,255,0) 30%), rgba(22,16,15,.72)',
                backdropFilter: 'blur(28px) saturate(140%)',
                WebkitBackdropFilter: 'blur(28px) saturate(140%)',
                borderRight: split ? { md: '1px solid rgba(255,255,255,.10)' } : 'none',
              }}
            >
              {showMark && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                  <BrandMark size={34} showName={false} animated {...mark} sx={{ '& > div': { boxShadow: '0 0 0 1px rgba(255,255,255,.22)' } }} />
                  <Box component="span" sx={{ fontFamily: displayFamily, fontSize: 18, fontWeight: 600, letterSpacing: '-0.04em' }}>
                    Advisa
                  </Box>
                </Box>
              )}
              <Box sx={{ my: 'auto', width: '100%', maxWidth: 400, mx: split ? 0 : 'auto' }}>{children}</Box>
              {below}
            </Box>
          </ThemeProvider>

          {split && (
            <Box
              aria-hidden
              sx={{
                position: 'relative',
                display: { xs: 'none', md: 'flex' },
                flexDirection: 'column',
                justifyContent: 'flex-start',
                p: '40px 44px',
                // Clear glass: the photo shows through, with a diagonal sheen and a bright top edge
                background:
                  'linear-gradient(125deg, rgba(255,255,255,.16) 0%, rgba(255,255,255,.04) 28%, rgba(255,255,255,0) 50%, rgba(255,255,255,.05) 100%)',
              }}
            >
              {caption}
            </Box>
          )}
        </Box>
      </Box>
    </Box>
  );
}

/** The background photo, cropped like `cover`, with the Advisa mark glowing on the CRT screen */
function Scene({ mark }) {
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const image = new Image();
    image.onload = () => setLoaded(true);
    image.src = BACKGROUND;
  }, []);
  if (!loaded) return null;

  const state = mark?.state ?? 'idle';
  const pulse = mark?.pulse ?? 0;
  const lit = (i) => state !== 'idle' || (pulse > 0 ? pulse % 4 === i : i === 0 || i === 3);

  return (
    <Box aria-hidden sx={{ position: 'absolute', inset: 0, overflow: 'hidden', containerType: 'size' }}>
      <Box
        component={motion.div}
        initial={{ opacity: 0, scale: 1.03 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 1.2, ease: ease.standard }}
        sx={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          // Same crop as background-size: cover, so the screen position stays put
          width: 'max(100cqw, calc(100cqh * 16 / 9))',
          aspectRatio: '16 / 9',
          translate: '-50% -50%',
          background: `url(${BACKGROUND}) center / 100% 100% no-repeat`,
          containerType: 'inline-size',
        }}
      >
        <Box
          sx={{
            position: 'absolute',
            left: `${SCREEN.x * 100}%`,
            top: `${SCREEN.y * 100}%`,
            translate: '-50% -50%',
            display: 'flex',
            alignItems: 'center',
            gap: '0.6cqw',
            color: '#3A1400',
            opacity: 0.78,
            mixBlendMode: 'multiply',
            filter: 'blur(0.35px)',
            transform: 'perspective(400px) rotateY(-6deg)',
          }}
        >
          <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.18cqw', width: '1.7cqw', height: '1.7cqw' }}>
            {[0, 1, 2, 3].map((i) => (
              <Box
                key={i}
                sx={{
                  borderRadius: '0.1cqw',
                  bgcolor: 'currentColor',
                  opacity: lit(i) ? 1 : 0.25,
                  transition: 'opacity .25s',
                }}
              />
            ))}
          </Box>
          <Box component="span" sx={{ fontFamily: displayFamily, fontWeight: 700, fontSize: '1.45cqw', letterSpacing: '-0.04em' }}>
            Advisa
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
