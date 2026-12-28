// Deletes the signed-in user. Every table cascades from auth.users. Both app stores require this.
// Secrets, needed only to unlink Sign in with Apple: APPLE_TEAM_ID, APPLE_KEY_ID and APPLE_PRIVATE_KEY.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { unlinkApple } from './apple.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return new Response(null, { status: 405, headers: CORS });
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data } = await admin.auth.getUser((req.headers.get('Authorization') ?? '').replace(/^Bearer /i, ''));
  if (!data.user) return new Response(null, { status: 401, headers: CORS });
  // Older versions of the app send nothing.
  const body = await req.json().catch(() => null);
  const { error } = await admin.auth.admin.deleteUser(data.user.id);
  if (error) return new Response(null, { status: 500, headers: CORS });

  // The account is gone either way. When this part can't be done, the app tells the person how to do it in Settings.
  let unlinked = false;
  const appleId = data.user.identities?.find((i) => i.provider === 'apple')?.identity_data?.sub;
  const [teamId, keyId, privateKey] = ['APPLE_TEAM_ID', 'APPLE_KEY_ID', 'APPLE_PRIVATE_KEY'].map((name) => Deno.env.get(name));
  if (appleId && typeof body?.appleCode === 'string' && teamId && keyId && privateKey) {
    try {
      await unlinkApple(body.appleCode, appleId, { teamId, keyId, privateKey });
      unlinked = true;
    } catch (e) {
      console.error('Could not unlink Apple', e instanceof Error ? e.message : '');
    }
  }
  return new Response(JSON.stringify({ unlinked }), { headers: { ...CORS, 'Content-Type': 'application/json' } });
});
