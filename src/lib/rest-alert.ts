import * as Haptics from 'expo-haptics';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { useEffect, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import { CHECK_IN } from './check-in-alert';
import { linesFor, setsLeft, soundOf, voiceOf } from './rest-lines';
import { practising, useStore } from './store';
import { useUndo } from './undo';

const CHANNEL = 'rest';
/** On Android a sound belongs to its channel, so each spoken line has its own. They start with this. */
const SPOKEN = 'rest-voice-';

/** Makes the channel for a recording, and removes those of a voice no longer used, so the phone's settings don't fill up. */
async function channelFor(name: string, voice: string, sound: string): Promise<string> {
  const id = SPOKEN + sound.replace('.wav', '');
  if (Platform.OS !== 'android') return id;
  for (const old of await Notifications.getNotificationChannelsAsync()) {
    if (old.id.startsWith(SPOKEN) && !old.id.startsWith(`${SPOKEN}rest_${voice}_`)) await Notifications.deleteNotificationChannelAsync(old.id);
  }
  await Notifications.setNotificationChannelAsync(id, { name: `Rest voice: ${name}`, importance: AndroidImportance.HIGH, sound });
  return id;
}

// With the app open the countdown is already on screen, so only the sound plays. The spoken lines come from rest-speaker.ts then.
Notifications.setNotificationHandler({
  handleNotification: async (n) => ({ shouldShowBanner: false, shouldShowList: false, shouldPlaySound: !n.request.content.data?.spoken, shouldSetBadge: false }),
});

const cancelOne = (id: string) => void Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined);

async function allowed(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Rest timer', importance: AndroidImportance.HIGH, sound: 'default' });
  }
  const now = await Notifications.getPermissionsAsync();
  if (now.granted) return true;
  // The first rest is when the question makes sense. After a no, it isn't asked again.
  if (!now.canAskAgain || !(await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true } })).granted) return false;
  // Said once, just after they said yes. Profile offers it from then on.
  if (Platform.OS === 'android' && !(await Notifications.getExactAlarmPermissionsAsync()).granted) {
    useUndo.setState({ offer: { text: 'Android may send these late', label: 'Fix', act: () => void allowAlertsOnTime() } });
  }
  return true;
}

/** Tells you rest is over, even with the phone locked. */
export function useRestAlert() {
  useEffect(() => {
    let turn = 0;
    let scheduled: string[] = [];
    let buzz: ReturnType<typeof setTimeout> | undefined;

    const cancel = () => {
      clearTimeout(buzz);
      scheduled.forEach(cancelOne);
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
      const voice = voiceOf(profile);
      const alerts = !voice || !setsLeft(active)
        ? [{ at: endsAt, channelId: CHANNEL, content: { title: 'Rest over', body: 'Time for your next set.', sound: 'default' } }]
        : linesFor(endsAt, Date.now() + 500).map(({ line, at, title, body }) => {
            const sound = soundOf(voice.id, line);
            return { at, channelId: channelFor(title, voice.id, sound), content: { title, body, sound, data: { spoken: true } } };
          });
      for (const { at, channelId, content } of alerts) {
        const id = await Notifications.scheduleNotificationAsync({ content, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: await channelId, delivery: 'alarmClock' } });
        // Skipped, extended or finished while it was being scheduled.
        if (mine !== turn) return cancelOne(id);
        scheduled.push(id);
      }
    };

    // A timer left from before the app was closed no longer matters. A goal's check-in still does.
    void Notifications.getAllScheduledNotificationsAsync()
      .then((all) => all.forEach(({ identifier }) => !identifier.startsWith(CHECK_IN) && cancelOne(identifier)))
      .catch(() => undefined);
    const stop = useStore.subscribe((s, prev) => {
      if (s.restEndsAt === prev.restEndsAt && voiceOf(s.profile) === voiceOf(prev.profile)) return;
      // A practice rest alerts nobody, and isn't the time to ask for permission.
      if (practising()) return;
      if (s.restEndsAt && s.restEndsAt > Date.now()) void plan(s.restEndsAt).catch(() => undefined);
      else if (!prev.restEndsAt || prev.restEndsAt > Date.now()) {
        // Skipped. One that ran out is left alone, because its alert is only just arriving.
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
export const useRestAlertsOn = () => useAllowed(Notifications.getPermissionsAsync);

/** Android delivers alerts late to save battery unless the person allows exact ones. Null on iPhone, which is always on time. */
export const useAlertsOnTime = () => useAllowed(Platform.OS === 'android' ? Notifications.getExactAlarmPermissionsAsync : null);

function useAllowed(ask: (() => Promise<{ granted: boolean }>) | null): boolean | null {
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    if (!ask) return;
    const check = () => void ask().then((p) => setOn(p.granted)).catch(() => undefined);
    check();
    const sub = AppState.addEventListener('change', (state) => state === 'active' && check());
    return () => sub.remove();
  }, [ask]);
  return on;
}

/** Asks the first time. After that only the phone's settings can change it. */
export async function changeRestAlerts(): Promise<void> {
  const now = await Notifications.getPermissionsAsync();
  if (!now.granted && now.canAskAgain) await allowed();
  else await Linking.openSettings();
}

/** Opens Android's own switch for exact alerts. */
export async function allowAlertsOnTime(): Promise<void> {
  await Notifications.requestExactAlarmPermissionsAsync().catch(() => Linking.openSettings());
}
