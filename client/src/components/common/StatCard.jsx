import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Typography from '@mui/material/Typography';
import { AnimatedNumber } from '../../motion';
import { palette, tones } from '../../theme/tokens';

const ICON_TONES = {
  ink: { bg: palette.ink[900], fg: '#FFFFFF' },
  neutral: { bg: palette.ink[50], fg: palette.ink[900] },
  live: { bg: palette.accent[50], fg: palette.accent[700] },
  ...Object.fromEntries(
    Object.entries(tones).map(([name, tone]) => [name, { bg: tone.bg, fg: tone.fg }]),
  ),
};

/**
 * <StatCard icon={SchoolRounded} label="Registered credit hours" value={19} suffix="/ 21" sub="Probation allowance" />
 * Numbers count up; pass `format` for money etc. `progress` (0–1) draws a live bar under the number.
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
  const colors = ICON_TONES[tone] ?? ICON_TONES.neutral;

  return (
    <Card sx={{ p: 2.75, display: 'flex', flexDirection: 'column', gap: 1.5, ...sx }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
        <Typography variant="body2" sx={{ color: 'text.secondary', fontWeight: 500 }}>
          {label}
        </Typography>
        {Icon && (
          <Box
            sx={{
              width: 36,
              height: 36,
              borderRadius: '11px',
              display: 'grid',
              placeItems: 'center',
              bgcolor: colors.bg,
              color: colors.fg,
              flexShrink: 0,
            }}
          >
            <Icon sx={{ fontSize: 19 }} />
          </Box>
        )}
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1 }}>
        <Typography
          component="p"
          sx={{ fontSize: '2.5rem', lineHeight: 1, fontWeight: 600, letterSpacing: '-0.045em' }}
        >
          {typeof value === 'number' ? <AnimatedNumber value={value} format={format} /> : value}
        </Typography>
        {suffix && (
          <Typography variant="mono" sx={{ color: 'text.secondary' }}>
            {suffix}
          </Typography>
        )}
      </Box>
      {typeof progress === 'number' && (
        <Box sx={{ height: 8, borderRadius: 999, bgcolor: 'grey.100', overflow: 'hidden' }}>
          <Box
            sx={{
              height: '100%',
              width: `${Math.min(1, Math.max(0, progress)) * 100}%`,
              borderRadius: 999,
              background: 'linear-gradient(90deg, #6B4BFF, #3B7BF6)',
              transformOrigin: 'left',
              animation: 'statGrow 900ms cubic-bezier(0.2, 0, 0, 1) both',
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
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
          {sub}
        </Typography>
      )}
    </Card>
  );
}
