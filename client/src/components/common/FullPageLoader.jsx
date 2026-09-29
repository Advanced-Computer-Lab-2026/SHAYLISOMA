import Box from '@mui/material/Box';
import { motion } from 'motion/react';
import BrandMark from './BrandMark';

/** Shown while the session is being restored on first load. */
export default function FullPageLoader() {
  return (
    <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }} aria-busy="true">
      <motion.div
        animate={{ opacity: [0.55, 1, 0.55], scale: [0.98, 1, 0.98] }}
        transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
      >
        <BrandMark size={44} />
      </motion.div>
    </Box>
  );
}
