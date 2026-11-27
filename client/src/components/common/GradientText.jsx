import Box from '@mui/material/Box';
import { progressColor } from '../../theme/tokens';

export default function GradientText({ children, sx }) {
  return (
    <Box
      component="span"
      sx={{
        color: progressColor,
        ...sx,
      }}
    >
      {children}
    </Box>
  );
}
