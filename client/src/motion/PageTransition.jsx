import { useLocation, useOutlet } from 'react-router-dom';
import { MotionBox } from './primitives';
import { pageVariants } from './variants';

/**
 * Renders the current route's page with a fade-up on every navigation. Used once, in AppShell.
 * No exit animation on purpose: waiting for the old page to fade out delayed the new page (and
 * the start of its data requests) by ~200ms on every click.
 */
export default function PageTransition() {
  const location = useLocation();
  const outlet = useOutlet();

  return (
    <MotionBox key={location.pathname} variants={pageVariants} initial="hidden" animate="visible">
      {outlet}
    </MotionBox>
  );
}
