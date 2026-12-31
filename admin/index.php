<?php
// 后台管理（概览趋势、Featured/品牌赞助与代理商批量投放、联盟链接、合作咨询、付费优先提交队列、修改复审、订阅者）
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

try { ensure_sponsor_tables(); } catch (Throwable $e) {}

$p = preg_replace('/[^a-z]/', '', (string) ($_GET['p'] ?? 'dash')) ?: 'dash';
$msg = '';

$slotLabels = [
  'homepage' => 'Featured 首页推荐区（最多3个）',
  'category' => 'Featured 分类页顶部（每分类最多3个）',
  'home_banner' => '首页顶部品牌横幅（最多1个）',
  'tool_sidebar' => '工具详情页侧边栏（最多1个）',
];
$catLabels = [
  '' => '全部分类（不限定）',
  'dev-tools' => '开发者与 CLI 工具 (dev-tools)',
  'infra-security' => '基础设施与安全 (infra-security)',
  'ai-agents' => 'AI Agents 与自动化 (ai-agents)',
  'ai-models' => 'AI 模型与推理 (ai-models)',
  'dev-frameworks' => '开发框架与库 (dev-frameworks)',
  'productivity' => '效率与协作 (productivity)',
  'marketing-growth' => '增长与营销 (marketing-growth)',
  'business-support' => '商业与运营 (business-support)',
  'design-creativity' => '设计与创意 (design-creativity)',
  'writing-knowledge' => '写作与知识库 (writing-knowledge)',
  'video-media' => '音视频与媒体 (video-media)',
  'mobile-iot' => '移动与物联网 (mobile-iot)',
  'fun-games' => '游戏与娱乐 (fun-games)',
  'learning-lists' => '学习清单与资料 (learning-lists)',
];

function load_tools_lookup_admin(): array {
  static $cache = null;
  if ($cache !== null) { return $cache; }
  $cache = [];
  $f = __DIR__ . '/../data/tools-lookup.json';
  if (is_file($f)) {
    $d = json_decode((string) file_get_contents($f), true);
    if (is_array($d)) { $cache = $d; }
  }
  return $cache;
}

function find_existing_batch_token(string $batchCode): string {
  if ($batchCode === '') { return ''; }
  try {
    $st = db()->prepare("SELECT batch_token FROM sponsorships WHERE batch_code = ? AND batch_token <> '' LIMIT 1");
    $st->execute([$batchCode]);
    $row = $st->fetch();
    if ($row && strlen((string) $row['batch_token']) === 32) { return (string) $row['batch_token']; }
  } catch (Throwable $e) {}
  return bin2hex(random_bytes(16));
}

// ---- 表单动作 ----
if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST') {
  csrf_check();
  $do = (string) ($_POST['action'] ?? '');
  try {
    if ($do === 'sponsor_save') {
      $id = (int) ($_POST['id'] ?? 0);
      $adType = in_array($_POST['ad_type'] ?? '', ['brand', 'tool'], true) ? (string) $_POST['ad_type'] : 'brand';
      $slot = array_key_exists((string) ($_POST['slot'] ?? ''), $slotLabels) ? (string) $_POST['slot'] : 'category';
      $category = ($slot === 'category') ? preg_replace('/[^a-z0-9_-]/i', '', (string) ($_POST['category'] ?? '')) : '';
      $status = in_array($_POST['status'] ?? '', ['scheduled', 'active', 'expired', 'cancelled'], true) ? (string) $_POST['status'] : 'active';
      $toolId = preg_replace('/[^a-z0-9._-]/i', '', (string) ($_POST['tool_id'] ?? ''));
      $brandName = post_str('brand_name', 120);
      $titleZh = post_str('title_zh', 200);
      $titleEn = post_str('title_en', 200);
      $descZh = post_str('desc_zh', 400);
      $descEn = post_str('desc_en', 400);
      $ctaZh = post_str('cta_zh', 60);
      $ctaEn = post_str('cta_en', 60);
      $badgeZh = post_str('badge_zh', 40);
      $badgeEn = post_str('badge_en', 40);
      $imageUrl = trim(post_str('image_url', 500));
      $targetUrl = trim(post_str('target_url', 500));
      $directLink = isset($_POST['direct_link']) ? 1 : 0;
      $agencyName = post_str('agency_name', 120);
      $batchCode = preg_replace('/[^a-z0-9._-]/i', '', post_str('batch_code', 40));
      $batchToken = $batchCode !== '' ? find_existing_batch_token($batchCode) : '';
      $amountCny = max(0, (int) ($_POST['amount_cny'] ?? 0));
      $note = post_str('note', 300);
      $s = preg_replace('/[^0-9\-]/', '', (string) ($_POST['start_date'] ?? ''));
      $e = preg_replace('/[^0-9\-]/', '', (string) ($_POST['end_date'] ?? ''));

      if ($s === '' || $e === '') { throw new RuntimeException('起止日期必填'); }
      if ($e < $s) { throw new RuntimeException('结束日期不能早于开始日期'); }
      if ($adType === 'tool' && $toolId === '') { throw new RuntimeException('站内工具类型必须填写 tool_id'); }
      if ($adType === 'brand') {
        if ($brandName === '' && $titleZh === '' && $titleEn === '') { throw new RuntimeException('品牌/直链广告至少填写品牌名或标题'); }
        if (!is_http_url($targetUrl)) { throw new RuntimeException('品牌/直链广告必须填写合法的 http/https 落地页或 GitHub 链接'); }
        $directLink = 1;
      } elseif ($targetUrl !== '' && !is_http_url($targetUrl)) {
        throw new RuntimeException('自定义跳转链接需以 http:// 或 https:// 开头');
      }
      if ($imageUrl !== '' && !str_starts_with($imageUrl, '/') && !is_http_url($imageUrl)) {
        throw new RuntimeException('图片地址需为站内路径（/img/...）或 http/https 链接');
      }

      // 并发排期容量校验：homepage 与 category(同分类) 最多 3 个，其余版位最多 1 个
      if (in_array($status, ['scheduled', 'active'], true)) {
        $cap = in_array($slot, ['homepage', 'category'], true) ? 3 : 1;
        if ($slot === 'category') {
          $clash = db()->prepare('SELECT COUNT(*) FROM sponsorships WHERE slot = ? AND category = ? AND status IN (?,?) AND id <> ? AND NOT (end_date < ? OR start_date > ?)');
          $clash->execute([$slot, $category, 'scheduled', 'active', $id, $s, $e]);
        } else {
          $clash = db()->prepare('SELECT COUNT(*) FROM sponsorships WHERE slot = ? AND status IN (?,?) AND id <> ? AND NOT (end_date < ? OR start_date > ?)');
          $clash->execute([$slot, 'scheduled', 'active', $id, $s, $e]);
        }
        if ((int) $clash->fetchColumn() >= $cap) {
          throw new RuntimeException('该版位（' . ($slotLabels[$slot] ?? $slot) . '）在所选时段已满（上限 ' . $cap . ' 个），请调整日期或先下线旧排期');
        }
      }

      if ($id > 0) {
        $st = db()->prepare(
          'UPDATE sponsorships SET ad_type=?, tool_id=?, slot=?, category=?, brand_name=?, title_zh=?, title_en=?, desc_zh=?, desc_en=?, ' .
          'cta_zh=?, cta_en=?, badge_zh=?, badge_en=?, image_url=?, target_url=?, direct_link=?, agency_name=?, batch_code=?, batch_token=?, ' .
          'start_date=?, end_date=?, status=?, amount_cny=?, note=? WHERE id=?'
        );
        $st->execute([
          $adType, $toolId, $slot, $category, $brandName, $titleZh, $titleEn, $descZh, $descEn,
          $ctaZh, $ctaEn, $badgeZh, $badgeEn, $imageUrl, $targetUrl, $directLink, $agencyName, $batchCode, $batchToken,
          $s, $e, $status, $amountCny, $note, $id,
        ]);
        $msg = '赞助排期 #' . $id . ' 已更新（中英文双站实时生效）';
      } else {
        $token = bin2hex(random_bytes(16));
        $st = db()->prepare(
          'INSERT INTO sponsorships (ad_type, tool_id, slot, category, brand_name, title_zh, title_en, desc_zh, desc_en, ' .
          'cta_zh, cta_en, badge_zh, badge_en, image_url, target_url, direct_link, agency_name, batch_code, batch_token, ' .
          'start_date, end_date, status, amount_cny, note, report_token) ' .
          'VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)'
        );
        $st->execute([
          $adType, $toolId, $slot, $category, $brandName, $titleZh, $titleEn, $descZh, $descEn,
          $ctaZh, $ctaEn, $badgeZh, $badgeEn, $imageUrl, $targetUrl, $directLink, $agencyName, $batchCode, $batchToken,
          $s, $e, $status, $amountCny, $note, $token,
        ]);
        $msg = '赞助排期已创建并自动生成专属只读报表链接（中英文双站同时覆盖）';
      }
    } elseif ($do === 'sponsor_batch_save') {
      // 代理商批量投放（1 / 3 / 5+ 个项目一键创建，统一到期与汇总报表）
      $agencyName = post_str('agency_name', 120);
      if ($agencyName === '') { throw new RuntimeException('请填写代理商/付款方名称（如 GitPromo）'); }
      $batchCode = preg_replace('/[^a-z0-9._-]/i', '', post_str('batch_code', 40));
      if ($batchCode === '') {
        $slugA = strtolower(preg_replace('/[^a-z0-9]+/i', '-', $agencyName) ?: 'agency');
        $batchCode = substr(trim($slugA, '-'), 0, 20) . '-' . date('Ymd');
      }
      $slot = array_key_exists((string) ($_POST['slot'] ?? ''), $slotLabels) ? (string) $_POST['slot'] : 'category';
      $category = ($slot === 'category') ? preg_replace('/[^a-z0-9_-]/i', '', (string) ($_POST['category'] ?? '')) : '';
      $status = in_array($_POST['status'] ?? '', ['scheduled', 'active'], true) ? (string) $_POST['status'] : 'active';
      $s = preg_replace('/[^0-9\-]/', '', (string) ($_POST['start_date'] ?? ''));
      $e = preg_replace('/[^0-9\-]/', '', (string) ($_POST['end_date'] ?? ''));
      if ($s === '' || $e === '' || $e < $s) { throw new RuntimeException('请填写有效的起止日期'); }
      $directLink = isset($_POST['direct_link']) ? 1 : 0;
      $badgeZh = post_str('badge_zh', 40) ?: 'Featured · 赞助';
      $badgeEn = post_str('badge_en', 40) ?: 'Featured · Sponsored';
      $ctaZh = post_str('cta_zh', 60);
      $ctaEn = post_str('cta_en', 60);
      $unitAmount = max(0, (int) ($_POST['amount_cny'] ?? 0));
      $note = post_str('note', 300);
      $linesRaw = trim((string) ($_POST['batch_items'] ?? ''));
      $lines = array_values(array_filter(array_map('trim', preg_split('/\r?\n/', $linesRaw) ?: []), fn($x) => $x !== ''));
      if (!$lines) { throw new RuntimeException('请至少输入一行投放项目'); }
      if (count($lines) > 10) { throw new RuntimeException('单次批量最多 10 个项目'); }

      $lookup = load_tools_lookup_admin();
      $batchToken = find_existing_batch_token($batchCode);
      $ins = db()->prepare(
        'INSERT INTO sponsorships (ad_type, tool_id, slot, category, brand_name, title_zh, title_en, desc_zh, desc_en, ' .
        'cta_zh, cta_en, badge_zh, badge_en, image_url, target_url, direct_link, agency_name, batch_code, batch_token, ' .
        'start_date, end_date, status, amount_cny, note, report_token) ' .
        'VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)'
      );
      $createdN = 0;
      foreach ($lines as $idx => $line) {
        $parts = array_map('trim', explode('|', $line));
        $nameOrId = $parts[0] ?? '';
        $url = $parts[1] ?? '';
        $dEn = $parts[2] ?? '';
        $dZh = $parts[3] ?? $dEn;
        if ($nameOrId === '') { continue; }
        $isTool = isset($lookup[$nameOrId]);
        $adType = $isTool ? 'tool' : 'brand';
        $toolId = $isTool ? $nameOrId : '';
        $brandName = $isTool ? (string) ($lookup[$nameOrId]['name'] ?? $nameOrId) : $nameOrId;
        if ($url !== '' && !is_http_url($url)) {
          throw new RuntimeException('第 ' . ($idx + 1) . ' 行链接不合法（需 http:// 或 https://）：' . $url);
        }
        if (!$isTool && !is_http_url($url)) {
          throw new RuntimeException('第 ' . ($idx + 1) . ' 行未匹配到站内 tool_id，必须提供第 2 列目标链接（GitHub 或官网）');
        }
        $ins->execute([
          $adType, $toolId, $slot, $category, $brandName, $brandName, $brandName, $dZh, $dEn,
          $ctaZh, $ctaEn, $badgeZh, $badgeEn, '', $url, $directLink, $agencyName, $batchCode, $batchToken,
          $s, $e, $status, $unitAmount, $note, bin2hex(random_bytes(16)),
        ]);
        $createdN++;
      }
      if ($createdN === 0) { throw new RuntimeException('未能解析出有效项目行'); }
      $msg = "已为代理商「{$agencyName}」批量创建 {$createdN} 条投放（批次 {$batchCode}），并生成统一汇总只读报表链接";
    } elseif ($do === 'sponsor_batch_action') {
      $bCode = preg_replace('/[^a-z0-9._-]/i', '', post_str('batch_code', 40));
      $bOp = (string) ($_POST['batch_op'] ?? '');
      if ($bCode === '') { throw new RuntimeException('缺少批次号'); }
      if ($bOp === 'extend30') {
        $rowsB = db()->prepare('SELECT id, end_date FROM sponsorships WHERE batch_code = ?');
        $rowsB->execute([$bCode]);
        $up = db()->prepare('UPDATE sponsorships SET end_date = ?, status = ? WHERE id = ?');
        foreach ($rowsB->fetchAll() as $rb) {
          $baseTs = strtotime((string) $rb['end_date']) ?: time();
          $newEnd = date('Y-m-d', $baseTs + 30 * 86400);
          $up->execute([$newEnd, 'active', (int) $rb['id']]);
        }
        $msg = "批次 {$bCode} 已统一延期 30 天并保持生效";
      } elseif (in_array($bOp, ['active', 'cancelled', 'expired'], true)) {
        db()->prepare('UPDATE sponsorships SET status = ? WHERE batch_code = ?')->execute([$bOp, $bCode]);
        $msg = "批次 {$bCode} 全部项目状态已更新为 {$bOp}";
      }
    } elseif ($do === 'sponsor_rotate_token') {
      $id = (int) ($_POST['id'] ?? 0);
      db()->prepare('UPDATE sponsorships SET report_token = ? WHERE id = ?')->execute([bin2hex(random_bytes(16)), $id]);
      $msg = '已重置排期 #' . $id . ' 的报表密钥（旧链接立即失效）';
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

function send_submission_decision_mail(string $to, string $repo, string $tier, string $status): bool {
  if (!valid_email($to) || $repo === '') { return false; }
  $site = rtrim((string) cfg('site_url'), '/');
  if ($status === 'approved') {
    $body = '<p>Good news — your submission <b>' . h($repo) . '</b> to lfun.cloud has been approved. ' .
      'It will appear on the site after the next daily rebuild (within 24 hours).</p>' .
      '<p>好消息，你提交的 <b>' . h($repo) . '</b> 已通过 lfun.cloud 审核，将在下次每日重建（24 小时内）后上线展示。</p>';
    if ($tier !== 'featured') {
      $body .= '<p>Want better visibility? Featured placements are available: homepage Featured from $49/mo, ' .
        'category top $39/mo, Newsletter feature $150/issue. See our partnership page for details.<br>' .
        '想要更好的展现效果？欢迎赞助：首页推荐 $49/月起、分类页置顶 $39/月、Newsletter 专期 $150/期，详见商务合作页。</p>';
      return send_mail($to, '【lfun.cloud】收录已通过 / Submission approved',
        mail_template('收录已通过 / Submission approved', $body, '商务合作 / Partnership', $site . '/partner/'), 'hello@lfun.cloud');
    }
    return send_mail($to, '【lfun.cloud】收录已通过 / Submission approved',
      mail_template('收录已通过 / Submission approved', $body), 'hello@lfun.cloud');
  }
  $body = '<p>Thanks for submitting <b>' . h($repo) . '</b> to lfun.cloud. It did not pass review this time, ' .
    'but you are welcome to improve it and submit again.</p>' .
    '<p>感谢你向 lfun.cloud 提交 <b>' . h($repo) . '</b>，本次审核未通过。欢迎改进后重新提交。</p>';
  return send_mail($to, '【lfun.cloud】收录审核结果 / Submission review result',
    mail_template('收录审核结果 / Submission review result', $body), 'hello@lfun.cloud');
}

function rows(string $sql, array $args = []): array {
  try { $st = db()->prepare($sql); $st->execute($args); return $st->fetchAll(); }
  catch (Throwable $e) { return []; }
}

$range = in_array($_GET['range'] ?? '', ['7d', '30d', '90d', 'all'], true) ? (string) $_GET['range'] : '30d';
$sinceTs = match ($range) {
  '7d' => date('Y-m-d 00:00:00', time() - 6 * 86400),
  '30d' => date('Y-m-d 00:00:00', time() - 29 * 86400),
  '90d' => date('Y-m-d 00:00:00', time() - 89 * 86400),
  default => '2000-01-01 00:00:00',
};
$rangeLabels = ['7d' => '近 7 天', '30d' => '近 30 天', '90d' => '近 90 天', 'all' => '全部累计'];

$sponsorsAll = rows('SELECT * FROM sponsorships ORDER BY id DESC LIMIT 300');
$batchFilter = preg_replace('/[^a-z0-9._-]/i', '', (string) ($_GET['batch'] ?? ''));
$sponsors = $batchFilter !== ''
  ? array_values(array_filter($sponsorsAll, fn($r) => (string) ($r['batch_code'] ?? '') === $batchFilter))
  : $sponsorsAll;

// 聚合代理商批次
$batches = [];
foreach ($sponsorsAll as $sr) {
  $bc = (string) ($sr['batch_code'] ?? '');
  if ($bc === '') { continue; }
  if (!isset($batches[$bc])) {
    $batches[$bc] = [
      'code' => $bc,
      'agency' => (string) ($sr['agency_name'] ?? ''),
      'token' => (string) ($sr['batch_token'] ?? ''),
      'count' => 0,
      'active' => 0,
      'end_date' => (string) ($sr['end_date'] ?? ''),
    ];
  }
  $batches[$bc]['count']++;
  if (($sr['status'] ?? '') === 'active') { $batches[$bc]['active']++; }
  if ((string) ($sr['end_date'] ?? '') > $batches[$bc]['end_date']) { $batches[$bc]['end_date'] = (string) $sr['end_date']; }
}

$spStatsRaw = rows(
  'SELECT sponsor_id, event_type, COUNT(*) AS cnt, COUNT(DISTINCT visitor_hash) AS uniq ' .
  'FROM sponsor_events WHERE created_at >= ? GROUP BY sponsor_id, event_type',
  [$sinceTs]
);
$spStats = [];
$spImpTotal = 0; $spClkTotal = 0;
foreach ($spStatsRaw as $sr) {
  $sid = (int) $sr['sponsor_id'];
  if (!isset($spStats[$sid])) { $spStats[$sid] = ['imp' => 0, 'imp_u' => 0, 'clk' => 0, 'clk_u' => 0]; }
  if ($sr['event_type'] === 'imp') {
    $spStats[$sid]['imp'] = (int) $sr['cnt'];
    $spStats[$sid]['imp_u'] = (int) $sr['uniq'];
    $spImpTotal += (int) $sr['cnt'];
  }
  if ($sr['event_type'] === 'click') {
    $spStats[$sid]['clk'] = (int) $sr['cnt'];
    $spStats[$sid]['clk_u'] = (int) $sr['uniq'];
    $spClkTotal += (int) $sr['cnt'];
  }
}

// 导出全部赞助汇总 CSV
if ($p === 'sponsors' && (string) ($_GET['export'] ?? '') === 'csv') {
  header('Content-Type: text/csv; charset=utf-8');
  header('Content-Disposition: attachment; filename="lfun-sponsors-summary-' . $range . '.csv"');
  echo "\xEF\xBB\xBF";
  echo "ID,Type,Agency,Batch,Name,Slot,Category,Direct_Link,Start,End,Status,Amount_CNY,Impressions,Unique_Imp,Clicks,Unique_Clicks,CTR_Percent\n";
  foreach ($sponsors as $r) {
    $stRow = $spStats[(int) $r['id']] ?? ['imp' => 0, 'imp_u' => 0, 'clk' => 0, 'clk_u' => 0];
    $ctr = $stRow['imp'] > 0 ? number_format(($stRow['clk'] / $stRow['imp']) * 100, 2, '.', '') : '0.00';
    $nm = str_replace('"', '""', (string) ($r['brand_name'] ?: $r['title_zh'] ?: $r['tool_id']));
    $ag = str_replace('"', '""', (string) ($r['agency_name'] ?? ''));
    echo (int) $r['id'] . ',' . $r['ad_type'] . ',"' . $ag . '",' . ($r['batch_code'] ?? '') . ',"' . $nm . '",'
      . $r['slot'] . ',' . $r['category'] . ',' . (int) ($r['direct_link'] ?? 0) . ','
      . $r['start_date'] . ',' . $r['end_date'] . ',' . $r['status'] . ',' . (int) ($r['amount_cny'] ?? 0) . ','
      . $stRow['imp'] . ',' . $stRow['imp_u'] . ',' . $stRow['clk'] . ',' . $stRow['clk_u'] . ',' . $ctr . "\n";
  }
  exit;
}

$inquiries = rows('SELECT * FROM partner_inquiries ORDER BY id DESC LIMIT 200');
$affiliates = rows('SELECT * FROM affiliates ORDER BY updated_at DESC LIMIT 500');
$subsAll = rows("SELECT * FROM submissions ORDER BY (tier = 'free') ASC, (status = 'paid_pending') DESC, id DESC LIMIT 200");
$subFilter = ((string) ($_GET['sub_filter'] ?? '') === 'paid') ? 'paid' : 'all';
$subs = $subFilter === 'paid'
  ? array_values(array_filter($subsAll, fn($r) => ($r['tier'] ?? 'free') !== 'free'))
  : $subsAll;

$subscribers = rows("SELECT COUNT(*) AS n FROM subscribers WHERE status = 'active'");
$clickRows = rows('SELECT tool_id, COUNT(*) AS n FROM clicks WHERE created_at >= ? GROUP BY tool_id ORDER BY n DESC LIMIT 20', [$sinceTs]);
$voteRows = rows('SELECT tool_id, COUNT(*) AS n FROM tool_votes WHERE created_at >= ? GROUP BY tool_id ORDER BY n DESC LIMIT 20', [$sinceTs]);
$tryRows = rows("SELECT tool_id, COUNT(*) AS n FROM clicks WHERE target_type = 'work' AND created_at >= ? GROUP BY tool_id ORDER BY n DESC LIMIT 20", [$sinceTs]);
$viewRows = rows('SELECT tool_id, COUNT(*) AS n FROM tool_views WHERE created_at >= ? GROUP BY tool_id ORDER BY n DESC LIMIT 20', [$sinceTs]);
$voteSpikes = rows('SELECT tool_id, COUNT(*) AS n FROM tool_votes WHERE created_at > ? GROUP BY tool_id ORDER BY n DESC LIMIT 20', [date('Y-m-d H:i:s', time() - 3600)]);
$voteSpikes = array_values(array_filter($voteSpikes, fn($r) => (int) ($r['n'] ?? 0) > 50));
$clickTotal = rows('SELECT COUNT(*) AS n FROM clicks WHERE created_at >= ?', [$sinceTs]);
$viewTotal = rows('SELECT COUNT(*) AS n FROM tool_views WHERE created_at >= ?', [$sinceTs]);
$voteTotal = rows('SELECT COUNT(*) AS n FROM tool_votes WHERE created_at >= ?', [$sinceTs]);

$trendSince = ($range === '7d') ? date('Y-m-d 00:00:00', time() - 6 * 86400) : date('Y-m-d 00:00:00', time() - 29 * 86400);
$daily = [];
foreach (rows('SELECT SUBSTR(created_at,1,10) AS d, COUNT(*) AS n FROM tool_views WHERE created_at >= ? GROUP BY d', [$trendSince]) as $r) {
  $daily[$r['d']]['views'] = (int) $r['n'];
}
foreach (rows('SELECT SUBSTR(created_at,1,10) AS d, COUNT(*) AS n FROM clicks WHERE created_at >= ? GROUP BY d', [$trendSince]) as $r) {
  $daily[$r['d']]['clicks'] = (int) $r['n'];
}
foreach (rows('SELECT SUBSTR(created_at,1,10) AS d, event_type, COUNT(*) AS n FROM sponsor_events WHERE created_at >= ? GROUP BY d, event_type', [$trendSince]) as $r) {
  if ($r['event_type'] === 'imp') { $daily[$r['d']]['sp_imp'] = (int) $r['n']; }
  if ($r['event_type'] === 'click') { $daily[$r['d']]['sp_clk'] = (int) $r['n']; }
}
ksort($daily);

$today = date('Y-m-d');
$activeSponsors = rows('SELECT * FROM sponsorships WHERE status = ? AND start_date <= ? AND end_date >= ?', ['active', $today, $today]);
$edits = rows("SELECT e.*, s.repo_url, s.tool_name AS cur_name, s.oneliner AS cur_one, s.work_url AS cur_work, s.screenshot_url AS cur_shot, s.tags AS cur_tags FROM submission_edits e JOIN submissions s ON s.id = e.submission_id WHERE e.status = 'pending' ORDER BY e.id DESC LIMIT 100");

// 编辑赞助回填 / 从 Spotlight 提交一键预填 7 天首页排期
$editSp = null;
$editId = (int) ($_GET['edit'] ?? 0);
$fromSubId = (int) ($_GET['from_sub'] ?? 0);
if ($p === 'sponsors' && $editId > 0) {
  foreach ($sponsorsAll as $sr) { if ((int) $sr['id'] === $editId) { $editSp = $sr; break; } }
} elseif ($p === 'sponsors' && $fromSubId > 0) {
  foreach ($subsAll as $sb) {
    if ((int) $sb['id'] === $fromSubId) {
      $url = (string) ($sb['work_url'] ?: $sb['repo_url']);
      $nm = (string) ($sb['tool_name'] ?: $sb['repo_url']);
      $editSp = [
        'id' => 0, 'ad_type' => 'brand', 'tool_id' => '', 'slot' => 'homepage', 'category' => '',
        'brand_name' => $nm, 'title_zh' => $nm, 'title_en' => $nm,
        'desc_zh' => (string) ($sb['oneliner'] ?? ''), 'desc_en' => (string) ($sb['oneliner'] ?? ''),
        'cta_zh' => '立即体验', 'cta_en' => 'Try now',
        'badge_zh' => 'Spotlight · 推荐', 'badge_en' => 'Spotlight',
        'image_url' => (string) ($sb['screenshot_url'] ?? ''), 'target_url' => $url,
        'direct_link' => 1, 'agency_name' => '', 'batch_code' => '',
        'start_date' => date('Y-m-d'), 'end_date' => date('Y-m-d', time() + 6 * 86400),
        'status' => 'active', 'amount_cny' => 0, 'note' => 'Spotlight $49 · submission #' . $fromSubId,
      ];
      break;
    }
  }
}

$siteUrl = rtrim((string) cfg('site_url'), '/');
$csrf = csrf_token();
$nav = ['dash' => '概览统计', 'sponsors' => '赞助与 Featured', 'affiliates' => '联盟链接', 'inquiries' => '合作咨询', 'subs' => '提交队列', 'edits' => '修改复审', 'news' => '订阅者'];
header('Content-Type: text/html; charset=utf-8');
?><!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>后台 · 开源工具集</title>
<style>
:root{--bg:#fafbfa;--panel:#fff;--sub:#f3f6f4;--ink:#18201b;--line:#18201b;--soft:#dfe5e1;--muted:#6b7670;--g:#00994d;--blue:#2563eb;--red:#d33}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.6 system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;display:flex;min-height:100vh}
aside{width:220px;flex:none;background:var(--panel);border-right:1.5px solid var(--line);padding:18px 14px;display:flex;flex-direction:column;gap:6px;position:sticky;top:0;height:100vh}
.brand{display:flex;align-items:center;gap:8px;font-weight:800;font-size:15px;margin-bottom:14px}.brand i{width:14px;height:14px;background:var(--g);border:1.5px solid var(--line);display:inline-block;box-shadow:2px 2px 0 var(--line)}
aside a{padding:8px 11px;border:1.5px solid transparent;border-radius:6px;text-decoration:none;color:var(--ink);font-weight:500}
aside a:hover{background:var(--sub)}aside a.on{border-color:var(--line);background:var(--sub);box-shadow:3px 3px 0 var(--line);font-weight:700}
aside form{margin-top:auto}
.wrap{flex:1;min-width:0}.top{padding:14px 28px;border-bottom:1.5px solid var(--line);background:var(--panel);display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap;font-weight:700}
.top span{color:var(--muted);font-weight:400;font-family:ui-monospace,monospace;font-size:12px}
.range-bar{display:flex;gap:6px;align-items:center}
.range-bar a{padding:4px 10px;border:1.5px solid var(--soft);border-radius:6px;text-decoration:none;color:var(--ink);font-size:12.5px;font-weight:600}
.range-bar a.on{border-color:var(--line);background:var(--sub);color:var(--g)}
main{padding:24px 28px;max-width:1280px}table{width:100%;border-collapse:collapse;font-size:13px}
th,td{text-align:left;padding:9px 10px;border-bottom:1px solid var(--soft);vertical-align:top}
th{color:var(--muted);font-size:11.5px;text-transform:uppercase;letter-spacing:.4px;background:var(--sub)}
tr:hover td{background:#fbfdfc}
input,select,textarea,button{font:inherit;background:#fff;color:var(--ink);border:1.5px solid var(--line);border-radius:6px;padding:7px 10px}
button,.btn-link{display:inline-block;background:var(--g);color:#fff;font-weight:700;cursor:pointer;box-shadow:2px 2px 0 var(--line);text-decoration:none;border:1.5px solid var(--line);border-radius:6px;padding:6px 12px;font-size:13px}
button:active{transform:translate(2px,2px);box-shadow:none}
button.ghost,.btn-ghost{background:#fff;color:var(--ink);font-weight:500;box-shadow:none;padding:5px 10px;font-size:12.5px}
.card{background:var(--panel);border:1.5px solid var(--line);border-radius:8px;padding:18px;margin-bottom:20px;box-shadow:3px 3px 0 var(--line);overflow-x:auto}
.card h3{margin:0 0 12px;font-size:15px}
.msg{padding:10px 14px;background:#e9f7ef;border:1.5px solid var(--g);border-radius:6px;margin-bottom:16px}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:14px;margin-bottom:20px}
.kpi{background:var(--panel);border:1.5px solid var(--line);border-radius:8px;padding:14px 16px;box-shadow:3px 3px 0 var(--line)}
.kpi span{color:var(--muted);font-size:12px}.kpi b{font-size:26px;display:block;font-family:ui-monospace,monospace;color:var(--g)}
.kpi small{color:var(--muted);font-size:11.5px}
.muted{color:var(--muted)}.row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.fgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin-bottom:12px}
.fgrid label{display:flex;flex-direction:column;gap:4px;font-size:12.5px;font-weight:600;color:var(--ink)}
.fgrid label.chk{flex-direction:row;align-items:center;gap:8px;padding-top:20px}
.fgrid .full{grid-column:1 / -1}
.pill{display:inline-block;padding:2px 8px;border-radius:999px;font-size:11.5px;font-weight:700;background:var(--sub);color:var(--ink)}
.pill.active{background:#dcfce7;color:#15803d}.pill.brand{background:#dbeafe;color:#1d4ed8}.pill.warn{background:#fef3c7;color:#92400e}
.bars{display:flex;align-items:flex-end;gap:5px;height:120px;padding-top:10px;border-bottom:1px solid var(--soft);overflow-x:auto}
.bcol{flex:1;min-width:22px;display:flex;flex-direction:column;align-items:center;gap:3px;height:100%;justify-content:flex-end}
.bpair{display:flex;align-items:flex-end;gap:2px;height:90px}
.bv{width:8px;background:#2563eb;border-radius:3px 3px 0 0;min-height:2px}
.bc{width:8px;background:#00994d;border-radius:3px 3px 0 0;min-height:2px}
.bl{font-size:10px;color:var(--muted);font-family:ui-monospace,monospace}
details.batch-box summary{cursor:pointer;font-weight:700;font-size:14.5px;margin-bottom:10px}
form.inline{display:contents}
.subs-wrap{overflow-x:auto}.subs-wrap table{min-width:1620px}.subs-wrap th{white-space:nowrap}
.subs-wrap td.tool{min-width:280px;overflow-wrap:break-word}.subs-wrap td.repo{min-width:200px;overflow-wrap:break-word}
.subs-wrap td.nowrap{white-space:nowrap}.subs-wrap td.action{min-width:220px;white-space:nowrap}.subs-wrap td.action form{white-space:nowrap}
@media(max-width:800px){body{flex-direction:column}aside{width:auto;height:auto;position:static;flex-direction:row;flex-wrap:wrap}aside form{margin:0}}
</style></head><body>
<aside><div class="brand"><i></i>开源工具集后台</div>
<?php foreach ($nav as $k => $label): ?><a class="<?= $p === $k ? 'on' : '' ?>" href="?p=<?= h($k) ?>&range=<?= h($range) ?>"><?= h($label) ?></a><?php endforeach; ?>
<a href="/sponsor-report.php?demo=1&lang=en" target="_blank" rel="noopener">客户示例报表 ↗</a>
<a href="/rankings/" target="_blank" rel="noopener">前台排行榜 ↗</a>
<form method="post"><input type="hidden" name="csrf" value="<?= h($csrf) ?>"><input type="hidden" name="action" value="logout"><button class="ghost" type="submit">退出登录</button></form></aside>
<div class="wrap"><div class="top">
  <div><?= h($nav[$p] ?? '概览统计') ?> <span>/admin · lfun.cloud</span></div>
  <?php if (in_array($p, ['dash', 'sponsors'], true)): ?>
  <div class="range-bar">
    <span class="muted">统计区间：</span>
    <?php foreach ($rangeLabels as $rk => $rl): ?>
      <a class="<?= $range === $rk ? 'on' : '' ?>" href="?p=<?= h($p) ?>&range=<?= h($rk) ?><?= $batchFilter !== '' ? '&batch=' . urlencode($batchFilter) : '' ?>"><?= h($rl) ?></a>
    <?php endforeach; ?>
  </div>
  <?php endif; ?>
</div>
<main>
<?php if ($msg !== ''): ?><div class="msg"><?= h($msg) ?></div><?php endif; ?>

<?php if ($p === 'dash'):
  $spCtr = $spImpTotal > 0 ? round(($spClkTotal / $spImpTotal) * 100, 2) : 0.0;
  $maxDay = 1;
  foreach ($daily as $dv) { $maxDay = max($maxDay, (int) ($dv['views'] ?? 0), (int) ($dv['clicks'] ?? 0)); }
?>
<div class="kpis">
  <div class="kpi"><span>外链总点击（<?= h($rangeLabels[$range]) ?>）</span><b><?= (int) ($clickTotal[0]['n'] ?? 0) ?></b></div>
  <div class="kpi"><span>详情页浏览（<?= h($rangeLabels[$range]) ?>）</span><b><?= (int) ($viewTotal[0]['n'] ?? 0) ?></b></div>
  <div class="kpi"><span>社区点赞（<?= h($rangeLabels[$range]) ?>）</span><b><?= (int) ($voteTotal[0]['n'] ?? 0) ?></b></div>
  <div class="kpi"><span>赞助曝光 / 点击</span><b><?= $spImpTotal ?> / <?= $spClkTotal ?></b><small>平均 CTR <?= number_format($spCtr, 2) ?>% · 生效 <?= count($activeSponsors) ?> 个</small></div>
  <div class="kpi"><span>待审核提交</span><b><?= count(array_filter($subsAll, fn($r) => in_array($r['status'], ['pending', 'paid_pending'], true))) ?></b><small>其中付费优先 <?= count(array_filter($subsAll, fn($r) => ($r['tier'] ?? 'free') !== 'free' && in_array($r['status'], ['pending', 'paid_pending'], true))) ?> 条</small></div>
  <div class="kpi"><span>待复审修改</span><b><?= count($edits) ?></b></div>
  <div class="kpi"><span>活跃订阅</span><b><?= (int) ($subscribers[0]['n'] ?? 0) ?></b></div>
  <div class="kpi"><span>合作咨询</span><b><?= count($inquiries) ?></b></div>
</div>

<div class="card">
  <h3>全站每日趋势（蓝=详情浏览，绿=外链点击）</h3>
  <?php if ($daily): ?>
    <div class="bars">
      <?php foreach ($daily as $day => $dv):
        $v = (int) ($dv['views'] ?? 0); $c = (int) ($dv['clicks'] ?? 0);
        $hv = $v > 0 ? max(3, (int) round(($v / $maxDay) * 84)) : 0;
        $hc = $c > 0 ? max(3, (int) round(($c / $maxDay) * 84)) : 0;
      ?>
      <div class="bcol" title="<?= h($day) ?> · 浏览 <?= $v ?> / 点击 <?= $c ?> / 赞助曝光 <?= (int) ($dv['sp_imp'] ?? 0) ?> / 赞助点击 <?= (int) ($dv['sp_clk'] ?? 0) ?>">
        <div class="bpair">
          <?php if ($hv > 0): ?><div class="bv" style="height:<?= $hv ?>px"></div><?php endif; ?>
          <?php if ($hc > 0): ?><div class="bc" style="height:<?= $hc ?>px"></div><?php endif; ?>
        </div>
        <span class="bl"><?= h(substr($day, 5)) ?></span>
      </div>
      <?php endforeach; ?>
    </div>
  <?php else: ?><p class="muted">近期暂无趋势数据。</p><?php endif; ?>
</div>

<div class="card"><h3>点击 Top 20（<?= h($rangeLabels[$range]) ?>）</h3><table><tr><th>工具</th><th>点击</th></tr>
<?php foreach ($clickRows as $r): ?><tr><td><?= h($r['tool_id']) ?></td><td><?= (int) $r['n'] ?></td></tr><?php endforeach; ?>
<?php if (!$clickRows): ?><tr><td colspan="2" class="muted">暂无数据</td></tr><?php endif; ?></table></div>
<div class="card"><h3>点赞 Top 20（<?= h($rangeLabels[$range]) ?>）</h3><table><tr><th>工具</th><th>点赞</th></tr>
<?php foreach ($voteRows as $r): ?><tr><td><?= h($r['tool_id']) ?></td><td><?= (int) $r['n'] ?></td></tr><?php endforeach; ?>
<?php if (!$voteRows): ?><tr><td colspan="2" class="muted">暂无数据</td></tr><?php endif; ?></table>
<p class="muted">点赞异常（近 1 小时 &gt; 50 票）自动检测：</p>
<?php if ($voteSpikes): ?><table><tr><th>疑似异常工具</th><th>近 1 小时票数</th></tr>
<?php foreach ($voteSpikes as $r): ?><tr><td><?= h($r['tool_id']) ?></td><td style="color:var(--red);font-weight:bold"><?= (int) $r['n'] ?></td></tr><?php endforeach; ?></table>
<?php else: ?><p class="muted">近 1 小时无异常点赞。</p><?php endif; ?></div>
<div class="card"><h3>试用点击 Top 20（作品链接，<?= h($rangeLabels[$range]) ?>）</h3><table><tr><th>工具</th><th>试用点击</th></tr>
<?php foreach ($tryRows as $r): ?><tr><td><?= h($r['tool_id']) ?></td><td><?= (int) $r['n'] ?></td></tr><?php endforeach; ?>
<?php if (!$tryRows): ?><tr><td colspan="2" class="muted">暂无数据</td></tr><?php endif; ?></table></div>
<div class="card"><h3>浏览 Top 20（详情页，<?= h($rangeLabels[$range]) ?>）</h3><table><tr><th>工具</th><th>浏览</th></tr>
<?php foreach ($viewRows as $r): ?><tr><td><?= h($r['tool_id']) ?></td><td><?= (int) $r['n'] ?></td></tr><?php endforeach; ?>
<?php if (!$viewRows): ?><tr><td colspan="2" class="muted">暂无数据</td></tr><?php endif; ?></table></div>

<?php elseif ($p === 'sponsors'):
  $ev = $editSp ?: [
    'id' => 0, 'ad_type' => 'tool', 'tool_id' => '', 'slot' => 'category', 'category' => 'dev-tools',
    'brand_name' => '', 'title_zh' => '', 'title_en' => '', 'desc_zh' => '', 'desc_en' => '',
    'cta_zh' => '', 'cta_en' => '', 'badge_zh' => 'Featured · 赞助', 'badge_en' => 'Featured · Sponsored',
    'image_url' => '', 'target_url' => '', 'direct_link' => 1, 'agency_name' => '', 'batch_code' => '',
    'start_date' => date('Y-m-d'), 'end_date' => date('Y-m-d', time() + 29 * 86400),
    'status' => 'active', 'amount_cny' => 0, 'note' => '',
  ];
  $totalAmount = array_sum(array_map(fn($r) => (int) ($r['amount_cny'] ?? 0), $sponsorsAll));
  $spCtr = $spImpTotal > 0 ? round(($spClkTotal / $spImpTotal) * 100, 2) : 0.0;
?>
<div class="kpis">
  <div class="kpi"><span>当前生效赞助</span><b><?= count($activeSponsors) ?></b></div>
  <div class="kpi"><span>可见曝光（<?= h($rangeLabels[$range]) ?>）</span><b><?= number_format($spImpTotal) ?></b></div>
  <div class="kpi"><span>有效点击（<?= h($rangeLabels[$range]) ?>）</span><b><?= number_format($spClkTotal) ?></b></div>
  <div class="kpi"><span>平均 CTR</span><b><?= number_format($spCtr, 2) ?>%</b></div>
  <div class="kpi"><span>代理批次</span><b><?= count($batches) ?></b></div>
  <div class="kpi"><span>累计金额 (CNY)</span><b>¥<?= number_format($totalAmount) ?></b><small>仅后台可见</small></div>
</div>

<div class="card">
  <h3><?= (int) $ev['id'] > 0 ? ('编辑投放排期 #' . (int) $ev['id']) : '新建单条 Featured / 品牌赞助（同一排期自动覆盖中英文双站）' ?></h3>
  <p class="muted">勾选「直链 GitHub/落地页」后，Featured 卡片标题与主按钮将直接跳目标仓库/官网（不经详情页），并走 <code>sponsor_events</code> 独立追踪（含 Bot 过滤 + 60 秒防连点 + 5 分钟可见曝光去重），与普通收录及 <code>/go/</code> 联盟完全分离。</p>
  <form method="post">
    <input type="hidden" name="csrf" value="<?= h($csrf) ?>">
    <input type="hidden" name="action" value="sponsor_save">
    <input type="hidden" name="id" value="<?= (int) $ev['id'] ?>">
    <div class="fgrid">
      <label>广告类型
        <select name="ad_type">
          <option value="tool"<?= ($ev['ad_type'] ?? 'tool') === 'tool' ? ' selected' : '' ?>>站内开源工具 Featured（保留星数/头像，支持自定义素材）</option>
          <option value="brand"<?= ($ev['ad_type'] ?? '') === 'brand' ? ' selected' : '' ?>>自定义品牌/未收录项目（服务器商/云厂商/外部 GitHub）</option>
        </select>
      </label>
      <label>投放版位
        <select name="slot">
          <?php foreach ($slotLabels as $sk => $sl): ?>
            <option value="<?= h($sk) ?>"<?= ($ev['slot'] ?? '') === $sk ? ' selected' : '' ?>><?= h($sl) ?></option>
          <?php endforeach; ?>
        </select>
      </label>
      <label>定向分类（仅「分类页顶部」有效）
        <select name="category">
          <?php foreach ($catLabels as $ck => $cl): ?>
            <option value="<?= h($ck) ?>"<?= ($ev['category'] ?? '') === $ck ? ' selected' : '' ?>><?= h($cl) ?></option>
          <?php endforeach; ?>
        </select>
      </label>
      <label>状态
        <select name="status">
          <?php foreach (['active' => '生效中', 'scheduled' => '已排期（到点自动激活）', 'expired' => '已结束', 'cancelled' => '已下线'] as $stk => $stl): ?>
            <option value="<?= h($stk) ?>"<?= ($ev['status'] ?? '') === $stk ? ' selected' : '' ?>><?= h($stl) ?></option>
          <?php endforeach; ?>
        </select>
      </label>
      <label>开始日期 <input name="start_date" type="date" value="<?= h((string) $ev['start_date']) ?>" required></label>
      <label>结束日期 <input name="end_date" type="date" value="<?= h((string) $ev['end_date']) ?>" required></label>
      <label>站内 tool_id（工具类型必填）<input name="tool_id" value="<?= h((string) $ev['tool_id']) ?>" placeholder="如 ripgrep / ollama"></label>
      <label>品牌名 / 项目名<input name="brand_name" value="<?= h((string) $ev['brand_name']) ?>" placeholder="品牌或开源项目名"></label>
      <label class="chk"><input type="checkbox" name="direct_link" value="1"<?= (int) ($ev['direct_link'] ?? 1) === 1 ? ' checked' : '' ?>> 卡片直链 GitHub/目标链接（不经工具详情页，绕过联盟）</label>
      <label>代理商 / 付款方（选填）<input name="agency_name" value="<?= h((string) ($ev['agency_name'] ?? '')) ?>" placeholder="如 GitPromo"></label>
      <label>代理批次号（同批次共享汇总报表）<input name="batch_code" value="<?= h((string) ($ev['batch_code'] ?? '')) ?>" placeholder="如 gitpromo-202701"></label>
      <label>合作金额 CNY（内部记账）<input name="amount_cny" type="number" min="0" value="<?= (int) ($ev['amount_cny'] ?? 0) ?>"></label>
      <label class="full">目标链接 URL（品牌必填；工具类型留空且勾直链时自动跳其 GitHub 仓库）<input name="target_url" type="url" value="<?= h((string) $ev['target_url']) ?>" placeholder="https://github.com/owner/repo 或 https://example.com/?ref=lfun"></label>
      <label class="full">Logo / 横幅图 URL（选填，工具类型留空自动用 GitHub 头像）<input name="image_url" value="<?= h((string) $ev['image_url']) ?>" placeholder="https://... 或 /img/..."></label>
      <label>中文标题（工具类型留空用原名）<input name="title_zh" value="<?= h((string) $ev['title_zh']) ?>"></label>
      <label>英文标题（工具类型留空用原名）<input name="title_en" value="<?= h((string) $ev['title_en']) ?>"></label>
      <label>中文简介（维护者提供素材时填此项）<input name="desc_zh" value="<?= h((string) $ev['desc_zh']) ?>"></label>
      <label>英文简介（维护者提供素材时填此项）<input name="desc_en" value="<?= h((string) $ev['desc_en']) ?>"></label>
      <label>中文按钮文案（留空自动显示「前往 GitHub」/「访问官网」）<input name="cta_zh" value="<?= h((string) $ev['cta_zh']) ?>"></label>
      <label>英文按钮文案（留空自动显示 Open on GitHub / Visit site）<input name="cta_en" value="<?= h((string) $ev['cta_en']) ?>"></label>
      <label>中文角标 <input name="badge_zh" value="<?= h((string) $ev['badge_zh']) ?>"></label>
      <label>英文角标 <input name="badge_en" value="<?= h((string) $ev['badge_en']) ?>"></label>
      <label class="full">内部备注（不向客户展示）<input name="note" value="<?= h((string) $ev['note']) ?>" placeholder="收款方式 / 维护者授权记录 / 发票备注"></label>
    </div>
    <div class="row">
      <button type="submit"><?= (int) $ev['id'] > 0 ? '保存修改' : '创建投放排期' ?></button>
      <?php if ((int) $ev['id'] > 0): ?><a class="btn-link btn-ghost" href="?p=sponsors&range=<?= h($range) ?>">取消编辑</a><?php endif; ?>
      <a class="btn-link btn-ghost" href="?p=sponsors&range=<?= h($range) ?>&export=csv">导出汇总 CSV</a>
      <a class="btn-link btn-ghost" href="/sponsor-report.php?demo=1&lang=en" target="_blank" rel="noopener">预览客户示例报表 ↗</a>
    </div>
  </form>
</div>

<div class="card">
  <details class="batch-box">
    <summary>+ 代理商批量投放（如 GitPromo 一次投 1 / 3 / 5 个项目，统一到期与汇总报表）</summary>
    <p class="muted">每行 1 个项目，用竖线 <code>|</code> 分隔：<code>站内tool_id或项目名 | GitHub或目标URL | 英文简介(选填) | 中文简介(选填)</code>。若第 1 列命中站内工具库则自动关联其 GitHub 头像与星数。</p>
    <form method="post">
      <input type="hidden" name="csrf" value="<?= h($csrf) ?>">
      <input type="hidden" name="action" value="sponsor_batch_save">
      <div class="fgrid">
        <label>代理商 / 付款方 * <input name="agency_name" placeholder="GitPromo" required></label>
        <label>批次号（留空自动生成）<input name="batch_code" placeholder="gitpromo-202701"></label>
        <label>版位
          <select name="slot">
            <option value="category" selected>Featured 分类页顶部</option>
            <option value="homepage">Featured 首页推荐区</option>
            <option value="tool_sidebar">工具详情页侧边栏</option>
          </select>
        </label>
        <label>定向分类
          <select name="category">
            <?php foreach ($catLabels as $ck => $cl): ?>
              <option value="<?= h($ck) ?>"<?= $ck === 'dev-tools' ? ' selected' : '' ?>><?= h($cl) ?></option>
            <?php endforeach; ?>
          </select>
        </label>
        <label>开始日期 <input name="start_date" type="date" value="<?= date('Y-m-d') ?>" required></label>
        <label>结束日期 <input name="end_date" type="date" value="<?= date('Y-m-d', time() + 29 * 86400) ?>" required></label>
        <label>状态 <select name="status"><option value="active">立即生效</option><option value="scheduled">已排期</option></select></label>
        <label class="chk"><input type="checkbox" name="direct_link" value="1" checked> 全部直链 GitHub / 目标 URL</label>
        <label>单项目记录金额 CNY <input name="amount_cny" type="number" min="0" value="0"></label>
        <label>备注 <input name="note" placeholder="授权书已核对 / PayPal 或对公已收"></label>
        <label class="full">项目列表（每行 1 个，最多 10 个）
          <textarea name="batch_items" rows="4" placeholder="ripgrep | https://github.com/BurntSushi/ripgrep | Fast regex search CLI | 超高速正则命令行搜索工具&#10;MyCLI | https://github.com/org/mycli | Modern developer CLI | 现代开发者命令行工具" required></textarea>
        </label>
      </div>
      <button type="submit">一键批量创建并生成代理总报表</button>
    </form>
  </details>
</div>

<?php if ($batches): ?>
<div class="card">
  <h3>代理商批次统一管理（<?= count($batches) ?>）</h3>
  <table>
    <tr><th>批次号</th><th>代理商</th><th>项目数（生效）</th><th>最晚到期</th><th>代理汇总报表（客户总看板）</th><th>批量操作</th></tr>
    <?php foreach ($batches as $b):
      $bRep = $siteUrl . '/sponsor-report.php?batch=' . urlencode($b['token']) . '&lang=en';
    ?>
    <tr>
      <td><a href="?p=sponsors&range=<?= h($range) ?>&batch=<?= urlencode($b['code']) ?>"><b><?= h($b['code']) ?></b></a></td>
      <td><?= h($b['agency']) ?></td>
      <td><?= $b['count'] ?>（<?= $b['active'] ?>）</td>
      <td><?= h($b['end_date']) ?></td>
      <td>
        <div class="row">
          <a class="btn-link btn-ghost" href="<?= h($bRep) ?>" target="_blank" rel="noopener">打开总报表 ↗</a>
          <button type="button" class="ghost" onclick="navigator.clipboard&&navigator.clipboard.writeText(this.dataset.u).then(()=>{this.textContent='已复制';setTimeout(()=>this.textContent='复制总链接',1500)})" data-u="<?= h($bRep) ?>">复制总链接</button>
        </div>
      </td>
      <td style="white-space:nowrap">
        <form method="post" style="display:inline"><input type="hidden" name="csrf" value="<?= h($csrf) ?>"><input type="hidden" name="action" value="sponsor_batch_action"><input type="hidden" name="batch_code" value="<?= h($b['code']) ?>"><input type="hidden" name="batch_op" value="extend30"><button class="ghost">统一延期+30天</button></form>
        <form method="post" style="display:inline"><input type="hidden" name="csrf" value="<?= h($csrf) ?>"><input type="hidden" name="action" value="sponsor_batch_action"><input type="hidden" name="batch_code" value="<?= h($b['code']) ?>"><input type="hidden" name="batch_op" value="cancelled"><button class="ghost" onclick="return confirm('确认整批下线？')">整批下线</button></form>
      </td>
    </tr>
    <?php endforeach; ?>
  </table>
  <?php if ($batchFilter !== ''): ?><p style="margin:10px 0 0"><a href="?p=sponsors&range=<?= h($range) ?>">← 显示全部排期（当前仅看批次 <?= h($batchFilter) ?>）</a></p><?php endif; ?>
</div>
<?php endif; ?>

<div class="card"><h3>全部赞助排期与实时效果（<?= count($sponsors) ?> · <?= h($rangeLabels[$range]) ?>）</h3><table>
<tr><th>ID</th><th>品牌 / 工具</th><th>版位</th><th>排期</th><th>状态</th><th>曝光 / 独立</th><th>点击 / CTR</th><th>免登录只读报表</th><th>操作</th></tr>
<?php foreach ($sponsors as $r):
  $sid = (int) $r['id'];
  $stRow = $spStats[$sid] ?? ['imp' => 0, 'imp_u' => 0, 'clk' => 0, 'clk_u' => 0];
  $rowCtr = $stRow['imp'] > 0 ? round(($stRow['clk'] / $stRow['imp']) * 100, 2) : 0.0;
  $nm = (string) ($r['brand_name'] ?: $r['title_zh'] ?: $r['title_en'] ?: $r['tool_id']);
  $repUrl = $siteUrl . '/sponsor-report.php?token=' . urlencode((string) ($r['report_token'] ?? ''));
?><tr>
<td><?= $sid ?></td>
<td>
  <span class="pill <?= ($r['ad_type'] ?? 'tool') === 'brand' ? 'brand' : '' ?>"><?= ($r['ad_type'] ?? 'tool') === 'brand' ? '品牌' : '工具' ?></span>
  <?php if ((int) ($r['direct_link'] ?? 0) === 1): ?><span class="pill active">直链</span><?php endif; ?>
  <b><?= h($nm) ?></b>
  <?php if (($r['agency_name'] ?? '') !== ''): ?><br><span class="muted">代理：<?= h((string) $r['agency_name']) ?><?= ($r['batch_code'] ?? '') !== '' ? ' · ' . h((string) $r['batch_code']) : '' ?></span><?php endif; ?>
  <?php if ((int) ($r['amount_cny'] ?? 0) > 0): ?><br><span class="muted">¥<?= number_format((int) $r['amount_cny']) ?></span><?php endif; ?>
  <?php if (($r['note'] ?? '') !== ''): ?><br><span class="muted"><?= h((string) $r['note']) ?></span><?php endif; ?>
</td>
<td><?= h($slotLabels[(string) $r['slot']] ?? (string) $r['slot']) ?><?php if (($r['category'] ?? '') !== ''): ?><br><span class="muted"><?= h((string) $r['category']) ?></span><?php endif; ?></td>
<td style="white-space:nowrap"><?= h((string) $r['start_date']) ?><br>~ <?= h((string) $r['end_date']) ?></td>
<td><span class="pill <?= $r['status'] === 'active' ? 'active' : '' ?>"><?= h((string) $r['status']) ?></span></td>
<td style="font-family:ui-monospace,monospace"><?= number_format($stRow['imp']) ?><br><span class="muted">UV <?= number_format($stRow['imp_u']) ?></span></td>
<td style="font-family:ui-monospace,monospace"><b><?= number_format($stRow['clk']) ?></b><br><span class="muted"><?= number_format($rowCtr, 2) ?>%</span></td>
<td>
  <?php if (!empty($r['report_token'])): ?>
    <div class="row">
      <a class="btn-link btn-ghost" href="<?= h($repUrl) ?>" target="_blank" rel="noopener">报表 ↗</a>
      <button type="button" class="ghost" onclick="navigator.clipboard&&navigator.clipboard.writeText(this.dataset.u).then(()=>{this.textContent='已复制';setTimeout(()=>this.textContent='复制链接',1500)})" data-u="<?= h($repUrl) ?>">复制链接</button>
    </div>
  <?php endif; ?>
</td>
<td style="white-space:nowrap">
  <a class="btn-link btn-ghost" href="?p=sponsors&range=<?= h($range) ?>&edit=<?= $sid ?>">编辑</a>
  <form method="post" style="display:inline"><input type="hidden" name="csrf" value="<?= h($csrf) ?>"><input type="hidden" name="action" value="sponsor_rotate_token"><input type="hidden" name="id" value="<?= $sid ?>"><button class="ghost" onclick="return confirm('重置后旧报表链接将立即失效，确定继续？')">换密钥</button></form>
  <form method="post" style="display:inline"><input type="hidden" name="csrf" value="<?= h($csrf) ?>"><input type="hidden" name="action" value="sponsor_delete"><input type="hidden" name="id" value="<?= $sid ?>"><button class="ghost" onclick="return confirm('确认删除该排期？')">删除</button></form>
</td>
</tr><?php endforeach; ?>
<?php if (!$sponsors): ?><tr><td colspan="9" class="muted">还没有排期，直接在上方创建单条或批量投放即可立即生效。</td></tr><?php endif; ?></table></div>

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
<?php if (!$affiliates): ?><tr><td colspan="5" class="muted">还没配置联盟链接。点「概览统计」看点击数据，或直接在这里添加。</td></tr><?php endif; ?></table></div>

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
<div class="card">
<div class="row" style="justify-content:space-between;margin-bottom:10px">
  <h3 style="margin:0">收录提交队列（<?= count($subs) ?> / 全部 <?= count($subsAll) ?>）</h3>
  <div class="range-bar">
    <a class="<?= $subFilter === 'all' ? 'on' : '' ?>" href="?p=subs&sub_filter=all">全部投稿</a>
    <a class="<?= $subFilter === 'paid' ? 'on' : '' ?>" href="?p=subs&sub_filter=paid">仅付费优先队列 (Fast $29 / Spotlight $49)</a>
  </div>
</div>
<p class="muted">付费队列自动置顶并标注 48 小时 SLA；Spotlight ($49) 确认收款并审核通过后，可直接点右侧「排 7 天 Spotlight →」一键上首页展示 7 天并到期自动下线。</p><div class="subs-wrap"><table>
<tr><th>id</th><th>工具 / 作品链接</th><th>仓库</th><th>主分类</th><th>形态</th><th>价格</th><th>作者</th><th>档位</th><th>联系</th><th>SLA</th><th>状态</th><th>查询码</th><th>提交时间</th><th>IP 国家</th><th>操作</th></tr>
<?php foreach ($subs as $r):
  $slaOver = !empty($r['sla_deadline']) && $r['sla_deadline'] < date('Y-m-d H:i:s') && in_array($r['status'], ['pending', 'paid_pending'], true);
  $sc = (string) ($r['submitter_country'] ?? '');
  $tier = (string) ($r['tier'] ?? 'free');
?><tr>
<td><?= (int) $r['id'] ?></td><td class="tool"><?php if (($r['tool_name'] ?? '') !== ''): ?><?= h((string) $r['tool_name']) ?><?php if (($r['oneliner'] ?? '') !== ''): ?><br><span class="muted"><?= h((string) $r['oneliner']) ?></span><?php endif; ?><?php if (($r['work_url'] ?? '') !== ''): ?><br><a class="muted" href="<?= h((string) $r['work_url']) ?>" target="_blank" rel="noopener">作品链接</a><?php endif; ?><?php if (($r['screenshot_url'] ?? '') !== ''): ?><br><a class="muted" href="<?= h((string) $r['screenshot_url']) ?>" target="_blank" rel="noopener">截图</a><?php endif; ?><?php else: ?><span class="muted">老投稿（仅仓库）</span><?php endif; ?></td><td class="repo"><?= h($r['repo_url']) ?></td><td><?= h((string) ($r['primary_category'] ?? '')) ?></td><td><?= h((string) ($r['form'] ?? '')) ?></td><td><?= h((string) ($r['price_model'] ?? '')) ?></td><td><?= h((string) ($r['author_name'] ?? '')) ?></td>
<td class="nowrap"><?php if ($tier === 'featured'): ?><span class="pill warn">SPOTLIGHT $49</span><?php elseif ($tier === 'fast'): ?><span class="pill brand">FAST $29</span><?php else: ?>free<?php endif; ?></td>
<td class="nowrap"><?= h($r['contact_email']) ?></td><td<?= $slaOver ? ' class="nowrap" style="color:var(--red);font-weight:bold" title="SLA 已超时"' : ' class="muted nowrap"' ?>><?= h((string) $r['sla_deadline']) ?></td>
<td class="nowrap"><?= h($r['status']) ?></td><td class="muted nowrap"><?= h($r['query_code']) ?></td>
<td class="muted nowrap"><?= h((string) ($r['created_at'] ?? '')) ?></td>
<td class="nowrap"><?= $sc !== '' ? h($sc) : '<span class="muted">未记录</span>' ?></td>
<td class="action">
  <form method="post" style="display:inline"><input type="hidden" name="csrf" value="<?= h($csrf) ?>">
  <input type="hidden" name="action" value="submission_status"><input type="hidden" name="id" value="<?= (int) $r['id'] ?>">
  <select name="status"><?php foreach (['pending', 'paid_pending', 'approved', 'rejected'] as $opt): ?><option value="<?= $opt ?>"<?= $r['status'] === $opt ? ' selected' : '' ?>><?= $opt ?></option><?php endforeach; ?></select>
  <button class="ghost">更新</button></form>
  <?php if ($tier === 'featured'): ?><a class="btn-link btn-ghost" style="margin-left:6px" href="?p=sponsors&from_sub=<?= (int) $r['id'] ?>">排 7 天 Spotlight →</a><?php endif; ?>
</td></tr><?php endforeach; ?>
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
<p class="muted">订阅入口已上线（页脚订阅框 + 双重确认）；周报定时发送尚未接入。</p></div>
<?php endif; ?>
</main></div></body></html>
