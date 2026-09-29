import { motion, useScroll, useSpring, useTransform } from 'motion/react';
import { liveGradient } from '../theme/tokens';

/** Thin live-gradient line along the bottom of the top bar that fills as the page scrolls. */
export default function ScrollProgress() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 220, damping: 34, restDelta: 0.001 });
  const opacity = useTransform(scrollYProgress, [0, 0.02], [0, 1]);

  return (
    <motion.div
      aria-hidden
      style={{
        scaleX,
        opacity,
        transformOrigin: '0 50%',
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: -1,
        height: 2,
        background: liveGradient,
      }}
    />
  );
}
