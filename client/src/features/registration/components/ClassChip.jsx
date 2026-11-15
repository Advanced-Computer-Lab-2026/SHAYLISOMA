import Box from '@mui/material/Box';
import { labelFor } from '../../../constants/labels';
import { sessionTone } from '../../../theme/tokens';

const SHORT = { LECTURE: 'Lec', TUTORIAL: 'Tut', LAB: 'Lab' };

/** A small solid chip in the session colour: "Lec 1", or "Lecture 1" when `long`. */
export default function ClassChip({ type, group, long = false, sx }) {
  const tone = sessionTone(type);
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-block',
        borderRadius: '9px',
        px: '9px',
        py: '4px',
        fontSize: 12,
        fontWeight: 600,
        lineHeight: 1.4,
        whiteSpace: 'nowrap',
        bgcolor: tone.bg,
        color: tone.fg,
        ...sx,
      }}
    >
      {long ? labelFor(type) : (SHORT[type] ?? labelFor(type))}
      {group !== undefined && group !== null ? ` ${group}` : ''}
    </Box>
  );
}
