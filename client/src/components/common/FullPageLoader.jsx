import Box from '@mui/material/Box';
import { motion, useReducedMotion } from 'motion/react';
import { layout } from '../../theme/tokens';
import BrandMark from './BrandMark';

/** Shown while the session is being restored on first load. */
export default function FullPageLoader() {
  const reduceMotion = useReducedMotion();
  return (
    <Box
      sx={{ minHeight: layout.screenHeight, display: 'grid', placeItems: 'center' }}
      aria-busy="true"
      aria-label="Loading"
    >
      <motion.div
        animate={reduceMotion ? undefined : { scale: [1, 1.04, 1], opacity: [0.85, 1, 0.85] }}
        transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
      >
        <BrandMark size={52} showName={false} animated />
      </motion.div>
    </Box>
  );
}
