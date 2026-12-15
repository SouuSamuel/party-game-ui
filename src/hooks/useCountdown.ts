import { useEffect, useState } from 'react';
import { playSoundEffect } from '../utils/audio';
import { countdownTick } from '../utils/soundCues';
import { msUntilNextSecond } from '../utils/motion';

/**
 * Seconds left until `endsAt` (a Date.now() timestamp). The match state stores the end time,
 * not the remaining seconds, so pausing the screen or a slow render never drifts the clock.
 * Calls `onEnd` once when time runs out. Ticks in the last 5 seconds unless `ticks` is false.
 */
export function useCountdown(endsAt: number | undefined, onEnd?: () => void, { ticks = true }: { ticks?: boolean } = {}) {
  const [now, setNow] = useState(() => Date.now());

  // Re-render only when the whole second shown changes (not 4 times a second): the bar itself
  // animates on the native side (CountdownBar with endsAt).
  useEffect(() => {
    if (!endsAt) return undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const step = () => {
      const current = Date.now();
      setNow(current);
      const wait = msUntilNextSecond(endsAt, current);
      if (wait > 0) timer = setTimeout(step, wait + 5);
    };
    step();
    return () => clearTimeout(timer);
  }, [endsAt]);

  const secondsLeft = endsAt ? Math.max(0, Math.ceil((endsAt - now) / 1000)) : 0;

  useEffect(() => {
    const tick = ticks && endsAt ? countdownTick(secondsLeft) : undefined;
    if (tick) void playSoundEffect(tick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endsAt, secondsLeft]);

  useEffect(() => {
    if (endsAt && secondsLeft === 0) onEnd?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endsAt, secondsLeft === 0]);

  return secondsLeft;
}
