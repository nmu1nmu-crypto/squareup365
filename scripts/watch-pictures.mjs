// Makes the small pictures the Apple Watch app carries, in targets/watch/pictures. `npm run sync-media` runs this too.
// Only the ember ones: the watch turns them into the other colours itself, which keeps the app small.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const media = join(root, 'assets/media');
const out = join(root, 'targets/watch/pictures');
mkdirSync(out, { recursive: true });

const wanted = new Map();
for (const body of ['male', 'female']) {
  for (const id of readdirSync(media)) wanted.set(`${id}-${body}.jpg`, join(media, id, `${body}-ember-poster.jpg`));
  wanted.set(`own-exercise-${body}.jpg`, join(root, 'assets/own', `${body}-ember.jpg`));
}
let made = 0;
for (const [name, from] of wanted) {
  const to = join(out, name);
  if (!existsSync(from) || (existsSync(to) && statSync(to).mtimeMs >= statSync(from).mtimeMs)) continue;
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', from, '-vf', 'scale=360:214:force_original_aspect_ratio=decrease,pad=360:214:(ow-iw)/2:(oh-ih)/2', '-q:v', '5', to], { stdio: 'inherit' });
  made++;
}
for (const name of readdirSync(out)) if (!wanted.has(name) || !existsSync(wanted.get(name))) rmSync(join(out, name));
console.log(`Watch pictures: ${made} made, ${readdirSync(out).length} in all`);
