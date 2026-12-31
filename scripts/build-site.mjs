// Writes squareupgym.com's pages into site/, using the same privacy and terms words as the app.
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { EXERCISES } from '../src/data/exercises.ts';

const root = new URL('../', import.meta.url);
const legal = JSON.parse(readFileSync(new URL('src/data/legal.json', root), 'utf8'));
const stores = JSON.parse(readFileSync(new URL('src/data/stores.json', root), 'utf8'));
const CSS = readFileSync(new URL('scripts/site.css', root), 'utf8').trim();
const HOME = 'https://squareupgym.com/';
const MAIL = 'contact@squareupgym.com';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const text = (s) => esc(s).replaceAll(MAIL, `<a href="mailto:${MAIL}">${MAIL}</a>`);

const wordmark = 'square<b class="g">U</b>p<b class="g">Gym</b>';
const brand = `<a class="name" href="/" aria-label="squareUpGym home"><img src="/icon-512.png" alt="" width="40" height="40"><span>${wordmark}</span></a>`;

/** Apple and Google ask for these lines wherever their badges are shown. */
const credits = ({ apple, google }) =>
  [
    apple && 'Apple, the Apple logo, iPhone and iPad are trademarks of Apple Inc., registered in the U.S. and other countries and regions. App Store is a service mark of Apple Inc.',
    google && 'Google Play and the Google Play logo are trademarks of Google LLC.',
  ]
    .filter(Boolean)
    .map((line) => `<p>${line}</p>`)
    .join('\n');

const page = (links, file, title, description, body, picture = `${HOME}img/share.jpg`, extra = '') => `<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${description}">
<meta name="theme-color" content="#07080A">
<link rel="canonical" href="${HOME}${file}">
<link rel="icon" href="/icon-512.png">
<link rel="apple-touch-icon" href="/icon-512.png">
<meta property="og:type" content="website">
<meta property="og:site_name" content="squareUpGym">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${HOME}${file}">
<meta property="og:image" content="${picture}">
<meta name="twitter:card" content="summary_large_image">
${extra}<style>
${CSS}
</style>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
${body}
<footer class="site-foot">
<div class="wrap">
<div class="foot">
${brand}
<nav aria-label="Footer"><a href="/contact.html">Contact us</a><a href="/privacy.html">Privacy policy</a><a href="/terms.html">Terms of use</a></nav>
</div>
<div class="small">
<p>© 2026 squareUpGym</p>
${credits(links)}
</div>
</div>
</footer>
</body>
</html>
`;

const top = ({ apple, google }) => `<header class="wrap top">
${brand}
<nav aria-label="Main"><a href="/#app">The app</a><a href="/#questions">Questions</a>${apple || google ? '<a class="btn" href="/get.html">Get the app</a>' : '<a href="/contact.html">Contact</a>'}</nav>
</header>`;

/** A store's own badge once the app is in it. Until then a plain label, because a badge promises a download. */
const store = (link, badge, alt, width, name, when) =>
  link
    ? `<li><a href="${esc(link)}"><img src="/img/${badge}" alt="${alt}" width="${width}" height="54"></a></li>`
    : `<li class="soon"><b>${name}</b><span>${when}</span></li>`;
const storeRow = ({ apple, google }) => `<ul class="stores">
${store(apple, 'app-store-badge.svg', 'Download on the App Store', 182, 'iPhone &amp; iPad', 'Coming soon')}
${store(google, 'google-play-badge.svg', 'Get it on Google Play', 182, 'Android', 'Coming later')}
</ul>`;

const shot = (name, alt, lazy = true) =>
  `<div class="phone"><img src="/img/screen-${name}.webp" alt="${alt}" width="640" height="1387"${lazy ? ' loading="lazy"' : ''}></div>`;

const home = (links) => {
  const live = links.apple || links.google;
  return `<div class="glow">
${top(links)}
<main id="main">
<div class="wrap hero">
<div>
<h1>Gym and home workouts, planned and logged</h1>
<p class="lede">squareUpGym builds your routine around your goal, your time and the equipment you have, then keeps track of every set.</p>
${storeRow(links)}
</div>
<div class="phones">
${shot('today', 'Today in squareUpGym: a dumbbell full body workout with the muscles it trains and a Start workout button', false)}
${shot('exercise', 'The goblet squat page, with a clip of the movement and a map of the muscles worked', false)}
</div>
</div>
</div>

<section id="app">
<div class="wrap">
<h2>From plan to last set</h2>
<div class="three">
<div class="card"><div><h3>Pick a routine</h3><p>Choose a ready-made one by goal and level, or build your own week.</p></div>
${shot('routine', 'A beginner full body routine with its time, equipment and exercises')}</div>
<div class="card"><div><h3>Log as you lift</h3><p>Weight, reps and rest in one place, with a suggestion based on last time.</p></div>
${shot('workout', 'A workout in progress, with weight and reps for three sets of goblet squats')}</div>
<div class="card"><div><h3>Look back</h3><p>See each week and month, and open any workout you have finished.</p></div>
${shot('history', 'History with this week’s workouts as a chart and December as a calendar')}</div>
</div>
</div>
</section>

<div class="wrap">
<section class="split">
<h2>Made for the gym floor and the living room</h2>
<dl class="facts">
<div><dt>175 exercises</dt><dd>Each one has a clip, form cues and a map of the muscles it works.</dd></div>
<div><dt>Your equipment</dt><dd>Tell it what you have, down to which dumbbells, and it suggests exercises to match.</dd></div>
<div><dt>Works without signal</dt><dd>Log a workout offline. Clips for your own routines are saved ahead of time.</dd></div>
<div><dt>Private by default</dt><dd>No adverts and no tracking. Backup is your choice.</dd></div>
</dl>
</section>

<section class="split" id="questions">
<h2>Questions</h2>
<div class="faq">
<details><summary>When can I download it?</summary><p>${
    links.apple && links.google
      ? 'Now, on the App Store for iPhone and iPad, and on Google Play for Android.'
      : links.apple
        ? 'It’s on the App Store now for iPhone and iPad. Android comes later.'
        : links.google
          ? 'It’s on Google Play now for Android. iPhone and iPad are coming soon.'
          : 'It isn’t in the stores yet. iPhone and iPad come first, then Android. This page will have the links on the day.'
  }</p></details>
<details><summary>Do I need a gym?</summary><p>No. You can train at home with your own weight, a pair of dumbbells or whatever you have.</p></details>
<details><summary>I’m new to training. Is it for me?</summary><p>Yes. Ready-made routines are marked Beginner, Intermediate or Advanced, and every exercise shows how to do it. The app gives general fitness information, not medical advice.</p></details>
<details><summary>Do I need an account?</summary><p>Yes. You sign in once, with your Apple Account or a code sent to your email.</p></details>
<details><summary>What happens to my data?</summary><p>Your workouts are saved on your device. If you turn on backup, we keep a copy so you can use it on another one. The <a href="/privacy.html">privacy policy</a> has the details.</p></details>
</div>
</section>

<section class="get${live ? '' : ' before'}" id="get">
<div class="band">
<div>
<h2>${live ? 'Get squareUpGym on your phone' : 'Take squareUpGym with you'}</h2>
<p class="scan">${live ? 'Point your phone’s camera at the code. It opens the right store for your phone.' : 'Point your phone’s camera at the code to open our download page. The app isn’t out yet, but the same code will take you to it on launch day.'}</p>
${live ? '<a class="btn" href="/get.html">Get the app</a>' : ''}
</div>
<div class="qr"><img src="/img/qr-get.svg" alt="QR code for squareupgym.com/get.html" width="208" height="208" loading="lazy"></div>
</div>
</section>
</div>
</main>`;
};

const plain = (links, body) => `<div class="glow">
${top(links)}
<main id="main" class="wrap">
<div class="doc">
${body}
</div>
</main>
</div>`;

/** Where the QR code leads. Phones go straight to their own store once the app is in it. */
const get = (links) => {
  const live = links.apple || links.google;
  const redirect = `
<script>
(function (apple, google) {
  var ua = navigator.userAgent;
  var ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  var link = ios ? apple : /Android/.test(ua) ? google : null;
  if (link) location.replace(link);
})(${JSON.stringify(links.apple)}, ${JSON.stringify(links.google)});
</script>`;
  return plain(links, `<h1>${live ? 'Get squareUpGym' : 'squareUpGym is coming soon'}</h1>
<p class="lede">${live ? 'Choose the store for your phone.' : 'The app isn’t in the stores yet. This page will have the download links on launch day.'}</p>
${storeRow(links)}
<p style="margin-top:32px"><a href="/#app">See what the app does</a></p>${live ? redirect : ''}`);
};

const contact = `<h1>Contact us</h1>
<p class="lede">Questions, problems and ideas are all welcome.</p>
<a class="mail" href="mailto:${MAIL}">${MAIL}</a>
<h2>If something isn’t working</h2>
<p>Tell us which phone you have, what you were doing and what happened. A screenshot helps.</p>
<h2>If you have the app</h2>
<p>You can also ask for an exercise or equipment, or send feedback, from your profile.</p>
<h2>Your data</h2>
<p>You can delete your account in the app, under Account in your profile. To ask for a copy of your data, or to have it corrected or deleted, email us. The <a href="/privacy.html">privacy policy</a> explains what we keep.</p>`;

const doc = (heading, list) =>
  `<h1>${heading}</h1>\n<p class="muted">Last updated ${legal.updated}</p>\n` +
  list.map(([name, words]) => `<h2>${esc(name)}</h2>\n<p>${text(words)}</p>`).join('\n');

// ---------------------------------------------------------------- shared routines

const poster = (id) => new URL(`assets/media/${id}/male-green-poster.jpg`, root);
const env = Object.fromEntries(readFileSync(new URL('.env', root), 'utf8').split('\n').filter((l) => /^\w+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]));

/** What the shared routine page needs to know about each exercise: its name, how its numbers read, and whether it has a picture. */
const known = Object.fromEntries(EXERCISES.map((e) => [e.id, [e.name, e.timed ? 'timed' : e.steps ? 'steps' : '', existsSync(poster(e.id)) ? 1 : 0]]));

/** The app's number in the App Store, for Safari's own banner. It opens the app at the routine when it is installed. */
const banner = ({ apple }) => {
  const id = /\/id(\d+)/.exec(apple ?? '')?.[1];
  return id ? `<meta name="apple-itunes-app" content="app-id=${id}, app-argument=<?= e(HOME . $path) ?>">\n` : '';
};

const shared = (links) => {
  const live = links.apple || links.google;
  const code = readFileSync(new URL('scripts/shared-routine.php', root), 'utf8').replace('SUPABASE_URL', env.EXPO_PUBLIC_SUPABASE_URL).replace('SUPABASE_KEY', env.EXPO_PUBLIC_SUPABASE_KEY);
  const body = `<div class="glow">
<header class="wrap top">
${brand}
</header>
<main id="main" class="wrap shared">
<?php if ($routine): ?>
<p class="from">Someone shared a routine with you</p>
<h1><?= e($title) ?></h1>
<p class="muted"><?= e($routine['facts']) ?></p>
<ul class="moves">
<?php foreach ($routine['list'] as $i): ?>
<li><span class="pic"><?php if ($i['picture']): ?><img src="<?= e($i['picture']) ?>" alt="" width="720" height="428" loading="lazy"><?php endif ?></span><span><?= e($i['name']) ?></span><b><?= e($i['dose']) ?></b></li>
<?php endforeach ?>
</ul>
<?php else: ?>
<h1><?= $routine === null ? 'We can’t show this routine right now' : 'That routine isn’t here' ?></h1>
<p class="lede"><?= $routine === null ? 'You can still open it in the app, or try again in a minute.' : 'The link may be incomplete, or the person who sent it has deleted their account. Ask them to send it again.' ?></p>
<?php endif ?>
<div class="add">
<p><b>1.</b> ${live ? 'Get squareUpGym' : 'Get squareUpGym when it’s out'}</p>
${storeRow(links)}
<?php if ($routine !== false): ?>
<div class="touch"><p><b>2.</b> Come back here to add the routine</p>
<a class="btn" href="<?= e($open) ?>">Open in squareUpGym</a></div>
<p class="desk"><b>2.</b> Open this link on your phone to add the routine</p>
<?php endif ?>
</div>
</main>
</div>`;
  return code + page(links, '<?= e($path) ?>', '<?= e($title) ?>', '<?= e($about) ?>', body, '<?= e($picture) ?>', '<meta name="robots" content="noindex">\n' + banner(links));
};

/** Tells iPhones that links to /r/ belong to the app. The first part is the Apple developer team, which isn't secret. */
export const APP_ID = 'DZDMWU3J75.com.squareup365.app';
const association = JSON.stringify({ applinks: { details: [{ appIDs: [APP_ID], components: [{ '/': '/r/*' }] }] } }, null, 2) + '\n';

/** Every page by file name. `links` are the store addresses, null until the app is in that store. */
export const build = (links) => ({
  'index.html': page(links, '', 'squareUpGym: gym and home workouts, planned and logged', 'Routines built around your goal, your time and your equipment, with every set kept track of.', home(links)),
  'get.html': page(links, 'get.html', 'Get squareUpGym', 'Download squareUpGym for your phone.', get(links)),
  'contact.html': page(links, 'contact.html', 'Contact squareUpGym', 'How to reach squareUpGym with a question, a problem or an idea.', plain(links, contact)),
  'privacy.html': page(links, 'privacy.html', 'squareUpGym privacy policy', 'What squareUpGym stores, why, and how to delete it.', plain(links, doc('Privacy policy', legal.privacy))),
  'terms.html': page(links, 'terms.html', 'squareUpGym terms', 'The terms for using squareUpGym.', plain(links, doc('Terms', legal.terms))),
  'r/index.php': shared(links),
});

/** Files that aren't pages. */
export const files = {
  'r/exercises.json': JSON.stringify(known) + '\n',
  'r/.htaccess': 'RewriteEngine On\nRewriteRule ^([a-z2-9]{8})/?$ index.php?c=$1 [L]\n',
  '.well-known/apple-app-site-association': association,
  '.well-known/.htaccess': '<Files "apple-app-site-association">\nForceType application/json\n</Files>\n',
};

/** What is online now. The test checks that site/ matches. */
export const pages = build(stores);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const folder of ['r', '.well-known']) mkdirSync(new URL(`site/${folder}`, root), { recursive: true });
  for (const [name, words] of Object.entries({ ...pages, ...files })) writeFileSync(new URL(`site/${name}`, root), words);
  const pictures = new URL('site/img/ex/', root);
  rmSync(pictures, { recursive: true, force: true });
  mkdirSync(pictures);
  for (const [id, [, , picture]] of Object.entries(known)) if (picture) copyFileSync(poster(id), new URL(`${id}.jpg`, pictures));
}
