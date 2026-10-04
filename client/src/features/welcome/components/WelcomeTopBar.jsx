import Box from '@mui/material/Box';
import { Link as RouterLink } from 'react-router-dom';
import BrandMark from '../../../components/common/BrandMark';
import { palette } from '../../../theme/tokens';

const LINKS = [
  ['how', 'How it works'],
  ['can', 'What you can do'],
  ['help', 'Help'],
];

/** Sticky glass pill: brand, section links (hidden on phones) and Log in. */
export default function WelcomeTopBar({ narrow, onJump }) {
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
            sx={{ flex: 1, display: 'flex', justifyContent: 'center', gap: 0.5 }}
          >
            {LINKS.map(([id, label]) => (
              <Box
                key={id}
                component="a"
                href={`#${id}`}
                onClick={(event) => {
                  event.preventDefault();
                  onJump(id);
                }}
                sx={{
                  px: '14px',
                  py: 1,
                  borderRadius: 999,
                  color: palette.ink[700],
                  fontSize: 13,
                  textDecoration: 'none',
                  transition: 'background .2s, color .2s',
                  '&:hover': { bgcolor: 'rgba(255,255,255,.7)', color: palette.ink[900] },
                }}
              >
                {label}
              </Box>
            ))}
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
