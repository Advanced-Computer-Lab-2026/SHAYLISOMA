import Box from '@mui/material/Box';
import { motion } from 'motion/react';
import { labelFor } from '../../constants/labels';
import { spring } from '../../motion';
import { slotTones } from '../../theme/tokens';

/**
 * One lecture / tutorial / lab in a timetable (Persons 7 & 8: weekly schedule, Reqs 31–34).
 *
 *   <SlotBlock code="DMET 704" type="TUTORIAL" room="C3.201" time="13:45" />
 *   <SlotBlock code="DMET 704" type="TUTORIAL" room="C3.201" state="next" />   // up next
 *   <SlotBlock ... state="past" />                                             // already happened today
 *
 * Put it straight into a CSS-grid cell: `sx={{ gridColumn: 3, gridRow: '2 / span 2' }}`.
 */
export default function SlotBlock({ code, type = 'LECTURE', room, time, state, onClick, sx }) {
  const tone = slotTones[type] ?? slotTones.LECTURE;
  const next = state === 'next';

  return (
    <Box
      component={motion.div}
      whileHover={onClick ? { y: -2 } : undefined}
      transition={spring.snappy}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-label={`${code} ${labelFor(type)}${room ? `, room ${room}` : ''}${time ? `, ${time}` : ''}`}
      sx={{
        position: 'relative',
        borderRadius: '12px',
        px: 1.25,
        py: 0.75,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        gap: '2px',
        minHeight: 40,
        overflow: 'hidden',
        cursor: onClick ? 'pointer' : 'default',
        fontFamily: (theme) => theme.typography.mono.fontFamily,
        bgcolor: next ? 'primary.main' : tone.bg,
        color: next ? '#FFFFFF' : tone.fg,
        opacity: state === 'past' ? 0.5 : 1,
        boxShadow: next ? '0 0 0 2px #FFFFFF, 0 0 0 4px #E2001A' : 'none',
        ...sx,
      }}
    >
      <Box
        component="span"
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 0.75,
          fontSize: '0.75rem',
          fontWeight: 600,
        }}
      >
        <Box
          component="span"
          aria-hidden
          sx={{
            width: 6,
            height: 6,
            borderRadius: '50%',
            flexShrink: 0,
            bgcolor: next ? '#FFC20E' : tone.dot,
          }}
        />
        {code}
      </Box>
      {(room || time) && (
        <Box component="span" sx={{ fontSize: '0.6875rem', opacity: 0.8, whiteSpace: 'nowrap' }}>
          {[time, room].filter(Boolean).join(' · ')}
        </Box>
      )}
    </Box>
  );
}
