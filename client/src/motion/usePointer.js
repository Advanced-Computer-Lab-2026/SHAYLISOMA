import { useMotionValue, useReducedMotion, useSpring } from 'motion/react';
import { useEffect } from 'react';

const follow = { stiffness: 70, damping: 20, mass: 0.6 };

/**
 * The cursor position across the window as springy motion values from -1 to 1 (0 = centre).
 * Drives parallax: `useTransform(pointer.x, (v) => v * 12)`. Stays at 0 on touch screens and
 * for "reduce motion" users.
 */
export function usePointer() {
  const reduceMotion = useReducedMotion();
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, follow);
  const y = useSpring(rawY, follow);

  useEffect(() => {
    if (reduceMotion || !window.matchMedia('(hover: hover)').matches) return undefined;
    const onMove = (event) => {
      rawX.set((event.clientX / window.innerWidth) * 2 - 1);
      rawY.set((event.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [reduceMotion, rawX, rawY]);

  return { x, y };
}
