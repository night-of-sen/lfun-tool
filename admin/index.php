<?php
// 后台管理（PRD：赞助排期、合作咨询、联盟链接、提交队列、点击统计）
// 单文件 + ?p= 分区，零依赖，样式内联。
declare(strict_types=1);
require_once __DIR__ . '/../api/lib/db.php';
require_once __DIR__ . '/../api/lib/util.php';
require_once __DIR__ . '/../api/lib/mail.php';

start_admin_session();

$err = '';
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST' && isset($_POST['do_login'])) {
  rate_limit('admin_login', 8, 900);
  if (admin_login((string) ($_POST['user'] ?? ''), (string) ($_POST['pass'] ?? ''))) {
    session_regenerate_id(true);
    $_SESSION['lfun_admin'] = true;
    $_SESSION['csrf'] = bin2hex(random_bytes(16));
    header('Location: /admin/');
    exit;
  }
  $err = '账号或密码不正确';
}
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST' && ($_POST['action'] ?? '') === 'logout') {
  csrf_check();
  $_SESSION = [];
  if (ini_get('session.use_cookies')) {
    $params = session_get_cookie_params();
    setcookie(session_name(), '', time() - 42000, $params['path'], $params['domain'], (bool) $params['secure'], (bool) $params['httponly']);
  }
  session_destroy();
  header('Location: /admin/');
  exit;
}

$authed = !empty($_SESSION['lfun_admin']);
if (!$authed) {
  header('Content-Type: text/html; charset=utf-8');
  echo '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">';
  echo '<meta name="robots" content="noindex,nofollow"><title>后台登录</title>';
  echo '<body style="font-family:system-ui;background:#fafbfa;color:#18201b;display:grid;place-items:center;min-height:100vh;margin:0">';
  echo '<div style="width:340px;background:#fff;border:1.5px solid #18201b;border-radius:8px;box-shadow:4px 4px 0 #18201b;padding:28px">';
  echo '<h1 style="font-size:18px;margin:0 0 16px"><span style="display:inline-block;width:14px;height:14px;background:#00994d;border:1.5px solid #18201b;margin-right:8px"></span>后台登录</h1>';
  if ($err !== '') { echo '<p style="color:#d33">' . h($err) . '</p>'; }
  $in = 'padding:10px;border-radius:6px;border:1.5px solid #18201b;background:#fff;color:#18201b';
  echo '<form method="post" style="display:flex;flex-direction:column;gap:10px">';
  echo '<input name="user" placeholder="用户名" autocomplete="username" style="' . $in . '">';
  echo '<input name="pass" type="password" placeholder="密码" autocomplete="current-password" style="' . $in . '">';
  echo '<button name="do_login" value="1" style="padding:10px;border-radius:6px;border:1.5px solid #18201b;background:#00994d;color:#fff;font-weight:700;box-shadow:2px 2px 0 #18201b">登录</button>';
  echo '</form></div></body></html>';
  exit;
}

$p = preg_replace('/[^a-z]/', '', (string) ($_GET['p'] ?? 'dash')) ?: 'dash';
$msg = '';

// ---- 表单动作 ----
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
  csrf_check();
  $do = (string) ($_POST['action'] ?? '');
  try {
    if ($do === 'sponsor_save') {
      $slot = in_array($_POST['slot'] ?? '', ['homepage', 'category'], true) ? $_POST['slot'] : 'homepage';
      $status = in_array($_POST['status'] ?? '', ['scheduled', 'active', 'expired', 'cancelled'], true) ? $_POST['status'] : 'scheduled';
      $toolId = preg_replace('/[^a-z0-9._-]/i', '', (string) ($_POST['tool_id'] ?? ''));
      $s = preg_replace('/[^0-9\-]/', '', (string) ($_POST['start_date'] ?? ''));
      $e = preg_replace('/[^0-9\-]/', '', (string) ($_POST['end_date'] ?? ''));
      if ($toolId === '' || $s === '' || $e === '') { throw new RuntimeException('工具 id 与起止日期必填'); }
      if ($e < $s) { throw new RuntimeException('结束日期不能早于开始日期'); }
      // 同一版位同一时段只允许一个生效赞助（PRD 3.4）
      $clash = db()->prepare('SELECT COUNT(*) FROM sponsorships WHERE slot = ? AND status IN (?,?) AND NOT (end_date < ? OR start_date > ?)');
      $clash->execute([$slot, 'scheduled', 'active', $s, $e]);
      $clashN = (int) $clash->fetchColumn();
      $id = (int) ($_POST['id'] ?? 0);
      if ($id > 0) { $clashN = max(0, $clashN - 1); }
      if ($clashN > 0) { throw new RuntimeException('该版位在所选时段已有排期，请先调整'); }
      if ($id > 0) {
        $st = db()->prepare('UPDATE sponsorships SET tool_id=?, slot=?, start_date=?, end_date=?, status=?, note=? WHERE id=?');
        $st->execute([$toolId, $slot, $s, $e, $status, post_str('note', 300), $id]);
      } else {
        $st = db()->prepare('INSERT INTO sponsorships (tool_id, slot, start_date, end_date, status, note) VALUES (?,?,?,?,?,?)');
        $st->execute([$toolId, $slot, $s, $e, $status, post_str('note', 300)]);
      }
      $msg = '赞助排期已保存';
    } elseif ($do === 'sponsor_delete') {
      db()->prepare('DELETE FROM sponsorships WHERE id = ?')->execute([(int) ($_POST['id'] ?? 0)]);
      $msg = '已删除';
    } elseif ($do === 'affiliate_save') {
      $toolId = preg_replace('/[^a-z0-9._-]/i', '', (string) ($_POST['tool_id'] ?? ''));
      $url = post_str('url', 500);
      $enabled = isset($_POST['enabled']) ? 1 : 0;
      if ($toolId === '') { throw new RuntimeException('工具 id 必填'); }
      $st = db()->prepare('SELECT tool_id FROM affiliates WHERE tool_id = ? LIMIT 1');
      $st->execute([$toolId]);
      if ($st->fetch()) {
        db()->prepare('UPDATE affiliates SET url=?, enabled=?, note=?, updated_at=CURRENT_TIMESTAMP WHERE tool_id=?')
          ->execute([$url, $enabled, post_str('note', 200), $toolId]);
      } else {
        db()->prepare('INSERT INTO affiliates (tool_id, url, enabled, note) VALUES (?,?,?,?)')
          ->execute([$toolId, $url, $enabled, post_str('note', 200)]);
      }
      $msg = '联盟链接已保存（即时生效，无需重新部署）';
    } elseif ($do === 'affiliate_delete') {
      db()->prepare('DELETE FROM affiliates WHERE tool_id = ?')->execute([(string) ($_POST['tool_id'] ?? '')]);
      $msg = '已删除';
    } elseif ($do === 'inquiry_status') {
      $st = db()->prepare('UPDATE partner_inquiries SET status = ? WHERE id = ?');
      $st->execute([in_array($_POST['status'] ?? '', ['new', 'contacted', 'closed'], true) ? $_POST['status'] : 'new', (int) ($_POST['id'] ?? 0)]);
      $msg = '已更新';
    } elseif ($do === 'edit_decide') {
      $eid = (int) ($_POST['id'] ?? 0);
      $approve = ($_POST['decision'] ?? '') === 'approve';
      $q = db()->prepare("SELECT * FROM submission_edits WHERE id = ? AND status = 'pending'");
      $q->execute([$eid]);
      $ed = $q->fetch();
      if (!$ed) { throw new RuntimeException('该修改已处理或不存在'); }
      if ($approve) {
        $f = json_decode((string) $ed['fields'], true) ?: [];
        db()->prepare('UPDATE submissions SET tool_name=?, oneliner=?, work_url=?, screenshot_url=?, tags=? WHERE id=?')
          ->execute([(string) ($f['tool_name'] ?? ''), (string) ($f['oneliner'] ?? ''), (string) ($f['work_url'] ?? ''), (string) ($f['screenshot_url'] ?? ''), (string) ($f['tags'] ?? ''), (int) $ed['submission_id']]);
      }
      db()->prepare('UPDATE submission_edits SET status = ? WHERE id = ?')->execute([$approve ? 'approved' : 'rejected', $eid]);
      $msg = $approve ? '修改已通过并生效（下次每日重建同步到页面）' : '修改已驳回';
    } elseif ($do === 'submission_status') {
      $newStatus = in_array($_POST['status'] ?? '', ['pending', 'paid_pending', 'approved', 'rejected'], true) ? $_POST['status'] : 'pending';
      $sid = (int) ($_POST['id'] ?? 0);
      // 状态变更通知：只在真正切到 approved / rejected 时给提交者发一封邮件，重复点“更新”不重发
      $oldRow = null;
      try {
        $q = db()->prepare('SELECT contact_email, repo_url, tool_name, work_url, tier, status FROM submissions WHERE id = ?');
        $q->execute([$sid]);
        $oldRow = $q->fetch();
      } catch (Throwable $e) {
        try {
          $q = db()->prepare('SELECT contact_email, repo_url, tier, status FROM submissions WHERE id = ?');
          $q->execute([$sid]);
          $oldRow = $q->fetch();
        } catch (Throwable $e2) { $oldRow = null; }
      }
      $st = db()->prepare('UPDATE submissions SET status = ? WHERE id = ?');
      $st->execute([$newStatus, $sid]);
      $msg = '已更新';
      if ($oldRow && $oldRow['status'] !== $newStatus && in_array($newStatus, ['approved', 'rejected'], true)) {
        $display = ($oldRow['tool_name'] ?? '') !== '' ? (string) $oldRow['tool_name'] : (($oldRow['work_url'] ?? '') !== '' ? (string) $oldRow['work_url'] : (string) $oldRow['repo_url']);
        $sent = send_submission_decision_mail($oldRow['contact_email'], $display, $oldRow['tier'], $newStatus);
        $msg .= $sent ? '（通知邮件已发送）' : '（通知邮件发送失败）';
      }
    }
  } catch (Throwable $ex) { $msg = '操作失败：' . $ex->getMessage(); }
}

// 审核结果通知邮件：approved / rejected 各一封，失败返回 false（不影响状态更新本身）。
// 通过的邮件含赞助入口（featured 档已是加精展示，不再重复推销）；未通过的邮件只邀重新提交。
function send_submission_decision_mail(string $to, string $repo, string $tier, string $status): bool {
  if (!valid_email($to) || $repo === '') { return false; }
  $site = rtrim((string) cfg('site_url'), '/');
  if ($status === 'approved') {
    $body = '<p>Good news — your submission <b>' . h($repo) . '</b> to tools.lfun.cloud has been approved. ' .
      'It will appear on the site after the next daily rebuild (within 24 hours).</p>' .
      '<p>好消息，你提交的 <b>' . h($repo) . '</b> 已通过 tools.lfun.cloud 审核，将在下次每日重建（24 小时内）后上线展示。</p>';
    if ($tier !== 'featured') {
      $body .= '<p>Want better visibility? Featured placements are available: homepage Featured from $49/mo, ' .
        'category top $39/mo, Newsletter feature $150/issue. See our partnership page for details.<br>' .
        '想要更好的展现效果？欢迎赞助：首页推荐 $49/月起、分类页置顶 $39/月、Newsletter 专期 $150/期，详见商务合作页。</p>';
      return send_mail($to, '【tools.lfun.cloud】收录已通过 / Submission approved',
        mail_template('收录已通过 / Submission approved', $body, '商务合作 / Partnership', $site . '/partner/'));
    }
    return send_mail($to, '【tools.lfun.cloud】收录已通过 / Submission approved',
      mail_template('收录已通过 / Submission approved', $body));
  }
  $body = '<p>Thanks for submitting <b>' . h($repo) . '</b> to tools.lfun.cloud. It did not pass review this time, ' .
    'but you are welcome to improve it and submit again.</p>' .
    '<p>感谢你向 tools.lfun.cloud 提交 <b>' . h($repo) . '</b>，本次审核未通过。欢迎改进后重新提交。</p>';
  return send_mail($to, '【tools.lfun.cloud】收录审核结果 / Submission review result',
    mail_template('收录审核结果 / Submission review result', $body));
}

function rows(string $sql, array $args = []): array {
  try { $st = db()->prepare($sql); $st->execute($args); return $st->fetchAll(); }
  catch (Throwable $e) { return []; }
}
$sponsors = rows('SELECT * FROM sponsorships ORDER BY start_date DESC LIMIT 200');
$inquiries = rows('SELECT * FROM partner_inquiries ORDER BY id DESC LIMIT 200');
$affiliates = rows('SELECT * FROM affiliates ORDER BY updated_at DESC LIMIT 500');
$subs = rows("SELECT * FROM submissions ORDER BY (tier = 'free') ASC, (status = 'paid_pending') DESC, id DESC LIMIT 200");
$subscribers = rows("SELECT COUNT(*) AS n FROM subscribers WHERE status = 'active'");
$clickRows = rows('SELECT tool_id, COUNT(*) AS n FROM clicks GROUP BY tool_id ORDER BY n DESC LIMIT 20');
// P6 互动统计（表不存在时 rows() 返回 []，页面不报错；第一版仅站长看，不开放作者后台）
$voteRows = rows('SELECT tool_id, COUNT(*) AS n FROM tool_votes GROUP BY tool_id ORDER BY n DESC LIMIT 20');
$tryRows = rows("SELECT tool_id, COUNT(*) AS n FROM clicks WHERE target_type = 'work' GROUP BY tool_id ORDER BY n DESC LIMIT 20");
$viewRows = rows('SELECT tool_id, COUNT(*) AS n FROM tool_views GROUP BY tool_id ORDER BY n DESC LIMIT 20');
$voteSpikes = rows('SELECT tool_id, COUNT(*) AS n FROM tool_votes WHERE created_at > ? GROUP BY tool_id ORDER BY n DESC LIMIT 20', [date('Y-m-d H:i:s', time() - 3600)]);
$voteSpikes = array_values(array_filter($voteSpikes, fn($r) => (int) ($r['n'] ?? 0) > 50));
$clickTotal = rows('SELECT COUNT(*) AS n FROM clicks');
$today = date('Y-m-d');
$activeSponsors = rows('SELECT * FROM sponsorships WHERE status = ? AND start_date <= ? AND end_date >= ?', ['active', $today, $today]);
$edits = rows("SELECT e.*, s.repo_url, s.tool_name AS cur_name, s.oneliner AS cur_one, s.work_url AS cur_work, s.screenshot_url AS cur_shot, s.tags AS cur_tags FROM submission_edits e JOIN submissions s ON s.id = e.submission_id WHERE e.status = 'pending' ORDER BY e.id DESC LIMIT 100");
$csrf = csrf_token();
$nav = ['dash' => '概览', 'sponsors' => '赞助排期', 'affiliates' => '联盟链接', 'inquiries' => '合作咨询', 'subs' => '提交队列', 'edits' => '修改复审', 'news' => '订阅者'];
header('Content-Type: text/html; charset=utf-8');
?><!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>后台 · 开源工具集</title>
<style>
:root{--bg:#fafbfa;--panel:#fff;--sub:#f3f6f4;--ink:#18201b;--line:#18201b;--soft:#dfe5e1;--muted:#6b7670;--g:#00994d;--red:#d33}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.6 system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;display:flex;min-height:100vh}
aside{width:220px;flex:none;background:var(--panel);border-right:1.5px solid var(--line);padding:18px 14px;display:flex;flex-direction:column;gap:6px;position:sticky;top:0;height:100vh}
.brand{display:flex;align-items:center;gap:8px;font-weight:800;font-size:15px;margin-bottom:14px}.brand i{width:14px;height:14px;background:var(--g);border:1.5px solid var(--line);display:inline-block;box-shadow:2px 2px 0 var(--line)}
aside a{padding:8px 11px;border:1.5px solid transparent;border-radius:6px;text-decoration:none;color:var(--ink);font-weight:500}
aside a:hover{background:var(--sub)}aside a.on{border-color:var(--line);background:var(--sub);box-shadow:3px 3px 0 var(--line);font-weight:700}
aside form{margin-top:auto}
.wrap{flex:1;min-width:0}.top{padding:14px 28px;border-bottom:1.5px solid var(--line);background:var(--panel);display:flex;gap:10px;align-items:center;font-weight:700}
.top span{color:var(--muted);font-weight:400;font-family:ui-monospace,monospace;font-size:12px}
main{padding:24px 28px;max-width:1180px}table{width:100%;border-collapse:collapse;font-size:13px}
th,td{text-align:left;padding:9px 10px;border-bottom:1px solid var(--soft);vertical-align:top}
th{color:var(--muted);font-size:11.5px;text-transform:uppercase;letter-spacing:.4px;background:var(--sub)}
tr:hover td{background:#fbfdfc}
input,select,textarea,button{font:inherit;background:#fff;color:var(--ink);border:1.5px solid var(--line);border-radius:6px;padding:7px 10px}
button{background:var(--g);color:#fff;font-weight:700;cursor:pointer;box-shadow:2px 2px 0 var(--line)}button:active{transform:translate(2px,2px);box-shadow:none}
button.ghost{background:#fff;color:var(--ink);font-weight:500;box-shadow:none}
.card{background:var(--panel);border:1.5px solid var(--line);border-radius:8px;padding:18px;margin-bottom:20px;box-shadow:3px 3px 0 var(--line);overflow-x:auto}
.card h3{margin:0 0 12px;font-size:15px}
.msg{padding:10px 14px;background:#e9f7ef;border:1.5px solid var(--g);border-radius:6px;margin-bottom:16px}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:14px;margin-bottom:20px}
.kpi{background:var(--panel);border:1.5px solid var(--line);border-radius:8px;padding:14px 16px;box-shadow:3px 3px 0 var(--line)}
.kpi span{color:var(--muted);font-size:12px}.kpi b{font-size:28px;display:block;font-family:ui-monospace,monospace;color:var(--g)}
.muted{color:var(--muted)}.row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
form.inline{display:contents}
.subs-wrap{overflow-x:auto}.subs-wrap table{min-width:1560px}.subs-wrap th{white-space:nowrap}
.subs-wrap td.tool{min-width:280px;overflow-wrap:break-word}.subs-wrap td.repo{min-width:200px;overflow-wrap:break-word}
.subs-wrap td.nowrap{white-space:nowrap}.subs-wrap td.action{min-width:200px;white-space:nowrap}.subs-wrap td.action form{white-space:nowrap}
@media(max-width:800px){body{flex-direction:column}aside{width:auto;height:auto;position:static;flex-direction:row;flex-wrap:wrap}aside form{margin:0}}
</style></head><body>
<aside><div class="brand"><i></i>开源工具集后台</div>
<?php foreach ($nav as $k => $label): ?><a class="<?= $p === $k ? 'on' : '' ?>" href="?p=<?= h($k) ?>"><?= h($label) ?></a><?php endforeach; ?>
<a href="/rankings/" target="_blank" rel="noopener">前台排行榜 ↗</a>
<form method="post"><input type="hidden" name="csrf" value="<?= h($csrf) ?>"><input type="hidden" name="action" value="logout"><button class="ghost" type="submit">退出登录</button></form></aside>
<div class="wrap"><div class="top"><?= h($nav[$p] ?? '概览') ?> <span>/admin · tools.lfun.cloud</span></div>
<main>
<?php if ($msg !== ''): ?><div class="msg"><?= h($msg) ?></div><?php endif; ?>

<?php if ($p === 'dash'): ?>
<div class="kpis">
<div class="kpi"><span>总点击</span><b><?= (int) ($clickTotal[0]['n'] ?? 0) ?></b></div>
<div class="kpi"><span>详情页浏览（Top20 合计）</span><b><?= array_sum(array_map(fn($r) => (int) $r['n'], $viewRows)) ?></b></div>
<div class="kpi"><span>点赞（Top20 合计）</span><b><?= array_sum(array_map(fn($r) => (int) $r['n'], $voteRows)) ?></b></div>
<div class="kpi"><span>待审核提交</span><b><?= count(array_filter($subs, fn($r) => in_array($r['status'], ['pending', 'paid_pending'], true))) ?></b></div>
<div class="kpi"><span>待复审修改</span><b><?= count($edits) ?></b></div>
<div class="kpi"><span>生效赞助</span><b><?= count($activeSponsors) ?></b></div>
<div class="kpi"><span>活跃订阅</span><b><?= (int) ($subscribers[0]['n'] ?? 0) ?></b></div>
<div class="kpi"><span>合作咨询</span><b><?= count($inquiries) ?></b></div>
</div>
<div class="card"><h3>点击 Top 20</h3><table><tr><th>工具</th><th>点击</th></tr>
<?php foreach ($clickRows as $r): ?><tr><td><?= h($r['tool_id']) ?></td><td><?= (int) $r['n'] ?></td></tr><?php endforeach; ?>
<?php if (!$clickRows): ?><tr><td colspan="2" class="muted">暂无数据</td></tr><?php endif; ?></table></div>
<div class="card"><h3>点赞 Top 20（P6）</h3><table><tr><th>工具</th><th>点赞</th></tr>
<?php foreach ($voteRows as $r): ?><tr><td><?= h($r['tool_id']) ?></td><td><?= (int) $r['n'] ?></td></tr><?php endforeach; ?>
<?php if (!$voteRows): ?><tr><td colspan="2" class="muted">暂无数据（点赞表为空或未建表）</td></tr><?php endif; ?></table>
<p class="muted">点赞异常（近 1 小时 &gt; 50 票）人工复核：先在数据库核对 voter_hash 分布，确认刷票后再手动删除该时段记录（DELETE FROM tool_votes WHERE tool_id = ? AND created_at &gt; ?），不要直接改计数——计数由行数算出。</p>
<?php if ($voteSpikes): ?><table><tr><th>疑似异常工具</th><th>近 1 小时票数</th></tr>
<?php foreach ($voteSpikes as $r): ?><tr><td><?= h($r['tool_id']) ?></td><td style="color:var(--red);font-weight:bold"><?= (int) $r['n'] ?></td></tr><?php endforeach; ?></table>
<?php else: ?><p class="muted">近 1 小时无异常点赞。</p><?php endif; ?></div>
<div class="card"><h3>试用点击 Top 20（作品链接，P6）</h3><table><tr><th>工具</th><th>试用点击</th></tr>
<?php foreach ($tryRows as $r): ?><tr><td><?= h($r['tool_id']) ?></td><td><?= (int) $r['n'] ?></td></tr><?php endforeach; ?>
<?php if (!$tryRows): ?><tr><td colspan="2" class="muted">暂无数据</td></tr><?php endif; ?></table></div>
<div class="card"><h3>浏览 Top 20（详情页，P6）</h3><table><tr><th>工具</th><th>浏览</th></tr>
<?php foreach ($viewRows as $r): ?><tr><td><?= h($r['tool_id']) ?></td><td><?= (int) $r['n'] ?></td></tr><?php endforeach; ?>
<?php if (!$viewRows): ?><tr><td colspan="2" class="muted">暂无数据</td></tr><?php endif; ?></table></div>

<?php elseif ($p === 'sponsors'): ?>
<div class="card"><h3>新建 / 编辑赞助排期</h3>
<form method="post" class="row">
<input type="hidden" name="csrf" value="<?= h($csrf) ?>"><input type="hidden" name="action" value="sponsor_save">
<input type="hidden" name="id" value="0">
<input name="tool_id" placeholder="tool id，如 excalidraw" required>
<select name="slot"><option value="homepage">首页推荐</option><option value="category">分类页顶部</option></select>
<input name="start_date" type="date" required><input name="end_date" type="date" required>
<select name="status"><option value="scheduled">已排期</option><option value="active">生效中</option></select>
<input name="note" placeholder="备注（不展示）">
<button>保存</button>
</form></div>
<div class="card"><h3>全部排期（<?= count($sponsors) ?>）</h3><table>
<tr><th>id</th><th>工具</th><th>版位</th><th>起</th><th>止</th><th>状态</th><th></th></tr>
<?php foreach ($sponsors as $r): ?><tr>
<td><?= (int) $r['id'] ?></td><td><?= h($r['tool_id']) ?></td><td><?= h($r['slot']) ?></td>
<td><?= h($r['start_date']) ?></td><td><?= h($r['end_date']) ?></td><td><?= h($r['status']) ?></td>
<td><form method="post" style="display:inline"><input type="hidden" name="csrf" value="<?= h($csrf) ?>">
<input type="hidden" name="action" value="sponsor_delete"><input type="hidden" name="id" value="<?= (int) $r['id'] ?>">
<button class="ghost">删除</button></form></td></tr><?php endforeach; ?>
<?php if (!$sponsors): ?><tr><td colspan="7" class="muted">还没有排期</td></tr><?php endif; ?></table></div>

<?php elseif ($p === 'affiliates'): ?>
<div class="card"><h3>联盟链接（改完即时生效，无需重新部署）</h3>
<form method="post" class="row">
<input type="hidden" name="csrf" value="<?= h($csrf) ?>"><input type="hidden" name="action" value="affiliate_save">
<input name="tool_id" placeholder="tool id" required>
<input name="url" placeholder="https://…?ref=xxx" style="min-width:320px">
<label class="muted"><input type="checkbox" name="enabled" value="1" checked> 启用</label>
<input name="note" placeholder="备注">
<button>保存</button></form></div>
<div class="card"><table><tr><th>工具</th><th>链接</th><th>启用</th><th>更新</th><th></th></tr>
<?php foreach ($affiliates as $r): ?><tr>
<td><?= h($r['tool_id']) ?></td><td style="word-break:break-all"><?= h($r['url']) ?></td>
<td><?= (int) $r['enabled'] === 1 ? '是' : '否' ?></td><td class="muted"><?= h($r['updated_at']) ?></td>
<td><form method="post" style="display:inline"><input type="hidden" name="csrf" value="<?= h($csrf) ?>">
<input type="hidden" name="action" value="affiliate_delete"><input type="hidden" name="tool_id" value="<?= h($r['tool_id']) ?>">
<button class="ghost">删除</button></form></td></tr><?php endforeach; ?>
<?php if (!$affiliates): ?><tr><td colspan="5" class="muted">还没配置联盟链接。点「概览」看点击数据，或直接在这里添加。</td></tr><?php endif; ?></table></div>

<?php elseif ($p === 'inquiries'): ?>
<div class="card"><h3>合作咨询（<?= count($inquiries) ?>）</h3><table>
<tr><th>id</th><th>姓名</th><th>公司</th><th>邮箱</th><th>类型</th><th>留言</th><th>状态</th><th></th></tr>
<?php foreach ($inquiries as $r): ?><tr>
<td><?= (int) $r['id'] ?></td><td><?= h($r['name']) ?></td><td><?= h($r['company']) ?></td>
<td><?= h($r['email']) ?></td><td><?= h($r['type']) ?></td>
<td class="muted" style="max-width:340px"><?= h(mb_substr((string) $r['message'], 0, 200)) ?></td>
<td><?= h($r['status']) ?></td>
<td><form method="post"><input type="hidden" name="csrf" value="<?= h($csrf) ?>">
<input type="hidden" name="action" value="inquiry_status"><input type="hidden" name="id" value="<?= (int) $r['id'] ?>">
<select name="status"><?php foreach (['new', 'contacted', 'closed'] as $opt): ?><option value="<?= $opt ?>"<?= $r['status'] === $opt ? ' selected' : '' ?>><?= $opt ?></option><?php endforeach; ?></select>
<button class="ghost">更新</button></form></td></tr><?php endforeach; ?>
<?php if (!$inquiries): ?><tr><td colspan="8" class="muted">暂无咨询</td></tr><?php endif; ?></table></div>

<?php elseif ($p === 'subs'): ?>
<div class="card"><h3>收录提交队列（<?= count($subs) ?>）</h3>
<p class="muted">付费队列置顶并显示 SLA；未付款的付费提交不会进入工具库。上线前提交的 IP 国家显示“未记录”（只存国家，不存原始 IP）。改成 approved 后会自动发邮件通知提交者；GitHub 投稿在下次每日重建时自动上架，非 GitHub 投稿须站长按本行字段手动加入工具库（data/tools.json），自动上架仅支持仓库投稿。</p><div class="subs-wrap"><table>
<tr><th>id</th><th>工具 / 作品链接</th><th>仓库</th><th>主分类</th><th>形态</th><th>价格</th><th>作者</th><th>档位</th><th>联系</th><th>SLA</th><th>状态</th><th>查询码</th><th>提交时间</th><th>IP 国家</th><th></th></tr>
<?php foreach ($subs as $r): ?><?php $slaOver = !empty($r['sla_deadline']) && $r['sla_deadline'] < date('Y-m-d H:i:s') && in_array($r['status'], ['pending', 'paid_pending'], true); ?><?php $sc = (string) ($r['submitter_country'] ?? ''); ?><tr>
<td><?= (int) $r['id'] ?></td><td class="tool"><?php if (($r['tool_name'] ?? '') !== ''): ?><?= h((string) $r['tool_name']) ?><?php if (($r['oneliner'] ?? '') !== ''): ?><br><span class="muted"><?= h((string) $r['oneliner']) ?></span><?php endif; ?><?php if (($r['work_url'] ?? '') !== ''): ?><br><a class="muted" href="<?= h((string) $r['work_url']) ?>" target="_blank" rel="noopener">作品链接</a><?php endif; ?><?php if (($r['screenshot_url'] ?? '') !== ''): ?><br><a class="muted" href="<?= h((string) $r['screenshot_url']) ?>" target="_blank" rel="noopener">截图</a><?php endif; ?><?php else: ?><span class="muted">老投稿（仅仓库）</span><?php endif; ?></td><td class="repo"><?= h($r['repo_url']) ?></td><td><?= h((string) ($r['primary_category'] ?? '')) ?></td><td><?= h((string) ($r['form'] ?? '')) ?></td><td><?= h((string) ($r['price_model'] ?? '')) ?></td><td><?= h((string) ($r['author_name'] ?? '')) ?></td><td><?= h($r['tier']) ?></td>
<td class="nowrap"><?= h($r['contact_email']) ?></td><td<?= $slaOver ? ' class="nowrap" style="color:var(--red);font-weight:bold" title="SLA 已超时"' : ' class="muted nowrap"' ?>><?= h((string) $r['sla_deadline']) ?></td>
<td class="nowrap"><?= h($r['status']) ?></td><td class="muted nowrap"><?= h($r['query_code']) ?></td>
<td class="muted nowrap"><?= h((string) ($r['created_at'] ?? '')) ?></td>
<td class="nowrap"><?= $sc !== '' ? h($sc) : '<span class="muted">未记录</span>' ?></td>
<td class="action"><form method="post"><input type="hidden" name="csrf" value="<?= h($csrf) ?>">
<input type="hidden" name="action" value="submission_status"><input type="hidden" name="id" value="<?= (int) $r['id'] ?>">
<select name="status"><?php foreach (['pending', 'paid_pending', 'approved', 'rejected'] as $opt): ?><option value="<?= $opt ?>"<?= $r['status'] === $opt ? ' selected' : '' ?>><?= $opt ?></option><?php endforeach; ?></select>
<button class="ghost">更新</button></form></td></tr><?php endforeach; ?>
<?php if (!$subs): ?><tr><td colspan="15" class="muted">暂无提交</td></tr><?php endif; ?></table></div></div>

<?php elseif ($p === 'edits'): ?>
<div class="card"><h3>作者修改待复审（<?= count($edits) ?>）</h3>
<p class="muted">仅对已上线工具的作者修改生效；通过后写入提交记录，下次每日重建同步到页面。</p>
<?php foreach ($edits as $r): $f = json_decode((string) $r['fields'], true) ?: []; ?>
<table style="margin-bottom:14px"><tr><th colspan="3"><?= h((string) $r['repo_url']) ?> · <?= h((string) $r['created_at']) ?></th></tr>
<tr><th>字段</th><th>当前</th><th>修改为</th></tr>
<?php foreach (['tool_name' => 'cur_name', 'oneliner' => 'cur_one', 'work_url' => 'cur_work', 'screenshot_url' => 'cur_shot', 'tags' => 'cur_tags'] as $k => $cur): ?>
<tr><td><?= h($k) ?></td><td class="muted" style="word-break:break-all"><?= h((string) $r[$cur]) ?></td><td style="word-break:break-all;<?= ((string) ($f[$k] ?? '')) !== (string) $r[$cur] ? 'color:var(--g);font-weight:700' : '' ?>"><?= h((string) ($f[$k] ?? '')) ?></td></tr>
<?php endforeach; ?></table>
<form method="post" class="row"><input type="hidden" name="csrf" value="<?= h($csrf) ?>"><input type="hidden" name="action" value="edit_decide"><input type="hidden" name="id" value="<?= (int) $r['id'] ?>">
<button name="decision" value="approve">通过</button><button name="decision" value="reject" class="ghost">驳回</button></form><hr style="border:0;border-top:1px solid var(--soft);margin:16px 0">
<?php endforeach; ?>
<?php if (!$edits): ?><p class="muted">暂无待复审的修改</p><?php endif; ?></div>

<?php else: ?>
<div class="card"><h3>订阅者</h3>
<p>活跃订阅：<b><?= (int) ($subscribers[0]['n'] ?? 0) ?></b></p>
<p class="muted">订阅入口已上线（页脚订阅框 / 首页弹窗 + 双重确认）；周报定时发送尚未接入。</p></div>
<?php endif; ?>
</main></div></body></html>
