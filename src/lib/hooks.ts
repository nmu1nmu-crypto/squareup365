import { useEffect, useState } from 'react';
import { AccessibilityInfo, Keyboard, Platform, useWindowDimensions } from 'react-native';

/**
 * Layout follows the window, never the device, so it stays right when an iPhone Duo folds or an iPad
 * app is resized. Reference widths in points: phones 375-440, iPhone Duo closed 466, Duo open 669 or
 * 951, Galaxy Z Fold about 411-475 closed and 704-954 open, iPad 744-1376.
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

export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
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

/** On Android the keyboard pushes the page up, which leaves no room for the menu or the big timer. */
export function useAndroidKeyboard(): boolean {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const subs = [Keyboard.addListener('keyboardDidShow', () => setOpen(true)), Keyboard.addListener('keyboardDidHide', () => setOpen(false))];
    return () => subs.forEach((s) => s.remove());
  }, []);
  return open;
}
