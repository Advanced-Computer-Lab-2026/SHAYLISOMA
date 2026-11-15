import Box from '@mui/material/Box';
import { displayFamily, monoFamily } from '../../../theme/tokens';
import { ICON } from '../welcomeData';
import { caret, onHover, pulse, revealIn, spin, spinReverse, spotlight } from '../welcomeMotion';
import { Headline, Icon } from './landingParts';

// Grid placement per width: [column, row] for tiles 1–7 (≥1000px: 5 columns, two rows)
const PLACE = [
  ['2 / 3', '1'],
  ['3 / 4', '1'],
  ['4 / 5', '1'],
  ['5 / 6', '1'],
  ['1 / 2', '2'],
  ['2 / 4', '2'],
  ['4 / 6', '2'],
];
const WIDE = '@media (min-width: 1000px)';
const SMALL = '@media (max-width: 639.95px)';

const CHECKS = [
  ['Transcript reviewed', true, 0],
  ['Credit hours checked', false, 14],
  ['Electives confirmed', false, 28],
];
const ORBIT = ['NH', 'SY', 'OK', 'MF', 'AD', 'YM'].map((t, i) => {
  const a = ((i * 60 - 90) * Math.PI) / 180;
  const s = i % 2 ? 30 : 40;
  return {
    t,
    x: `${(50 + 50 * Math.cos(a)).toFixed(2)}%`,
    y: `${(50 + 50 * Math.sin(a)).toFixed(2)}%`,
    s,
    bg: ['linear-gradient(140deg,#e7e7e7,#f4efdc)', 'linear-gradient(140deg,#fff2c4,#fde0d6)', 'linear-gradient(140deg,#d8f2ec,#e7e7e7)'][i % 3],
  };
});
const ADVISEES = [
  ['Pending approval', 4, '#FFC20E'],
  ['Ready for review', 3, '#E2001A'],
  ['Processed', 2, '#1FBF75'],
];
const fadeDown = {
  WebkitMaskImage: 'linear-gradient(180deg, #000 55%, transparent)',
  maskImage: 'linear-gradient(180deg, #000 55%, transparent)',
};

/** A dark bento tile with a white 5px border; `index` places it in the grid */
function Tile({ index, glow, sx, children }) {
  const [col, row] = PLACE[index];
  return (
    <Box
      data-spot
      data-reveal
      data-play
      sx={{
        gridColumn: 'auto',
        gridRow: 'auto',
        ...(index === 6 && { '@media (min-width: 640px)': { gridColumn: '1 / -1' } }),
        [WIDE]: { gridColumn: col, gridRow: row },
        [SMALL]: { gridColumn: '1 / -1' },
        position: 'relative',
        overflow: 'hidden',
        boxSizing: 'border-box',
        borderRadius: '28px',
        border: '5px solid #FFFFFF',
        background: 'linear-gradient(160deg, #1D1D1D, #111111 72%)',
        boxShadow: '0 0 0 1px rgba(17,17,17,.06), 0 24px 60px rgba(20,20,20,.18)',
        color: '#FFFFFF',
        display: 'flex',
        flexDirection: 'column',
        translate: '0 calc(var(--so, 0) * -5px)',
        ...revealIn(),
        ...sx,
      }}
    >
      <Box sx={{ ...spotlight(glow, 260), zIndex: 1 }} />
      {children}
    </Box>
  );
}

function Caption({ title, children }) {
  return (
    <Box component="p" sx={{ position: 'relative', zIndex: 3, m: 0, p: '18px 20px 0', fontSize: 14, lineHeight: 1.4, color: '#A3A3A3', textWrap: 'pretty' }}>
      <b style={{ color: '#FFFFFF', fontWeight: 600 }}>{title}</b> {children}
    </Box>
  );
}

const glowBlob = (pos, color, size = 220) => ({
  position: 'absolute',
  ...pos,
  width: size,
  height: size,
  borderRadius: '50%',
  background: `radial-gradient(circle, ${color}, transparent 65%)`,
  pointerEvents: 'none',
});

/**
 * "Everything connects": dark bento tiles, each a small live scene. `nextDate`: the next key
 * date ({ day, month, label }) for the round date tile.
 */
export default function ConnectsBento({ nextDate }) {
  return (
    <Box component="section" sx={{ maxWidth: 1200, mx: 'auto', p: '40px 16px 140px', display: 'flex', flexDirection: 'column', gap: 4.5 }}>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.75, maxWidth: 640 }}>
        <Headline>Everything connects</Headline>
        <Box component="p" sx={{ m: 0, color: '#5E5E5E', fontSize: 17, maxWidth: 540 }}>
          Your schedule, your advisor and every update stay linked, so nothing gets lost between emails.
        </Box>
      </Box>
      <Box
        aria-hidden
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0,1fr))',
          [WIDE]: { gridTemplateColumns: 'repeat(5, minmax(0,1fr))' },
          [SMALL]: { gridTemplateColumns: 'minmax(0,1fr)' },
          gridAutoRows: '230px',
          gap: 1.5,
        }}
      >
        <Tile index={0} glow="rgba(226,0,26,.3)">
          <Box sx={glowBlob({ left: -40, bottom: -60 }, 'rgba(226,0,26,.55)')} />
          <Caption title="Review your schedule.">Tick off each step with your advisor.</Caption>
          <Box sx={{ position: 'relative', zIndex: 2, flex: 1, display: 'flex', flexDirection: 'column', gap: 1, p: '16px 18px 0 30px', ...fadeDown }}>
            {CHECKS.map(([label, done, indent]) => (
              <Box
                key={label}
                sx={{
                  ml: `${indent}px`,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '9px',
                  height: 32,
                  px: '11px',
                  borderRadius: '9px',
                  bgcolor: 'rgba(255,255,255,.05)',
                  border: '1px solid rgba(255,255,255,.13)',
                  fontSize: 12,
                  color: done ? '#8A8A8A' : '#E8E8E8',
                  whiteSpace: 'nowrap',
                }}
              >
                <Box
                  component="span"
                  sx={{
                    width: 14,
                    height: 14,
                    flex: 'none',
                    boxSizing: 'border-box',
                    borderRadius: '4px',
                    border: `1.5px solid ${done ? '#E2001A' : 'rgba(255,255,255,.35)'}`,
                    bgcolor: done ? '#E2001A' : 'transparent',
                    fontSize: 9,
                    display: 'grid',
                    placeItems: 'center',
                    color: '#FFFFFF',
                  }}
                >
                  {done ? '✓' : ''}
                </Box>
                <Box component="span" sx={{ textDecoration: done ? 'line-through' : 'none' }}>
                  {label}
                </Box>
              </Box>
            ))}
          </Box>
        </Tile>

        <Tile index={1} glow="rgba(255,176,0,.3)">
          <Caption title="Plan your week.">See each class with its time and group.</Caption>
          <Box sx={{ position: 'relative', zIndex: 2, flex: 1, p: '16px 18px 0', ...fadeDown }}>
            <Box sx={{ position: 'absolute', left: 34, right: 6, top: 34, height: 90, borderRadius: '12px', border: '1px solid rgba(255,255,255,.08)', bgcolor: 'rgba(255,255,255,.03)' }} />
            <Box
              sx={{
                position: 'relative',
                display: 'flex',
                flexDirection: 'column',
                gap: 0.75,
                p: '11px 12px',
                borderRadius: '12px',
                bgcolor: '#232323',
                border: '1px solid rgba(255,255,255,.16)',
                boxShadow: '0 12px 30px rgba(0,0,0,.35)',
              }}
            >
              <Box component="span" sx={{ fontSize: 12, lineHeight: 1.3 }}>
                CSEN 501 Tutorial · Group T07
              </Box>
              <Box component="span" sx={{ fontFamily: monoFamily, fontSize: 10, color: '#A3A3A3' }}>
                Sun 10:00 – 11:30 · C7.02
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                <Box component="span" sx={{ width: 18, height: 18, borderRadius: '50%', bgcolor: '#E7E7E7', border: '2px solid #232323' }} />
                <Box component="span" sx={{ width: 18, height: 18, ml: '-10px', borderRadius: '50%', bgcolor: '#FFF2C4', border: '2px solid #232323' }} />
                <Box component="span" sx={{ fontSize: 10, color: '#A3A3A3' }}>
                  +24
                </Box>
              </Box>
            </Box>
          </Box>
        </Tile>

        <Tile
          index={2}
          glow="rgba(255,194,14,.28)"
          sx={{
            justifySelf: 'center',
            height: '100%',
            aspectRatio: '1',
            borderRadius: '50%',
            background: 'radial-gradient(circle at 50% 28%, #2E2E2E, #111111 72%)',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '2px',
          }}
        >
          <Box
            sx={{
              position: 'absolute',
              inset: 0,
              borderRadius: '50%',
              backgroundImage: 'radial-gradient(rgba(255,255,255,.08) 1px, transparent 1px)',
              backgroundSize: '6px 6px',
              WebkitMaskImage: 'radial-gradient(circle, transparent 45%, #000 75%)',
              maskImage: 'radial-gradient(circle, transparent 45%, #000 75%)',
            }}
          />
          <Box
            component="span"
            sx={{
              position: 'relative',
              zIndex: 2,
              fontFamily: displayFamily,
              fontSize: 88,
              fontWeight: 600,
              letterSpacing: '-0.06em',
              lineHeight: 0.9,
              background: 'linear-gradient(180deg, #FFFFFF 30%, #B0B0B0)',
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
              color: 'transparent',
            }}
          >
            {nextDate.day}
          </Box>
          <Box component="span" sx={{ position: 'relative', zIndex: 2, fontSize: 14, color: '#CFCFCF' }}>
            {nextDate.month}
          </Box>
          <Box component="span" sx={{ position: 'relative', zIndex: 2, fontSize: 11, color: '#FFC20E', fontWeight: 500 }}>
            {nextDate.label}
          </Box>
          <Box
            component="span"
            sx={{
              position: 'absolute',
              zIndex: 3,
              right: '6%',
              bottom: '6%',
              width: 46,
              height: 46,
              boxSizing: 'border-box',
              borderRadius: '50%',
              bgcolor: '#111111',
              border: '3px solid #FFFFFF',
              display: 'grid',
              placeItems: 'center',
              fontSize: 24,
              lineHeight: 1,
              boxShadow: '0 6px 18px rgba(0,0,0,.35)',
            }}
          >
            +
          </Box>
        </Tile>

        <Tile index={3} glow="rgba(255,194,14,.25)">
          <Box sx={glowBlob({ right: -60, top: -60 }, 'rgba(255,194,14,.35)', 200)} />
          <Caption title="Message your advisor.">Ask about a change without leaving Advisa.</Caption>
          <Box sx={{ position: 'relative', zIndex: 2, flex: 1, display: 'flex', flexDirection: 'column', gap: '7px', p: '14px 16px 12px' }}>
            <Box sx={{ alignSelf: 'flex-end', maxWidth: '80%', p: '7px 10px', borderRadius: '10px 10px 3px 10px', bgcolor: '#ECECEC', color: '#111111', fontSize: 11, lineHeight: 1.35 }}>
              <b style={{ color: '#B8001A', fontWeight: 600 }}>@Salma</b> I added DMET 502 as you asked
            </Box>
            <Box sx={{ alignSelf: 'flex-start', maxWidth: '80%', p: '7px 10px', borderRadius: '10px 10px 10px 3px', bgcolor: '#2A2A2A', fontSize: 11, lineHeight: 1.35 }}>
              <b style={{ color: '#FFC20E', fontWeight: 600 }}>@Dr. Nada</b> Thank you, accepting now
            </Box>
            <Box sx={{ mt: 'auto', display: 'flex', alignItems: 'center', height: 30, px: '11px', borderRadius: '9px', bgcolor: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.1)', fontSize: 11, color: '#8A8A8A' }}>
              Type a message…
              <Box component="span" sx={{ width: '1px', height: 13, ml: '3px', bgcolor: '#FFC20E', ...onHover(`${caret} 1s steps(1) infinite`) }} />
            </Box>
          </Box>
        </Tile>

        <Tile index={4} glow="rgba(226,0,26,.3)">
          <Box sx={glowBlob({ right: -50, top: -50 }, 'rgba(226,0,26,.5)', 200)} />
          <Box component="p" sx={{ position: 'relative', zIndex: 3, m: 0, p: '18px 20px 0', fontSize: 14, lineHeight: 1.4, color: '#A3A3A3' }}>
            <Box component="span" sx={{ display: 'block', color: '#FFFFFF', fontSize: 15, mb: 0.5 }}>
              ¶
            </Box>
            <b style={{ color: '#FFFFFF', fontWeight: 600 }}>Take notes.</b> Keep questions for your advisor in one place
            <Box
              component="span"
              sx={{ display: 'inline-block', width: '1px', height: 14, ml: '2px', verticalAlign: '-2px', bgcolor: '#FFFFFF', ...onHover(`${caret} 1s steps(1) infinite`) }}
            />
          </Box>
          <Box
            sx={{
              position: 'relative',
              zIndex: 2,
              flex: 1,
              m: '12px 16px 0',
              p: 1.25,
              borderRadius: '12px 12px 0 0',
              bgcolor: 'rgba(255,255,255,.04)',
              border: '1px solid rgba(255,255,255,.1)',
              borderBottom: 'none',
              display: 'flex',
              flexDirection: 'column',
              gap: 0.75,
              ...fadeDown,
            }}
          >
            <Box component="span" sx={{ fontSize: 10, color: '#8A8A8A' }}>
              Blocks
            </Box>
            {[
              ['Aa', 'Text'],
              ['☐', 'To-do list'],
              ['↗', 'Link to a course'],
            ].map(([glyph, label]) => (
              <Box key={label} sx={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
                <Box component="span" sx={{ width: 22, height: 22, borderRadius: '6px', bgcolor: 'rgba(255,255,255,.08)', display: 'grid', placeItems: 'center', fontSize: 10 }}>
                  {glyph}
                </Box>
                <Box component="span" sx={{ fontSize: 11 }}>
                  {label}
                </Box>
              </Box>
            ))}
          </Box>
        </Tile>

        <Tile index={5} glow="rgba(255,176,0,.3)">
          <Box
            sx={{
              position: 'absolute',
              left: '50%',
              bottom: -120,
              width: 520,
              height: 260,
              transform: 'translateX(-50%)',
              borderRadius: '50%',
              background: 'radial-gradient(ellipse, rgba(226,0,26,.75), rgba(255,176,0,.35) 40%, transparent 70%)',
              pointerEvents: 'none',
            }}
          />
          <Caption title="Live updates.">Changes from your advisor and coordinator arrive the moment they happen.</Caption>
          <Box sx={{ position: 'relative', zIndex: 2, flex: 1 }}>
            <Box
              sx={{
                position: 'absolute',
                left: '50%',
                top: '50%',
                width: 300,
                height: 300,
                m: '-150px 0 0 -150px',
                borderRadius: '50%',
                border: '1px dashed rgba(255,255,255,.12)',
                ...onHover(`${spin} 28s linear infinite`),
              }}
            >
              {ORBIT.map((o) => (
                <Box
                  key={o.t}
                  component="span"
                  sx={{
                    position: 'absolute',
                    left: o.x,
                    top: o.y,
                    width: o.s,
                    height: o.s,
                    m: `${-o.s / 2}px 0 0 ${-o.s / 2}px`,
                    borderRadius: '50%',
                    background: o.bg,
                    border: '2px solid rgba(255,255,255,.2)',
                    display: 'grid',
                    placeItems: 'center',
                    fontSize: 11,
                    fontWeight: 600,
                    color: '#111111',
                    ...onHover(`${spinReverse} 28s linear infinite`),
                  }}
                >
                  {o.t}
                </Box>
              ))}
            </Box>
            <Box
              sx={{
                position: 'absolute',
                left: '50%',
                top: '50%',
                width: 62,
                height: 62,
                m: '-31px 0 0 -31px',
                borderRadius: '50%',
                background: 'radial-gradient(circle at 50% 35%, #2E2E2E, #111111)',
                border: '1.5px solid rgba(255,214,110,.7)',
                boxShadow: '0 0 34px rgba(226,0,26,.8)',
                display: 'grid',
                placeItems: 'center',
                ...onHover(`${pulse} 2.2s ease-out infinite`),
              }}
            >
              <Icon d={ICON.bell} size={24} color="#FFFFFF" />
            </Box>
          </Box>
        </Tile>

        <Tile index={6} glow="rgba(255,194,14,.22)">
          <Box sx={glowBlob({ right: '10%', top: -60 }, 'rgba(255,194,14,.4)', 240)} />
          <Caption title="Manage advisees.">Advisors see every student and their next step in one list.</Caption>
          <Box sx={{ position: 'relative', zIndex: 2, flex: 1 }}>
            {[{ left: '6%' }, { right: '6%' }].map((pos, i) => (
              <Box key={i} sx={{ position: 'absolute', ...pos, top: 26, width: '30%', height: 140, borderRadius: '12px', bgcolor: 'rgba(255,255,255,.04)', border: '1px solid rgba(255,255,255,.08)' }} />
            ))}
            <Box
              sx={{
                position: 'absolute',
                left: '50%',
                top: 10,
                width: 'min(250px, 60%)',
                transform: 'translateX(-50%) translateY(calc(var(--so, 0) * -8px))',
                transition: 'transform .5s cubic-bezier(.2,.8,.2,1)',
                boxSizing: 'border-box',
                p: 1.5,
                borderRadius: '14px',
                background: 'linear-gradient(180deg, #F9F9F9, #E9E9E9)',
                color: '#111111',
                boxShadow: '0 20px 40px rgba(0,0,0,.4)',
                display: 'flex',
                flexDirection: 'column',
                gap: '7px',
              }}
            >
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <b style={{ fontSize: 12, fontWeight: 600 }}>Advisees · Winter 2026</b>
                <Box component="span" sx={{ color: '#FFC20E', fontSize: 12 }}>
                  ★
                </Box>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, fontSize: 10, color: '#5E5E5E' }}>
                12 students
                <Box sx={{ flex: 1 }} />
                {['#E7E7E7', '#FFF2C4', '#D8F2EC'].map((c, i) => (
                  <Box key={c} component="span" sx={{ width: 16, height: 16, ml: i ? '-9px' : 0, borderRadius: '50%', bgcolor: c, border: '2px solid #FFFFFF' }} />
                ))}
              </Box>
              {ADVISEES.map(([label, n, color]) => (
                <Box key={label} sx={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: 11, pt: 0.75, borderTop: '1px solid rgba(17,17,17,.06)' }}>
                  <Box component="span" sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: color }} />
                  <Box component="span" sx={{ flex: 1 }}>
                    {label}
                  </Box>
                  <Box component="b" sx={{ fontFamily: monoFamily, fontWeight: 600 }}>
                    {n}
                  </Box>
                </Box>
              ))}
            </Box>
          </Box>
        </Tile>
      </Box>
    </Box>
  );
}
