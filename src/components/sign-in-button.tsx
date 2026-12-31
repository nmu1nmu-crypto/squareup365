/**
 * The phone's own way to sign in, which `quickSignIn` in account.ts answers: Apple on iPhone and iPad, Google on Android.
 * sign-in-button.ios.tsx and sign-in-button.android.tsx have the real ones. Null leaves only the email code.
 */
export const SignInButton: ((props: { onPress: () => void }) => React.ReactNode) | null = null;
