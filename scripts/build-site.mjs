// Writes squareupgym.com's pages into site/, using the same privacy and terms words as the app.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const legal = JSON.parse(readFileSync(new URL('src/data/legal.json', root), 'utf8'));
const MAIL = 'contact@squareupgym.com';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const text = (s) => esc(s).replaceAll(MAIL, `<a href="mailto:${MAIL}">${MAIL}</a>`);

const CSS = `
:root{color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;background:#0B1210;color:#E7EFEC;font:17px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}
.wrap{max-width:680px;margin:0 auto;padding:28px 20px}
a{color:#6EE7B7}
header{display:flex;flex-wrap:wrap;gap:12px 24px;align-items:center;justify-content:space-between}
.name{display:flex;gap:12px;align-items:center;color:#fff;font-weight:600;font-size:21px;text-decoration:none}
.name img{border-radius:10px;display:block}
b.g{color:#6EE7B7;font-weight:inherit}
nav{display:flex;gap:20px}
nav a,footer a{color:inherit}
h1{font-size:34px;line-height:1.2;margin:28px 0 8px}
h2{font-size:20px;margin:28px 0 4px}
p{margin:0 0 12px}
.muted,footer{color:#9DB0AA;font-size:15px}
footer{border-top:1px solid #24312D;margin-top:44px;padding-top:20px}
`.trim();

const wordmark = 'square<b class="g">U</b>p<b class="g">Gym</b>';

const page = (title, description, body) => `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${description}">
<meta name="theme-color" content="#0B1210">
<link rel="icon" href="/icon-512.png">
<style>
${CSS}
</style>
</head>
<body>
<div class="wrap">
<header>
<a class="name" href="/"><img src="/icon-512.png" alt="" width="40" height="40"><span>${wordmark}</span></a>
<nav aria-label="Main"><a href="/privacy.html">Privacy</a><a href="/terms.html">Terms</a></nav>
</header>
<main>
${body}
</main>
<footer><a href="mailto:${MAIL}">${MAIL}</a></footer>
</div>
</body>
</html>
`;

const doc = (heading, list) =>
  `<h1>${heading}</h1>\n<p class="muted">Last updated ${legal.updated}</p>\n` +
  list.map(([name, words]) => `<h2>${esc(name)}</h2>\n<p>${text(words)}</p>`).join('\n');

/** Every page by file name. The test checks that site/ matches. */
export const pages = {
  'index.html': page('squareUpGym', 'Gym and home workouts, planned and logged.', `<h1>Gym and home workouts, planned and logged</h1>
<p>squareUpGym builds your routine around your goal, your time and the equipment you have, then keeps track of every set.</p>
<p class="muted">Need help? Email <a href="mailto:${MAIL}">${MAIL}</a>.</p>`),
  'privacy.html': page('squareUpGym privacy policy', 'What squareUpGym stores, why, and how to delete it.', doc('Privacy policy', legal.privacy)),
  'terms.html': page('squareUpGym terms', 'The terms for using squareUpGym.', doc('Terms', legal.terms)),
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const [name, html] of Object.entries(pages)) writeFileSync(new URL(`site/${name}`, root), html);
}
