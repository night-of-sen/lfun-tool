<?php
// POST /api/sponsor-imp.php —— 赞助广告可见曝光统计（5 分钟同访客同广告同版位去重防刷）
declare(strict_types=1);
require_once __DIR__ . '/lib/db.php';
require_once __DIR__ . '/lib/util.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') { fail('只接受 POST', 405); }
if (is_bot_request()) { json_out(['ok' => true, 'counted' => false, 'bot' => true]); }
rate_limit('sp_imp', 240, 3600);

$in = $_POST;
if (!$in) {
  $raw = (string) file_get_contents('php://input');
  $dec = json_decode($raw, true);
  if (is_array($dec)) { $in = $dec; }
}

$sponsorId = (int) ($in['sponsor_id'] ?? 0);
if ($sponsorId <= 0) { fail('sponsor_id 不合法', 400); }
$slot = (string) ($in['slot'] ?? '');
if (!in_array($slot, ['home_banner', 'homepage', 'category', 'tool_sidebar'], true)) { $slot = 'homepage'; }
$lang = ((string) ($in['lang'] ?? 'en') === 'zh') ? 'zh' : 'en';
$pagePath = trim((string) ($in['page'] ?? ''));
$pagePath = preg_replace('/[\r\n\0]/', '', $pagePath) ?? '';
$pagePath = mb_substr($pagePath, 0, 255);

try {
  ensure_sponsor_tables();
  $pdo = db();
  $today = date('Y-m-d');
  $chk = $pdo->prepare('SELECT id FROM sponsorships WHERE id = ? AND status = ? AND start_date <= ? AND end_date >= ? LIMIT 1');
  $chk->execute([$sponsorId, 'active', $today, $today]);
  if (!$chk->fetch()) {
    json_out(['ok' => true, 'counted' => false]);
  }

  $vh = client_ip_hash();
  // 5 分钟去重，防止刷新或脚本刷曝光量
  $since = date('Y-m-d H:i:s', time() - 300);
  $dup = $pdo->prepare('SELECT id FROM sponsor_events WHERE sponsor_id = ? AND event_type = ? AND slot = ? AND visitor_hash = ? AND created_at > ? LIMIT 1');
  $dup->execute([$sponsorId, 'imp', $slot, $vh, $since]);
  if ($dup->fetch()) {
    json_out(['ok' => true, 'counted' => false, 'dedup' => true]);
  }

  $ins = $pdo->prepare('INSERT INTO sponsor_events (sponsor_id, event_type, slot, lang, page_path, visitor_hash) VALUES (?,?,?,?,?,?)');
  $ins->execute([$sponsorId, 'imp', $slot, $lang, $pagePath, $vh]);
  json_out(['ok' => true, 'counted' => true]);
} catch (Throwable $e) {
  json_out(['ok' => false], 500);
}
