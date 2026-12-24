import Constants from 'expo-constants';
import { Linking, Platform } from 'react-native';

export const SUPPORT_EMAIL = 'contact@squareupgym.com';

/** Starts an email to support. False when the phone has no email app set up. */
export async function emailSupport(): Promise<boolean> {
  const about = `\n\n\nApp version ${Constants.expoConfig?.version}, ${Platform.OS} ${Platform.Version ?? ''}`.trimEnd();
  try {
    await Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('squareUpGym support')}&body=${encodeURIComponent(about)}`);
    return true;
  } catch {
    return false;
  }
}
