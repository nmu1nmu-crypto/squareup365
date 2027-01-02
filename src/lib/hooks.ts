import { useEffect, useState } from 'react';
import { AccessibilityInfo, BackHandler, Keyboard, Platform, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStore } from './store';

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

/** They plan by numbered sessions, so no page should speak of weekdays. */
/** What Android's back button or swipe does on a page that has steps of its own. Without a handler it leaves the page, or the app. */
export function useBack(onBack: (() => void) | null) {
  useEffect(() => {
    if (!onBack) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });
    return () => back.remove();
  }, [onBack]);
}

export const useBySession = (): boolean => useStore((s) => !!s.profile?.bySession);

export const MENU_HEIGHT = 68;
/** The gap under the menu at the bottom of a phone. */
export const useMenuGap = (): number => Math.max(14, useSafeAreaInsets().bottom - 10);
/** How much of the bottom of a tab the see-through menu covers. Nothing when the menu is a rail at the side. */
export function useMenuSpace(): number {
  const gap = useMenuGap();
  return useLayout().two ? 0 : MENU_HEIGHT + gap + 8;
}

export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

/** The time for a live workout's clocks, which stands still while it is paused. */
export function useWorkoutNow(intervalMs = 1000): number {
  const now = useNow(intervalMs);
  return useStore((s) => s.pausedAt) ?? now;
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
