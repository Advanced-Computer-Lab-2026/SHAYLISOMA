import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import BrandMark from '../../../components/common/BrandMark';
import { palette } from '../../../theme/tokens';

const LINKS = [
  ['how', 'How it works'],
  ['can', 'What you can do'],
  ['dates', 'Key dates'],
  ['help', 'Help'],
];

/** Huly-style bar: transparent over the hero, white with a hairline once the page scrolls. */
export default function WelcomeTopBar({ narrow, onJump }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <Box
      component="header"
      sx={{
        position: 'sticky',
        top: 0,
        zIndex: 10,
        bgcolor: scrolled ? 'rgba(255,255,255,.82)' : 'transparent',
        backdropFilter: scrolled ? 'blur(14px)' : 'none',
        WebkitBackdropFilter: scrolled ? 'blur(14px)' : 'none',
        borderBottom: `1px solid ${scrolled ? palette.ink[200] : 'transparent'}`,
        transition: 'background-color .25s, border-color .25s',
      }}
    >
      <Box
        sx={{
          maxWidth: 1200,
          mx: 'auto',
          px: { xs: 2.5, md: 4 },
          height: 64,
          display: 'flex',
          alignItems: 'center',
          gap: 3,
        }}
      >
        <Box sx={{ flex: narrow ? 1 : '0 0 auto' }}>
          <BrandMark size={26} />
        </Box>
        {!narrow && (
          <Box component="nav" aria-label="Sections" sx={{ flex: 1, display: 'flex', gap: 3.5 }}>
            {LINKS.map(([id, label]) => (
              <Box
                key={id}
                component="button"
                type="button"
                onClick={() => onJump(id)}
                sx={{
                  border: 0,
                  p: 0,
                  bgcolor: 'transparent',
                  font: 'inherit',
                  fontSize: 14,
                  color: 'text.secondary',
                  cursor: 'pointer',
                  transition: 'color .2s',
                  '&:hover': { color: 'text.primary' },
                }}
              >
                {label}
              </Box>
            ))}
          </Box>
        )}
        <Button variant="contained" component={RouterLink} to="/login" size="small">
          Log in
        </Button>
      </Box>
    </Box>
  );
}
