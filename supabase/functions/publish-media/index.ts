// Lets the "Publish exercise media" workflow upload clips and muscle maps, and nobody else. GitHub signs a short-lived
// token for each run, so there is no upload key to store or leak.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { createRemoteJWKSet, jwtVerify } from 'npm:jose@6';

const ISSUER = 'https://token.actions.githubusercontent.com';
const AUDIENCE = 'squareup365-publish-media';
const REPOSITORY = 'nmu1nmu-crypto/squareup365';
const BUCKET = 'exercise-media';
const PATH = /^([a-z-]+)\/(?:male|female)-[a-z]+(?:\.mp4|-map\.jpg)$/;
const MAX_FILES = 200;
const keys = createRemoteJWKSet(new URL(`${ISSUER}/.well-known/jwks`));

type Item = { path: string; md5: string };

const allowed = async (req: Request) => {
  try {
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer /i, '');
    const { payload } = await jwtVerify(token, keys, { issuer: ISSUER, audience: AUDIENCE });
    return payload.repository === REPOSITORY && payload.ref === 'refs/heads/main';
  } catch {
    return false;
  }
};

/** Takes the files the repo has and answers with an upload address for each one that is missing or different here. */
Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response(null, { status: 405 });
  if (!(await allowed(req))) return new Response(null, { status: 401 });
  const { files } = (await req.json().catch(() => ({}))) as { files?: Item[] };
  if (!Array.isArray(files) || files.length > MAX_FILES || !files.every((f) => PATH.test(f?.path))) return new Response(null, { status: 400 });

  const bucket = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!).storage.from(BUCKET);
  const have = new Map<string, string>();
  for (const id of new Set(files.map((f) => f.path.split('/')[0]))) {
    const { data, error } = await bucket.list(id, { limit: 1000 });
    if (error) return Response.json({ error: error.message }, { status: 502 });
    for (const o of data) have.set(`${id}/${o.name}`, String(o.metadata?.eTag ?? '').replaceAll('"', ''));
  }
  const uploads = [];
  for (const { path, md5 } of files) {
    if (have.get(path) === md5) continue;
    const { data, error } = await bucket.createSignedUploadUrl(path, { upsert: true });
    if (error) return Response.json({ error: error.message }, { status: 502 });
    uploads.push({ path, url: data.signedUrl });
  }
  return Response.json({ uploads });
});
