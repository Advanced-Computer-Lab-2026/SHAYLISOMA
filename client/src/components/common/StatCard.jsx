import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { AnimatedNumber, MotionCard } from '../../motion';
import { displayFamily, gradient, liquid, palette, tones } from '../../theme/tokens';

// [bead fill, glow behind the glass]
const ICON_TONES = {
  ink: ['#1D1D1F', 'rgba(17,17,17,.18)'],
  neutral: ['#6E6E76', 'rgba(118,118,128,.22)'],
  live: ['linear-gradient(135deg, #0A84FF, #FF7A00 60%, #A78BFA)', 'rgba(255,120,0,.30)'],
  ...Object.fromEntries(
    Object.entries(tones).map(([name, tone]) => [name, [tone.solid, tone.glow]]),
  ),
};

/**
 * <StatCard icon={SchoolRounded} label="Registered credit hours" value={19} suffix="/ 21" sub="Probation allowance" />
 * Numbers count up; pass `format` for money etc. `progress` (0–1) fills a glass tube under the number.
 * A liquid-glass card: the tone's colour glows through the glass, and the glow follows the cursor.
 */
export default function StatCard({
  icon: Icon,
  label,
  value,
  suffix,
  format,
  sub,
  progress,
  tone = 'neutral',
  sx,
}) {
  const [fill, glow] = ICON_TONES[tone] ?? ICON_TONES.neutral;

  return (
    <MotionCard
      onMouseMove={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        event.currentTarget.style.setProperty('--glow-x', `${event.clientX - rect.left}px`);
        event.currentTarget.style.setProperty('--glow-y', `${event.clientY - rect.top}px`);
      }}
      sx={{
        p: 2.75,
        display: 'flex',
        flexDirection: 'column',
        gap: 1.5,
        isolation: 'isolate',
        // The tone's colour, under the glass; it drifts toward the cursor
        '&::before': {
          content: '""',
          position: 'absolute',
          zIndex: -1,
          width: 220,
          height: 220,
          left: 'calc(var(--glow-x, 85%) - 110px)',
          top: 'calc(var(--glow-y, 0%) - 110px)',
          borderRadius: '50%',
          background: `radial-gradient(circle, ${glow}, transparent 70%)`,
          transition:
            'left 500ms cubic-bezier(0.2, 0.8, 0.2, 1), top 500ms cubic-bezier(0.2, 0.8, 0.2, 1)',
          pointerEvents: 'none',
        },
        ...sx,
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
        <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary', fontWeight: 500 }}>
          {label}
        </Typography>
        {Icon && (
          <Box
            sx={{
              width: 40,
              height: 40,
              borderRadius: '13px',
              display: 'grid',
              placeItems: 'center',
              color: '#FFFFFF',
              flexShrink: 0,
              background: fill,
            }}
          >
            <Icon sx={{ fontSize: 20 }} />
          </Box>
        )}
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1 }}>
        <Typography
          component="p"
          sx={{
            fontFamily: displayFamily,
            fontSize: '2.75rem',
            lineHeight: 1,
            fontWeight: 600,
            letterSpacing: '-0.05em',
            color: palette.ink[900],
          }}
        >
          {typeof value === 'number' ? <AnimatedNumber value={value} format={format} /> : value}
        </Typography>
        {suffix && (
          <Typography variant="mono" sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
            {suffix}
          </Typography>
        )}
      </Box>
      {typeof progress === 'number' && (
        <Box
          sx={{
            height: 12,
            p: '2px',
            borderRadius: 999,
            ...liquid.groove,
            boxSizing: 'border-box',
          }}
        >
          <Box
            sx={{
              height: '100%',
              width: `${Math.min(1, Math.max(0, progress)) * 100}%`,
              borderRadius: 999,
              background: gradient.progress,
              transformOrigin: 'left',
              animation: 'statGrow 1100ms cubic-bezier(0.3, 1.3, 0.5, 1) both',
              '@keyframes statGrow': {
                from: { transform: 'scaleX(0)' },
                to: { transform: 'scaleX(1)' },
              },
              '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
            }}
          />
        </Box>
      )}
      {sub && (
        <Typography sx={{ fontSize: '0.8125rem', color: 'text.secondary' }}>{sub}</Typography>
      )}
    </MotionCard>
  );
}
