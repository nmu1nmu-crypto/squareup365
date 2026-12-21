// Deletes the signed-in user. Every table cascades from auth.users. Both app stores require this.
import { createClient } from 'npm:@supabase/supabase-js@2';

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
  const { error } = await admin.auth.admin.deleteUser(data.user.id);
  return new Response(null, { status: error ? 500 : 204, headers: CORS });
});
