import Box from '@mui/material/Box';
import { useEffect, useRef, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { displayFamily } from '../../../theme/tokens';
import { CONTACT_URL } from '../landingNav';
import { Headline } from './landingParts';

const pill = {
  position: 'relative',
  overflow: 'hidden',
  height: 48,
  display: 'inline-flex',
  alignItems: 'center',
  gap: 1.25,
  borderRadius: 999,
  color: '#FFFFFF',
  fontSize: 13,
  fontWeight: 600,
  letterSpacing: '.05em',
  textTransform: 'uppercase',
  textDecoration: 'none',
  transition: 'transform .2s, box-shadow .3s, background .2s',
  '&:hover': { color: '#FFFFFF', textDecoration: 'none' },
  '&:active': { transform: 'scale(.96)' },
};

/** Fills 0 → 1 (ease-out, 1.8s) once `ref` scrolls into view */
function useRingFill(ref) {
  const [fill, setFill] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let raf = 0;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        const t0 = performance.now();
        const tick = (t) => {
          const k = Math.min(1, (t - t0) / 1800);
          setFill(1 - (1 - k) ** 3);
          if (k < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [ref]);
  return fill;
}

/** Dark closing call to action: a ring filling to 4/4 steps, then Log in. */
export default function LandingFooter() {
  const ref = useRef(null);
  const fill = useRingFill(ref);
  const deg = Math.round(fill * 360);

  return (
    <Box ref={ref} component="footer" sx={{ mt: 12.5, bgcolor: '#111111', color: '#FFFFFF', position: 'relative', overflow: 'hidden' }}>
      <Box sx={{ position: 'absolute', left: '-10%', top: '30%', width: '70%', height: 120, transform: 'rotate(-14deg)', background: 'linear-gradient(90deg, rgba(255,194,14,0), rgba(255,194,14,.45))', filter: 'blur(18px)', pointerEvents: 'none' }} />
      <Box sx={{ position: 'absolute', right: '-10%', bottom: '20%', width: '60%', height: 120, transform: 'rotate(-14deg)', background: 'linear-gradient(90deg, rgba(226,0,26,.5), rgba(226,0,26,0))', filter: 'blur(18px)', pointerEvents: 'none' }} />
      <Box
        sx={{
          position: 'relative',
          maxWidth: 1100,
          mx: 'auto',
          p: '110px 16px 40px',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))',
          gap: 7,
          alignItems: 'center',
        }}
      >
        <Box
          aria-hidden
          sx={{
            justifySelf: 'center',
            position: 'relative',
            width: 300,
            height: 300,
            maxWidth: '100%',
            borderRadius: '50%',
            background: `conic-gradient(from -90deg, #E2001A 0deg, #FFB000 ${Math.round(deg * 0.55)}deg, #FFC20E ${deg}deg, rgba(255,255,255,.07) ${deg}deg)`,
            boxShadow: '0 0 60px rgba(226,0,26,.35), 0 0 120px rgba(255,194,14,.18)',
          }}
        >
          <Box
            sx={{
              position: 'absolute',
              inset: 14,
              borderRadius: '50%',
              background: 'radial-gradient(circle at 50% 35%, #1F1F1F, #111111 70%)',
              boxShadow: 'inset 0 2px 0 rgba(255,255,255,.06)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 1.25,
            }}
          >
            <Box
              component="span"
              sx={{ display: 'flex', alignItems: 'baseline', fontFamily: displayFamily, fontSize: 76, fontWeight: 600, letterSpacing: '-0.06em', lineHeight: 1, fontVariantNumeric: 'tabular-nums' }}
            >
              {Math.round(fill * 4)}
              <Box component="span" sx={{ fontSize: 32, color: '#8A8A8A' }}>
                /4
              </Box>
            </Box>
            <Box component="span" sx={{ fontSize: 13, color: '#A6A6A6' }}>
              steps to a confirmed schedule
            </Box>
          </Box>
        </Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.25, alignItems: 'flex-start' }}>
          <Headline size="clamp(40px, 5vw, 64px)">
            Ready to plan
            <br />
            <Box
              component="span"
              sx={{ background: 'linear-gradient(90deg, #FFFFFF, #FFD76A)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}
            >
              your semester?
            </Box>
          </Headline>
          <Box component="p" sx={{ m: 0, color: '#A6A6A6', fontSize: 16, maxWidth: 420 }}>
            Log in with the GUC email the university gave you. There is nothing to sign up for.
          </Box>
          <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
            <Box
              component={RouterLink}
              to="/login"
              data-spot
              data-ripple="light"
              sx={{
                ...pill,
                px: 3.5,
                background:
                  'radial-gradient(150px circle at var(--mx, 28%) var(--my, 50%), rgba(255,194,14,.95), rgba(255,194,14,0) 70%), linear-gradient(135deg, #262626, #111111)',
                boxShadow:
                  'inset 0 1px 0 rgba(255,255,255,.45), 0 0 0 1px rgba(255,255,255,.25), 0 12px 32px rgba(255,194,14,.45), 0 0 40px rgba(255,194,14,.25)',
                '&:hover': {
                  color: '#FFFFFF',
                  textDecoration: 'none',
                  boxShadow:
                    'inset 0 1px 0 rgba(255,255,255,.5), 0 0 0 1px rgba(255,255,255,.35), 0 14px 40px rgba(255,194,14,.55), 0 0 60px rgba(255,194,14,.5)',
                },
              }}
            >
              Log in
              <Box component="span" aria-hidden sx={{ fontSize: 16 }}>
                →
              </Box>
            </Box>
            <Box
              component="a"
              href={CONTACT_URL}
              target="_blank"
              rel="noopener noreferrer"
              data-ripple="light"
              sx={{ ...pill, px: 2.75, border: '1px solid rgba(255,255,255,.2)', '&:hover': { color: '#FFFFFF', textDecoration: 'none', bgcolor: 'rgba(255,255,255,.08)' } }}
            >
              Contact us
            </Box>
          </Box>
        </Box>
      </Box>
      <Box
        sx={{
          position: 'relative',
          maxWidth: 1100,
          mx: 'auto',
          p: '30px 16px 40px',
          display: 'flex',
          justifyContent: 'space-between',
          gap: 1.5,
          flexWrap: 'wrap',
          fontSize: 12,
          color: '#8A8A8A',
          borderTop: '1px solid rgba(255,255,255,.06)',
        }}
      >
        <span>Advisa · German University in Cairo</span>
        <span>Built by SHAYLISOMA · ACL Winter 2026</span>
      </Box>
    </Box>
  );
}
