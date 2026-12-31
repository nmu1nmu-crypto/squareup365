#!/usr/bin/env node
// Imports exercise clips and heat maps into assets/media and regenerates src/data/media.generated.ts. Posters ship in the
// app. Clips and muscle maps are published from main by .github/workflows/publish-media.yml, and the app downloads them.
// It also finds where the figure is in each poster, for src/data/figures.generated.ts.
// Run it without a folder to only regenerate those two, for example after a merge conflict in them.
//
//   npm run sync-media -- <source folder>
//
// Expected source layout, one folder per exercise id (see src/data/exercises.ts):
//   <id>/<id>-<male|female>-<theme>.mp4
//   <id>/heatmap-<male|female>-<theme>.jpg
// Only the ember versions are required. The other themes are made from them.
// The picture for exercises people make themselves goes in own-exercise/<male|female>-ember.png, and ends up in assets/own.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const source = process.argv[2];
const out = join(root, 'assets/media');
const BODIES = ['male', 'female'];
const THEMES = ['green', 'ember', 'ice', 'forest', 'gold', 'blue'];
/**
 * Turns ember footage into the other themes. Green lands on squareUp's mint, #6EE7B7. The last three mix
 * the channels, which can also change how light the colour is. Each output's weights add up to 1, so greys stay grey.
 */
const RECOLOUR = {
  ice: 'hue=h=180',
  green: 'hue=h=145:s=0.75',
  forest: 'colorchannelmixer=rr=-0.37:rb=1.37:gr=0.24:gg=0.76:br=0.155:bb=0.845',
  gold: 'colorchannelmixer=gr=0.59:gg=0.41',
  blue: 'colorchannelmixer=rr=0.1:rb=0.9:gr=0.22:gg=0.78:br=1:bb=0',
};
const ids = [...readFileSync(join(root, 'src/data/exercises.ts'), 'utf8').matchAll(/^\s+id: '([a-z-]+)'/gm)].map((m) => m[1]);

const ffmpeg = (...args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: ['ignore', 'inherit', 'inherit'] });
const stale = (from, to) => !existsSync(to) || statSync(from).mtimeMs > statSync(to).mtimeMs;

if (source) {
  for (const id of ids) {
    const dir = join(source, id);
    if (!existsSync(dir)) continue;
    mkdirSync(join(out, id), { recursive: true });
    for (const body of BODIES) {
      for (const theme of THEMES) {
        const recolour = (name) => {
          const own = join(dir, name(theme));
          if (existsSync(own)) return { from: own, filter: [] };
          const ember = join(dir, name('ember'));
          return existsSync(ember) ? { from: ember, filter: ['-vf', RECOLOUR[theme]] } : null;
        };
        const clip = recolour((t) => `${id}-${body}-${t}.mp4`);
        const clipOut = join(out, id, `${body}-${theme}.mp4`);
        if (clip && stale(clip.from, clipOut)) {
          const codec = clip.filter.length ? [...clip.filter, '-c:v', 'libx264', '-crf', '24', '-pix_fmt', 'yuv420p'] : ['-c:v', 'copy'];
          ffmpeg('-i', clip.from, '-an', ...codec, '-movflags', '+faststart', clipOut);
          ffmpeg('-i', clipOut, '-frames:v', '1', '-vf', 'scale=720:-2', '-q:v', '5', join(out, id, `${body}-${theme}-poster.jpg`));
        }
        const map = recolour((t) => `heatmap-${body}-${t}.jpg`);
        const mapOut = join(out, id, `${body}-${theme}-map.jpg`);
        if (map && stale(map.from, mapOut)) ffmpeg('-i', map.from, ...map.filter, '-q:v', '4', mapOut);
      }
    }
  }
}

const own = join(root, 'assets/own');
for (const body of source ? BODIES : []) {
  const from = join(source, 'own-exercise', `${body}-ember.png`);
  if (!existsSync(from)) continue;
  mkdirSync(own, { recursive: true });
  for (const theme of THEMES) ffmpeg('-i', from, '-vf', [RECOLOUR[theme], 'scale=720:-2'].filter(Boolean).join(','), '-q:v', '4', join(own, `${body}-${theme}.jpg`));
}

/** The figure in the setup questions, which has to show before anything is downloaded. */
const FIGURE = 'incline-press';
const asset = (id, name) => `require('../../assets/media/${id}/${name}')`;

const lines = [];
let clips = 0;
for (const id of ids) {
  const files = existsSync(join(out, id)) ? new Set(readdirSync(join(out, id))) : new Set();
  const entries = [];
  for (const body of BODIES) for (const theme of THEMES) {
    const poster = `${body}-${theme}-poster.jpg`;
    const version = (name) => (files.has(name) ? `'${createHash('md5').update(readFileSync(join(out, id, name))).digest('hex').slice(0, 8)}'` : 'null');
    if (files.has(`${body}-${theme}.mp4`)) clips++;
    if ([...files].some((f) => f.startsWith(`${body}-${theme}`)))
      entries.push(`    '${body}/${theme}': { poster: ${files.has(poster) ? asset(id, poster) : 'null'}, clip: ${version(`${body}-${theme}.mp4`)}, map: ${version(`${body}-${theme}-map.jpg`)} },`);
  }
  if (entries.length) lines.push(`  '${id}': {`, ...entries, '  },');
}
writeFileSync(join(root, 'src/data/media.generated.ts'),
  `// Generated by scripts/sync-media.mjs. Do not edit.\nimport type { MediaManifest } from './media';\n\nexport const MEDIA: MediaManifest = {\n${lines.join('\n')}\n};\n\nexport const FIGURE = {\n${BODIES.flatMap((b) => THEMES.map((t) => `  '${b}/${t}': ${asset(FIGURE, `${b}-${t}-map.jpg`)},`)).join('\n')}\n};\n\nexport const OWN = {\n${BODIES.flatMap((b) => THEMES.map((t) => `  '${b}/${t}': require('../../assets/own/${b}-${t}.jpg'),`)).join('\n')}\n};\n`);
/** The posters' size in points. Shorter ones are centred on it. */
const POSTER = { width: 720, height: 428 };
/** Looks at a quarter of the pixels, which is plenty. */
const SCALE = 2;

/** Where the figure and its equipment are in a poster: left, top, width and height, or null if there is no poster. */
function figureIn(id, body) {
  const file = join(out, id, `${body}-green-poster.jpg`);
  if (!existsSync(file)) return null;
  const [w, h] = [POSTER.width / SCALE, POSTER.height / SCALE];
  const px = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-vf', `scale=${w}:-2,pad=${w}:${h}:0:(oh-ih)/2:black,format=gray`, '-f', 'rawvideo', '-'], { maxBuffer: w * h * 2 });
  let [left, top, right, bottom] = [w, h, 0, 0];
  for (let i = 0; i < px.length; i++) {
    if (px[i] <= 42) continue;
    const [x, y] = [i % w, Math.floor(i / w)];
    [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x + 1), Math.max(bottom, y + 1)];
  }
  return right ? [left, top, right - left, bottom - top].map((n) => n * SCALE) : null;
}
const figures = ids.flatMap((id) => {
  const boxes = BODIES.map((b) => [b, figureIn(id, b)]).filter(([, box]) => box);
  return boxes.length ? [`  '${id}': { ${boxes.map(([b, box]) => `${b}: [${box.join(', ')}]`).join(', ')} },`] : [];
});
writeFileSync(join(root, 'src/data/figures.generated.ts'),
  `// Generated by scripts/sync-media.mjs. Do not edit.\nimport type { Body } from '@/lib/types';\n\n/** The size every poster is measured at. */\nexport const POSTER = { width: ${POSTER.width}, height: ${POSTER.height} };\n\n/** Where the figure is in each exercise's poster: left, top, width, height. */\nexport const FIGURES: Record<string, Partial<Record<Body, [number, number, number, number]>>> = {\n${figures.join('\n')}\n};\n`);
console.log(`${clips} clip files across ${lines.filter((l) => l === '  },').length} of ${ids.length} exercises`);

// The Apple Watch app carries its own small copies.
await import('./watch-pictures.mjs');
