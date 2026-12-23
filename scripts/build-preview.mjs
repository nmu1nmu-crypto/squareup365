#!/usr/bin/env node
// Turns the web export in dist/ into a self-contained preview folder that runs from any path, with a
// page that shows the app at iPhone, iPhone Duo and iPad sizes. Run `npm run export:web` first.
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist-preview');
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'media'), { recursive: true });

const files = readdirSync(join(root, 'dist'), { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => relative(join(root, 'dist'), join(f.parentPath, f.name)));
const html = readFileSync(join(root, 'dist/index.html'), 'utf8');
const scripts = [...html.matchAll(/<script src="\/([^"]+)"/g)].map((m) => m[1]);
let code = scripts.map((s) => readFileSync(join(root, 'dist', s), 'utf8')).join('\n;\n');

// Asset URLs are absolute in the export. Fonts get a short name, resolved against this page.
// Images go into images.js as data URLs, which keeps the file count low enough to publish in one go.
const IMAGES = { '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
const images = [];
let n = 0;
for (const f of files.filter((f) => f.startsWith('assets/'))) {
  if (!code.includes(`"/${f}"`)) continue;
  const type = IMAGES[extname(f)];
  if (type) {
    code = code.replaceAll(`"/${f}"`, `(self.__img[${images.length}])`);
    images.push(`data:${type};base64,${readFileSync(join(root, 'dist', f)).toString('base64')}`);
    continue;
  }
  const name = `media/${n++}${extname(f)}`;
  cpSync(join(root, 'dist', f), join(out, name));
  code = code.replaceAll(`"/${f}"`, `(self.__base+"${name}")`);
}
// Clips and muscle maps aren't in the export. The app looks for them in /exercise-media (see export:web in package.json),
// so point that at a copy next to this page.
cpSync(join(root, 'assets/media'), join(out, 'exercise-media'), { recursive: true, filter: (f) => !f.endsWith('-poster.jpg') });
const before = code;
code = code.replaceAll('`/exercise-media', '`${self.__base}exercise-media').replace(/(["'])\/exercise-media/g, 'self.__base+$1exercise-media');
if (code === before) throw new Error('The export was not made with npm run export:web');
writeFileSync(join(out, 'images.js'), `self.__img=${JSON.stringify(images)};`);
writeFileSync(join(out, 'app.js'), code);
const css = files.filter((f) => f.endsWith('.css')).map((f) => readFileSync(join(root, 'dist', f), 'utf8')).join('\n');
const reset = html.match(/<style id="expo-reset">[\s\S]*?<\/style>/)[0];
writeFileSync(
  join(out, 'app.html'),
  `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>SquareUp365 app</title>
${reset}
<style>html{background:#07080A;color-scheme:dark}*{scrollbar-width:none}
${css}</style>
</head>
<body>
<div id="root"></div>
<script>
self.__base = new URL('.', location.href).href;
history.replaceState(null, '', '/');
</script>
<script>
for (const name of ['images.js', 'app.js']) {
  const s = document.createElement('script');
  s.src = self.__base + name;
  s.async = false;
  document.body.append(s);
}
</script>
</body>
</html>
`,
);
cpSync(join(root, 'scripts/preview.html'), join(out, 'index.html'));
console.log(`preview ready: ${n} fonts, ${images.length} images, ${(code.length / 1e6).toFixed(1)} MB of script`);
