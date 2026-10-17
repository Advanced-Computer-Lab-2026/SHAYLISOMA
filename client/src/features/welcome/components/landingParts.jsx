import Box from '@mui/material/Box';
import { displayFamily, monoFamily } from '../../../theme/tokens';
import { pop, pulse } from '../welcomeMotion';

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

// The app's timetable look (Home "This week"): solid cells coloured by session type
const KIND_TONE = { L: ['#E2001A', '#FFFFFF'], T: ['#F5A3AD', '#7D0011'], B: ['#FFC20E', '#5A3D00'] };
const kindOf = (kind = '') => (kind.startsWith('Tut') ? 'T' : kind.startsWith('Lab') ? 'B' : 'L');
const EASE_POP = 'cubic-bezier(.3,1.4,.5,1)';

/**
 * A week as the app's heat-grid: `times` rows x `days` columns. `blocks` = [{ code, kind, day,
 * slot, ring?, dashed? }] (kind: Lecture/Lec, Tutorial/Tut, Lab). Filled cells pop in one after
 * another from `delay` ms; `ring` pulses a cell while its card is hovered (the next class);
 * `dashed` outlines one in gold (a swap); `today` colours that day's header.
 */
export function WeekGrid({ blocks, times, days, cellHeight = 30, labelWidth = 44, today = -1, delay = 0 }) {
  const columns = `repeat(${days.length}, minmax(0, 1fr))`;
  // Pop order: row by row, left to right
  const order = new Map([...blocks].sort((a, b) => a.slot - b.slot || a.day - b.day).map((b, i) => [b, i]));
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: `${labelWidth}px minmax(0, 1fr)`, rowGap: '6px', columnGap: 1, alignItems: 'center' }}>
      <span />
      <Box sx={{ display: 'grid', gridTemplateColumns: columns, gap: '6px' }}>
        {days.map((day, i) => (
          <Box
            key={day}
            component="span"
            sx={{ textAlign: 'center', fontSize: 10, fontWeight: 600, letterSpacing: '.08em', color: i === today ? '#B8001A' : '#A6A6A6' }}
          >
            {day}
          </Box>
        ))}
      </Box>
      {times.map((time, slot) => (
        <Box key={time} sx={{ display: 'contents' }}>
          <Box component="span" sx={{ fontFamily: monoFamily, fontSize: 10, color: '#A6A6A6' }}>
            {time}
          </Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: columns, gap: '6px' }}>
            {days.map((day, d) => {
              const block = blocks.find((b) => b.day === d && b.slot === slot);
              if (!block) {
                return <Box key={day} component="span" sx={{ height: cellHeight, borderRadius: '8px', bgcolor: '#E9E6E6' }} />;
              }
              const [bg, fg] = KIND_TONE[kindOf(block.kind)];
              const start = delay + order.get(block) * 45;
              return (
                <Box
                  key={day}
                  component="span"
                  title={`${block.code} · ${block.kind}`}
                  sx={{
                    height: cellHeight,
                    borderRadius: '8px',
                    display: 'grid',
                    placeItems: 'center',
                    fontFamily: monoFamily,
                    fontSize: 10,
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    bgcolor: bg,
                    color: fg,
                    outline: block.dashed ? '2px dashed #FFC20E' : 'none',
                    outlineOffset: '2px',
                    animation: block.ring
                      ? `${pop} .5s ${EASE_POP} ${start}ms both, ${pulse} 2.2s ease-out ${start + 500}ms infinite`
                      : `${pop} .5s ${EASE_POP} ${start}ms both`,
                    animationPlayState: block.ring ? 'running, var(--ps, paused)' : 'running',
                    transition: 'transform .25s',
                    '&:hover': { transform: 'scale(1.06)' },
                  }}
                >
                  {block.code}
                </Box>
              );
            })}
          </Box>
        </Box>
      ))}
    </Box>
  );
}
