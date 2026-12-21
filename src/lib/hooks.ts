import { useEffect, useState } from 'react';
import { AccessibilityInfo, useWindowDimensions } from 'react-native';

/**
 * Layout follows the window, never the device, so it stays right when an iPhone Duo folds or an iPad
 * app is resized. Reference widths in points: phones 375-440, iPhone Duo closed 466, Duo open 669 or
 * 951, iPad 744-1376.
 */
export function useLayout() {
  const { width, height } = useWindowDimensions();
  return {
    width,
    height,
    /** Two columns: iPhone Duo open, iPad, landscape phones. */
    two: width >= 600,
    /** Room for a denser grid: Duo open in landscape, iPad landscape. */
    wide: width >= 900,
  };
}

export function useNow(intervalMs = 1000, running = true): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs, running]);
  return now;
}

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduced);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => sub.remove();
  }, []);
  return reduced;
}
