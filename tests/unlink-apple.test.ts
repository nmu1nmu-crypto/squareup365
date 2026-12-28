import { clientSecret, unlinkApple } from '../supabase/functions/delete-account/apple';

const text = (part: string) => atob(part.replace(/-/g, '+').replace(/_/g, '/'));
const bytes = (part: string) => Uint8Array.from(text(part), (c) => c.charCodeAt(0));
const read = (part: string) => JSON.parse(text(part));
const apple = (sub = 'me', status = 200) =>
  jest.fn(async (url: string, _init: RequestInit) => new Response(url.endsWith('/token') ? JSON.stringify({ id_token: `x.${btoa(JSON.stringify({ sub }))}.x`, refresh_token: 'refresh' }) : '', { status: url.endsWith('/token') ? 200 : status }));
const sent = (send: ReturnType<typeof apple>, n: number) => Object.fromEntries(new URLSearchParams(String(send.mock.calls[n][1].body)));

let pair: CryptoKeyPair;
let pem: string;
let key: { teamId: string; keyId: string; privateKey: string };
beforeAll(async () => {
  pair = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])) as CryptoKeyPair;
  const der = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey));
  pem = `-----BEGIN PRIVATE KEY-----\n${btoa(String.fromCharCode(...der)).replace(/.{64}/g, '$&\n')}\n-----END PRIVATE KEY-----\n`;
  key = { teamId: 'TEAM123456', keyId: 'KEY1234567', privateKey: pem };
});

test('the client secret is what Apple asks for, and signed with our key', async () => {
  const [header, claims, signature] = (await clientSecret(key, 1_000_000)).split('.');
  expect(read(header)).toEqual({ alg: 'ES256', kid: 'KEY1234567' });
  expect(read(claims)).toEqual({ iss: 'TEAM123456', iat: 1000, exp: 1300, aud: 'https://appleid.apple.com', sub: 'com.squareup365.app' });
  expect(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pair.publicKey, bytes(signature), new TextEncoder().encode(`${header}.${claims}`))).toBe(true);
});

test('a key pasted with its line breaks lost still works', async () => {
  for (const privateKey of [pem.replace(/\n/g, '\\n'), pem.replace(/\n/g, ' ')]) await expect(clientSecret({ ...key, privateKey })).resolves.toMatch(/^[\w-]+\.[\w-]+\.[\w-]+$/);
});

test('swaps the code for a token, then cancels that token', async () => {
  const send = apple();
  await unlinkApple('code', 'me', key, send);
  expect(send.mock.calls.map(([url]) => url)).toEqual(['https://appleid.apple.com/auth/token', 'https://appleid.apple.com/auth/revoke']);
  expect(sent(send, 0)).toMatchObject({ client_id: 'com.squareup365.app', grant_type: 'authorization_code', code: 'code' });
  expect(sent(send, 1)).toMatchObject({ client_id: 'com.squareup365.app', token: 'refresh', token_type_hint: 'refresh_token' });
});

test('leaves a different Apple Account alone, and reports a refusal', async () => {
  const other = apple('someone-else');
  await expect(unlinkApple('code', 'me', key, other)).rejects.toThrow('different Apple Account');
  expect(other).toHaveBeenCalledTimes(1);
  await expect(unlinkApple('code', 'me', key, apple('me', 400))).rejects.toThrow('/auth/revoke answered 400');
});
