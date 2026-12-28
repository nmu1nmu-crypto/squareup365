// Ends the link between someone's Apple Account and the app, as Apple asks when an account made with Sign in with Apple is deleted.
// No imports, so the tests can run it without Deno.

const CLIENT = 'com.squareup365.app';
const APPLE = 'https://appleid.apple.com';

type Send = (url: string, init: RequestInit) => Promise<Response>;
/** A "Sign in with Apple" key from the developer account. `privateKey` is the text of the .p8 file. */
export type AppleKey = { teamId: string; keyId: string; privateKey: string };

const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const part = (value: object) => base64url(new TextEncoder().encode(JSON.stringify(value)));
const bytesOf = (base64: string) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));

/** Proves to Apple that the request comes from us. */
export async function clientSecret({ teamId, keyId, privateKey }: AppleKey, now = Date.now()): Promise<string> {
  // Pasting a key into a form can turn its line breaks into spaces or a written \n.
  const der = bytesOf(privateKey.replace(/-----[^-]+-----|\\n|\s/g, ''));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const iat = Math.floor(now / 1000);
  const words = `${part({ alg: 'ES256', kid: keyId.trim() })}.${part({ iss: teamId.trim(), iat, exp: iat + 300, aud: APPLE, sub: CLIENT })}`;
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(words));
  return `${words}.${base64url(new Uint8Array(signature))}`;
}

/**
 * Swaps the one-time code from Apple's sheet for a token, then cancels it. `appleId` is who the deleted account belonged to:
 * a code from a different Apple Account is left alone.
 */
export async function unlinkApple(code: string, appleId: string, key: AppleKey, send: Send = fetch): Promise<void> {
  const secret = await clientSecret(key);
  const post = async (path: string, fields: Record<string, string>) => {
    const res = await send(`${APPLE}${path}`, {
      method: 'POST',
      signal: AbortSignal.timeout(8000),
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: CLIENT, client_secret: secret, ...fields }).toString(),
    });
    if (!res.ok) throw new Error(`Apple ${path} answered ${res.status}: ${(await res.text()).slice(0, 100)}`);
    return res;
  };
  const tokens = await (await post('/auth/token', { grant_type: 'authorization_code', code })).json();
  // Straight from Apple over HTTPS, so its signature doesn't need checking again.
  const { sub } = JSON.parse(atob(String(tokens.id_token).split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
  if (sub !== appleId) throw new Error('The code is for a different Apple Account');
  await post('/auth/revoke', { token: tokens.refresh_token, token_type_hint: 'refresh_token' });
}
