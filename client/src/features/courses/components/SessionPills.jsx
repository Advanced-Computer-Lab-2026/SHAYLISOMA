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

/** The sessions a course meets each week: a pill per type with hours (2 hours = 1 session). */
export default function SessionPills({ course, counts = false }) {
  const types = [
    ['LECTURE', course.lectureHours, 'Lecture'],
    ['TUTORIAL', course.tutorialHours, 'Tutorial'],
    ['LAB', course.labHours, 'Lab'],
  ].filter(([, hours]) => Number(hours) > 0);
  if (!types.length)
    return (
      <Box component="span" sx={{ color: 'text.secondary' }}>
        —
      </Box>
    );
  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, maxWidth: 120 }}>
      {types.map(([type, hours, label]) => (
        <SessionPill key={type} type={type} title={`${label}: ${hours} h a week`}>
          {counts ? `${label} ×${Math.max(1, Math.round(Number(hours) / 2))}` : undefined}
        </SessionPill>
      ))}
    </Box>
  );
}
