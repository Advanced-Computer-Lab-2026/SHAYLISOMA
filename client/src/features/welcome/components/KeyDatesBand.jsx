import Box from '@mui/material/Box';
import { useEffect, useRef, useState } from 'react';
import { displayFamily, glass, monoFamily } from '../../../theme/tokens';
import { formatDate } from '../../../utils/format';
import { keyDateTiles } from '../welcomeData';
import { spotlight } from '../welcomeMotion';

/** Counts from 0 to `target` (ease-out, 1.4s) once `ref` scrolls into view. */
function useCountUp(target, ref) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el || !target) return undefined;
    let raf = 0;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        const t0 = performance.now();
        const tick = (t) => {
          const k = Math.min(1, (t - t0) / 1400);
          setValue(Math.round(target * (1 - (1 - k) ** 3)));
          if (k < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [target, ref]);
  return value;
}

/**
 * The current term's key dates: a dark card counting down to the next one, and a chip per date
 * (done, next, later). Real dates from the academic term.
 */
export default function KeyDatesBand({ term }) {
  const ref = useRef(null);
  const tiles = keyDateTiles(term);
  // Count down to the next date that isn't today; a date that is today goes in the eyebrow
  const today = tiles.find((tile) => tile.days === 0);
  const next = tiles.find((tile) => tile.days > 0);
  const count = useCountUp(next?.days ?? 0, ref);
  if (!tiles.length) return null;

  const big = next
    ? {
        eyebrow: today ? `Today · ${today.label}` : 'Coming up',
        count,
        unit: next.days === 1 ? 'day' : 'days',
        label: `until ${next.label.toLowerCase()}`,
      }
    : { eyebrow: term.name, count: '✓', unit: '', label: today ? `${today.label} today` : 'Every key date has passed' };

  return (
    <Box ref={ref} component="section" aria-label="Key dates" sx={{ maxWidth: 1200, mx: 'auto', px: 2 }}>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0,1fr)',
          '@media (min-width: 900px)': { gridTemplateColumns: 'minmax(260px,.8fr) minmax(0,2fr)' },
          gap: 1.5,
        }}
      >
        <Box
          data-spot
          sx={{
            position: 'relative',
            overflow: 'hidden',
            borderRadius: '28px',
            p: '24px 26px',
            bgcolor: '#111111',
            color: '#FFFFFF',
            display: 'flex',
            flexDirection: 'column',
            gap: 0.75,
            justifyContent: 'space-between',
            minHeight: 170,
          }}
        >
          <Box sx={spotlight('rgba(226,0,26,.35)', 320)} />
          <Box
            sx={{
              position: 'absolute',
              right: -60,
              bottom: -80,
              width: 240,
              height: 240,
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(255,194,14,.45), transparent 65%)',
              pointerEvents: 'none',
            }}
          />
          <Box component="span" sx={{ position: 'relative', fontSize: 12, fontWeight: 500, color: '#A6A6A6' }}>
            {big.eyebrow}
          </Box>
          <Box sx={{ position: 'relative', display: 'flex', alignItems: 'baseline', gap: 1.25 }}>
            <Box
              component="span"
              sx={{
                fontFamily: displayFamily,
                fontSize: 76,
                fontWeight: 600,
                letterSpacing: '-0.06em',
                lineHeight: 0.9,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {big.count}
            </Box>
            <Box component="span" sx={{ fontSize: 16, color: '#CFCFCF' }}>
              {big.unit}
            </Box>
          </Box>
          <Box component="span" sx={{ position: 'relative', fontSize: 14, color: '#E8E8E8' }}>
            {big.label}
          </Box>
        </Box>

        <Box sx={{ ...glass.card, borderRadius: '28px', p: '18px 20px', display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1.5, flexWrap: 'wrap' }}>
            <Box component="span" sx={{ fontSize: 15, fontWeight: 600 }}>
              Key dates · {term.name}
            </Box>
            <Box component="span" sx={{ fontSize: 12, color: '#8A8A8A' }}>
              Today · {formatDate(new Date())}
            </Box>
          </Box>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
              gap: 1,
              flex: 1,
            }}
          >
            {tiles.map((tile) => (
              <Box
                key={tile.label}
                sx={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 0.5,
                  p: 1.5,
                  borderRadius: '16px',
                  bgcolor: tile.highlight ? '#FFFFFF' : 'rgba(255,255,255,.45)',
                  border: `1px solid ${tile.highlight ? 'rgba(226,0,26,.35)' : 'rgba(255,255,255,.9)'}`,
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
                  <Box
                    component="span"
                    sx={{
                      width: 7,
                      height: 7,
                      flex: 'none',
                      borderRadius: '50%',
                      bgcolor: tile.past ? '#1FBF75' : tile.highlight ? '#E2001A' : 'rgba(17,17,17,.2)',
                    }}
                  />
                  <Box
                    component="span"
                    sx={{ fontFamily: monoFamily, fontSize: 11, fontWeight: 600, color: tile.past ? '#8A8A8A' : '#111111' }}
                  >
                    {tile.date}
                  </Box>
                </Box>
                <Box component="span" sx={{ fontSize: 13, fontWeight: 500, color: tile.past ? '#8A8A8A' : '#111111' }}>
                  {tile.label}
                </Box>
                <Box
                  component="span"
                  sx={{
                    fontSize: 11,
                    fontWeight: tile.highlight ? 600 : 400,
                    color: tile.past ? '#137A4B' : tile.highlight ? '#B8001A' : '#8A8A8A',
                  }}
                >
                  {tile.when}
                </Box>
              </Box>
            ))}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
