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

// Asset URLs are absolute in the export. Give each a short name and resolve it against this page.
let n = 0;
for (const f of files.filter((f) => f.startsWith('assets/'))) {
  if (!code.includes(`"/${f}"`)) continue;
  const name = `media/${n++}${extname(f)}`;
  cpSync(join(root, 'dist', f), join(out, name));
  code = code.replaceAll(`"/${f}"`, `(self.__base+"${name}")`);
}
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
<script src="app.js"></script>
</body>
</html>
`.replace('src="app.js"', 'id="bundle"').replace('</body>', `<script>document.getElementById('bundle').src = self.__base + 'app.js';</script>\n</body>`),
);
cpSync(join(root, 'scripts/preview.html'), join(out, 'index.html'));
console.log(`preview ready: ${n} assets, ${(code.length / 1e6).toFixed(1)} MB of script`);
