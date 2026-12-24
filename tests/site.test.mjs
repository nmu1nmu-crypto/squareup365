// The website must say the same as the app, and the sign-in email must only point at files the website has.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { pages } from '../scripts/build-site.mjs';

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
