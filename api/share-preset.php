<?php
// 登录用户的分享卡片偏好：GET 读取；POST 保存 {tpl,size,plat}。未登录返回 logged_in=false。
declare(strict_types=1);
require_once __DIR__ . '/lib/user.php';

start_user_session();
try { ensure_user_tables(); } catch (Throwable $e) { json_out(['ok' => true, 'logged_in' => false]); }
$me = current_user();
if (!$me) { json_out(['ok' => true, 'logged_in' => false]); }

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
  user_csrf_check_header();
  $p = ['tpl' => max(0, min(3, (int) ($_POST['tpl'] ?? 0))), 'size' => max(0, min(2, (int) ($_POST['size'] ?? 0))),
    'plat' => in_array($_POST['plat'] ?? '', ['x', 'xiaohongshu', 'jike', 'reddit', 'linkedin', 'wechat', 'telegram'], true) ? $_POST['plat'] : 'x'];
  $json = json_encode($p);
  $up = db()->prepare('UPDATE share_presets SET preset = ?, updated_at = ? WHERE user_id = ?');
  $up->execute([$json, date('Y-m-d H:i:s'), $me['id']]);
  if ($up->rowCount() === 0) {
    try { db()->prepare('INSERT INTO share_presets (user_id, preset) VALUES (?,?)')->execute([$me['id'], $json]); } catch (Throwable $e) { /* 并发 */ }
  }
  json_out(['ok' => true, 'logged_in' => true]);
}
$st = db()->prepare('SELECT preset FROM share_presets WHERE user_id = ?');
$st->execute([$me['id']]);
$row = $st->fetchColumn();
json_out(['ok' => true, 'logged_in' => true, 'preset' => $row ? json_decode((string) $row, true) : null, 'csrf' => user_csrf()]);
