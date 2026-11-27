import Box from '@mui/material/Box';
import { sessionTone } from '../../../theme/tokens';

const SHORT = { LECTURE: 'Lec', TUTORIAL: 'Tut', LAB: 'Lab' };

/** A small solid pill in a session colour (red lecture, rose tutorial, gold lab). */
export function SessionPill({ type, children, title }) {
  const tone = sessionTone(type);
  return (
    <Box
      component="span"
      title={title}
      sx={{
        display: 'inline-block',
        borderRadius: '7px',
        px: 0.875,
        py: 0.25,
        fontSize: 12,
        fontWeight: 600,
        lineHeight: 1.35,
        bgcolor: tone.bg,
        color: tone.fg,
        whiteSpace: 'nowrap',
      }}
    >
      {children ?? SHORT[type]}
    </Box>
  );
}
