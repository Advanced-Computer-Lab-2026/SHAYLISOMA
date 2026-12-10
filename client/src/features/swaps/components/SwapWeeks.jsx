import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { useState } from 'react';
import { rowRule } from '../../../components/layout/surfaceTokens';
import WeeklySchedule from '../../schedules/components/WeeklySchedule';

const timetableWidth = 640;

function calendarItems(items = []) {
  // Anonymous Double Switch comparisons omit slot IDs. The calendar only needs local keys.
  return items.map((item, courseIndex) => ({
    ...item,
    slots: item.slots.map((slot, slotIndex) =>
      slot && (slot._id === undefined || slot._id === null)
        ? { ...slot, _id: `preview-${courseIndex}-${slotIndex}` }
        : slot,
    ),
  }));
}

export default function SwapWeeks({ current, desired, currentLabel, desiredLabel }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Box
      component="details"
      onToggle={(event) => setIsOpen(event.currentTarget.open)}
      sx={{ mt: 1, pt: 1, borderTop: rowRule }}
    >
      <Box
        component="summary"
        sx={{
          cursor: 'pointer',
          color: 'accent.700',
          fontSize: 13,
          fontWeight: 600,
          '&:focus-visible': { outline: '2px solid', outlineColor: 'accent.500' },
        }}
      >
        Show both weeks
      </Box>
      {isOpen && (
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, ${timetableWidth}px), 1fr))`,
            gap: 2,
            mt: 1.5,
          }}
        >
          {[
            [currentLabel, current],
            [desiredLabel, desired],
          ].map(([label, group]) => (
            <Box key={label} role="group" aria-label={label} sx={{ minWidth: 0 }}>
              <Typography variant="body2" sx={{ mb: 0.75, fontWeight: 600 }}>
                {label}
              </Typography>
              <WeeklySchedule
                items={calendarItems(group.items)}
                framed={false}
                laneHeight={80}
                minWidth={timetableWidth}
                wrapNames
              />
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
}
