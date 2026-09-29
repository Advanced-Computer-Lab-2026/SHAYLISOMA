import { MotionConfig } from 'motion/react';
import { duration, ease } from './tokens';

/** Users with "reduce motion" turned on in their OS get instant changes everywhere. */
export default function MotionProvider({ children }) {
  return (
    <MotionConfig
      reducedMotion="user"
      transition={{ duration: duration.base, ease: ease.standard }}
    >
      {children}
    </MotionConfig>
  );
}
