<?php
// GET /api/sponsor-click.php?id=<sponsor_id>&slot=...&lang=... —— 赞助/Featured 广告独立点击追踪 + 302 跳转
// 统计规则：
// 1. 与普通收录（tool_views/work clicks）及联盟链接（/go/ affiliates）完全分离，仅记录至 sponsor_events 表；
// 2. 过滤爬虫/Bot User-Agent（Bot 正常 302 跳转，不计入点击）；
// 3. 同一访客对同一赞助卡在 60 秒内的连点去重，超过 60 秒计入总有效点击，并在报表中按日单独统计独立访客点击（Unique Clicks）。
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
      $directLink = (int) ($row['direct_link'] ?? 0) === 1;
      $direct = trim((string) ($row['target_url'] ?? ''));

      if ($direct !== '' && is_http_url($direct)) {
        // 明确填写了自定义目标 URL（如 GitHub 仓库或落地页）时始终优先直跳，绝不混用联盟链接
        $target = $direct;
      } elseif (($row['tool_id'] ?? '') !== '') {
        $tid = (string) $row['tool_id'];
        // 若开启直链模式（如 Featured 直链 GitHub），优先直跳工具的 GitHub 仓库，绕过联盟链接
        if (!$directLink) {
          try {
            $as = $pdo->prepare('SELECT url FROM affiliates WHERE tool_id = ? AND enabled = 1 LIMIT 1');
            $as->execute([$tid]);
            $ar = $as->fetch();
            if ($ar && is_http_url((string) $ar['url'])) { $target = (string) $ar['url']; }
          } catch (Throwable $e) {}
        }
        if ($target === '') {
          $lookup = __DIR__ . '/../data/tools-lookup.json';
          if (is_file($lookup)) {
            $map = json_decode((string) file_get_contents($lookup), true);
            $it = is_array($map) ? ($map[$tid] ?? null) : null;
            if (is_array($it)) {
              $repoUrl = !empty($it['repo']) ? ('https://github.com/' . (string) $it['repo']) : '';
              $homeUrl = (string) ($it['target'] ?? $it['homepage'] ?? '');
              $cand = $directLink ? ($repoUrl ?: $homeUrl) : ($homeUrl ?: $repoUrl);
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

// 尽力记录有效人类点击（Bot 过滤 + 60 秒连点去重；写入失败不影响跳转）
if (!is_bot_request()) {
  try {
    $ref = (string) ($_SERVER['HTTP_REFERER'] ?? '');
    $pagePath = (string) (parse_url($ref, PHP_URL_PATH) ?: '');
    $pagePath = mb_substr($pagePath, 0, 255);
    $vh = client_ip_hash();
    $pdo = db();

    $since = date('Y-m-d H:i:s', time() - 60);
    $dup = $pdo->prepare('SELECT id FROM sponsor_events WHERE sponsor_id = ? AND event_type = ? AND visitor_hash = ? AND created_at > ? LIMIT 1');
    $dup->execute([$id, 'click', $vh, $since]);
    if (!$dup->fetch()) {
      $pdo->prepare('INSERT INTO sponsor_events (sponsor_id, event_type, slot, lang, page_path, visitor_hash) VALUES (?,?,?,?,?,?)')
          ->execute([$id, 'click', $slot, $lang, $pagePath, $vh]);
    }
  } catch (Throwable $e) {}
}

header('X-Robots-Tag: noindex, nofollow', true);
header('Cache-Control: no-store, no-cache, must-revalidate');
header('Location: ' . $target, true, 302);
exit;
