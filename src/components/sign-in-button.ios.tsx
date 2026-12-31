import { AppleAuthenticationButton, AppleAuthenticationButtonStyle, AppleAuthenticationButtonType } from 'expo-apple-authentication';

/** Apple's own button. Its rules don't allow a lookalike. */
export function SignInButton({ onPress }: { onPress: () => void }) {
  return <AppleAuthenticationButton buttonType={AppleAuthenticationButtonType.CONTINUE} buttonStyle={AppleAuthenticationButtonStyle.WHITE} cornerRadius={16} onPress={onPress} style={{ height: 50, alignSelf: 'stretch' }} />;
}
