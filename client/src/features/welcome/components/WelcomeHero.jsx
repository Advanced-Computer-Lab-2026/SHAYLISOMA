import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { Link as RouterLink } from 'react-router-dom';
import { monoFamily, palette, subjectFor } from '../../../theme/tokens';
import { bob, enter, loop } from '../welcomeMotion';
import { FLOATERS } from '../welcomeData';

const pill = {
  height: 46,
  display: 'inline-flex',
  alignItems: 'center',
  borderRadius: 999,
  fontSize: 15,
  fontWeight: 500,
  textDecoration: 'none',
  transition: 'transform .2s, background .2s',
  '&:hover': { transform: 'translateY(-2px)' },
};

/** Floating course tile at the edge of the hero (laptops only) */
function Floater({ left, top, code, kind, index }) {
  const tint = subjectFor(code);
  const [prefix, num] = code.split(' ');
  const delay = 700 + index * 80;
  return (
    <Box
      aria-hidden
      sx={{
        position: 'absolute',
        zIndex: 0,
        pointerEvents: 'none',
        left,
        top,
        ...enter('pop', delay),
      }}
    >
      <Box
        style={{ '--r': `${(index % 2 ? 1 : -1) * (4 + ((index * 3) % 9))}deg` }}
        sx={{
          width: 84,
          height: 62,
          boxSizing: 'border-box',
          p: '8px 10px',
          borderRadius: '14px',
          bgcolor: tint.bg,
          color: tint.fg,
          border: '1px solid rgba(255,255,255,.9)',
          backdropFilter: 'blur(14px)',
          WebkitBackdropFilter: 'blur(14px)',
          boxShadow: 'inset 0 1px 1px rgba(255,255,255,.9), 0 10px 24px rgba(30,40,80,.08)',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          ...loop(`${bob} ${5 + (index % 4)}s ease-in-out ${delay}ms infinite`),
        }}
      >
        <Box
          component="span"
          sx={{
            display: 'flex',
            flexDirection: 'column',
            fontFamily: monoFamily,
            fontSize: 11,
            lineHeight: 1.15,
            fontWeight: 600,
          }}
        >
          <Box component="span" sx={{ opacity: 0.7, fontWeight: 500 }}>
            {prefix}
          </Box>
          <span>{num}</span>
        </Box>
        <Box component="span" sx={{ fontSize: 10, opacity: 0.7 }}>
          {kind}
        </Box>
      </Box>
    </Box>
  );
}

/** Status pill, two-line headline, lead and the two calls to action. */
export default function WelcomeHero({ wide, status, onJump }) {
  return (
    <Box
      component="section"
      sx={{
        position: 'relative',
        maxWidth: 1120,
        mx: 'auto',
        px: 2,
        py: 3,
        width: '100%',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        gap: '22px',
        overflow: 'hidden',
        '@media (max-height: 700px)': { py: 2, gap: 2 },
      }}
    >
      {wide &&
        FLOATERS.map(([left, top, code, kind], index) => (
          <Floater key={code + kind} {...{ left, top, code, kind, index }} />
        ))}

      {status && (
        <Box
          sx={{
            position: 'relative',
            zIndex: 2,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 1,
            height: 30,
            px: '14px',
            borderRadius: 999,
            bgcolor: 'rgba(255,255,255,.6)',
            border: '1px solid rgba(255,255,255,.9)',
            fontSize: 12,
            color: palette.ink[700],
            ...enter('word', 100),
          }}
        >
          <Box
            component="span"
            sx={{
              width: 7,
              height: 7,
              borderRadius: '50%',
              bgcolor: status.open ? '#30d158' : '#0a84ff',
            }}
          />
          {status.label}
        </Box>
      )}

      <Typography
        component="h1"
        sx={{
          position: 'relative',
          zIndex: 2,
          m: 0,
          fontSize: 'clamp(44px, 7vw, 80px)',
          '@media (max-height: 700px)': { fontSize: 'clamp(36px, 9vh, 64px)' },
          fontWeight: 600,
          letterSpacing: '-0.045em',
          lineHeight: 1.02,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}
      >
        <Box component="span" sx={enter('word', 200)}>
          Your semester,
        </Box>
        <Box component="span" sx={{ color: palette.ink[500], ...enter('word', 350) }}>
          in one place.
        </Box>
      </Typography>

      <Typography
        sx={{
          position: 'relative',
          zIndex: 2,
          m: 0,
          maxWidth: 540,
          fontSize: 17,
          color: palette.ink[600],
          textWrap: 'pretty',
          ...enter('word', 500),
        }}
      >
        Advisa is where GUC students see their schedule, work with their advisor, swap tutorials and
        follow every step until the semester is confirmed.
      </Typography>

      <Box
        sx={{
          position: 'relative',
          zIndex: 2,
          display: 'flex',
          gap: 1.25,
          flexWrap: 'wrap',
          justifyContent: 'center',
          ...enter('word', 650),
        }}
      >
        <Box
          component={RouterLink}
          to="/login"
          sx={{
            ...pill,
            px: 3,
            bgcolor: palette.ink[900],
            color: '#fff',
            boxShadow: '0 10px 24px rgba(0,0,0,.18)',
            '&:hover': { ...pill['&:hover'], color: '#fff' },
          }}
        >
          Log in with GUC email
        </Box>
        <Box
          component="a"
          href="#how"
          onClick={(event) => {
            event.preventDefault();
            onJump('how');
          }}
          sx={{
            ...pill,
            px: '22px',
            bgcolor: 'rgba(255,255,255,.65)',
            border: '1px solid rgba(255,255,255,.95)',
            color: palette.ink[900],
            '&:hover': { ...pill['&:hover'], bgcolor: '#fff' },
          }}
        >
          See how it works
        </Box>
      </Box>
    </Box>
  );
}
