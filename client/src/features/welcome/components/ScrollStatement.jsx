import Box from '@mui/material/Box';
import { useEffect, useRef, useState } from 'react';
import { displayFamily } from '../../../theme/tokens';
import { STATEMENT, STATEMENT_KEY } from '../welcomeData';

const WORDS = STATEMENT.split(' ');
const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A statement whose words fill from faint to ink as it scrolls past; key words turn red. */
export default function ScrollStatement() {
  const ref = useRef(null);
  // Reduced motion: every word starts lit and nothing tracks the scroll
  const [lit, setLit] = useState(() => (still() ? WORDS.length : 0));

  useEffect(() => {
    const el = ref.current;
    if (!el || still()) return undefined;
    const update = () => {
      const vh = window.innerHeight;
      const box = el.getBoundingClientRect();
      const progress = Math.max(0, Math.min(1, (vh * 0.85 - box.top) / (box.height + vh * 0.35)));
      setLit(Math.floor(progress * WORDS.length * 1.05));
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);

  return (
    <Box component="section" sx={{ maxWidth: 1000, mx: 'auto', p: '140px 16px 120px' }}>
      <Box
        ref={ref}
        component="p"
        sx={{
          m: 0,
          fontFamily: displayFamily,
          fontSize: 'clamp(28px, 4vw, 50px)',
          fontWeight: 600,
          letterSpacing: '-0.045em',
          lineHeight: 1.12,
          display: 'flex',
          flexWrap: 'wrap',
          columnGap: '.26em',
        }}
      >
        {WORDS.map((word, i) => (
          <Box
            key={i}
            component="span"
            sx={{
              color: i < lit ? (STATEMENT_KEY.has(word) ? '#E2001A' : '#111111') : 'rgba(17,17,17,.14)',
              transition: 'color .25s ease',
            }}
          >
            {word}
          </Box>
        ))}
      </Box>
    </Box>
  );
}
