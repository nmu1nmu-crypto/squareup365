// The website must say the same as the app, and the sign-in email must only point at files the website has.
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { APP_ID, build, files, pages } from '../scripts/build-site.mjs';

const site = new URL('../site/', import.meta.url);

test('site/ is up to date with the app (npm run build:site)', () => {
  for (const [name, html] of Object.entries({ ...pages, ...files })) assert.equal(readFileSync(new URL(name, site), 'utf8'), html, name);
  for (const [id, [, , picture]] of Object.entries(JSON.parse(files['r/exercises.json']))) if (picture) assert.ok(existsSync(new URL(`img/ex/${id}.jpg`, site)), id);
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

test('links to shared routines open the app that this repo builds', () => {
  const { expo } = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8'));
  assert.ok(APP_ID.endsWith(`.${expo.ios.bundleIdentifier}`));
  assert.deepEqual(expo.ios.associatedDomains, ['applinks:squareupgym.com']);
  assert.equal(expo.scheme, 'squareup365');
});

const php = await new Promise((done) => spawn('php', ['-v']).on('error', () => done(false)).on('close', (code) => done(code === 0)));
test('the shared routine page shows what was sent, safely', { skip: !php && 'needs PHP' }, async (t) => {
  const routine = { v: 1, t: '<b>Legs</b> & "co"', r: 60, i: [['leg-press', 3, 12], ['plank', 3, 90], ['mine', 2, 15], ['unknown', 3, 3], 'junk', ['push-up', '3', 1]], x: [{ id: 'mine', name: '<script>x</script>' }] };
  const server = createServer((q, r) => {
    let body = '';
    q.on('data', (d) => (body += d)).on('end', () => {
      const { code } = JSON.parse(body);
      r.statusCode = code === 'brokenxx' ? 500 : 200;
      r.end(JSON.stringify(code === 'k7qm2xab' ? routine : null));
    });
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const port = 20000 + (process.pid % 20000);
  const web = spawn('php', ['-S', `127.0.0.1:${port}`, '-t', site.pathname], { env: { ...process.env, SHARE_SERVER: `http://127.0.0.1:${server.address().port}`, no_proxy: '127.0.0.1' }, stdio: 'ignore' });
  t.after(() => { web.kill(); server.close(); server.closeAllConnections(); });
  const get = async (query) => {
    for (let n = 0; ; n++) {
      try {
        const res = await fetch(`http://127.0.0.1:${port}/r/index.php?${query}`);
        return [res.status, await res.text()];
      } catch (e) {
        if (n > 50) throw e;
        await new Promise((r) => setTimeout(r, 100));
      }
    }
  };

  const [status, html] = await get('c=k7qm2xab');
  assert.equal(status, 200);
  assert.ok(html.includes('<meta property="og:title" content="&lt;b&gt;Legs&lt;/b&gt; &amp; &quot;co&quot;">'));
  assert.ok(html.includes('content="3 exercises, 8 sets. Tap to add it to squareUpGym."'));
  assert.ok(html.includes('content="https://squareupgym.com/img/ex/leg-press.jpg"'));
  assert.ok(html.includes('<b>3 × 12</b>') && html.includes('<b>3 × 1:30 min</b>') && html.includes('&lt;script&gt;x'));
  assert.ok(!html.includes('<script>x') && !html.includes('<b>Legs'));
  const button = /href="squareup365:\/\/shared\?d=([\w-]+)"/.exec(html);
  assert.deepEqual(JSON.parse(Buffer.from(button[1], 'base64url').toString()), routine, 'the button works on builds that only know the long link');

  const inside = Buffer.from(JSON.stringify(routine)).toString('base64url');
  const [ok, long] = await get(`d=${inside}`);
  assert.equal(ok, 200);
  assert.ok(long.includes(`href="squareup365://shared?d=${inside}"`) && long.includes('Leg press'));

  assert.equal((await get('c=aaaaaaaa'))[0], 404);
  assert.equal((await get('c=../../etc'))[0], 404);
  assert.equal((await get('d=%3Cscript%3E'))[0], 404);
  assert.equal((await get(''))[0], 404);
  const [down, sorry] = await get('c=brokenxx');
  assert.equal(down, 503);
  assert.ok(sorry.includes('href="squareup365://r/brokenxx"'), 'the app can still try');
});
