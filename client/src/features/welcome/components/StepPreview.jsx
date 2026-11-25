import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { glass, monoFamily, palette, subjectFor, tones } from '../../../theme/tokens';
import { DAYS, PREVIEW_BLOCKS } from '../welcomeData';
import { enter } from '../welcomeMotion';

/** "What you'll see": a mock of the screen for the current step. Re-mount it to replay. */
export default function StepPreview({ pv, minHeight, order }) {
  const tone = tones[pv.tone] ?? tones.gray;
  const blocks = PREVIEW_BLOCKS.slice(0, pv.grid);

  return (
    <Box
      sx={{
        ...glass.card,
        // the card rim, with a deeper drop shadow than other cards
        boxShadow:
          'inset 0 1.5px 1px rgba(255,255,255,1), inset 0 -1px 1px rgba(255,255,255,.55), inset 0 0 24px rgba(255,255,255,.28), 0 20px 50px rgba(30,40,80,.10)',
        order,
        position: 'relative',
        overflow: 'hidden',
        minHeight,
        borderRadius: '28px',
        p: '26px',
        display: 'flex',
        flexDirection: 'column',
        gap: '18px',
        textAlign: 'left',
      }}
    >
      <Box aria-hidden sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
        {[0, 1, 2].map((i) => (
          <Box
            key={i}
            sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: 'rgba(0,0,0,.1)' }}
          />
        ))}
        <Box sx={{ flex: 1 }} />
        <Typography sx={{ fontSize: 11, color: palette.ink[500] }}>What you&apos;ll see</Typography>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75, ...enter('word', 0) }}>
        <Typography sx={{ fontSize: 12, fontWeight: 500, color: palette.ink[500] }}>
          {pv.eyebrow}
        </Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap' }}>
          <Typography sx={{ fontSize: 24, fontWeight: 600, letterSpacing: '-0.03em' }}>
            {pv.title}
          </Typography>
          <Box
            component="span"
            sx={{
              fontSize: 12,
              fontWeight: 500,
              px: 1.25,
              py: '3px',
              borderRadius: 999,
              bgcolor: tone.bg,
              color: tone.fg,
            }}
          >
            {pv.chip}
          </Box>
        </Box>
      </Box>

      {blocks.length > 0 && (
        <Box aria-hidden sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)' }}>
            {DAYS.map((day) => (
              <Box
                key={day}
                component="span"
                sx={{
                  textAlign: 'center',
                  fontSize: 10,
                  fontWeight: 600,
                  letterSpacing: '.08em',
                  color: palette.ink[400],
                }}
              >
                {day}
              </Box>
            ))}
          </Box>
          <Box
            sx={{
              position: 'relative',
              height: 200,
              borderRadius: '12px',
              background:
                'repeating-linear-gradient(90deg, rgba(0,0,0,.035) 0 1px, transparent 1px calc(100% / 6)), repeating-linear-gradient(180deg, rgba(0,0,0,.03) 0 1px, transparent 1px 25%)',
            }}
          >
            {blocks.map(([code, kind, dayIndex, row], i) => {
              const tint = subjectFor(code);
              const moved = pv.swap && i === 3;
              const [prefix, num] = code.split(' ');
              return (
                <Box
                  key={`${code}-${kind}`}
                  sx={{
                    position: 'absolute',
                    left: `calc(${moved ? 4 : dayIndex} * 100% / 6 + 3px)`,
                    top: `calc(${row} * 25% + 3px)`,
                    width: 'calc(100% / 6 - 6px)',
                    height: 'calc(25% - 6px)',
                    boxSizing: 'border-box',
                    p: '4px 6px',
                    borderRadius: '9px',
                    bgcolor: pv.solid ? tint.solid : tint.bg,
                    color: pv.solid ? '#fff' : tint.fg,
                    border: moved ? '2px dashed #ff9f0a' : '1px solid rgba(255,255,255,.85)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    overflow: 'hidden',
                    ...enter('pop', 150 + i * 70),
                  }}
                >
                  <Box
                    component="span"
                    sx={{
                      display: 'flex',
                      flexDirection: 'column',
                      fontFamily: monoFamily,
                      fontSize: 10,
                      lineHeight: 1.15,
                      fontWeight: 600,
                    }}
                  >
                    <Box component="span" sx={{ opacity: 0.7, fontWeight: 500 }}>
                      {prefix}
                    </Box>
                    <span>{num}</span>
                  </Box>
                  <Box component="span" sx={{ fontSize: 9, opacity: 0.7 }}>
                    {kind}
                  </Box>
                </Box>
              );
            })}
          </Box>
        </Box>
      )}

      <Box sx={{ display: 'flex', flexDirection: 'column' }}>
        {pv.rows.map(([label, meta, dot], i) => (
          <Box
            key={label}
            sx={{
              display: 'grid',
              gridTemplateColumns: '8px minmax(0, 1fr) auto',
              gap: 1.5,
              alignItems: 'center',
              py: 1.25,
              px: 0.5,
              borderTop: '1px solid rgba(0,0,0,.05)',
              ...enter('rise', 300 + i * 90),
            }}
          >
            <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: dot }} />
            <Typography sx={{ fontSize: 13, fontWeight: 500 }}>{label}</Typography>
            <Typography sx={{ fontSize: 12, color: palette.ink[500], fontFamily: monoFamily }}>
              {meta}
            </Typography>
          </Box>
        ))}
      </Box>

      <Box sx={{ flex: 1 }} />
      {pv.actions.length > 0 && (
        <Box aria-hidden sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          {pv.actions.map(([label, primary], i) => (
            <Box
              key={label}
              component="span"
              sx={{
                height: 38,
                px: 2,
                display: 'inline-flex',
                alignItems: 'center',
                borderRadius: 999,
                fontSize: 13,
                fontWeight: 500,
                bgcolor: primary ? palette.ink[900] : 'rgba(255,255,255,.7)',
                color: primary ? '#fff' : palette.ink[900],
                border: primary ? 'none' : '1px solid rgba(255,255,255,.95)',
                ...enter('pop', 450 + i * 80),
              }}
            >
              {label}
            </Box>
          ))}
        </Box>
      )}
    </Box>
  );
}
