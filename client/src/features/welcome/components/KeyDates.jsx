import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { glass, monoFamily, palette } from '../../../theme/tokens';
import { formatDate } from '../../../utils/format';
import { keyDateTiles } from '../welcomeData';
import { enter, loop, pulse } from '../welcomeMotion';

/** The current term's key dates, from the real academic term, with the next one highlighted. */
export default function KeyDates({ term }) {
  const tiles = keyDateTiles(term);
  if (!tiles.length) return null;
  const today = formatDate(new Date());

  return (
    <Box
      component="section"
      id="dates"
      sx={{ maxWidth: 1120, mx: 'auto', px: 2, ...enter('word', 900) }}
    >
      <Box
        sx={{
          ...glass.card,
          borderRadius: '24px',
          p: '18px 20px',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            gap: 1.5,
            flexWrap: 'wrap',
          }}
        >
          {/* The dialog title already says "Key dates" */}
          <Typography sx={{ fontSize: 15, fontWeight: 600 }}>{term.name}</Typography>
          <Typography sx={{ fontSize: 12, color: palette.ink[500] }}>Today · {today}</Typography>
        </Box>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: 1.25,
          }}
        >
          {tiles.map((tile, i) => (
            <Box
              key={tile.label}
              sx={{
                display: 'flex',
                flexDirection: 'column',
                gap: 0.75,
                p: '12px 14px',
                borderRadius: '16px',
                bgcolor: tile.highlight ? 'rgba(255,255,255,.8)' : 'rgba(255,255,255,.35)',
                border: `1px solid ${tile.highlight ? 'rgba(10,132,255,.35)' : 'rgba(255,255,255,.7)'}`,
                ...enter('rise', 1000 + i * 70),
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box
                  component="span"
                  sx={{
                    width: 8,
                    height: 8,
                    flex: 'none',
                    borderRadius: '50%',
                    bgcolor: tile.past
                      ? '#30d158'
                      : tile.highlight
                        ? '#0a84ff'
                        : 'rgba(118,118,128,.35)',
                    ...(tile.highlight && loop(`${pulse} 2s ease-out infinite`)),
                  }}
                />
                <Box
                  component="span"
                  sx={{
                    fontFamily: monoFamily,
                    fontSize: 12,
                    fontWeight: 600,
                    color: tile.past ? palette.ink[500] : palette.ink[900],
                  }}
                >
                  {tile.date}
                </Box>
              </Box>
              <Box
                component="span"
                sx={{
                  fontSize: 13,
                  fontWeight: 500,
                  color: tile.past ? palette.ink[500] : palette.ink[900],
                }}
              >
                {tile.label}
              </Box>
              <Box
                component="span"
                sx={{
                  fontSize: 11,
                  fontWeight: tile.highlight ? 600 : 400,
                  color: tile.past ? '#1f7a3a' : tile.highlight ? '#0a6fd8' : palette.ink[500],
                }}
              >
                {tile.when}
              </Box>
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  );
}
