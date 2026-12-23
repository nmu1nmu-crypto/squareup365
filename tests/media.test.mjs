// The versions in media.generated.ts have to match the files, or phones keep showing a clip that was since redone.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const root = new URL('../', import.meta.url);
const version = (path) => createHash('md5').update(readFileSync(new URL(`assets/media/${path}`, root))).digest('hex').slice(0, 8);

test('the media list matches assets/media (run `npm run sync-media` if not)', () => {
  const listed = new Map();
  let id;
  for (const line of readFileSync(new URL('src/data/media.generated.ts', root), 'utf8').split('\n')) {
    id = line.match(/^ {2}'([a-z-]+)': \{$/)?.[1] ?? id;
    const look = line.match(/^ {4}'(\w+)\/(\w+)'.*clip: (?:null|'(\w+)'), map: (?:null|'(\w+)') \}/);
    if (look?.[3]) listed.set(`${id}/${look[1]}-${look[2]}.mp4`, look[3]);
    if (look?.[4]) listed.set(`${id}/${look[1]}-${look[2]}-map.jpg`, look[4]);
  }
  const files = readdirSync(new URL('assets/media/', root), { recursive: true }).filter((f) => /(\.mp4|-map\.jpg)$/.test(f));
  assert.ok(files.length > 1000);
  assert.deepEqual(Object.fromEntries([...listed].sort()), Object.fromEntries(files.sort().map((f) => [f, version(f)])));
});
