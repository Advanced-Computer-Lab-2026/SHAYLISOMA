import Box from '@mui/material/Box';
import { motion } from 'motion/react';
import { labelFor } from '../../constants/labels';
import { spring } from '../../motion';
import { liquid, monoFamily, slotTones } from '../../theme/tokens';

/**
 * One lecture / tutorial / lab in a timetable (Persons 7 & 8: weekly schedule, Reqs 31–34).
 * The course NAME leads; the code sits under it, smaller, then time and room.
 *
 *   <SlotBlock name="Computer Graphics" code="DMET 704" type="TUTORIAL" room="C3.201" time="13:45" />
 *   <SlotBlock ... state="next" />   // up next
 *   <SlotBlock ... state="past" />   // already happened today
 *
 * Put it straight into a CSS-grid cell: `sx={{ gridColumn: 3, gridRow: 2 }}`.
 * A glossy bead of the session colour: lecture red, tutorial rose, lab gold.
 */
export default function SlotBlock({
  name,
  code,
  type = 'LECTURE',
  room,
  time,
  state,
  onClick,
  sx,
}) {
  const tone = slotTones[type] ?? slotTones.LECTURE;
  const next = state === 'next';

  return (
    <Box
      component={motion.div}
      whileHover={{ y: -2, scale: 1.02 }}
      transition={spring.snappy}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-label={`${name ? `${name}, ` : ''}${code} ${labelFor(type)}${room ? `, room ${room}` : ''}${time ? `, ${time}` : ''}`}
      sx={{
        position: 'relative',
        borderRadius: '14px',
        px: 1.25,
        py: 1,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        gap: '3px',
        minHeight: 56,
        minWidth: 0,
        overflow: 'hidden',
        cursor: onClick ? 'pointer' : 'default',
        bgcolor: next ? '#111111' : tone.bg,
        backgroundImage: liquid.gloss,
        color: next ? '#FFFFFF' : tone.fg,
        opacity: state === 'past' ? 0.5 : 1,
        border: '1px solid rgba(255,255,255,.35)',
        boxShadow: next
          ? `${liquid.glossInset}, 0 0 0 2px #FFFFFF, 0 0 0 4px #E2001A, 0 10px 20px -8px rgba(226,0,26,.55)`
          : `${liquid.glossInset}, 0 8px 16px -10px rgba(20,20,30,.35)`,
        ...sx,
      }}
    >
      <Box
        component="span"
        sx={{
          display: '-webkit-box',
          WebkitLineClamp: 2,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
          fontSize: '0.8125rem',
          fontWeight: 600,
          lineHeight: 1.25,
          letterSpacing: '-0.01em',
        }}
      >
        {name ?? code}
      </Box>
      {name && (
        <Box
          component="span"
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 0.625,
            fontFamily: monoFamily,
            fontSize: '0.6875rem',
            fontWeight: 500,
            opacity: 0.85,
            whiteSpace: 'nowrap',
          }}
        >
          <Box
            component="span"
            aria-hidden
            sx={{
              width: 5,
              height: 5,
              borderRadius: '50%',
              flexShrink: 0,
              bgcolor: next ? '#FFC20E' : tone.dot,
            }}
          />
          {code}
        </Box>
      )}
      {(room || time) && (
        <Box
          component="span"
          sx={{ fontFamily: monoFamily, fontSize: '0.625rem', opacity: 0.75, whiteSpace: 'nowrap' }}
        >
          {[time, room].filter(Boolean).join(' · ')}
        </Box>
      )}
    </Box>
  );
}
