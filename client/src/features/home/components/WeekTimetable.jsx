import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import SlotBlock from '../../../components/common/SlotBlock';
import { FadeIn } from '../../../motion';
import { liquid, progressColor } from '../../../theme/tokens';

const DAYS = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu'];
const SLOT_TIMES = ['08:15', '10:00', '11:45', '13:45', '15:45'];

/**
 * The GUC week: days down the left, 5 slots across. `blocks`: [{ code: 'CSEN 301', name?,
 * type: 'LECTURE', day: 0–5, slot: 0–4 }]. With no blocks it shows the empty grid and `emptyText`.
 */
export default function WeekTimetable({ blocks = [], highlightDay = 0, emptyText }) {
  const empty = blocks.length === 0;

  return (
    <Box sx={{ position: 'relative', flex: 1, overflowX: 'auto' }}>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: '52px repeat(5, minmax(96px, 1fr))',
          gridTemplateRows: '28px repeat(6, 48px)',
          gap: '6px',
          minWidth: 560,
        }}
      >
        {SLOT_TIMES.map((time, i) => (
          <Typography
            key={time}
            variant="mono"
            sx={{
              gridColumn: i + 2,
              gridRow: 1,
              alignSelf: 'center',
              textAlign: 'center',
              fontSize: 12,
              color: 'text.secondary',
            }}
          >
            {time}
          </Typography>
        ))}
        {DAYS.map((day, i) => {
          const today = i === highlightDay && !empty;
          return (
            <Box
              key={day}
              sx={{
                ...(today && liquid.tile),
                gridColumn: 1,
                gridRow: i + 2,
                display: 'flex',
                alignItems: 'center',
                gap: 0.75,
                px: 1,
                borderRadius: '12px',
              }}
            >
              {today && (
                <Box
                  component="span"
                  aria-hidden
                  sx={{ width: 6, height: 6, borderRadius: '50%', background: progressColor }}
                />
              )}
              <Typography
                sx={{
                  fontSize: 13,
                  fontWeight: today ? 700 : 500,
                  color: today ? 'accent.700' : 'text.primary',
                }}
              >
                {day}
              </Typography>
            </Box>
          );
        })}
        {/* Empty slots: faint glass wells */}
        {DAYS.flatMap((day, d) =>
          SLOT_TIMES.map((time, s) => (
            <Box
              key={`${day}-${time}`}
              sx={{
                ...liquid.groove,
                gridColumn: s + 2,
                gridRow: d + 2,
                borderRadius: '12px',
                opacity: 0.55,
              }}
            />
          )),
        )}
        {blocks.map((block, index) => (
          <FadeIn
            key={`${block.code}-${block.type}-${block.day}-${block.slot}`}
            variant="pop"
            delay={0.3 + index * 0.05}
            sx={{ gridColumn: block.slot + 2, gridRow: block.day + 2, display: 'grid' }}
          >
            <SlotBlock
              name={block.name}
              code={block.code}
              type={block.type}
              sx={{ minHeight: 0, py: 0.5, '& > span:first-of-type': { WebkitLineClamp: 1 } }}
            />
          </FadeIn>
        ))}
      </Box>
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
          <Typography
            sx={{
              ...liquid.tile,
              fontSize: 14,
              px: 2,
              py: 1.25,
              borderRadius: '14px',
              maxWidth: 320,
            }}
          >
            {emptyText}
          </Typography>
        </Box>
      )}
    </Box>
  );
}
