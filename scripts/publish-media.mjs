#!/usr/bin/env node
// Uploads the clips and muscle maps in assets/media that are new or changed. The "Publish exercise media" workflow runs
// it on main. It can't run anywhere else, because supabase/functions/publish-media only trusts that workflow.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../assets/media');
const server = `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/publish-media`;
const BATCH = 100;
const AT_ONCE = 8;

/** GitHub's token lasts about five minutes, so each batch gets its own. */
async function token() {
  const res = await fetch(`${process.env.ACTIONS_ID_TOKEN_REQUEST_URL}&audience=squareup365-publish-media`, {
    headers: { Authorization: `Bearer ${process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN}` },
  });
  if (!res.ok) throw new Error(`GitHub gave no token: ${res.status}`);
  return (await res.json()).value;
}

const files = readdirSync(root, { recursive: true })
  .map((f) => f.replaceAll('\\', '/'))
  .filter((f) => /(\.mp4|-map\.jpg)$/.test(f))
  .sort();

let sent = 0;
for (let i = 0; i < files.length; i += BATCH) {
  const batch = files.slice(i, i + BATCH).map((path) => ({ path, md5: createHash('md5').update(readFileSync(join(root, path))).digest('hex') }));
  const res = await fetch(server, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await token()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ files: batch }),
  });
  if (!res.ok) throw new Error(`publish-media answered ${res.status}: ${await res.text()}`);
  const { uploads } = await res.json();
  const next = uploads.values();
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      for (const { path, url } of next) {
        const put = await fetch(url, {
          method: 'PUT',
          headers: { 'Content-Type': path.endsWith('.mp4') ? 'video/mp4' : 'image/jpeg', 'Cache-Control': 'max-age=31536000' },
          body: readFileSync(join(root, path)),
        });
        if (!put.ok) throw new Error(`${path}: ${put.status} ${await put.text()}`);
        sent++;
      }
    }),
  );
}

// Read everything back the way the app will, by its public address.
const open = `${process.env.EXPO_PUBLIC_SUPABASE_URL}/storage/v1/object/public/exercise-media`;
const rest = files.values();
const wrong = [];
await Promise.all(
  Array.from({ length: AT_ONCE }, async () => {
    for (const path of rest) {
      const { status, headers } = await fetch(`${open}/${path}?v=${Date.now()}`, { method: 'HEAD' });
      if (status !== 200 || Number(headers.get('content-length')) !== statSync(join(root, path)).size) wrong.push(`${path}: ${status}, ${headers.get('content-length')} bytes`);
    }
  }),
);
if (wrong.length) throw new Error(`${wrong.length} files are not right online:\n${wrong.slice(0, 20).join('\n')}`);
console.log(`${sent} of ${files.length} files uploaded, the rest were already there`);
