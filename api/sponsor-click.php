<?php
// GET /api/sponsor-click.php?id=<sponsor_id>&slot=...&lang=... —— 赞助广告点击追踪 + 302 跳转
declare(strict_types=1);
require_once __DIR__ . '/lib/db.php';
require_once __DIR__ . '/lib/util.php';

$id = (int) ($_GET['id'] ?? 0);
$slot = (string) ($_GET['slot'] ?? '');
if (!in_array($slot, ['home_banner', 'homepage', 'category', 'tool_sidebar'], true)) { $slot = ''; }
$lang = ((string) ($_GET['lang'] ?? 'en') === 'zh') ? 'zh' : 'en';

$target = '';
$row = null;

if ($id > 0) {
  try {
    ensure_sponsor_tables();
    $pdo = db();
    $st = $pdo->prepare('SELECT * FROM sponsorships WHERE id = ? LIMIT 1');
    $st->execute([$id]);
    $row = $st->fetch() ?: null;
    if ($row) {
      if ($slot === '') { $slot = (string) ($row['slot'] ?? 'homepage'); }
      $direct = trim((string) ($row['target_url'] ?? ''));
      if ($direct !== '' && is_http_url($direct)) {
        $target = $direct;
      } elseif (($row['tool_id'] ?? '') !== '') {
        $tid = (string) $row['tool_id'];
        // 优先联盟链接
        try {
          $as = $pdo->prepare('SELECT url FROM affiliates WHERE tool_id = ? AND enabled = 1 LIMIT 1');
          $as->execute([$tid]);
          $ar = $as->fetch();
          if ($ar && is_http_url((string) $ar['url'])) { $target = (string) $ar['url']; }
        } catch (Throwable $e) {}
        // 其次 tools-lookup.json
        if ($target === '') {
          $lookup = __DIR__ . '/../data/tools-lookup.json';
          if (is_file($lookup)) {
            $map = json_decode((string) file_get_contents($lookup), true);
            $it = is_array($map) ? ($map[$tid] ?? null) : null;
            if (is_array($it)) {
              $cand = (string) ($it['target'] ?? $it['homepage'] ?? '');
              if ($cand === '' && !empty($it['repo'])) { $cand = 'https://github.com/' . (string) $it['repo']; }
              if (is_http_url($cand)) { $target = $cand; }
            }
          }
        }
      }
    }
  } catch (Throwable $e) {}
}

if ($target === '' || !is_http_url($target)) {
  header('Location: /', true, 302);
  exit;
}

// 尽力记录点击（写入失败不影响跳转速度）
try {
  $ref = (string) ($_SERVER['HTTP_REFERER'] ?? '');
  $pagePath = (string) (parse_url($ref, PHP_URL_PATH) ?: '');
  $pagePath = mb_substr($pagePath, 0, 255);
  $vh = client_ip_hash();
  $pdo = db();
  $pdo->prepare('INSERT INTO sponsor_events (sponsor_id, event_type, slot, lang, page_path, visitor_hash) VALUES (?,?,?,?,?,?)')
      ->execute([$id, 'click', $slot, $lang, $pagePath, $vh]);

  // 同步写入 clicks 表，保持总点击统计一致
  $clickToolId = ($row && ($row['tool_id'] ?? '') !== '') ? (string) $row['tool_id'] : ('sponsor-' . $id);
  $pdo->prepare('INSERT INTO clicks (tool_id, target_type, target_url, referer, user_agent, ip_hash) VALUES (?,?,?,?,?,?)')
      ->execute([
        $clickToolId,
        'sponsor',
        mb_substr($target, 0, 500),
        mb_substr($ref, 0, 500),
        mb_substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 300),
        $vh,
      ]);
} catch (Throwable $e) {}

header('X-Robots-Tag: noindex, nofollow', true);
header('Cache-Control: no-store, no-cache, must-revalidate');
header('Location: ' . $target, true, 302);
exit;
