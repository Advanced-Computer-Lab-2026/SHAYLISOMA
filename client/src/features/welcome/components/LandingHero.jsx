import Box from '@mui/material/Box';
import { useEffect, useRef } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { displayFamily } from '../../../theme/tokens';
import { enter, pulseGreen, spotlight } from '../welcomeMotion';
import HeroAppMock from './HeroAppMock';
import { jumpTo } from '../landingNav';

const clamp = (v) => Math.max(0, Math.min(1, v));

/** The dark glass behind the hero's ghost cards */
const ghostCard = {
  position: 'absolute',
  boxSizing: 'border-box',
  borderRadius: '8px',
  bgcolor: 'rgba(255,255,255,.035)',
  border: '1px solid rgba(255,255,255,.16)',
  color: 'rgba(255,255,255,.6)',
  fontSize: 12,
};

/** Faint outlined cards that a pointer-following light reveals right of the beam (≥900px). */
function GhostLayer() {
  const checkbox = (done) => ({
    width: 14,
    height: 14,
    boxSizing: 'border-box',
    borderRadius: '3px',
    ...(done
      ? { bgcolor: 'rgba(255,255,255,.35)', color: '#0A0A0A', fontSize: 9, display: 'grid', placeItems: 'center' }
      : { border: '1.5px solid rgba(255,255,255,.35)' }),
  });
  const wideOnly = { display: 'none', '@media (min-width: 1180px)': { display: 'flex' } };
  return (
    <Box
      data-spot
      aria-hidden
      sx={{ position: 'absolute', zIndex: -1, left: 0, right: 0, top: 0, bottom: -110, overflow: 'hidden' }}
    >
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          opacity: 'var(--so, 0)',
          transition: 'opacity .5s ease',
          maskImage: 'radial-gradient(260px circle at var(--mx, -400px) var(--my, -400px), #000 20%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(260px circle at var(--mx, -400px) var(--my, -400px), #000 20%, transparent 100%)',
          display: 'none',
          '@media (min-width: 900px)': { display: 'block' },
        }}
      >
        <Box
          sx={{
            position: 'absolute',
            left: '52%',
            right: 0,
            top: 0,
            bottom: 0,
            backgroundImage:
              'linear-gradient(rgba(255,255,255,.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.06) 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />
        <Box
          sx={{
            ...ghostCard,
            left: '76%',
            top: '8%',
            width: 'min(240px, 22%)',
            p: 1.5,
            display: 'flex',
            flexDirection: 'column',
            gap: '9px',
          }}
        >
          <Box component="span" sx={{ lineHeight: 1.35 }}>
            Review Winter 2026 schedule with your advisor
          </Box>
          <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
            {['Advising', 'Review'].map((t) => (
              <Box
                key={t}
                component="span"
                sx={{ fontSize: 10, p: '2px 8px', borderRadius: 999, bgcolor: 'rgba(255,255,255,.12)', color: 'rgba(255,255,255,.7)' }}
              >
                {t}
              </Box>
            ))}
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, fontSize: 11 }}>
            <Box
              component="span"
              sx={{
                width: 11,
                height: 11,
                boxSizing: 'border-box',
                borderRadius: '50%',
                border: '2px solid rgba(255,255,255,.2)',
                borderTopColor: 'rgba(255,255,255,.6)',
              }}
            />
            60%
          </Box>
          <Box sx={{ height: '1px', bgcolor: 'rgba(255,255,255,.1)' }} />
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Box sx={{ display: 'flex' }}>
              <Box component="span" sx={{ width: 18, height: 18, borderRadius: '50%', bgcolor: 'rgba(255,255,255,.3)' }} />
              <Box
                component="span"
                sx={{ width: 18, height: 18, ml: '-6px', borderRadius: '50%', bgcolor: 'rgba(255,255,255,.2)', border: '1px solid rgba(255,255,255,.3)' }}
              />
            </Box>
            <Box component="span" sx={{ fontSize: 10 }}>
              ⧉ 2 · ✉ 6
            </Box>
          </Box>
        </Box>
        <Box sx={{ position: 'absolute', left: '76%', top: '54%', width: 'min(240px, 22%)', display: 'flex', flexDirection: 'column', gap: 0.75 }}>
          {[
            ['Transcript reviewed', true],
            ['Credit hours checked', false],
            ['Electives confirmed', false],
          ].map(([label, done]) => (
            <Box
              key={label}
              sx={{ ...ghostCard, position: 'relative', display: 'flex', alignItems: 'center', gap: 1.25, height: 32, px: 1.25 }}
            >
              <Box component="span" sx={checkbox(done)}>
                {done ? '✓' : ''}
              </Box>
              <span>{label}</span>
            </Box>
          ))}
        </Box>
        <Box sx={{ position: 'absolute', left: '76%', top: '84%', display: 'flex', gap: 0.75 }}>
          {[0, 1, 2, 3].map((i) => (
            <Box key={i} component="span" sx={{ ...ghostCard, position: 'relative', width: 26, height: 26 }} />
          ))}
        </Box>
        {[
          ['18%', 'Next deadline', 'Review · 5d'],
          ['62%', 'Wallet', 'EGP 4,250'],
        ].map(([top, label, value]) => (
          <Box
            key={label}
            sx={{ ...ghostCard, ...wideOnly, left: '58%', top, width: 'min(150px, 11%)', p: 1.25, flexDirection: 'column', gap: 0.75 }}
          >
            <Box component="span" sx={{ fontSize: 10 }}>
              {label}
            </Box>
            <b style={{ fontWeight: 500, color: 'rgba(255,255,255,.75)' }}>{value}</b>
          </Box>
        ))}
      </Box>
    </Box>
  );
}

const ctaBase = {
  position: 'relative',
  overflow: 'hidden',
  height: 52,
  display: 'inline-flex',
  alignItems: 'center',
  gap: 1.25,
  borderRadius: 999,
  fontSize: 13,
  fontWeight: 600,
  letterSpacing: '.05em',
  textTransform: 'uppercase',
  textDecoration: 'none',
  transition: 'transform .2s, box-shadow .3s, background .2s',
  '&:hover': { textDecoration: 'none' },
  '&:active': { transform: 'scale(.96)' },
};

/**
 * The dark hero (painted by the WebGL beam behind it) and the app frame the beam lands on.
 * The frame starts tilted back (rotateX 24°, 90%) and straightens as it scrolls into view.
 * `status`: { open, label } for the pill, from the current term (hidden when unknown).
 */
export default function LandingHero({ status, frameRef }) {
  const stageRef = useRef(null);

  useEffect(() => {
    const stage = stageRef.current;
    const frame = frameRef.current;
    if (!stage || !frame) return undefined;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const update = () => {
      const vh = window.innerHeight;
      const p = still ? 1 : clamp((vh - stage.getBoundingClientRect().top) / (vh * 0.95));
      frame.style.transform = `rotateX(${((1 - p) * 24).toFixed(2)}deg) scale(${(0.9 + 0.1 * p).toFixed(3)}) translateY(${((1 - p) * 30).toFixed(1)}px)`;
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [frameRef]);

  return (
    <>
      <Box
        component="section"
        aria-labelledby="hero-title"
        sx={{
          position: 'relative',
          zIndex: 2,
          maxWidth: 1200,
          mx: 'auto',
          p: '56px 16px 0',
          '@media (min-width: 900px)': { pt: '88px' },
          display: 'flex',
          flexDirection: 'column',
          gap: '26px',
          alignItems: 'flex-start',
        }}
      >
        <GhostLayer />
        {status && (
          <Box
            component="span"
            sx={{
              flex: 'none',
              whiteSpace: 'nowrap',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 1,
              height: 30,
              px: 1.75,
              borderRadius: 999,
              bgcolor: 'rgba(255,255,255,.08)',
              border: '1px solid rgba(255,255,255,.18)',
              backdropFilter: 'blur(12px)',
              WebkitBackdropFilter: 'blur(12px)',
              fontSize: 12,
              fontWeight: 500,
              color: '#E8E8E8',
              ...enter('word', 50),
            }}
          >
            <Box
              component="span"
              sx={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                bgcolor: status.open ? '#1FBF75' : '#FFC20E',
                animation: status.open ? `${pulseGreen} 2s ease-out infinite` : 'none',
              }}
            />
            {status.label}
          </Box>
        )}
        <Box
          component="h1"
          id="hero-title"
          sx={{
            m: 0,
            color: '#FFFFFF',
            fontFamily: displayFamily,
            fontSize: 'clamp(52px, 7.6vw, 108px)',
            fontWeight: 600,
            letterSpacing: '-0.06em',
            lineHeight: 0.92,
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <Box component="span" sx={enter('word', 150)}>
            Your semester,
          </Box>
          <Box
            component="span"
            sx={{
              ...enter('word', 300),
              background: 'linear-gradient(90deg, #FFFFFF 0%, #FFD24A 45%, #E2001A 100%)',
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
              color: 'transparent',
              pb: '.08em',
            }}
          >
            in one place.
          </Box>
        </Box>
        <Box
          component="p"
          sx={{ m: 0, maxWidth: 520, fontSize: 19, color: '#BDBDBD', textWrap: 'pretty', ...enter('word', 450) }}
        >
          Advisa is where GUC students see their schedule, work with their advisor, swap schedule
          groups and follow every step until the semester is confirmed.
        </Box>
        <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center', ...enter('word', 600) }}>
          <Box
            component={RouterLink}
            to="/login"
            data-spot
            data-ripple="light"
            sx={{
              ...ctaBase,
              px: 3.5,
              color: '#111111',
              background:
                'radial-gradient(150px circle at var(--mx, 28%) var(--my, 50%), rgba(255,194,14,.95), rgba(255,194,14,0) 70%), linear-gradient(180deg, #FFFFFF, #ECECEC)',
              boxShadow:
                'inset 0 1px 0 rgba(255,255,255,.45), 0 0 0 1px rgba(255,255,255,.25), 0 12px 32px rgba(255,194,14,.45), 0 0 40px rgba(255,194,14,.25)',
              '&:hover': {
                color: '#111111',
                textDecoration: 'none',
                boxShadow:
                  'inset 0 1px 0 rgba(255,255,255,.5), 0 0 0 1px rgba(255,255,255,.35), 0 14px 40px rgba(255,194,14,.55), 0 0 60px rgba(255,194,14,.5)',
              },
            }}
          >
            Log in with GUC email
            <Box component="span" aria-hidden sx={{ fontSize: 16 }}>
              →
            </Box>
          </Box>
          <Box
            component="a"
            href="#how"
            onClick={jumpTo('how')}
            data-ripple="dark"
            sx={{
              ...ctaBase,
              px: 3,
              color: '#FFFFFF',
              bgcolor: 'rgba(255,255,255,.07)',
              border: '1px solid rgba(255,255,255,.22)',
              backdropFilter: 'blur(14px)',
              WebkitBackdropFilter: 'blur(14px)',
              boxShadow: '0 4px 16px rgba(20,20,20,.08)',
              '&:hover': { color: '#FFFFFF', textDecoration: 'none', bgcolor: 'rgba(255,255,255,.14)' },
            }}
          >
            How it works
          </Box>
        </Box>
      </Box>

      <Box
        ref={stageRef}
        sx={{ position: 'relative', maxWidth: 1240, mx: 'auto', p: '110px 16px', perspective: '1600px' }}
      >
        <Box
          ref={frameRef}
          data-spot
          sx={{
            position: 'relative',
            zIndex: 2,
            transformOrigin: '50% 0',
            transform: 'rotateX(24deg) scale(.9) translateY(30px)',
            borderRadius: '26px',
            p: 1,
            background: 'linear-gradient(180deg, rgba(255,255,255,.95), rgba(255,255,255,.6))',
            border: '1px solid #FFFFFF',
            boxShadow:
              '0 -1px 0 #FFFFFF, 0 -18px 60px rgba(226,0,26,.38), 12px -8px 50px rgba(255,194,14,.28), 0 50px 100px rgba(20,20,20,.20)',
            willChange: 'transform',
          }}
        >
          {/* Zero-size corner markers: the beam reads them to wrap the frame's edges */}
          {[
            ['tl', { left: 0, top: 0 }],
            ['tr', { right: 0, top: 0 }],
            ['bl', { left: 0, bottom: 0 }],
            ['br', { right: 0, bottom: 0 }],
          ].map(([key, pos]) => (
            <Box key={key} component="span" data-c={key} sx={{ position: 'absolute', width: 0, height: 0, pointerEvents: 'none', ...pos }} />
          ))}
          <Box sx={spotlight('rgba(226,0,26,.10)')} />
          <HeroAppMock />
        </Box>
      </Box>
    </>
  );
}
