<?php
// The page behind a shared routine's link, squareupgym.com/r/<code>. iPhones with the app open the app instead. Chat apps
// read the title and picture from here. Written into site/r/ by build-site.mjs, which fills in the words in capitals.
declare(strict_types=1);

const SERVER = 'https://unxoyokcdedsxwezoyet.supabase.co';
const KEY = 'sb_publishable_RtNlgjyecPGUKjCCKrOvhQ_lwNZThNJ';
const HOME = 'https://squareupgym.com/';

function e(string $s): string { return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
function plural(int $n, string $word): string { return $n . ' ' . $word . ($n === 1 ? '' : 's'); }

/** "45 s", "10 min", "1:30 min", as in the app's format.ts. */
function duration(int $s): string {
  if ($s < 60) return "$s s";
  return $s % 60 ? sprintf('%d:%02d min', intdiv($s, 60), $s % 60) : intdiv($s, 60) . ' min';
}

/** The routine for a code. False means there is none, null that the server didn't answer. */
function fetch_routine(string $code): array|false|null {
  $server = getenv('SHARE_SERVER') ?: SERVER;
  $c = curl_init("$server/rest/v1/rpc/shared_routine");
  curl_setopt_array($c, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 5,
    CURLOPT_HTTPHEADER => ['apikey: ' . KEY, 'Content-Type: application/json'],
    CURLOPT_POSTFIELDS => json_encode(['code' => $code]),
  ]);
  $body = curl_exec($c);
  if (!is_string($body) || curl_getinfo($c, CURLINFO_RESPONSE_CODE) !== 200) return null;
  $data = json_decode($body, true);
  return is_array($data) ? $data : false;
}

/** Everything in a routine was written by someone else, so only known shapes get through. */
function read_routine(array $p): array|false {
  $known = json_decode((string) file_get_contents(__DIR__ . '/exercises.json'), true);
  $own = [];
  foreach (is_array($p['x'] ?? null) ? $p['x'] : [] as $x) {
    if (is_array($x) && is_string($x['id'] ?? null) && is_string($x['name'] ?? null)) $own[$x['id']] = mb_substr($x['name'], 0, 60);
  }
  $list = [];
  $sets = 0;
  foreach (array_slice(is_array($p['i'] ?? null) ? $p['i'] : [], 0, 30) as $i) {
    if (!is_array($i) || !is_string($i[0] ?? null) || !is_int($i[1] ?? null) || !is_int($i[2] ?? null)) continue;
    $ex = $known[$i[0]] ?? (isset($own[$i[0]]) ? [$own[$i[0]], '', 0] : null);
    if (!$ex) continue;
    $n = max(1, min(10, $i[1]));
    $reps = max(1, min(7200, $i[2]));
    $sets += $n;
    $list[] = ['name' => $ex[0], 'dose' => "$n × " . ($ex[1] === 'timed' ? duration($reps) : ($ex[1] === 'steps' ? plural($reps, 'step') : $reps)), 'picture' => $ex[2] ? "/img/ex/{$i[0]}.jpg" : null];
  }
  if (!$list) return false;
  $title = is_string($p['t'] ?? null) ? trim(mb_substr($p['t'], 0, 40)) : '';
  return ['title' => $title !== '' ? $title : 'Shared routine', 'facts' => plural(count($list), 'exercise') . ', ' . plural($sets, 'set'), 'list' => $list];
}

$code = is_string($_GET['c'] ?? null) && preg_match('/^[a-z2-9]{8}$/', $_GET['c']) ? $_GET['c'] : null;
$inside = is_string($_GET['d'] ?? null) && preg_match('/^[\w-]{20,20000}$/', $_GET['d']) ? $_GET['d'] : null;
$data = $code ? fetch_routine($code) : false;
if (!$code && $inside) {
  $data = json_decode((string) base64_decode(strtr($inside, '-_', '+/')), true);
  if (!is_array($data)) $data = false;
}
$routine = is_array($data) ? read_routine($data) : $data;

http_response_code($routine === null ? 503 : ($routine ? 200 : 404));
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: ' . ($routine ? 'public, max-age=300' : 'no-store'));
header('X-Robots-Tag: noindex');

$path = $code ? "r/$code" : 'r/' . ($inside ? "?d=$inside" : '');
// The button carries the routine itself, because builds before 79 can't open squareup365://r/<code>.
if ($code && $routine) $inside = rtrim(strtr(base64_encode((string) json_encode($data)), '+/', '-_'), '=');
$open = $inside && strlen($inside) <= 20000 ? "squareup365://shared?d=$inside" : "squareup365://r/$code";
$title = $routine ? $routine['title'] : 'Shared routine';
$about = $routine ? $routine['facts'] . '. Tap to add it to squareUpGym.' : 'A routine shared from squareUpGym.';
$pictures = $routine ? array_values(array_filter(array_column($routine['list'], 'picture'))) : [];
$picture = HOME . ltrim($pictures[0] ?? '/img/share.jpg', '/');
?>
<!DOCTYPE html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title><?= e($title) ?></title>
<meta name="description" content="<?= e($about) ?>">
<meta name="theme-color" content="#07080A">
<link rel="canonical" href="https://squareupgym.com/<?= e($path) ?>">
<link rel="icon" href="/icon-512.png">
<link rel="apple-touch-icon" href="/icon-512.png">
<meta property="og:type" content="website">
<meta property="og:site_name" content="squareUpGym">
<meta property="og:title" content="<?= e($title) ?>">
<meta property="og:description" content="<?= e($about) ?>">
<meta property="og:url" content="https://squareupgym.com/<?= e($path) ?>">
<meta property="og:image" content="<?= e($picture) ?>">
<meta name="twitter:card" content="summary_large_image">
<meta name="robots" content="noindex">
<style>
:root{color-scheme:dark;--bg:#07080A;--card:#14161B;--line:#262A32;--text:#F4F5F7;--body:#C5CAD3;--muted:#9BA1AC;--mint:#6EE7B7;--deep:#064E3B}
*{box-sizing:border-box}
html{scroll-behavior:smooth;-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--body);font:17px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI",Inter,Roboto,Helvetica,Arial,sans-serif;-webkit-font-smoothing:antialiased}
img{display:block;max-width:100%;height:auto}
a{color:var(--mint);text-underline-offset:.2em}
:focus-visible{outline:3px solid var(--mint);outline-offset:3px;border-radius:6px}
h1,h2,h3{color:var(--text);line-height:1.12;letter-spacing:-.02em;text-wrap:balance;margin:0}
p{margin:0}
.wrap{max-width:1160px;margin:0 auto;padding-inline:24px}
.skip{position:absolute;left:-999px;background:var(--mint);color:#04251A;padding:10px 16px;z-index:9}
.skip:focus{left:12px;top:12px}
.muted{color:var(--muted)}
.top{display:flex;align-items:center;justify-content:space-between;gap:24px;min-height:80px}
.name{display:inline-flex;gap:12px;align-items:center;color:#fff;font-weight:650;font-size:21px;text-decoration:none}
.name img{border-radius:10px}
b.g{color:var(--mint);font-weight:inherit}
.top nav{display:flex;align-items:center;gap:28px}
.top nav a{color:var(--body);text-decoration:none;padding-block:10px}
.top nav a:hover{color:#fff}
.btn,.top nav a.btn{display:inline-flex;align-items:center;min-height:48px;padding:0 24px;border-radius:999px;background:var(--mint);color:#04251A;font-weight:650;text-decoration:none;white-space:nowrap}
.btn:hover,.top nav a.btn:hover{background:#A7F3D0;color:#04251A}
.top nav a.btn{min-height:44px;padding:0 20px}
.glow{background:radial-gradient(900px 620px at 78% 18%,rgba(6,78,59,.75),transparent 70%)}
.hero{display:grid;grid-template-columns:minmax(0,1.08fr) minmax(0,1fr);gap:56px;align-items:center;padding-block:40px 96px}
.hero h1{font-size:clamp(2.4rem,1.3rem + 3.4vw,3.9rem);font-weight:700}
.lede{font-size:1.25rem;line-height:1.5;margin-top:20px;max-width:31em}
.stores{display:flex;flex-wrap:wrap;gap:16px;margin-top:32px;padding:0;list-style:none}
.stores a{display:block;border-radius:8px}
.stores img{height:54px;width:auto}
.soon{display:grid;gap:1px;min-width:180px;padding:10px 20px;border:1px solid var(--line);border-radius:14px;background:var(--card);line-height:1.35}
.soon b{color:var(--text);font-weight:600}
.soon span{font-size:15px;color:var(--mint)}
.phones{display:flex;justify-content:center;align-items:flex-start}
.phone{border:7px solid #1E2128;border-radius:40px;overflow:hidden;background:#000;box-shadow:0 0 0 1px #343943,0 30px 70px rgba(0,0,0,.55)}
.phone img{width:100%}
.phones .phone{width:270px;flex:none}
.phones .phone+.phone{margin:72px 0 0 -64px}
.phones .phone:first-child{z-index:1}
section{padding-block:96px}
section h2{font-size:clamp(1.9rem,1.3rem + 2vw,2.9rem)}
.three{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px;margin-top:48px}
.card{display:flex;flex-direction:column;justify-content:space-between;gap:32px;background:var(--card);border-radius:28px;padding:32px 32px 0;overflow:hidden}
.card h3{font-size:1.45rem;margin-bottom:10px}
.card .phone{border-bottom:0;border-radius:34px 34px 0 0;height:390px;width:min(100%,280px);margin-inline:auto;box-shadow:0 0 0 1px #343943}
.split{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.5fr);gap:64px;border-top:1px solid var(--line)}
.facts{display:grid;grid-template-columns:1fr 1fr;gap:32px 40px;margin:0}
.facts dt{color:var(--text);font-weight:650;font-size:1.12rem}
.facts dd{margin:4px 0 0}
.faq details{border-bottom:1px solid var(--line)}
.faq details:first-child{border-top:1px solid var(--line)}
.faq summary{cursor:pointer;color:var(--text);font-weight:600;font-size:1.12rem;padding:18px 40px 18px 0;list-style:none;position:relative}
.faq summary::-webkit-details-marker{display:none}
.faq summary::after{content:"";position:absolute;right:8px;top:24px;width:9px;height:9px;border:solid var(--mint);border-width:0 2px 2px 0;transform:rotate(45deg)}
.faq details[open] summary::after{transform:translateY(5px) rotate(225deg)}
.faq details p{padding:0 40px 20px 0;max-width:62ch}
.get{padding-top:0}
.band{display:flex;align-items:center;justify-content:space-between;gap:48px;background:var(--deep);border-radius:36px;padding:56px 64px}
.band p{color:#D3F0E4;font-size:1.12rem;margin-top:14px;max-width:32em}
.band .btn{display:none;margin-top:26px}
.qr{flex:none;width:208px;border-radius:20px;overflow:hidden;background:#fff}
.qr img{width:100%}
.site-foot{border-top:1px solid var(--line);padding-block:40px 48px;font-size:15px;color:var(--muted)}
.foot{display:flex;flex-wrap:wrap;gap:16px 40px;align-items:center;justify-content:space-between}
.foot nav{display:flex;flex-wrap:wrap;gap:4px 28px}
.foot nav a{color:var(--body);text-decoration:none;padding-block:10px}
.foot nav a:hover{color:#fff;text-decoration:underline}
.small{margin-top:20px;display:flex;flex-wrap:wrap;gap:6px 24px}
.doc{max-width:760px;padding-block:40px 88px;margin:0 auto}
.doc h1{font-size:clamp(2.1rem,1.5rem + 2vw,3rem);margin-bottom:10px}
.doc h2{font-size:1.35rem;margin:36px 0 6px}
.doc .lede{margin-bottom:8px}
.mail{display:inline-block;font-size:clamp(1.15rem,.8rem + 1.7vw,1.6rem);font-weight:650;margin-top:22px}
.shared{max-width:640px;padding-block:24px 72px}
.shared h1{font-size:clamp(2.1rem,1.5rem + 2vw,3rem);margin-block:4px 6px;overflow-wrap:anywhere}
.from{color:var(--mint);font-weight:600}
.moves{list-style:none;margin:24px 0 0;padding:6px 16px;background:var(--card);border-radius:22px}
.moves li{display:flex;align-items:center;gap:14px;padding:9px 0;color:var(--text);line-height:1.3}
.moves li+li{border-top:1px solid var(--line)}
.moves li>span:nth-child(2){flex:1;min-width:0;overflow-wrap:anywhere}
.moves b{font-weight:500;color:var(--body);white-space:nowrap}
.pic{flex:none;width:68px;height:50px;border-radius:12px;overflow:hidden;background:#000}
.pic img{width:100%;height:100%;object-fit:cover}
.add{margin-top:28px;display:grid;gap:14px}
.add .stores{margin-top:0}
.add b{color:var(--text)}
.touch{display:grid;gap:12px;margin-top:8px}
.touch .btn{justify-content:center;min-height:54px}
.desk{display:none}
@media (hover:hover) and (pointer:fine){.touch{display:none}.desk{display:block}}
@media (max-width:960px){
.hero,.split{grid-template-columns:minmax(0,1fr)}
.hero{padding-bottom:64px}
.split{gap:32px}
.three{grid-template-columns:minmax(0,1fr)}
.card .phone{height:360px}
section{padding-block:64px}
}
@media (max-width:760px){
.top nav a:not(.btn){display:none}
.wrap{padding-inline:20px}
.phones .phone{width:min(58vw,250px)}
.phones .phone+.phone{margin-left:-20vw}
.facts{grid-template-columns:minmax(0,1fr);gap:24px}
.band{padding:36px 28px;border-radius:28px}
.qr,.scan,.before{display:none}
.stores{gap:12px}
.stores img{height:48px}
.soon{min-width:0;flex:1 1 150px;padding-inline:16px}
.name{font-size:19px;gap:10px}
.band .btn{display:inline-flex}
}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
</style>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<div class="glow">
<header class="wrap top">
<a class="name" href="/" aria-label="squareUpGym home"><img src="/icon-512.png" alt="" width="40" height="40"><span>square<b class="g">U</b>p<b class="g">Gym</b></span></a>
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
<p><b>1.</b> Get squareUpGym when it’s out</p>
<ul class="stores">
<li class="soon"><b>iPhone &amp; iPad</b><span>Coming soon</span></li>
<li class="soon"><b>Android</b><span>Coming later</span></li>
</ul>
<?php if ($routine !== false): ?>
<div class="touch"><p><b>2.</b> Come back here to add the routine</p>
<a class="btn" href="<?= e($open) ?>">Open in squareUpGym</a></div>
<p class="desk"><b>2.</b> Open this link on your phone to add the routine</p>
<?php endif ?>
</div>
</main>
</div>
<footer class="site-foot">
<div class="wrap">
<div class="foot">
<a class="name" href="/" aria-label="squareUpGym home"><img src="/icon-512.png" alt="" width="40" height="40"><span>square<b class="g">U</b>p<b class="g">Gym</b></span></a>
<nav aria-label="Footer"><a href="/contact.html">Contact us</a><a href="/privacy.html">Privacy policy</a><a href="/terms.html">Terms of use</a></nav>
</div>
<div class="small">
<p>© 2026 squareUpGym</p>

</div>
</div>
</footer>
</body>
</html>
