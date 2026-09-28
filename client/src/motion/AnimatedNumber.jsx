import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import { useEffect } from 'react';
import { duration, ease } from './tokens';

const defaultFormat = (n) => Math.round(n).toLocaleString('en-US');

/** Counts up to `value` on mount and whenever it changes (StatCard, credit hours, wallet). */
export default function AnimatedNumber({ value = 0, format = defaultFormat }) {
  const reduceMotion = useReducedMotion();
  const motionValue = useMotionValue(reduceMotion ? value : 0);
  const text = useTransform(motionValue, (latest) => format(latest));

  useEffect(() => {
    if (reduceMotion) {
      motionValue.set(value);
      return undefined;
    }
    const controls = animate(motionValue, value, { duration: duration.count, ease: ease.standard });
    return () => controls.stop();
  }, [value, reduceMotion, motionValue]);

  return <motion.span style={{ fontVariantNumeric: 'tabular-nums' }}>{text}</motion.span>;
}
