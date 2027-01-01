import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import { pretending } from './store';

const CHANNEL = 'check-in';
/** Marks these apart from rest alerts, which are cleared each time the app opens. */
export const CHECK_IN = 'check-in-';

/** Asks for permission if needed. Null means it isn't allowed. The words name no goal, because they show on a locked phone. */
export async function remindAt(aimId: string, at: number): Promise<string | null> {
  // A goal made while trying the first-time screens is thrown away, so its reminder would make no sense.
  if (pretending()) return null;
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Goal check-ins', importance: AndroidImportance.DEFAULT });
  const now = await Notifications.getPermissionsAsync();
  const granted = now.granted || (now.canAskAgain && (await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true } })).granted);
  if (!granted) return null;
  return Notifications.scheduleNotificationAsync({
    identifier: CHECK_IN + aimId,
    content: { title: 'Time to check in', body: 'See how your goal is going and update your routine.', sound: 'default' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
  });
}

export const cancelReminder = (id: string): Promise<void> => Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined);
