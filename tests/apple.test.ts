import { signInAsync } from 'expo-apple-authentication';
import { appleCode, signInWithApple } from '@/lib/apple.ios';
import { supabase } from '@/lib/supabase';

jest.mock('expo-apple-authentication', () => ({ AppleAuthenticationScope: { EMAIL: 1 }, signInAsync: jest.fn() }));
jest.mock('expo-crypto', () => ({ CryptoDigestAlgorithm: { SHA256: 'SHA-256' }, randomUUID: () => 'raw', digestStringAsync: async (_: string, s: string) => `hash(${s})` }));
jest.mock('@/lib/supabase', () => ({ supabase: { auth: { signInWithIdToken: jest.fn() } } }));

const apple = jest.mocked(signInAsync);
const server = supabase!.auth.signInWithIdToken as jest.Mock;

const client = supabase!;
beforeEach(() => jest.resetAllMocks());

test('Apple gets the hashed nonce and our server gets the original', async () => {
  apple.mockResolvedValue({ identityToken: 'proof' } as never);
  server.mockResolvedValue({ error: null });
  expect(await signInWithApple(client)).toBe(true);
  expect(apple.mock.calls[0][0]).toMatchObject({ nonce: 'hash(raw)' });
  expect(server).toHaveBeenCalledWith({ provider: 'apple', token: 'proof', nonce: 'raw' });
});

test('cancelling is not an error and never reaches the server', async () => {
  apple.mockRejectedValue({ code: 'ERR_REQUEST_CANCELED' });
  expect(await signInWithApple(client)).toBe(false);
  expect(server).not.toHaveBeenCalled();
});

test('a failure at Apple or on the server is reported in plain words', async () => {
  apple.mockRejectedValueOnce({ code: 'ERR_REQUEST_FAILED' });
  await expect(signInWithApple(client)).rejects.toThrow('use your email');
  apple.mockResolvedValue({ identityToken: 'proof' } as never);
  server.mockResolvedValue({ error: new Error('Unacceptable audience in id_token') });
  await expect(signInWithApple(client)).rejects.toThrow('isn’t working right now');
});

test('deleting asks Apple for a one-time code, and only a closed sheet stops it', async () => {
  apple.mockResolvedValueOnce({ authorizationCode: 'code' } as never);
  expect(await appleCode()).toBe('code');
  apple.mockRejectedValueOnce({ code: 'ERR_REQUEST_FAILED' });
  expect(await appleCode()).toBeNull();
  apple.mockRejectedValueOnce({ code: 'ERR_REQUEST_CANCELED' });
  await expect(appleCode()).rejects.toThrow('wasn’t deleted');
});
