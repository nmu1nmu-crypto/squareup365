<?php
// The page behind a shared routine's link, squareupgym.com/r/<code>. iPhones with the app open the app instead. Chat apps
// read the title and picture from here. Written into site/r/ by build-site.mjs, which fills in the words in capitals.
declare(strict_types=1);

const SERVER = 'SUPABASE_URL';
const KEY = 'SUPABASE_KEY';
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
