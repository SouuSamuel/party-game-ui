import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

// Read once at startup and kept up to date, so the first frame of an animation already knows.
let reduceMotion = false;
void AccessibilityInfo.isReduceMotionEnabled()
  .then((value) => {
    reduceMotion = value;
  })
  .catch(() => undefined);
AccessibilityInfo.addEventListener('reduceMotionChanged', (value) => {
  reduceMotion = value;
});

/** True when the phone asks for less motion: animations then jump straight to the end. */
export function useReducedMotion() {
  const [value, setValue] = useState(reduceMotion);
  useEffect(() => {
    setValue(reduceMotion);
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setValue);
    return () => subscription.remove();
  }, []);
  return value;
}

export function isReducedMotion() {
  return reduceMotion;
}
