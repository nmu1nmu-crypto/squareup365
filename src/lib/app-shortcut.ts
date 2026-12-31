import { requireOptionalNativeModule, type NativeModule } from 'expo';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { create } from 'zustand';
import { practising, useStore } from './store';
import { dateKey, roundOf, thisWeek } from './week';

/** Whether Quick start is showing on Today. A shortcut on the app icon can open it too. */
export const useQuickStart = create<{ open: boolean }>(() => ({ open: false }));

type Shortcut = 'today' | 'quick';
/** Our own small module, in modules/app-shortcut. Only on iPhone and iPad. */
const native = requireOptionalNativeModule<InstanceType<typeof NativeModule<{ onArrive(): void }>> & { take(): Promise<Shortcut | null> }>('AppShortcut');

/** Starts today's workout, or offers a choice when there is nothing to start. A workout already going is just shown. */
export function runShortcut(shortcut: Shortcut) {
  const { active, profile, routines, workouts, startRoutine } = useStore.getState();
  if (active || !profile) return;
  if (profile.bySession && shortcut === 'today') {
    const { next, last } = roundOf({ profile, routines }, workouts);
    const trained = !!last?.workout && dateKey(last.workout.finishedAt!) === dateKey(Date.now());
    if (next?.items.length && !trained) return startRoutine(next.routine.id);
  }
  const today = thisWeek({ profile, routines }, workouts).find((d) => d.today)!;
  if (shortcut === 'today' && !profile.bySession && today.items.length && !today.workout) startRoutine(today.routine!.id);
  else useQuickStart.setState({ open: true });
}

/** Acts on the shortcut that opened the app, once the person is past sign-in and setup. */
export function useAppShortcut(ready: boolean) {
  useEffect(() => {
    if (!native || !ready) return;
    const check = async () => {
      const shortcut = await native.take();
      if (!shortcut || practising()) return;
      router.dismissTo('/');
      runShortcut(shortcut);
    };
    void check();
    const sub = native.addListener('onArrive', () => void check());
    return () => sub.remove();
  }, [ready]);
}
