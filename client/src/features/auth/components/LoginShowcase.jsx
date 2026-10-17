import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { ease, wordIn } from '../../../motion';
import { SHORT } from '../../../components/layout/AuthLayout';
import { gradient, subjectFor } from '../../../theme/tokens';

const DAYS = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu'];
const SLOTS = ['08:15', '10:00', '11:45', '13:45', '15:30'];
const STEPS = ['Draft', 'Student review', 'Approval', 'Processed'];
const COURSES = [
  ['CSEN 501', 'Lecture'],
  ['CSEN 501', 'Tutorial'],
  ['CSEN 503', 'Lecture'],
  ['CSEN 503', 'Lab'],
  ['DMET 502', 'Lecture'],
  ['DMET 502', 'Tutorial'],
  ['MATH 501', 'Lecture'],
  ['MATH 501', 'Tutorial'],
  ['CSEN 401', 'Lab'],
];
const TICK_MS = 2600;

const shuffledCells = () => {
  const cells = [];
  for (let day = 0; day < DAYS.length; day += 1)
    for (let slot = 0; slot < SLOTS.length; slot += 1) cells.push([day, slot]);
  return cells.sort(() => Math.random() - 0.5);
};

const initialBlocks = () => {
  const cells = shuffledCells();
  return COURSES.map(([code, kind], index) => ({
    code,
    kind,
    day: cells[index][0],
    slot: cells[index][1],
  }));
};

// Move one random block to a free cell
function nudge(blocks) {
  const used = new Set(blocks.map((block) => `${block.day}:${block.slot}`));
  const free = shuffledCells().filter(([day, slot]) => !used.has(`${day}:${slot}`));
  const index = Math.floor(Math.random() * blocks.length);
  if (!free.length) return blocks;
  return blocks.map((block, i) =>
    i === index ? { ...block, day: free[0][0], slot: free[0][1] } : block,
  );
}

const asideIn = {
  ...wordIn,
  visible: {
    ...wordIn.visible,
    transition: { ...wordIn.visible.transition, duration: 1, delay: 0.7 },
  },
};

/**
 * Decorative right column on the login page: a week being planned (days down the left, times
 * across the top). A step bar advances and one
 * block moves every 2.6s and on every keystroke (`typed` changes). When `solved` (logging in),
 * every block snaps into order and fills with its subject colour.
 */
export default function LoginShowcase({ typed = 0, solved = false }) {
  const reduceMotion = useReducedMotion();
  const [blocks, setBlocks] = useState(initialBlocks);
  const [step, setStep] = useState(0);
  const lastTyped = useRef(typed);

  useEffect(() => {
    if (reduceMotion || solved) return undefined;
    const timer = setInterval(() => {
      setBlocks(nudge);
      setStep((current) => (current + 1) % STEPS.length);
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [reduceMotion, solved]);

  // Typing rearranges the week too
  useEffect(() => {
    if (typed === lastTyped.current || reduceMotion || solved) return;
    lastTyped.current = typed;
    setBlocks(nudge);
  }, [typed, reduceMotion, solved]);

  const currentStep = solved ? STEPS.length - 1 : step;

  return (
    <Box
      component={motion.div}
      variants={asideIn}
      initial="hidden"
      animate="visible"
      sx={{ display: 'flex', flexDirection: 'column', gap: 3, [SHORT]: { gap: 2 } }}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
        <Typography sx={{ fontSize: 12, fontWeight: 500, color: 'grey.500' }}>
          Winter 2026 · Your week
        </Typography>
        <Typography sx={{ fontSize: 20, color: 'grey.700', letterSpacing: '-0.01em' }}>
          Your advisor builds it, you review it, and it&apos;s published once approved.
        </Typography>
      </Box>

      <Box sx={{ display: 'flex', gap: 0.75 }}>
        {STEPS.map((label, index) => (
          <Box key={label} sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 0.75 }}>
            <Box
              sx={{
                height: 3,
                borderRadius: 2,
                background: index <= currentStep ? gradient.progress : 'rgba(0,0,0,.08)',
                transition: 'background .6s ease',
              }}
            />
            <Box
              component="span"
              sx={{
                fontSize: 11,
                fontWeight: index === currentStep ? 600 : 400,
                color: index === currentStep ? 'text.primary' : 'text.disabled',
                transition: 'color .4s',
              }}
            >
              {label}
            </Box>
          </Box>
        ))}
      </Box>

      <Box
        sx={{
          background:
            'linear-gradient(140deg, rgba(255,255,255,.48), rgba(255,255,255,.10) 55%, rgba(255,255,255,.26))',
          backdropFilter: 'blur(22px) saturate(240%) brightness(1.06)',
          WebkitBackdropFilter: 'blur(22px) saturate(240%) brightness(1.06)',
          border: '1px solid rgba(255,255,255,.85)',
          boxShadow:
            'inset 0 1.5px 1px rgba(255,255,255,1), inset 0 -1px 1px rgba(255,255,255,.55), inset 0 0 24px rgba(255,255,255,.28), inset 1px 0 1px rgba(255,255,255,.3), 0 30px 60px rgba(30,40,80,.10)',
          borderRadius: '32px',
          p: '28px 28px 30px',
          display: 'grid',
          gridTemplateColumns: '48px minmax(0,1fr)',
          gridTemplateRows: 'auto 1fr',
          gap: '8px',
        }}
      >
        {/* Times across the top, days down the left */}
        <span />
        <Box sx={{ display: 'grid', gridTemplateColumns: `repeat(${SLOTS.length}, 1fr)` }}>
          {SLOTS.map((time) => (
            <Typography key={time} variant="mono" sx={{ fontSize: 11, color: 'text.disabled', pl: 0.5 }}>
              {time}
            </Typography>
          ))}
        </Box>
        <Box sx={{ display: 'grid', gridTemplateRows: `repeat(${DAYS.length}, 1fr)` }}>
          {DAYS.map((day) => (
            <Box
              key={day}
              component="span"
              sx={{
                display: 'flex',
                alignItems: 'center',
                fontSize: 11,
                fontWeight: 500,
                letterSpacing: '.08em',
                textTransform: 'uppercase',
                color: 'text.disabled',
              }}
            >
              {day}
            </Box>
          ))}
        </Box>
        <Box
          sx={{
            position: 'relative',
            height: 540,
            [SHORT]: { height: 420 },
            borderRadius: '16px',
            background: `repeating-linear-gradient(90deg, rgba(0,0,0,.035) 0 1px, transparent 1px calc(100% / ${SLOTS.length})), repeating-linear-gradient(180deg, rgba(0,0,0,.03) 0 1px, transparent 1px calc(100% / ${DAYS.length}))`,
          }}
        >
          {blocks.map((block, index) => {
            const day = solved ? index % DAYS.length : block.day;
            const slot = solved ? Math.floor(index / DAYS.length) : block.slot;
            const tint = subjectFor(block.code);
            return (
              <Box
                key={`${block.code}-${block.kind}`}
                sx={{
                  position: 'absolute',
                  left: `calc(${slot} * 100% / ${SLOTS.length} + 3px)`,
                  top: `calc(${day} * 100% / ${DAYS.length} + 3px)`,
                  width: `calc(100% / ${SLOTS.length} - 6px)`,
                  height: `calc(100% / ${DAYS.length} - 6px)`,
                  boxSizing: 'border-box',
                  p: '7px 8px',
                  borderRadius: '10px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  overflow: 'hidden',
                  background: solved ? tint.solid : tint.bg,
                  color: solved ? '#FFFFFF' : tint.fg,
                  border: `1px solid ${solved ? tint.solid : 'rgba(255,255,255,.85)'}`,
                  boxShadow: '0 2px 8px rgba(30,40,80,.06)',
                  transition: `left .9s cubic-bezier(${ease.move.join(',')}), top .9s cubic-bezier(${ease.move.join(',')}), background-color .5s ease, color .5s ease`,
                  transitionDelay: solved ? `${index * 45}ms` : '0ms',
                }}
              >
                <Typography
                  variant="mono"
                  sx={{ fontSize: 14, fontWeight: 600, whiteSpace: 'nowrap', [SHORT]: { fontSize: 12 } }}
                >
                  {block.code}
                </Typography>
                <Box component="span" sx={{ fontSize: 12, opacity: 0.65 }}>
                  {block.kind}
                </Box>
              </Box>
            );
          })}
        </Box>
      </Box>
    </Box>
  );
}
