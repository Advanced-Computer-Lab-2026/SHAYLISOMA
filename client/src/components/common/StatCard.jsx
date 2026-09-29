import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';
import { AnimatedNumber } from '../../motion';
import { tones } from '../../theme/tokens';

const ICON_TONES = {
  primary: { bg: '#EEF3F9', fg: '#1E3A5F' },
  teal: { bg: '#CCFBF1', fg: '#115E59' },
  ...tones,
};

/**
 * <StatCard icon={SchoolRounded} label="Credit hours" value={28} sub="of 34 allowed" tone="teal" />
 * Numbers count up; pass `format` for money etc. Strings are shown as-is.
 */
export default function StatCard({ icon: Icon, label, value, format, sub, tone = 'primary', sx }) {
  const colors = ICON_TONES[tone] ?? ICON_TONES.primary;

  return (
    <Card sx={sx}>
      <CardContent sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
        {Icon && (
          <Box
            sx={{
              width: 44,
              height: 44,
              flexShrink: 0,
              borderRadius: '12px',
              display: 'grid',
              placeItems: 'center',
              bgcolor: colors.bg,
              color: colors.fg,
            }}
          >
            <Icon />
          </Box>
        )}
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ color: 'text.secondary' }} variant="body2">
            {label}
          </Typography>
          <Typography variant="h4" component="p" sx={{ mt: 0.25 }}>
            {typeof value === 'number' ? <AnimatedNumber value={value} format={format} /> : value}
          </Typography>
          {sub && (
            <Typography sx={{ color: 'text.secondary' }} variant="caption">
              {sub}
            </Typography>
          )}
        </Box>
      </CardContent>
    </Card>
  );
}
