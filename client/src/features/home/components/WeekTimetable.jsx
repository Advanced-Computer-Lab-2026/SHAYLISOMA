import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { motion } from 'motion/react';
import { ease } from '../../../motion';
import { subjectFor } from '../../../theme/tokens';

const DAYS = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu'];
const SLOT_TIMES = ['08:15', '10:00', '11:45', '13:45', '15:30'];
const KIND_SHORT = { LECTURE: 'Lec', TUTORIAL: 'Tut', LAB: 'Lab' };

/**
 * The GUC week (Sat–Thu × 5 slots). `blocks`: [{ code: 'CSEN 301', type: 'LECTURE', day: 0–5,
 * slot: 0–4 }]. With no blocks it shows the empty grid and `emptyText` (schedules arrive in Sprint 2).
 */
export default function WeekTimetable({ blocks = [], highlightDay = 0, emptyText }) {
  const empty = blocks.length === 0;

  return (
    <Box
      sx={{
        flex: 1,
        display: 'grid',
        gridTemplateColumns: '44px minmax(0, 1fr)',
        gridTemplateRows: 'auto 1fr',
        gap: '8px 6px',
        minHeight: 260,
      }}
    >
      <span />
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)' }}>
        {DAYS.map((day, index) => (
          <Box
            key={day}
            component="span"
            sx={{
              textAlign: 'center',
              fontSize: 10,
              fontWeight: 600,
              letterSpacing: '.08em',
              textTransform: 'uppercase',
              color: index === highlightDay && !empty ? 'accent.600' : 'text.disabled',
            }}
          >
            {day}
          </Box>
        ))}
      </Box>
      <Box sx={{ display: 'grid', gridTemplateRows: 'repeat(5, 1fr)' }}>
        {SLOT_TIMES.map((time) => (
          <Typography
            key={time}
            variant="mono"
            sx={{ fontSize: 10, color: 'text.disabled', pt: 0.5 }}
          >
            {time}
          </Typography>
        ))}
      </Box>
      <Box
        sx={{
          position: 'relative',
          borderRadius: '12px',
          background:
            'repeating-linear-gradient(90deg, rgba(0,0,0,.035) 0 1px, transparent 1px calc(100% / 6)), repeating-linear-gradient(180deg, rgba(0,0,0,.03) 0 1px, transparent 1px 20%)',
        }}
      >
        {!empty && (
          <Box
            sx={{
              position: 'absolute',
              left: `calc(${highlightDay} * 100% / 6)`,
              top: 0,
              bottom: 0,
              width: 'calc(100% / 6)',
              borderRadius: '12px',
              bgcolor: 'rgba(10,132,255,.06)',
            }}
          />
        )}
        {blocks.map((block, index) => {
          const tint = subjectFor(block.code);
          const [prefix, number] = String(block.code).split(' ');
          return (
            <Box
              key={`${block.code}-${block.type}-${block.day}-${block.slot}`}
              component={motion.div}
              initial={{ opacity: 0, scale: 0.4 }}
              animate={{ opacity: 1, scale: 1 }}
              whileHover={{ scale: 1.04 }}
              transition={{ duration: 0.5, ease: ease.overshoot, delay: 0.5 + index * 0.06 }}
              sx={{
                position: 'absolute',
                left: `calc(${block.day} * 100% / 6 + 3px)`,
                top: `calc(${block.slot} * 20% + 3px)`,
                width: 'calc(100% / 6 - 6px)',
                height: 'calc(20% - 6px)',
                boxSizing: 'border-box',
                p: '4px 6px',
                borderRadius: '9px',
                bgcolor: tint.bg,
                color: tint.fg,
                border: '1px solid rgba(255,255,255,.85)',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                overflow: 'hidden',
              }}
            >
              <Typography variant="mono" sx={{ fontSize: 10, lineHeight: 1.15, fontWeight: 600 }}>
                <Box component="span" sx={{ display: 'block', opacity: 0.75, fontWeight: 500 }}>
                  {prefix}
                </Box>
                {number}
              </Typography>
              <Box component="span" sx={{ fontSize: 9, opacity: 0.7 }}>
                {KIND_SHORT[block.type] ?? block.type}
              </Box>
            </Box>
          );
        })}
        {empty && emptyText && (
          <Box
            sx={{
              position: 'absolute',
              inset: 0,
              display: 'grid',
              placeItems: 'center',
              p: 3,
              textAlign: 'center',
            }}
          >
            <Typography sx={{ fontSize: 13, color: 'text.secondary', maxWidth: 280 }}>
              {emptyText}
            </Typography>
          </Box>
        )}
      </Box>
    </Box>
  );
}
