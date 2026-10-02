import Box from '@mui/material/Box';
import { motion } from 'motion/react';
import { Children, isValidElement } from 'react';
import { duration, ease } from './tokens';

const word = {
  hidden: { opacity: 0, y: '0.45em', filter: 'blur(8px)' },
  visible: (index) => ({
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transitionEnd: { filter: 'none' },
    transition: { duration: duration.slow + 0.1, ease: ease.standard, delay: index * 0.06 },
  }),
};

/**
 * Headline entrance: each word rises out of a soft blur, one after another. Put it inside the
 * heading: `<Typography variant="h3"><RevealText>Good morning, <GradientText>Farida.</GradientText></RevealText></Typography>`.
 * Plain text is split into words; elements (GradientText) move as one piece; `<br />` is kept.
 */
export default function RevealText({ children, delay = 0 }) {
  const pieces = Children.toArray(children).flatMap((child) =>
    typeof child === 'string' || typeof child === 'number' ? String(child).split(/(\s+)/) : [child],
  );
  let index = Math.round(delay / 0.06);

  return pieces.map((piece, key) => {
    if (typeof piece === 'string' && !piece.trim()) return piece; // keep the spaces
    if (isValidElement(piece) && piece.type === 'br') return piece;
    const custom = index++;
    return (
      <Box
        key={key}
        component={motion.span}
        variants={word}
        custom={custom}
        initial="hidden"
        animate="visible"
        sx={{ display: 'inline-block', whiteSpace: 'pre' }}
      >
        {piece}
      </Box>
    );
  });
}
