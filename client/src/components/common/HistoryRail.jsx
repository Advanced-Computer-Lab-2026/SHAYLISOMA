import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { Stagger, StaggerItem } from '../../motion';
import { gradient, liquid, tones } from '../../theme/tokens';

// Every event is a glass bead: a coloured, glossy bead for decisions, a clear one with a
// coloured core for waiting / special events
const solid = (fill, glow) => ({
  backgroundImage: `${liquid.gloss}, ${fill}`,
  boxShadow: `${liquid.glossInset}, 0 0 0 3px rgba(255,255,255,.75), 0 0 12px ${glow}`,
});
const clear = (core) => ({
  ...liquid.tile,
  '&::after': {
    content: '""',
    position: 'absolute',
    inset: 4,
    borderRadius: '50%',
    background: core,
  },
});
const DOT = {
  ink: solid('linear-gradient(180deg, #3A3A40, #0B0B0D)', 'rgba(0,0,0,.25)'),
  live: solid(gradient.progress, 'rgba(226,0,26,.4)'),
  success: solid(`linear-gradient(180deg, #5BE38F, ${tones.success.solid})`, tones.success.glow),
  warning: clear(tones.warning.solid),
  error: solid(`linear-gradient(180deg, #FF7A70, ${tones.error.solid})`, tones.error.glow),
  special: clear(tones.special.solid),
};

/**
 * Vertical timeline for history: request decisions, schedule processing/reopening (Reqs 95, 123).
 *
 *   <HistoryRail items={[
 *     { title: 'Schedule processed · v2', meta: 'KARIM MANSOUR · 26 SEP 14:02', tone: 'ink' },
 *     { title: 'Reopened: wrong lab group', meta: 'MONA HASSAN · 24 SEP 10:31', tone: 'special' },
 *   ]} />
 * Newest first. `meta` is shown in mono; `detail` (optional) is a second line of body text.
 */
export default function HistoryRail({ items, sx }) {
  return (
    <Stagger component="ol" sx={{ listStyle: 'none', m: 0, p: 0, ...sx }}>
      {items.map((item, index) => {
        const last = index === items.length - 1;
        return (
          <StaggerItem
            key={`${item.title}-${index}`}
            index={index}
            component="li"
            sx={{ display: 'flex', gap: 2 }}
          >
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                width: 16,
                flexShrink: 0,
              }}
            >
              <Box
                sx={{
                  position: 'relative',
                  width: 16,
                  height: 16,
                  mt: '3px',
                  borderRadius: '50%',
                  boxSizing: 'border-box',
                  ...(DOT[item.tone] ?? DOT.ink),
                }}
              />
              {!last && (
                <Box
                  sx={{ width: 6, flexGrow: 1, my: 0.75, borderRadius: 999, ...liquid.groove }}
                />
              )}
            </Box>
            <Box sx={{ pb: last ? 0 : 2.5, minWidth: 0 }}>
              <Typography sx={{ fontSize: '0.9375rem', fontWeight: 600, lineHeight: 1.35 }}>
                {item.title}
              </Typography>
              {item.detail && (
                <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary', mt: 0.25 }}>
                  {item.detail}
                </Typography>
              )}
              {item.meta && (
                <Typography
                  variant="mono"
                  sx={{
                    display: 'block',
                    mt: 0.5,
                    fontSize: '0.6875rem',
                    color: 'text.secondary',
                    letterSpacing: '0.05em',
                  }}
                >
                  {item.meta}
                </Typography>
              )}
            </Box>
          </StaggerItem>
        );
      })}
    </Stagger>
  );
}
