import { useEffect, useState } from 'react';

/**
 * Seconds left until `endsAt` (a Date.now() timestamp). The match state stores the end time,
 * not the remaining seconds, so pausing the screen or a slow render never drifts the clock.
 * Calls `onEnd` once when time runs out.
 */
export function useCountdown(endsAt: number | undefined, onEnd?: () => void) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!endsAt) return undefined;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [endsAt]);

  const secondsLeft = endsAt ? Math.max(0, Math.ceil((endsAt - now) / 1000)) : 0;

  useEffect(() => {
    if (endsAt && secondsLeft === 0) onEnd?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endsAt, secondsLeft === 0]);

  return secondsLeft;
}
