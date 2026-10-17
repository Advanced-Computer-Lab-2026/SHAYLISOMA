import Box from '@mui/material/Box';
import { displayFamily, monoFamily } from '../../../theme/tokens';

// Small building blocks shared by the Welcome page sections.

/** A 24×24 stroke icon from a path (welcomeData ICON) */
export function Icon({ d, size = 16, color = 'currentColor', width = 1.8, fill = 'none' }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={fill}
      stroke={fill === 'none' ? color : 'none'}
      strokeWidth={width}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  );
}

/** The Advisa mark in GUC colours: an ink tile with white, gold, red and white cells */
export function Mark({ size = 28 }) {
  const pad = Math.round(size * 0.25);
  return (
    <Box
      aria-hidden
      sx={{
        width: size,
        height: size,
        flex: 'none',
        borderRadius: `${Math.round(size * 0.32)}px`,
        bgcolor: '#111111',
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: '2px',
        p: `${pad}px`,
        boxSizing: 'border-box',
      }}
    >
      {['#FFFFFF', '#FFC20E', '#E2001A', '#FFFFFF'].map((color, i) => (
        <Box key={i} sx={{ bgcolor: color, borderRadius: '1px' }} />
      ))}
    </Box>
  );
}

/** Section headline: Sora, very tight, scales with the viewport */
export function Headline({ children, size = 'clamp(40px, 5.6vw, 76px)', sx, ...rest }) {
  return (
    <Box
      component="h2"
      sx={{
        m: 0,
        fontFamily: displayFamily,
        fontSize: size,
        fontWeight: 600,
        letterSpacing: '-0.06em',
        lineHeight: 0.95,
        ...sx,
      }}
      {...rest}
    >
      {children}
    </Box>
  );
}

/** Small uppercase label above a headline */
export function Eyebrow({ children, color = '#E2001A' }) {
  return (
    <Box
      component="span"
      sx={{ fontSize: 12, fontWeight: 600, letterSpacing: '.08em', textTransform: 'uppercase', color }}
    >
      {children}
    </Box>
  );
}

/** Course code split over two lines (prefix dimmed), as in the timetable blocks */
export function CourseCode({ code, size = 10 }) {
  const [prefix, num] = code.split(' ');
  return (
    <Box
      component="span"
      sx={{
        display: 'flex',
        flexDirection: 'column',
        fontFamily: monoFamily,
        fontSize: size,
        lineHeight: 1.15,
        fontWeight: 600,
      }}
    >
      <Box component="span" sx={{ opacity: 0.7, fontWeight: 500 }}>
        {prefix}
      </Box>
      <span>{num}</span>
    </Box>
  );
}
