import Box from '@mui/material/Box';
import { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import BrandMark from '../../../components/common/BrandMark';
import { palette } from '../../../theme/tokens';

const LINKS = [
  ['how', 'How it works'],
  ['can', 'What you can do'],
  ['help', 'Help'],
];

/** Which section is under the top bar right now (null above the first one) */
function useCurrentSection(ids) {
  const [current, setCurrent] = useState(null);
  useEffect(() => {
    const update = () => {
      const line = 120; // just below the sticky bar
      const passed = ids.filter((id) => {
        const el = document.getElementById(id);
        return el && el.getBoundingClientRect().top <= line;
      });
      setCurrent(passed.at(-1) ?? null);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [ids]);
  return current;
}

const SECTION_IDS = LINKS.map(([id]) => id);

/** Sticky glass pill: brand, section buttons (hidden on phones) and Log in. */
export default function WelcomeTopBar({ narrow, onJump }) {
  const current = useCurrentSection(SECTION_IDS);
  return (
    <Box
      component="header"
      sx={{ position: 'sticky', top: 12, zIndex: 5, maxWidth: 1120, mx: 'auto', mt: '12px', px: 2 }}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 2,
          height: 56,
          pl: '18px',
          pr: '10px',
          borderRadius: 999,
          background: 'linear-gradient(140deg, rgba(255,255,255,.62), rgba(255,255,255,.26))',
          backdropFilter: 'blur(22px) saturate(240%) brightness(1.06)',
          WebkitBackdropFilter: 'blur(22px) saturate(240%) brightness(1.06)',
          border: '1px solid rgba(255,255,255,.7)',
          boxShadow: 'inset 0 1.5px 1px rgba(255,255,255,1), 0 10px 30px rgba(30,40,80,.08)',
        }}
      >
        <Box sx={{ flex: narrow ? 1 : '0 0 auto' }}>
          <BrandMark size={26} />
        </Box>
        {!narrow && (
          <Box
            component="nav"
            aria-label="Sections"
            sx={{ flex: 1, display: 'flex', justifyContent: 'center' }}
          >
            {/* A segmented track, like the app's other segmented controls: each section is a pill */}
            <Box
              sx={{
                display: 'flex',
                gap: 0.5,
                p: '4px',
                borderRadius: 999,
                bgcolor: 'rgba(118,118,128,.10)',
                boxShadow: 'inset 0 1px 2px rgba(30,40,80,.06)',
              }}
            >
              {LINKS.map(([id, label]) => {
                const active = current === id;
                return (
                  <Box
                    key={id}
                    component="a"
                    href={`#${id}`}
                    aria-current={active ? 'location' : undefined}
                    onClick={(event) => {
                      event.preventDefault();
                      onJump(id);
                    }}
                    sx={{
                      height: 32,
                      px: 2,
                      display: 'inline-flex',
                      alignItems: 'center',
                      borderRadius: 999,
                      fontSize: 13,
                      fontWeight: active ? 600 : 500,
                      color: active ? palette.ink[900] : palette.ink[700],
                      textDecoration: 'none',
                      bgcolor: active ? '#fff' : 'transparent',
                      boxShadow: active ? '0 1px 4px rgba(0,0,0,.10)' : 'none',
                      transition: 'background .2s, color .2s, box-shadow .2s, transform .2s',
                      '&:hover': {
                        bgcolor: '#fff',
                        color: palette.ink[900],
                        boxShadow: '0 1px 4px rgba(0,0,0,.10)',
                        textDecoration: 'none',
                      },
                      '&:active': { transform: 'scale(.97)' },
                      '&:focus-visible': { outline: '2px solid #0a84ff', outlineOffset: 2 },
                    }}
                  >
                    {label}
                  </Box>
                );
              })}
            </Box>
          </Box>
        )}
        <Box
          component={RouterLink}
          to="/login"
          sx={{
            height: 38,
            px: '18px',
            display: 'inline-flex',
            alignItems: 'center',
            borderRadius: 999,
            bgcolor: palette.ink[900],
            color: '#fff',
            fontSize: 13,
            fontWeight: 500,
            textDecoration: 'none',
            boxShadow: '0 8px 20px rgba(0,0,0,.16)',
            transition: 'transform .2s',
            '&:hover': { transform: 'translateY(-1px)', color: '#fff' },
          }}
        >
          Log in
        </Box>
      </Box>
    </Box>
  );
}
