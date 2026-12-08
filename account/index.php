<?php
// 创作者账号：邮箱魔法链接登录 + 管理自己提交的工具 + 7天/30天趋势与三榜排名 + 内嵌分享卡片工作台。
// 已通过审核的工具被修改后进入"待复审"，站长在后台通过后才会生效。
declare(strict_types=1);
require_once __DIR__ . '/../api/lib/user.php';
require_once __DIR__ . '/../api/lib/mail.php';

start_user_session();
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');

$msg = '';
$err = '';
$site = rtrim((string) cfg('site_url'), '/');
try { ensure_schema(); ensure_submission_showcase_columns(); ensure_user_tables(); ensure_tool_vote_tables(); }
catch (Throwable $e) { http_response_code(503); echo '服务暂不可用，请稍后再试'; exit; }

// 点击邮件里的魔法链接
if (isset($_GET['token'])) {
  $user = consume_login_token((string) $_GET['token']);
  if ($user) {
    session_regenerate_id(true);
    $_SESSION['uid'] = (int) $user['id'];
    $_SESSION['ucsrf'] = bin2hex(random_bytes(16));
    header('Location: /account/');
    exit;
  }
  $err = '登录链接无效或已过期，请重新获取。';
}

if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
  $do = (string) ($_POST['action'] ?? '');
  user_csrf_check();
  if ($do === 'login_request') {
    rate_limit('user_login', 5, 3600);
    $email = strtolower(trim((string) ($_POST['email'] ?? '')));
    if (honeypot_ok() && valid_email($email)) {
      // 同邮箱每小时最多 3 封，防止被用来轰炸他人邮箱
      $c = db()->prepare('SELECT COUNT(*) FROM login_tokens WHERE email = ? AND created_at > ?');
      $c->execute([$email, date('Y-m-d H:i:s', time() - 3600)]);
      if ((int) $c->fetchColumn() < 3) {
        $link = $site . '/account/?token=' . create_login_token($email);
        send_mail($email, '【tools.lfun.cloud】登录链接 / Sign-in link',
          mail_template('登录 / Sign in', '<p>点击下方按钮登录，链接 15 分钟内有效，仅可使用一次。<br>Click to sign in. Valid for 15 minutes, single use.</p><p>如果不是你本人操作，请忽略此邮件。</p>', '登录 / Sign in', $link));
      }
    }
    $msg = '如果邮箱格式正确，登录链接已发送，请查收（15 分钟内有效）。';
  } elseif ($do === 'logout') {
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
      $cp = session_get_cookie_params();
      setcookie(session_name(), '', time() - 42000, $cp['path'], $cp['domain'], (bool) $cp['secure'], (bool) $cp['httponly']);
    }
    session_destroy();
    header('Location: /account/');
    exit;
  } elseif ($do === 'edit_submission') {
    $me = current_user();
    if (!$me) { fail('请先登录', 401); }
    $sid = (int) ($_POST['id'] ?? 0);
    $q = db()->prepare('SELECT id, status FROM submissions WHERE id = ? AND user_id = ?');
    $q->execute([$sid, $me['id']]);
    $row = $q->fetch();
    if (!$row) { fail('没有权限', 403); }
    $f = [
      'tool_name' => post_str('tool_name', 120),
      'oneliner' => post_str('oneliner', 200),
      'work_url' => post_str('work_url', 500),
      'screenshot_url' => post_str('screenshot_url', 500),
      'tags' => post_str('tags', 300),
    ];
    foreach (['work_url', 'screenshot_url'] as $k) {
      if ($f[$k] !== '' && !is_http_url($f[$k])) { $err = '链接必须以 http(s):// 开头'; }
    }
    if ($err === '') {
      if ($row['status'] === 'approved') {
        db()->prepare("UPDATE submission_edits SET status = 'superseded' WHERE submission_id = ? AND status = 'pending'")->execute([$sid]);
        db()->prepare('INSERT INTO submission_edits (submission_id, user_id, fields) VALUES (?,?,?)')
          ->execute([$sid, $me['id'], json_encode($f, JSON_UNESCAPED_UNICODE)]);
        $msg = '修改已提交，等待站长复审通过后生效（线上内容暂时保持原样）。';
      } else {
        db()->prepare('UPDATE submissions SET tool_name=?, oneliner=?, work_url=?, screenshot_url=?, tags=? WHERE id=?')
          ->execute([$f['tool_name'], $f['oneliner'], $f['work_url'], $f['screenshot_url'], $f['tags'], $sid]);
        $msg = '已保存。';
      }
    }
  }
}

$me = current_user();
$csrf = user_csrf();
$subs = []; $stats = []; $pendingEdits = [];
if ($me) {
  try { db()->prepare('UPDATE submissions SET user_id = ? WHERE user_id IS NULL AND LOWER(contact_email) = ?')->execute([$me['id'], strtolower((string) $me['email'])]); } catch (Throwable $e) {}
  $st = db()->prepare('SELECT * FROM submissions WHERE user_id = ? ORDER BY id DESC');
  $st->execute([$me['id']]);
  $subs = $st->fetchAll();
  $pe = db()->prepare("SELECT submission_id FROM submission_edits WHERE user_id = ? AND status = 'pending'");
  $pe->execute([$me['id']]);
  foreach ($pe->fetchAll() as $r) { $pendingEdits[(int) $r['submission_id']] = true; }

  // 载入工具索引以获取星级榜名次与真实元数据（供分享卡片使用）
  $idxMeta = [];
  $starRank = [];
  $idxFile = __DIR__ . '/../data/index.zh.json';
  if (is_file($idxFile)) {
    $arr = json_decode((string) @file_get_contents($idxFile), true);
    if (is_array($arr)) {
      $nonArch = [];
      foreach ($arr as $it) {
        if (!isset($it['id'])) { continue; }
        $idxMeta[(string) $it['id']] = $it;
        if (empty($it['ar']) && (int) ($it['st'] ?? 0) > 0) { $nonArch[] = $it; }
      }
      usort($nonArch, fn($a, $b) => ((int) ($b['st'] ?? 0)) <=> ((int) ($a['st'] ?? 0)));
      foreach ($nonArch as $i => $it) { $starRank[(string) $it['id']] = $i + 1; }
    }
  }

  // 计算使用量榜（近 30 天）与点赞榜（全部）名次
  $since7 = date('Y-m-d H:i:s', time() - 7 * 86400);
  $since30 = date('Y-m-d H:i:s', time() - 30 * 86400);
  $groupCounts = function (string $table, ?string $since): array {
    try {
      $sql = "SELECT tool_id, COUNT(*) AS n FROM $table" . ($since !== null ? ' WHERE created_at >= ?' : '') . ' GROUP BY tool_id';
      $q = db()->prepare($sql);
      $q->execute($since !== null ? [$since] : []);
      $out = [];
      foreach ($q->fetchAll() as $r) { $out[(string) $r['tool_id']] = (int) $r['n']; }
      return $out;
    } catch (Throwable $e) { return []; }
  };
  $c30 = $groupCounts('clicks', $since30);
  $v30 = $groupCounts('tool_views', $since30);
  $usageScores = [];
  foreach (array_unique(array_merge(array_keys($c30), array_keys($v30))) as $id) {
    $usageScores[$id] = ($c30[$id] ?? 0) * 3 + ($v30[$id] ?? 0);
  }
  arsort($usageScores);
  $usageRank = [];
  $pos = 0;
  foreach ($usageScores as $id => $sc) { $usageRank[$id] = ++$pos; }

  $vAll = $groupCounts('tool_votes', null);
  arsort($vAll);
  $voteRank = [];
  $pos = 0;
  foreach ($vAll as $id => $vn) { $voteRank[$id] = ++$pos; }

  $cnt = function (string $table, string $tid, ?string $since = null): int {
    try {
      $sql = "SELECT COUNT(*) FROM $table WHERE tool_id = ?" . ($since !== null ? ' AND created_at >= ?' : '');
      $s = db()->prepare($sql);
      $s->execute($since !== null ? [$tid, $since] : [$tid]);
      return (int) $s->fetchColumn();
    } catch (Throwable $e) { return 0; }
  };
  foreach ($subs as $r) {
    $tid = guess_tool_id((string) $r['repo_url']);
    $meta = $idxMeta[$tid] ?? null;
    $stats[(int) $r['id']] = $tid === '' ? null : [
      'tid' => $tid,
      'views' => $cnt('tool_views', $tid), 'views7' => $cnt('tool_views', $tid, $since7), 'views30' => $cnt('tool_views', $tid, $since30),
      'clicks' => $cnt('clicks', $tid), 'clicks7' => $cnt('clicks', $tid, $since7), 'clicks30' => $cnt('clicks', $tid, $since30),
      'votes' => $cnt('tool_votes', $tid), 'votes7' => $cnt('tool_votes', $tid, $since7), 'votes30' => $cnt('tool_votes', $tid, $since30),
      'star_rank' => $starRank[$tid] ?? null,
      'usage_rank' => $usageRank[$tid] ?? null,
      'vote_rank' => $voteRank[$tid] ?? null,
      'stars' => (int) ($meta['st'] ?? 0),
      'repo' => (string) ($meta['r'] ?? ''),
      'desc' => (string) ($meta['d'] ?? ($r['oneliner'] ?? '')),
    ];
  }
}
$stLabel = ['pending' => '审核中', 'paid_pending' => '等待付款确认', 'approved' => '已上线', 'rejected' => '未通过'];
?><!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>创作者账号 · tools.lfun.cloud</title>
<style>
:root{--bg-canvas:#fafbfa;--bg-card:#fff;--bg-subtle:#f3f6f4;--ink-main:#18201b;--ink-muted:#6b7670;--line-base:#18201b;--accent:#00994d;--accent-ink:#fff;--radius-card:8px;--radius-ctrl:6px;--card-shadow:3px 3px 0 #18201b}
*{box-sizing:border-box}body{margin:0;background:var(--bg-canvas);color:var(--ink-main);font:14px/1.6 system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif}
.top{display:flex;gap:14px;align-items:center;padding:14px 28px;background:#fff;border-bottom:1.5px solid var(--ink-main)}
.top a{color:var(--ink-main);text-decoration:none;font-weight:700}.top .sp{margin-left:auto;color:var(--ink-muted)}
main{max-width:960px;margin:0 auto;padding:28px 18px}
.card{background:#fff;border:1.5px solid var(--ink-main);border-radius:8px;box-shadow:3px 3px 0 var(--ink-main);padding:18px;margin-bottom:20px}
.card h2,.card h3{margin:0 0 10px;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
input,textarea,button{font:inherit;border:1.5px solid var(--ink-main);border-radius:6px;padding:8px 10px;background:#fff;color:var(--ink-main)}
input,textarea{width:100%}label{display:block;margin:8px 0 2px;color:var(--ink-muted);font-size:12px}
button,.btn-primary{background:var(--accent);color:#fff;font-weight:700;cursor:pointer;box-shadow:2px 2px 0 var(--ink-main);border:1.5px solid var(--ink-main);border-radius:6px;padding:7px 12px;text-decoration:none;display:inline-flex;align-items:center;gap:6px}
button.ghost,.ctrl-btn,.chip{background:#fff;color:var(--ink-main);box-shadow:none;font-weight:500;border:1.5px solid var(--ink-main);border-radius:6px;padding:6px 10px;cursor:pointer}
.chip.active{background:var(--accent);color:#fff;border-color:var(--ink-main);font-weight:700}
.msg{padding:10px 14px;background:#e9f7ef;border:1.5px solid var(--accent);border-radius:6px;margin-bottom:16px}.err{background:#fdecec;border-color:#d33}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin:12px 0}
.kpi{background:var(--bg-subtle);border:1.5px solid var(--ink-main);border-radius:6px;padding:8px 12px}
.kpi b{display:block;font:700 22px ui-monospace,monospace;color:var(--accent)}.kpi span{font-size:12px;color:var(--ink-muted)}.kpi small{display:block;font:400 11px ui-monospace,monospace;color:var(--ink-muted);margin-top:2px}
.ranks{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0 12px}
.tag{display:inline-block;padding:1px 10px;border:1.5px solid var(--ink-main);border-radius:20px;font-size:12px;background:var(--bg-subtle);font-weight:500}
.tag.rk{background:#e9f7ef;font-family:ui-monospace,monospace}
.actions{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:10px 0}
.muted{color:var(--ink-muted)}details summary{cursor:pointer;font-weight:600;margin-top:8px}
.share-modal{position:fixed;inset:0;background:rgba(11,16,13,.65);z-index:200;display:grid;place-items:center;padding:16px}.share-modal[hidden]{display:none}
.share-box{background:#fff;color:var(--ink-main);border:1.5px solid var(--ink-main);border-radius:8px;box-shadow:5px 5px 0 var(--ink-main);width:min(980px,100%);max-height:94vh;overflow:auto;padding:18px}
.share-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:14px}
.share-body{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px}
.share-preview canvas{width:100%;height:auto;border:1.5px solid var(--ink-main);border-radius:6px;background:var(--bg-canvas)}
.share-side{display:flex;flex-direction:column;gap:10px;min-width:0}.share-row{display:flex;gap:8px;flex-wrap:wrap}
.share-ta{width:100%;font:inherit;background:var(--bg-subtle);color:var(--ink-main);border:1.5px solid var(--ink-main);border-radius:6px;padding:10px;resize:vertical}
.share-note,.share-src{font-size:12px;color:var(--ink-muted);margin:0}
.toast{position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:#18201b;color:#fff;padding:8px 16px;border-radius:6px;z-index:300;font-size:13px}
@media(max-width:760px){.share-body{grid-template-columns:1fr}}
</style></head><body>
<div class="top"><a href="/">tools.lfun.cloud</a><a href="/zh/rankings/">排行榜</a>
<?php if ($me): ?><span class="sp"><?= h($me['email']) ?></span>
<form method="post" style="margin:0"><input type="hidden" name="csrf" value="<?= h($csrf) ?>"><input type="hidden" name="action" value="logout"><button class="ghost" type="submit">退出</button></form><?php endif; ?></div>
<main>
<?php if ($msg !== ''): ?><div class="msg"><?= h($msg) ?></div><?php endif; ?>
<?php if ($err !== ''): ?><div class="msg err"><?= h($err) ?></div><?php endif; ?>

<?php if (!$me): ?>
<div class="card" style="max-width:440px;margin:40px auto">
<h2>创作者登录 / 注册</h2>
<p class="muted">输入邮箱，我们发送一次性登录链接，无需密码。首次登录自动注册，并关联你用该邮箱提交过的工具。</p>
<form method="post"><input type="hidden" name="csrf" value="<?= h($csrf) ?>"><input type="hidden" name="action" value="login_request">
<input name="_hp" style="display:none" tabindex="-1" autocomplete="off">
<label>邮箱</label><input name="email" type="email" required autocomplete="email" placeholder="you@example.com">
<p><button type="submit">发送登录链接</button></p></form>
<?php if ((string) cfg('github_client_id') !== ''): ?><p style="text-align:center" class="muted">或</p><p><a href="/api/github-oauth.php"><button type="button" class="ghost" style="width:100%">使用 GitHub 登录（自动验证仓库归属）</button></a></p><?php endif; ?></div>
<?php else: ?>
<h1 style="margin:0 0 18px">我的工具</h1>
<?php if (!$subs): ?><div class="card"><p>还没有关联到你的提交。用同一个邮箱在 <a href="/zh/submit/">提交页</a> 投稿后，刷新本页就会自动出现。</p></div><?php endif; ?>
<?php foreach ($subs as $r): $sid = (int) $r['id']; $s = $stats[$sid] ?? null; $displayName = ($r['tool_name'] ?? '') !== '' ? (string) $r['tool_name'] : (string) $r['repo_url']; ?>
<div class="card">
  <h3><span><?= h($displayName) ?></span>
    <span class="tag"><?= h($stLabel[$r['status']] ?? (string) $r['status']) ?></span>
    <?php if (!empty($r['repo_verified'])): ?><span class="tag" style="background:#e9f7ef">仓库归属已验证</span><?php endif; ?>
    <?php if (!empty($pendingEdits[$sid])): ?><span class="tag">修改待复审</span><?php endif; ?></h3>
  <div class="muted"><?= h((string) $r['repo_url']) ?></div>
  <?php if ($r['status'] === 'approved' && $s): ?>
  <div class="kpis">
    <div class="kpi"><b><?= $s['views'] ?></b><span>详情页浏览</span><small>近7天 +<?= $s['views7'] ?> · 近30天 +<?= $s['views30'] ?></small></div>
    <div class="kpi"><b><?= $s['clicks'] ?></b><span>官网/试用点击</span><small>近7天 +<?= $s['clicks7'] ?> · 近30天 +<?= $s['clicks30'] ?></small></div>
    <div class="kpi"><b><?= $s['votes'] ?></b><span>用户点赞</span><small>近7天 +<?= $s['votes7'] ?> · 近30天 +<?= $s['votes30'] ?></small></div>
  </div>
  <div class="ranks">
    <span class="tag rk">星级榜 <?= $s['star_rank'] ? '#' . $s['star_rank'] : '未上榜' ?></span>
    <span class="tag rk">使用量榜(30天) <?= $s['usage_rank'] ? '#' . $s['usage_rank'] : '暂无' ?></span>
    <span class="tag rk">点赞榜 <?= $s['vote_rank'] ? '#' . $s['vote_rank'] : '暂无' ?></span>
  </div>
  <div class="actions">
    <button type="button" data-share-open
      data-id="<?= h($s['tid']) ?>"
      data-name="<?= h($displayName) ?>"
      data-repo="<?= h($s['repo']) ?>"
      data-desc="<?= h($s['desc']) ?>"
      data-stars="<?= $s['stars'] ?>"
      data-url="<?= h($site . '/zh/tool/' . $s['tid'] . '/') ?>">生成分享卡片与 DeepSeek 文案</button>
    <a class="ctrl-btn" href="/zh/tool/<?= h($s['tid']) ?>/" style="text-decoration:none">打开线上页面 →</a>
  </div>
  <?php elseif ($r['status'] !== 'approved'): ?><p class="muted">审核通过上线后，这里会显示浏览、点击、点赞趋势、榜单排名，并可直接生成分享卡片。</p><?php endif; ?>
  <details><summary>编辑信息<?= $r['status'] === 'approved' ? '（修改需站长复审）' : '' ?></summary>
  <form method="post"><input type="hidden" name="csrf" value="<?= h($csrf) ?>"><input type="hidden" name="action" value="edit_submission"><input type="hidden" name="id" value="<?= $sid ?>">
    <label>工具名称</label><input name="tool_name" maxlength="120" value="<?= h((string) ($r['tool_name'] ?? '')) ?>">
    <label>一句话介绍</label><input name="oneliner" maxlength="200" value="<?= h((string) ($r['oneliner'] ?? '')) ?>">
    <label>作品/官网链接</label><input name="work_url" maxlength="500" value="<?= h((string) ($r['work_url'] ?? '')) ?>">
    <label>截图链接</label><input name="screenshot_url" maxlength="500" value="<?= h((string) ($r['screenshot_url'] ?? '')) ?>">
    <label>标签（逗号分隔）</label><input name="tags" maxlength="300" value="<?= h((string) ($r['tags'] ?? '')) ?>">
    <p><button type="submit">保存修改</button></p></form></details>
</div>
<?php endforeach; ?>
<?php endif; ?>
</main>
<?php if ($me): ?><script>window.__LANG__="zh";</script><script src="/app.js" defer></script><?php endif; ?>
</body></html>
