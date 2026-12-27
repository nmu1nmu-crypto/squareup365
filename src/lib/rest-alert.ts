import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { useEffect, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import { linesFor, REST_LINES, setsLeft } from './rest-lines';
import { useStore } from './store';

const CHANNEL = 'rest';
/** On Android a sound belongs to its channel, so each spoken line has its own. */
const channelFor = (sound: string) => `rest-${sound.replace('.wav', '')}`;

// With the app open the countdown is already on screen, so only the sound plays. The spoken lines come from rest-speaker.ts then.
Notifications.setNotificationHandler({
  handleNotification: async (n) => ({ shouldShowBanner: false, shouldShowList: false, shouldPlaySound: !n.request.content.data?.spoken, shouldSetBadge: false }),
});

async function allowed(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Rest timer', importance: AndroidImportance.HIGH, sound: 'default' });
    for (const { sound, title } of REST_LINES) {
      await Notifications.setNotificationChannelAsync(channelFor(sound), { name: `Rest voice: ${title}`, importance: AndroidImportance.HIGH, sound });
    }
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
    let scheduled: string[] = [];
    let buzz: ReturnType<typeof setTimeout> | undefined;

    const cancel = () => {
      clearTimeout(buzz);
      for (const id of scheduled) void Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined);
      scheduled = [];
    };
    const plan = async (endsAt: number) => {
      const mine = ++turn;
      cancel();
      buzz = setTimeout(() => {
        if (AppState.currentState === 'active') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      }, Math.max(0, endsAt - Date.now()));
      if (!(await allowed()) || mine !== turn || endsAt - Date.now() < 1000) return;
      const { active, profile } = useStore.getState();
      const alerts = profile?.muteRest || !setsLeft(active)
        ? [{ at: endsAt, channelId: CHANNEL, content: { title: 'Rest over', body: 'Time for your next set.', sound: 'default' } }]
        : linesFor(endsAt, Date.now() + 500).map(({ at, title, body, sound }) => ({ at, channelId: channelFor(sound), content: { title, body, sound, data: { spoken: true } } }));
      for (const { at, channelId, content } of alerts) {
        const id = await Notifications.scheduleNotificationAsync({ content, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId } });
        // Skipped, extended or finished while it was being scheduled.
        if (mine !== turn) return void Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined);
        scheduled.push(id);
      }
    };

    // A timer left from before the app was closed no longer matters.
    void Notifications.cancelAllScheduledNotificationsAsync().catch(() => undefined);
    const stop = useStore.subscribe((s, prev) => {
      if (s.restEndsAt === prev.restEndsAt && s.profile?.muteRest === prev.profile?.muteRest) return;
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
