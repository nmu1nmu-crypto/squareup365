// The website must say the same as the app, and the sign-in email must only point at files the website has.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { build, pages } from '../scripts/build-site.mjs';

const site = new URL('../site/', import.meta.url);

test('site/ is up to date with the app (npm run build:site)', () => {
  for (const [name, html] of Object.entries(pages)) assert.equal(readFileSync(new URL(name, site), 'utf8'), html, name);
});

test('the code email has the code, and its logo and links exist on the website', () => {
  const email = readFileSync(new URL('../supabase/templates/code.html', import.meta.url), 'utf8');
  assert.ok(email.includes('{{ .Token }}'));
  const files = [...email.matchAll(/https:\/\/squareupgym\.com\/([^"]+)/g)].map((m) => m[1]);
  assert.deepEqual(files.sort(), ['icon-512.png', 'privacy.html', 'terms.html']);
  for (const file of files) assert.ok(existsSync(new URL(file, site)), file);
});

test('every link and picture on the website exists', () => {
  for (const [name, html] of Object.entries(pages)) {
    for (const [, path] of html.matchAll(/(?:href|src)="\/([^"#]*)/g)) assert.ok(existsSync(new URL(path || 'index.html', site)), `${name}: ${path}`);
    assert.ok(html.includes('href="/contact.html"'), name);
  }
});

test('a store badge shows only once the app is in that store', () => {
  const apple = 'https://apps.apple.com/app/id1';
  const google = 'https://play.google.com/store/apps/details?id=x';
  const badges = (links) => ['index.html', 'get.html'].map((name) => [build(links)[name].includes('app-store-badge'), build(links)[name].includes('google-play-badge')]);
  assert.deepEqual(badges({ apple: null, google: null }), [[false, false], [false, false]]);
  assert.deepEqual(badges({ apple, google: null }), [[true, false], [true, false]]);
  assert.deepEqual(badges({ apple, google }), [[true, true], [true, true]]);
});

test('the QR code page sends each phone to its own store', () => {
  const run = (links, userAgent, maxTouchPoints = 0) => {
    const code = build(links)['get.html'].match(/<script>([\s\S]*?)<\/script>/)?.[1] ?? '';
    let to = null;
    new Function('navigator', 'location', code)({ userAgent, maxTouchPoints }, { replace: (link) => (to = link) });
    return to;
  };
  const both = { apple: 'A', google: 'G' };
  assert.equal(run(both, 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X)', 5), 'A');
  assert.equal(run(both, 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5), 'A');
  assert.equal(run(both, 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)'), null);
  assert.equal(run(both, 'Mozilla/5.0 (Linux; Android 16; SM-F966B)', 5), 'G');
  assert.equal(run({ apple: 'A', google: null }, 'Mozilla/5.0 (Linux; Android 16)', 5), null);
  assert.equal(run({ apple: null, google: null }, 'Mozilla/5.0 (iPhone)', 5), null);
});
