/** Google sign-in is offered only on Android. google.android.ts has the real version. */
export const googleAvailable = false;
export async function signInWithGoogle(): Promise<boolean> {
  return false;
}
