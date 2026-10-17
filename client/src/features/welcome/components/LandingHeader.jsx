import Box from '@mui/material/Box';
import { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { displayFamily } from '../../../theme/tokens';
import { jumpTo, SECTIONS } from '../landingNav';
import { MOVE } from '../welcomeMotion';
import { Mark } from './landingParts';

const TAB = 132; // px, every nav link is the same width so the highlight can slide

/** Which section the reader is in: the last one whose top passed 40% of the screen, or -1 */
function useCurrentSection() {
  const [current, setCurrent] = useState(-1);
  useEffect(() => {
    const update = () => {
      const line = window.innerHeight * 0.4;
      let found = -1;
      SECTIONS.forEach(([, id], i) => {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top < line) found = i;
      });
      setCurrent(found);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  return current;
}

/** Sticky white glass pill: logo, section links with a sliding highlight, red "Log in". */
export default function LandingHeader() {
  const current = useCurrentSection();

  return (
    <Box
      component="header"
      sx={{ position: 'sticky', top: 12, zIndex: 20, maxWidth: 1200, mx: 'auto', mt: 1.5, px: 2 }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 2,
          height: 58,
          p: '0 8px 0 18px',
          borderRadius: 999,
          background:
            'linear-gradient(135deg, rgba(255,255,255,.9), rgba(255,255,255,.74) 50%, rgba(255,255,255,.84))',
          backdropFilter: 'blur(30px) saturate(240%) brightness(1.04)',
          WebkitBackdropFilter: 'blur(30px) saturate(240%) brightness(1.04)',
          border: '1px solid rgba(255,255,255,.9)',
          boxShadow:
            'inset 0 1px 0 rgba(255,255,255,.95), inset 1px 0 0 rgba(255,255,255,.55), inset 0 -1px 0 rgba(255,255,255,.3), inset 0 0 28px rgba(255,255,255,.28), 0 10px 30px rgba(20,20,20,.08)',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flex: { xs: 1, md: '0 0 auto' } }}>
          <Mark size={28} />
          <Box
            component="span"
            sx={{ fontFamily: displayFamily, fontSize: 17, fontWeight: 600, letterSpacing: '-0.04em' }}
          >
            Advisa
          </Box>
        </Box>
        <Box
          component="nav"
          aria-label="Sections"
          sx={{ flex: 1, display: { xs: 'none', md: 'flex' }, justifyContent: 'center' }}
        >
          <Box
            sx={{
              position: 'relative',
              display: 'flex',
              p: '4px',
              borderRadius: 999,
              bgcolor: 'rgba(17,17,17,.04)',
            }}
          >
            <Box
              aria-hidden
              sx={{
                position: 'absolute',
                top: 4,
                bottom: 4,
                left: `${4 + Math.max(0, current) * TAB}px`,
                width: TAB,
                borderRadius: 999,
                bgcolor: '#FFFFFF',
                boxShadow: '0 2px 8px rgba(20,20,20,.12)',
                opacity: current >= 0 ? 1 : 0,
                transition: `left .45s ${MOVE}, opacity .3s`,
              }}
            />
            {SECTIONS.map(([label, id], i) => (
              <Box
                key={id}
                component="a"
                href={`#${id}`}
                onClick={jumpTo(id)}
                aria-current={current === i ? 'location' : undefined}
                sx={{
                  position: 'relative',
                  width: TAB,
                  textAlign: 'center',
                  py: '7px',
                  borderRadius: 999,
                  fontSize: 13,
                  fontWeight: current === i ? 600 : 400,
                  color: current === i ? '#111111' : '#5E5E5E',
                  textDecoration: 'none',
                  transition: 'color .3s',
                  '&:hover': { color: '#111111', textDecoration: 'none' },
                }}
              >
                {label}
              </Box>
            ))}
          </Box>
        </Box>
        <Box
          component={RouterLink}
          to="/login"
          data-ripple="light"
          sx={{
            position: 'relative',
            overflow: 'hidden',
            height: 42,
            px: 2.5,
            display: 'inline-flex',
            alignItems: 'center',
            borderRadius: 999,
            bgcolor: '#E2001A',
            color: '#FFFFFF',
            fontSize: 13,
            fontWeight: 500,
            textDecoration: 'none',
            boxShadow: '0 8px 22px rgba(226,0,26,.35)',
            transition: 'transform .2s, box-shadow .25s',
            '&:hover': {
              color: '#FFFFFF',
              textDecoration: 'none',
              boxShadow: '0 10px 30px rgba(226,0,26,.5)',
            },
            '&:active': { transform: 'scale(.96)' },
          }}
        >
          Log in
        </Box>
      </Box>
    </Box>
  );
}
