import { AnimatePresence } from 'motion/react';
import { useLocation, useOutlet } from 'react-router-dom';
import { MotionBox } from './primitives';
import { pageVariants } from './variants';

/** Renders the current route's page with a fade-up on every navigation. Used once, in AppShell. */
export default function PageTransition() {
  const location = useLocation();
  const outlet = useOutlet();

  return (
    <AnimatePresence mode="wait">
      <MotionBox
        key={location.pathname}
        variants={pageVariants}
        initial="hidden"
        animate="visible"
        exit="exit"
      >
        {outlet}
      </MotionBox>
    </AnimatePresence>
  );
}
