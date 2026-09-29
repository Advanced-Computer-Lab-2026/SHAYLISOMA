import EventNoteRounded from '@mui/icons-material/EventNoteRounded';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { APP_NAME } from '../../constants/app';
import { brandGradient } from '../../theme/tokens';

/** Logo mark + app name. `inverted` for dark backgrounds (login brand panel). */
export default function BrandMark({ size = 36, showName = true, inverted = false, sx }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, ...sx }}>
      <Box
        sx={{
          width: size,
          height: size,
          borderRadius: `${Math.round(size * 0.3)}px`,
          display: 'grid',
          placeItems: 'center',
          color: '#fff',
          background: inverted ? 'rgba(255,255,255,.16)' : brandGradient,
          border: inverted ? '1px solid rgba(255,255,255,.28)' : 'none',
          boxShadow: inverted ? 'none' : '0 6px 14px -6px rgba(30,58,95,.55)',
        }}
      >
        <EventNoteRounded sx={{ fontSize: size * 0.56 }} />
      </Box>
      {showName && (
        <Typography
          variant="h6"
          component="span"
          sx={{
            fontWeight: 700,
            letterSpacing: '-0.02em',
            color: inverted ? '#fff' : 'text.primary',
          }}
        >
          {APP_NAME}
        </Typography>
      )}
    </Box>
  );
}
