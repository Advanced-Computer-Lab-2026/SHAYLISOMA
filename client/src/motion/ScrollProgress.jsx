import { motion, useScroll, useSpring, useTransform } from 'motion/react';
import { progressColor } from '../theme/tokens';

/** Thin progress line along the top of the window that fills as the page scrolls. */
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
        position: 'fixed',
        zIndex: 1300,
        left: 0,
        right: 0,
        top: 0,
        height: 2,
        background: progressColor,
      }}
    />
  );
}
