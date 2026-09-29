import { useEffect, useState } from 'react';

/** Seconds left until `targetTime` (a timestamp in ms). Ticks every second; 0 when done. */
export function useCountdown(targetTime) {
  const secondsLeft = () => Math.max(0, Math.ceil((targetTime - Date.now()) / 1000));
  const [seconds, setSeconds] = useState(secondsLeft);

  useEffect(() => {
    const tick = () => setSeconds(Math.max(0, Math.ceil((targetTime - Date.now()) / 1000)));
    const timer = setInterval(tick, 1000);
    const first = setTimeout(tick, 0);
    return () => {
      clearInterval(timer);
      clearTimeout(first);
    };
  }, [targetTime]);

  return seconds;
}
