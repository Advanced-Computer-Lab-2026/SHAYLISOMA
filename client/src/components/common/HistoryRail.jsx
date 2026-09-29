import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { Stagger, StaggerItem } from '../../motion';
import { palette, tones } from '../../theme/tokens';

const DOT = {
  ink: { background: palette.ink[900] },
  live: { background: 'linear-gradient(135deg, #7C5CFF, #3B82F6)' },
  success: { background: tones.success.dot },
  warning: { background: '#FFFFFF', border: `2px solid ${tones.warning.dot}` },
  error: { background: tones.error.dot },
  special: { background: '#FFFFFF', border: `2px solid ${tones.special.dot}` },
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
            sx={{ display: 'flex', gap: 1.75 }}
          >
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                width: 12,
                flexShrink: 0,
              }}
            >
              <Box
                sx={{
                  width: 12,
                  height: 12,
                  mt: '5px',
                  borderRadius: '50%',
                  boxSizing: 'border-box',
                  ...(DOT[item.tone] ?? DOT.ink),
                }}
              />
              {!last && (
                <Box
                  sx={{ width: 2, flexGrow: 1, my: 0.5, borderRadius: 2, bgcolor: 'grey.100' }}
                />
              )}
            </Box>
            <Box sx={{ pb: last ? 0 : 2.25, minWidth: 0 }}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {item.title}
              </Typography>
              {item.detail && (
                <Typography variant="body2" sx={{ color: 'text.secondary', mt: 0.25 }}>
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
                    letterSpacing: '0.04em',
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
