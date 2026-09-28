import { useAnimate } from 'motion/react';
import { useCallback } from 'react';
import { shakeKeyframes, shakeTransition } from './variants';

/**
 * Shake an element when something is rejected (wrong password, invalid OTP).
 *
 *   const [scope, shake] = useShake();
 *   <Box ref={scope}>…</Box>        // then call shake() on error
 */
export function useShake() {
  const [scope, animate] = useAnimate();
  const shake = useCallback(() => {
    if (scope.current) animate(scope.current, shakeKeyframes, shakeTransition);
  }, [animate, scope]);
  return [scope, shake];
}
