import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { useEffect, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import { useStore } from './store';

const CHANNEL = 'rest';

// With the app open the countdown is already on screen, so only the sound plays.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: false, shouldPlaySound: true, shouldSetBadge: false }),
});

async function allowed(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Rest timer', importance: AndroidImportance.HIGH, sound: 'default' });
  }
  const now = await Notifications.getPermissionsAsync();
  if (now.granted) return true;
  // The first rest is when the question makes sense. After a no, it isn't asked again.
  return now.canAskAgain ? (await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true } })).granted : false;
}

/** Tells you rest is over, even with the phone locked. */
export function useRestAlert() {
  useEffect(() => {
    let turn = 0;
    let scheduled: string | null = null;
    let buzz: ReturnType<typeof setTimeout> | undefined;

    const cancel = () => {
      clearTimeout(buzz);
      if (scheduled) void Notifications.cancelScheduledNotificationAsync(scheduled).catch(() => undefined);
      scheduled = null;
    };
    const plan = async (endsAt: number) => {
      const mine = ++turn;
      cancel();
      buzz = setTimeout(() => {
        if (AppState.currentState === 'active') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      }, Math.max(0, endsAt - Date.now()));
      if (!(await allowed()) || mine !== turn || endsAt - Date.now() < 1000) return;
      const id = await Notifications.scheduleNotificationAsync({
        content: { title: 'Rest over', body: 'Time for your next set.', sound: 'default' },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: endsAt, channelId: CHANNEL },
      });
      // Skipped, extended or finished while it was being scheduled.
      if (mine !== turn) void Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined);
      else scheduled = id;
    };

    // A timer left from before the app was closed no longer matters.
    void Notifications.cancelAllScheduledNotificationsAsync().catch(() => undefined);
    const stop = useStore.subscribe((s, prev) => {
      if (s.restEndsAt === prev.restEndsAt) return;
      if (s.restEndsAt && s.restEndsAt > Date.now()) void plan(s.restEndsAt).catch(() => undefined);
      else {
        turn++;
        cancel();
      }
    });
    return () => {
      stop();
      turn++;
      cancel();
    };
  }, []);
}

/** Whether rest alerts are allowed. Checked again on coming back from the phone's settings. Null until known. */
export function useRestAlertsOn(): boolean | null {
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    const check = () => void Notifications.getPermissionsAsync().then((p) => setOn(p.granted)).catch(() => undefined);
    check();
    const sub = AppState.addEventListener('change', (state) => state === 'active' && check());
    return () => sub.remove();
  }, []);
  return on;
}

/** Asks the first time. After that only the phone's settings can change it. */
export async function changeRestAlerts(): Promise<void> {
  const now = await Notifications.getPermissionsAsync();
  if (!now.granted && now.canAskAgain) await allowed();
  else await Linking.openSettings();
}
