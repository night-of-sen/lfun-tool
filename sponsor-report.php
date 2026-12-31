<?php
// GET /sponsor-report.php?token=<32位单项目密钥> | ?batch=<32位代理商批次密钥> | ?demo=1
// 支持参数：&from=YYYY-MM-DD&to=YYYY-MM-DD&lang=zh|en&export=csv
// 赞助商/代理商免登录只读数据看板：独立于普通收录与联盟 /go/ 统计，含机器人过滤与重复点击去重说明。
// 严格不泄露站长备注（note）、合同金额（amount_cny）或其他客户数据。
declare(strict_types=1);
require_once __DIR__ . '/api/lib/db.php';
require_once __DIR__ . '/api/lib/util.php';

header('X-Robots-Tag: noindex, nofollow');
header('Cache-Control: no-store, no-cache, must-revalidate');

$token = preg_replace('/[^a-f0-9]/i', '', (string) ($_GET['token'] ?? ''));
$batch = preg_replace('/[^a-f0-9]/i', '', (string) ($_GET['batch'] ?? ''));
$isDemo = ((string) ($_GET['demo'] ?? '') === '1');
$lang = ((string) ($_GET['lang'] ?? 'en') === 'zh') ? 'zh' : 'en';
if (isset($_GET['lang'])) {
  $lang = ((string) $_GET['lang'] === 'zh') ? 'zh' : 'en';
} elseif (!$isDemo) {
  $lang = 'zh';
}
$isZh = $lang === 'zh';

$campaigns = [];
$mode = ''; // single | batch | demo
$batchLabel = '';

if ($isDemo) {
  $mode = 'demo';
  $campaigns = [[
    'id' => 0,
    'ad_type' => 'tool',
    'tool_id' => 'sample-cli-tool',
    'slot' => 'category',
    'category' => 'dev-tools',
    'brand_name' => 'Sample CLI Project [Redacted Format Preview]',
    'title_zh' => '示例开源 CLI 工具 [脱敏报表格式预览]',
    'title_en' => 'Sample CLI Project [Redacted Format Preview]',
    'target_url' => 'https://github.com/example/sample-cli',
    'direct_link' => 1,
    'agency_name' => 'Partner Agency (Sample)',
    'batch_code' => '',
    'start_date' => date('Y-m-d', time() - 13 * 86400),
    'end_date' => date('Y-m-d', time() + 16 * 86400),
    'status' => 'active',
    'report_token' => '',
  ]];
} elseif (strlen($token) === 32) {
  try {
    ensure_sponsor_tables();
    $st = db()->prepare(
      'SELECT id, ad_type, tool_id, slot, category, brand_name, title_zh, title_en, target_url, direct_link, agency_name, batch_code, start_date, end_date, status, report_token ' .
      'FROM sponsorships WHERE report_token = ? LIMIT 1'
    );
    $st->execute([$token]);
    $row = $st->fetch();
    if ($row && hash_equals((string) $row['report_token'], $token)) {
      $campaigns = [$row];
      $mode = 'single';
    }
  } catch (Throwable $e) {}
} elseif (strlen($batch) === 32) {
  try {
    ensure_sponsor_tables();
    $st = db()->prepare(
      'SELECT id, ad_type, tool_id, slot, category, brand_name, title_zh, title_en, target_url, direct_link, agency_name, batch_code, batch_token, start_date, end_date, status, report_token ' .
      'FROM sponsorships WHERE batch_token = ? ORDER BY id ASC'
    );
    $st->execute([$batch]);
    $rows = $st->fetchAll();
    if ($rows && hash_equals((string) ($rows[0]['batch_token'] ?? ''), $batch)) {
      $campaigns = $rows;
      $mode = 'batch';
      $batchLabel = (string) ($rows[0]['agency_name'] ?: $rows[0]['batch_code'] ?: 'Agency Batch');
    }
  } catch (Throwable $e) {}
}

if (!$campaigns) {
  http_response_code(404);
  header('Content-Type: text/html; charset=utf-8');
  echo '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Report Not Found</title></head>';
  echo '<body style="font-family:system-ui,-apple-system,sans-serif;background:#f8fafc;color:#0f172a;display:grid;place-items:center;min-height:100vh;margin:0">';
  echo '<div style="max-width:420px;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:28px;text-align:center;box-shadow:0 12px 30px -12px rgba(15,23,42,.12)">';
  echo '<h1 style="margin:0 0 10px;font-size:20px">报表链接无效或已失效</h1>';
  echo '<p style="margin:0;color:#64748b;font-size:14px">Invalid or expired sponsor report link. Please contact lfun.cloud for an updated token.</p>';
  echo '</div></body></html>';
  exit;
}

$today = date('Y-m-d');
$minStart = min(array_map(fn($c) => (string) ($c['start_date'] ?: $today), $campaigns));
$maxEnd = max(array_map(fn($c) => (string) ($c['end_date'] ?: $today), $campaigns));
$defaultFrom = $minStart;
$defaultTo = ($maxEnd !== '' && $maxEnd < $today) ? $maxEnd : $today;
if ($defaultFrom > $defaultTo) { $defaultFrom = $defaultTo; }

$from = preg_replace('/[^0-9\-]/', '', (string) ($_GET['from'] ?? ''));
$to = preg_replace('/[^0-9\-]/', '', (string) ($_GET['to'] ?? ''));
if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $from)) { $from = $defaultFrom; }
if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $to)) { $to = $defaultTo; }
if ($from > $to) { $tmp = $from; $from = $to; $to = $tmp; }

$fromTs = $from . ' 00:00:00';
$toTs = $to . ' 23:59:59';

$imp = 0; $impUniq = 0; $clk = 0; $clkUniq = 0;
$byDay = [];
$byLang = [];
$topPages = [];
$byCampaign = [];

if ($mode === 'demo') {
  // 脱敏示例数据（仅展示报表字段格式与口径，不含任何真实客户或线上流量数据）
  $sampleRows = [
    [-6, 142, 118, 9, 8], [-5, 168, 139, 11, 10], [-4, 154, 127, 8, 8],
    [-3, 189, 156, 14, 12], [-2, 176, 144, 12, 11], [-1, 205, 168, 15, 13], [0, 124, 103, 9, 8],
  ];
  foreach ($sampleRows as [$off, $di, $diu, $dc, $dcu]) {
    $d = date('Y-m-d', time() + $off * 86400);
    $byDay[$d] = ['day' => $d, 'imp' => $di, 'imp_u' => $diu, 'clk' => $dc, 'clk_u' => $dcu];
    $imp += $di; $impUniq += $diu; $clk += $dc; $clkUniq += $dcu;
  }
  $byLang = ['en' => ['imp' => 742, 'clk' => 51], 'zh' => ['imp' => 416, 'clk' => 27]];
  $topPages = [
    ['page_path' => '/category/dev-tools/', 'imps' => 742, 'clks' => 51],
    ['page_path' => '/zh/category/dev-tools/', 'imps' => 416, 'clks' => 27],
  ];
} else {
  $pdo = db();
  $spIds = array_map(fn($c) => (int) $c['id'], $campaigns);
  $ph = implode(',', array_fill(0, count($spIds), '?'));
  $baseArgs = array_merge($spIds, [$fromTs, $toTs]);

  $sumSt = $pdo->prepare(
    "SELECT event_type, COUNT(*) AS cnt, COUNT(DISTINCT visitor_hash) AS uniq " .
    "FROM sponsor_events WHERE sponsor_id IN ($ph) AND created_at BETWEEN ? AND ? GROUP BY event_type"
  );
  $sumSt->execute($baseArgs);
  foreach ($sumSt->fetchAll() as $r) {
    if ($r['event_type'] === 'imp') { $imp = (int) $r['cnt']; $impUniq = (int) $r['uniq']; }
    if ($r['event_type'] === 'click') { $clk = (int) $r['cnt']; $clkUniq = (int) $r['uniq']; }
  }

  $daySt = $pdo->prepare(
    "SELECT SUBSTR(created_at, 1, 10) AS day, event_type, COUNT(*) AS cnt, COUNT(DISTINCT visitor_hash) AS uniq " .
    "FROM sponsor_events WHERE sponsor_id IN ($ph) AND created_at BETWEEN ? AND ? GROUP BY day, event_type ORDER BY day ASC"
  );
  $daySt->execute($baseArgs);
  foreach ($daySt->fetchAll() as $r) {
    $d = (string) $r['day'];
    if (!isset($byDay[$d])) { $byDay[$d] = ['day' => $d, 'imp' => 0, 'imp_u' => 0, 'clk' => 0, 'clk_u' => 0]; }
    if ($r['event_type'] === 'imp') { $byDay[$d]['imp'] = (int) $r['cnt']; $byDay[$d]['imp_u'] = (int) $r['uniq']; }
    if ($r['event_type'] === 'click') { $byDay[$d]['clk'] = (int) $r['cnt']; $byDay[$d]['clk_u'] = (int) $r['uniq']; }
  }

  $langSt = $pdo->prepare(
    "SELECT lang, event_type, COUNT(*) AS cnt FROM sponsor_events WHERE sponsor_id IN ($ph) AND created_at BETWEEN ? AND ? GROUP BY lang, event_type"
  );
  $langSt->execute($baseArgs);
  foreach ($langSt->fetchAll() as $r) {
    $lk = ((string) $r['lang'] === 'zh') ? 'zh' : 'en';
    if (!isset($byLang[$lk])) { $byLang[$lk] = ['imp' => 0, 'clk' => 0]; }
    if ($r['event_type'] === 'imp') { $byLang[$lk]['imp'] += (int) $r['cnt']; }
    if ($r['event_type'] === 'click') { $byLang[$lk]['clk'] += (int) $r['cnt']; }
  }

  $pageSt = $pdo->prepare(
    "SELECT page_path, SUM(CASE WHEN event_type='imp' THEN 1 ELSE 0 END) AS imps, " .
    "SUM(CASE WHEN event_type='click' THEN 1 ELSE 0 END) AS clks " .
    "FROM sponsor_events WHERE sponsor_id IN ($ph) AND created_at BETWEEN ? AND ? AND page_path <> '' " .
    'GROUP BY page_path ORDER BY clks DESC, imps DESC LIMIT 15'
  );
  $pageSt->execute($baseArgs);
  $topPages = $pageSt->fetchAll();

  if ($mode === 'batch') {
    $campSt = $pdo->prepare(
      "SELECT sponsor_id, event_type, COUNT(*) AS cnt, COUNT(DISTINCT visitor_hash) AS uniq " .
      "FROM sponsor_events WHERE sponsor_id IN ($ph) AND created_at BETWEEN ? AND ? GROUP BY sponsor_id, event_type"
    );
    $campSt->execute($baseArgs);
    foreach ($campSt->fetchAll() as $r) {
      $sid = (int) $r['sponsor_id'];
      if (!isset($byCampaign[$sid])) { $byCampaign[$sid] = ['imp' => 0, 'imp_u' => 0, 'clk' => 0, 'clk_u' => 0]; }
      if ($r['event_type'] === 'imp') { $byCampaign[$sid]['imp'] = (int) $r['cnt']; $byCampaign[$sid]['imp_u'] = (int) $r['uniq']; }
      if ($r['event_type'] === 'click') { $byCampaign[$sid]['clk'] = (int) $r['cnt']; $byCampaign[$sid]['clk_u'] = (int) $r['uniq']; }
    }
  }
}

$ctr = $imp > 0 ? round(($clk / $imp) * 100, 2) : 0.0;

// CSV 导出
if ((string) ($_GET['export'] ?? '') === 'csv') {
  $tag = $mode === 'batch' ? ('batch-' . substr($batch, 0, 8)) : ($mode === 'demo' ? 'sample' : ('campaign-' . (int) $campaigns[0]['id']));
  $fname = 'lfun-sponsor-' . $tag . '-' . $from . '_to_' . $to . '.csv';
  header('Content-Type: text/csv; charset=utf-8');
  header('Content-Disposition: attachment; filename="' . $fname . '"');
  echo "\xEF\xBB\xBF";
  echo "Date,Viewable_Impressions,Unique_Impressions,Valid_Clicks,Unique_Clicks,CTR_Percent\n";
  foreach ($byDay as $d) {
    $dCtr = $d['imp'] > 0 ? number_format(($d['clk'] / $d['imp']) * 100, 2, '.', '') : '0.00';
    echo $d['day'] . ',' . $d['imp'] . ',' . $d['imp_u'] . ',' . $d['clk'] . ',' . $d['clk_u'] . ',' . $dCtr . "\n";
  }
  exit;
}

$slotNames = [
  'home_banner' => $isZh ? '首页顶部横幅' : 'Homepage Top Banner',
  'homepage' => $isZh ? '首页 Featured 推荐区' : 'Homepage Featured Slot',
  'category' => $isZh ? '分类页顶部 Featured' : 'Category Featured Slot',
  'tool_sidebar' => $isZh ? '工具详情页侧边栏' : 'Tool Detail Sidebar',
];
$statusNames = [
  'active' => $isZh ? '投放中' : 'Active',
  'scheduled' => $isZh ? '已排期' : 'Scheduled',
  'expired' => $isZh ? '已结束' : 'Completed',
  'cancelled' => $isZh ? '已取消' : 'Cancelled',
];
$first = $campaigns[0];
$displayName = $mode === 'batch'
  ? ($batchLabel . ' (' . count($campaigns) . ($isZh ? ' 个投放项目汇总)' : ' Campaigns Summary)'))
  : (string) ($first['brand_name'] ?: ($isZh ? $first['title_zh'] : $first['title_en']) ?: $first['title_zh'] ?: $first['title_en'] ?: $first['tool_id'] ?: ('Campaign #' . (int) $first['id']));
$slotLabel = $slotNames[(string) $first['slot']] ?? (string) $first['slot'];
if ((string) $first['slot'] === 'category' && (string) $first['category'] !== '') {
  $slotLabel .= ' (' . (string) $first['category'] . ')';
}
$statusLabel = $statusNames[(string) $first['status']] ?? (string) $first['status'];
$maxImp = 1;
foreach ($byDay as $d) { if ($d['imp'] > $maxImp) { $maxImp = $d['imp']; } }

$authParam = $mode === 'batch' ? ('batch=' . urlencode($batch)) : ($mode === 'demo' ? 'demo=1' : ('token=' . urlencode($token)));
$qBase = $authParam . '&lang=' . $lang;
$switchLang = $isZh ? 'en' : 'zh';
header('Content-Type: text/html; charset=utf-8');
?><!doctype html>
<html lang="<?= $isZh ? 'zh-CN' : 'en' ?>">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow">
<title><?= h($displayName) ?> · <?= $isZh ? '赞助效果报表' : 'Sponsor Report' ?> · lfun.cloud</title>
<style>
:root{--bg:#f8fafc;--card:rgba(255,255,255,.94);--ink:#0f172a;--sub:#475569;--muted:#64748b;--line:#e2e8f0;--accent:#2563eb;--accent2:#06b6d4;--ok:#059669}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;color:var(--ink);font:14px/1.6 system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;background:radial-gradient(circle at 12% 10%,rgba(59,130,246,.12),transparent 42%),radial-gradient(circle at 88% 18%,rgba(6,182,212,.12),transparent 42%),var(--bg)}
.wrap{max-width:1060px;margin:0 auto;padding:28px 20px 60px}
.demo-bar{background:#fef3c7;border:1px solid #f59e0b;color:#92400e;padding:10px 14px;border-radius:12px;margin-bottom:18px;font-size:13px;font-weight:600}
.top{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap;margin-bottom:22px}
.brand{font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--accent);margin-bottom:6px}
h1{margin:0 0 8px;font-size:clamp(22px,3vw,30px);line-height:1.2}
.meta{display:flex;gap:10px;flex-wrap:wrap;color:var(--sub);font-size:13px;align-items:center}
.pill{display:inline-flex;align-items:center;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:600;background:#e0f2fe;color:#0369a1}
.pill.active{background:#dcfce7;color:#15803d}
.pill.expired{background:#f1f5f9;color:#475569}
.top-actions{display:flex;gap:8px;flex-wrap:wrap}
.btn{display:inline-flex;align-items:center;gap:6px;padding:8px 14px;border-radius:10px;border:1px solid var(--line);background:#fff;color:var(--ink);font-size:13px;font-weight:600;text-decoration:none;cursor:pointer}
.btn:hover{border-color:#cbd5e1;background:#f8fafc}
.btn-primary{background:linear-gradient(135deg,var(--accent),var(--accent2));color:#fff;border:0}
.btn-primary:hover{opacity:.94}
.filter{display:flex;gap:10px;flex-wrap:wrap;align-items:center;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 16px;margin-bottom:20px}
.filter input[type=date]{padding:6px 10px;border:1px solid var(--line);border-radius:8px;font:inherit;color:var(--ink)}
.kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px;margin-bottom:20px}
.kpi{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:18px 20px;box-shadow:0 10px 26px -16px rgba(15,23,42,.12)}
.kpi span{display:block;font-size:12.5px;color:var(--muted);margin-bottom:6px}
.kpi strong{display:block;font-size:30px;line-height:1.15;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--ink)}
.kpi small{display:block;margin-top:6px;font-size:12px;color:var(--sub)}
.card{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:20px 22px;margin-bottom:20px;box-shadow:0 10px 26px -16px rgba(15,23,42,.1);overflow-x:auto}
.card h2{margin:0 0 14px;font-size:16px}
.bars{display:flex;align-items:flex-end;gap:6px;height:150px;padding-top:16px;border-bottom:1px solid var(--line);overflow-x:auto}
.bar-col{flex:1;min-width:26px;display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;justify-content:flex-end}
.bar-pair{display:flex;align-items:flex-end;gap:2px;width:100%;justify-content:center;height:115px}
.b-imp{width:10px;background:linear-gradient(180deg,#60a5fa,#2563eb);border-radius:4px 4px 0 0;min-height:2px}
.b-clk{width:10px;background:linear-gradient(180deg,#34d399,#059669);border-radius:4px 4px 0 0;min-height:2px}
.bar-lbl{font-size:10.5px;color:var(--muted);font-family:ui-monospace,monospace}
.legend{display:flex;gap:14px;font-size:12px;color:var(--sub);margin-bottom:8px}
.legend i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}
table{width:100%;border-collapse:collapse;font-size:13.5px}
th,td{text-align:left;padding:9px 10px;border-bottom:1px solid var(--line)}
th{font-size:12px;color:var(--muted);font-weight:600;background:#f8fafc}
.num{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;text-align:right}
.grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px}
.method{margin:0;padding-left:18px;color:var(--sub);font-size:13px;line-height:1.7}
.method li{margin-bottom:6px}
.note{font-size:12.5px;color:var(--muted);margin-top:8px}
</style>
</head>
<body>
<div class="wrap">
  <?php if ($mode === 'demo'): ?>
    <div class="demo-bar"><?= $isZh
      ? '示例报表预览（脱敏样本）：以下数字仅为报表字段与口径演示，不代表任何真实客户数据。'
      : 'Redacted Format Preview (Sample Data): Numbers below illustrate the exact reporting format & methodology and do not represent live client traffic.' ?></div>
  <?php endif; ?>

  <div class="top">
    <div>
      <div class="brand">lfun.cloud · <?= $isZh ? 'Featured / 赞助卡独立投放报表' : 'Paid Featured Card Performance Report' ?></div>
      <h1><?= h($displayName) ?></h1>
      <div class="meta">
        <span class="pill <?= h((string) $first['status']) ?>"><?= h($statusLabel) ?></span>
        <?php if ($mode !== 'batch'): ?>
          <span><?= $isZh ? '版位：' : 'Slot: ' ?><b><?= h($slotLabel) ?></b></span>
          <?php if ((int) ($first['direct_link'] ?? 0) === 1): ?>
            <span class="pill"><?= $isZh ? '直链外部仓库/官网' : 'Direct Outbound Link' ?></span>
          <?php endif; ?>
        <?php endif; ?>
        <span><?= $isZh ? '语言覆盖：中英文双站' : 'Coverage: EN (/) + ZH (/zh/)' ?></span>
        <span><?= $isZh ? '排期：' : 'Schedule: ' ?><?= h($minStart) ?> ~ <?= h($maxEnd) ?></span>
      </div>
    </div>
    <div class="top-actions">
      <a class="btn" href="?<?= $authParam ?>&from=<?= urlencode($from) ?>&to=<?= urlencode($to) ?>&lang=<?= $switchLang ?>"><?= $isZh ? 'English' : '中文' ?></a>
      <a class="btn btn-primary" href="?<?= $qBase ?>&from=<?= urlencode($from) ?>&to=<?= urlencode($to) ?>&export=csv"><?= $isZh ? '导出 CSV 报表' : 'Export CSV' ?></a>
    </div>
  </div>

  <?php if ($mode !== 'demo'): ?>
  <form class="filter" method="get">
    <?php if ($mode === 'batch'): ?><input type="hidden" name="batch" value="<?= h($batch) ?>"><?php else: ?><input type="hidden" name="token" value="<?= h($token) ?>"><?php endif; ?>
    <input type="hidden" name="lang" value="<?= h($lang) ?>">
    <label><?= $isZh ? '开始日期' : 'From' ?> <input type="date" name="from" value="<?= h($from) ?>"></label>
    <label><?= $isZh ? '结束日期' : 'To' ?> <input type="date" name="to" value="<?= h($to) ?>"></label>
    <button class="btn btn-primary" type="submit"><?= $isZh ? '查询' : 'Apply' ?></button>
    <a class="btn" href="?<?= $qBase ?>&from=<?= date('Y-m-d', time() - 6 * 86400) ?>&to=<?= $today ?>"><?= $isZh ? '近 7 天' : 'Last 7d' ?></a>
    <a class="btn" href="?<?= $qBase ?>&from=<?= date('Y-m-d', time() - 29 * 86400) ?>&to=<?= $today ?>"><?= $isZh ? '近 30 天' : 'Last 30d' ?></a>
    <a class="btn" href="?<?= $qBase ?>&from=<?= urlencode($defaultFrom) ?>&to=<?= urlencode($defaultTo) ?>"><?= $isZh ? '全排期' : 'Full Run' ?></a>
  </form>
  <?php endif; ?>

  <div class="kpis">
    <div class="kpi">
      <span><?= $isZh ? '可见曝光量 (Viewable Imp.)' : 'Viewable Impressions' ?></span>
      <strong><?= number_format($imp) ?></strong>
      <small><?= $isZh ? '独立访客曝光：' : 'Unique visitors: ' ?><?= number_format($impUniq) ?></small>
    </div>
    <div class="kpi">
      <span><?= $isZh ? '有效点击量 (Valid Clicks)' : 'Valid Outbound Clicks' ?></span>
      <strong><?= number_format($clk) ?></strong>
      <small><?= $isZh ? '独立访客点击：' : 'Unique clicks: ' ?><?= number_format($clkUniq) ?></small>
    </div>
    <div class="kpi">
      <span><?= $isZh ? '点击率 (CTR)' : 'Click-Through Rate (CTR)' ?></span>
      <strong><?= number_format($ctr, 2) ?>%</strong>
      <small><?= $isZh ? '仅统计付费赞助卡，不含普通收录' : 'Paid card alone, separate from organic/affiliate' ?></small>
    </div>
    <div class="kpi">
      <span><?= $isZh ? '统计区间' : 'Date Range' ?></span>
      <strong style="font-size:18px;padding-top:8px"><?= h($from) ?></strong>
      <small>~ <?= h($to) ?> (<?= count($byDay) ?> <?= $isZh ? '天有数据' : 'active days' ?>)</small>
    </div>
  </div>

  <?php if ($mode === 'batch'): ?>
  <div class="card">
    <h2><?= $isZh ? '批次内各项目表现拆解' : 'Breakdown by Campaign in Batch' ?></h2>
    <table>
      <thead><tr>
        <th><?= $isZh ? '项目' : 'Project' ?></th>
        <th><?= $isZh ? '版位' : 'Slot' ?></th>
        <th><?= $isZh ? '排期' : 'Schedule' ?></th>
        <th class="num"><?= $isZh ? '曝光' : 'Imp.' ?></th>
        <th class="num"><?= $isZh ? '有效点击' : 'Clicks' ?></th>
        <th class="num"><?= $isZh ? '独立点击' : 'Unique' ?></th>
        <th class="num">CTR</th>
        <th><?= $isZh ? '单项目报表' : 'Item Report' ?></th>
      </tr></thead>
      <tbody>
      <?php foreach ($campaigns as $c):
        $cid = (int) $c['id'];
        $cs = $byCampaign[$cid] ?? ['imp' => 0, 'imp_u' => 0, 'clk' => 0, 'clk_u' => 0];
        $cCtr = $cs['imp'] > 0 ? round(($cs['clk'] / $cs['imp']) * 100, 2) : 0.0;
        $cName = (string) ($c['brand_name'] ?: ($isZh ? $c['title_zh'] : $c['title_en']) ?: $c['title_zh'] ?: $c['title_en'] ?: $c['tool_id']);
        $cSlot = ($slotNames[(string) $c['slot']] ?? (string) $c['slot']) . (($c['category'] ?? '') !== '' ? ' (' . $c['category'] . ')' : '');
      ?>
        <tr>
          <td><b><?= h($cName) ?></b></td>
          <td><?= h($cSlot) ?></td>
          <td><?= h((string) $c['start_date']) ?> ~ <?= h((string) $c['end_date']) ?></td>
          <td class="num"><?= number_format($cs['imp']) ?></td>
          <td class="num"><?= number_format($cs['clk']) ?></td>
          <td class="num"><?= number_format($cs['clk_u']) ?></td>
          <td class="num"><?= number_format($cCtr, 2) ?>%</td>
          <td><a class="btn" style="padding:4px 10px;font-size:12px" href="?token=<?= urlencode((string) $c['report_token']) ?>&from=<?= urlencode($from) ?>&to=<?= urlencode($to) ?>&lang=<?= $lang ?>"><?= $isZh ? '查看' : 'View' ?></a></td>
        </tr>
      <?php endforeach; ?>
      </tbody>
    </table>
  </div>
  <?php endif; ?>

  <div class="card">
    <h2><?= $isZh ? '每日曝光与点击趋势' : 'Daily Impressions & Outbound Clicks' ?></h2>
    <?php if ($byDay): ?>
      <div class="legend">
        <span><i style="background:#2563eb"></i><?= $isZh ? '可见曝光' : 'Viewable Impressions' ?></span>
        <span><i style="background:#059669"></i><?= $isZh ? '有效点击' : 'Valid Clicks' ?></span>
      </div>
      <div class="bars">
        <?php foreach ($byDay as $d):
          $hImp = max(2, (int) round(($d['imp'] / $maxImp) * 108));
          $hClk = $d['clk'] > 0 ? max(4, (int) round(($d['clk'] / $maxImp) * 108)) : 0;
        ?>
        <div class="bar-col" title="<?= h($d['day']) ?> · Imp: <?= $d['imp'] ?>, Clicks: <?= $d['clk'] ?> (Unique: <?= $d['clk_u'] ?>)">
          <div class="bar-pair">
            <div class="b-imp" style="height:<?= $hImp ?>px"></div>
            <?php if ($hClk > 0): ?><div class="b-clk" style="height:<?= $hClk ?>px"></div><?php endif; ?>
          </div>
          <span class="bar-lbl"><?= h(substr($d['day'], 5)) ?></span>
        </div>
        <?php endforeach; ?>
      </div>
    <?php else: ?>
      <p class="note"><?= $isZh ? '当前所选区间暂无曝光或点击数据。' : 'No impression or click data in the selected date range yet.' ?></p>
    <?php endif; ?>
  </div>

  <div class="card">
    <h2><?= $isZh ? '每日明细' : 'Daily Breakdown' ?></h2>
    <table>
      <thead><tr>
        <th><?= $isZh ? '日期' : 'Date' ?></th>
        <th class="num"><?= $isZh ? '可见曝光' : 'Impressions' ?></th>
        <th class="num"><?= $isZh ? '独立曝光' : 'Unique Imp.' ?></th>
        <th class="num"><?= $isZh ? '有效点击' : 'Valid Clicks' ?></th>
        <th class="num"><?= $isZh ? '独立点击' : 'Unique Clicks' ?></th>
        <th class="num">CTR</th>
      </tr></thead>
      <tbody>
      <?php foreach (array_reverse($byDay) as $d):
        $dCtr = $d['imp'] > 0 ? round(($d['clk'] / $d['imp']) * 100, 2) : 0.0;
      ?>
        <tr>
          <td><?= h($d['day']) ?></td>
          <td class="num"><?= number_format($d['imp']) ?></td>
          <td class="num"><?= number_format($d['imp_u']) ?></td>
          <td class="num"><?= number_format($d['clk']) ?></td>
          <td class="num"><?= number_format($d['clk_u']) ?></td>
          <td class="num"><?= number_format($dCtr, 2) ?>%</td>
        </tr>
      <?php endforeach; ?>
      <?php if (!$byDay): ?><tr><td colspan="6" class="note"><?= $isZh ? '暂无记录' : 'No records yet' ?></td></tr><?php endif; ?>
      </tbody>
    </table>
  </div>

  <div class="grid2">
    <div class="card">
      <h2><?= $isZh ? '中英文站分布' : 'Breakdown by Site Language' ?></h2>
      <table>
        <thead><tr><th><?= $isZh ? '站点版本' : 'Edition' ?></th><th class="num"><?= $isZh ? '曝光' : 'Imp.' ?></th><th class="num"><?= $isZh ? '点击' : 'Clicks' ?></th><th class="num">CTR</th></tr></thead>
        <tbody>
        <?php foreach (['en' => ($isZh ? '英文站 (/)' : 'English (/)'), 'zh' => ($isZh ? '中文站 (/zh/)' : 'Chinese (/zh/)')] as $lk => $lbl):
          $li = $byLang[$lk]['imp'] ?? 0; $lc = $byLang[$lk]['clk'] ?? 0;
          $lctr = $li > 0 ? round(($lc / $li) * 100, 2) : 0.0;
        ?>
          <tr><td><?= h($lbl) ?></td><td class="num"><?= number_format($li) ?></td><td class="num"><?= number_format($lc) ?></td><td class="num"><?= number_format($lctr, 2) ?>%</td></tr>
        <?php endforeach; ?>
        </tbody>
      </table>
    </div>
    <div class="card">
      <h2><?= $isZh ? 'Top 展示与点击页面' : 'Top Performing Pages' ?></h2>
      <table>
        <thead><tr><th><?= $isZh ? '页面路径' : 'Page Path' ?></th><th class="num"><?= $isZh ? '曝光' : 'Imp.' ?></th><th class="num"><?= $isZh ? '点击' : 'Clicks' ?></th></tr></thead>
        <tbody>
        <?php foreach ($topPages as $pg): ?>
          <tr><td><code><?= h((string) $pg['page_path']) ?></code></td><td class="num"><?= number_format((int) $pg['imps']) ?></td><td class="num"><?= number_format((int) $pg['clks']) ?></td></tr>
        <?php endforeach; ?>
        <?php if (!$topPages): ?><tr><td colspan="3" class="note"><?= $isZh ? '暂无页面分布数据' : 'No page data yet' ?></td></tr><?php endif; ?>
        </tbody>
      </table>
    </div>
  </div>

  <div class="card">
    <h2><?= $isZh ? '统计口径、去重与反作弊说明' : 'Tracking Methodology, Repeat-Click Rules & Bot Filtering' ?></h2>
    <ul class="method">
      <?php if ($isZh): ?>
        <li><b>独立隔离统计</b>：本报表数据仅来自付费赞助/Featured 卡片的独立追踪表（<code>sponsor_events</code>），与站内普通收录卡片和 <code>/go/</code> 联盟链接完全分离，不会混算。</li>
        <li><b>可见曝光口径</b>：仅当赞助卡片进入访客浏览器视口面积 ≥ 30% 时上报；同一匿名访客哈希对同一广告同一版位在 <b>5 分钟内</b>自动去重。</li>
        <li><b>重复点击规则</b>：同一访客在 <b>60 秒内</b>的连点/误触直接去重不入库；超过 60 秒的二次点击计入「有效点击（Valid Clicks）」，同时按天对访客哈希去重并列汇报「独立点击（Unique Clicks）」。</li>
        <li><b>机器人过滤</b>：服务端实时过滤空/异常短 User-Agent 及常见搜索引擎爬虫、AI 抓取器、监控探针与自动化脚本（Bot 点击仍正常跳转，但绝不计入报表）。</li>
      <?php else: ?>
        <li><b>Strictly Isolated Attribution</b>: Impressions and clicks are logged in a dedicated <code>sponsor_events</code> table tied to this paid campaign ID only—100% separate from standard directory listings and <code>/go/</code> affiliate links.</li>
        <li><b>Viewable Impressions</b>: Recorded via <code>IntersectionObserver</code> only when ≥30% of the labelled card enters the viewport, deduplicated per anonymized visitor hash per slot within a <b>5-minute window</b>.</li>
        <li><b>Repeat-Click Handling</b>: Accidental double-clicks from the same visitor hash within <b>60 seconds</b> are suppressed. Repeat clicks after 60 seconds count toward <i>Valid Clicks</i>, while <i>Unique Clicks</i> deduplicate by visitor hash per day—both metrics are reported side by side.</li>
        <li><b>Bot Filtering</b>: Requests with missing/short User-Agents or known crawler, scraper, headless-browser, preview, and uptime-monitor signatures are excluded from both impression and click counts (redirects still succeed cleanly).</li>
      <?php endif; ?>
    </ul>
  </div>
</div>
</body>
</html>
