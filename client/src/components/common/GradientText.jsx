import Box from '@mui/material/Box';
import { liveTextGradient } from '../../theme/tokens';

/**
 * The live gradient on text. ONLY for large headings (≥ 24px): it doesn't meet contrast on small text.
 *   <Typography variant="h3">Your schedule is <GradientText>ready for review.</GradientText></Typography>
 */
export default function GradientText({ children, sx }) {
  return (
    <Box
      component="span"
      sx={{
        background: liveTextGradient,
        WebkitBackgroundClip: 'text',
        backgroundClip: 'text',
        color: 'transparent',
        WebkitBoxDecorationBreak: 'clone',
        boxDecorationBreak: 'clone',
        ...sx,
      }}
    >
      {children}
    </Box>
  );
}
