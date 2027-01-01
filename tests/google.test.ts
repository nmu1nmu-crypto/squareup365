import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { signInWithGoogle } from '@/lib/google.android';
import { supabase } from '@/lib/supabase';

jest.mock('@react-native-google-signin/google-signin', () => ({ GoogleSignin: { configure: jest.fn(), hasPlayServices: jest.fn(), signOut: jest.fn(), signIn: jest.fn() } }));
jest.mock('@/lib/supabase', () => {
  process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID = 'web-client';
  return { supabase: { auth: { signInWithIdToken: jest.fn() } } };
});

const google = GoogleSignin.signIn as jest.Mock;
const server = supabase!.auth.signInWithIdToken as jest.Mock;
beforeEach(() => jest.resetAllMocks());

test('Google’s proof is made for our server and handed to it', async () => {
  google.mockResolvedValue({ type: 'success', data: { idToken: 'proof' } });
  server.mockResolvedValue({ error: null });
  expect(await signInWithGoogle(supabase!)).toBe(true);
  expect(GoogleSignin.configure).toHaveBeenCalledWith({ webClientId: 'web-client' });
  expect(server).toHaveBeenCalledWith({ provider: 'google', token: 'proof' });
});

test('cancelling is not an error and never reaches the server', async () => {
  google.mockResolvedValue({ type: 'cancelled', data: null });
  expect(await signInWithGoogle(supabase!)).toBe(false);
  expect(server).not.toHaveBeenCalled();
});

test('a failure at Google or on the server is reported in plain words', async () => {
  google.mockRejectedValueOnce({ code: 'DEVELOPER_ERROR' });
  await expect(signInWithGoogle(supabase!)).rejects.toThrow('use your email');
  google.mockResolvedValue({ type: 'success', data: { idToken: 'proof' } });
  server.mockResolvedValue({ error: new Error('Unacceptable audience in id_token') });
  await expect(signInWithGoogle(supabase!)).rejects.toThrow('isn’t working right now');
});
