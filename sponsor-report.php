<?php
// GET /sponsor-report.php?token=<32位密钥>[&from=YYYY-MM-DD&to=YYYY-MM-DD][&lang=zh|en][&export=csv]
// 赞助商免登录只读数据看板：展示该赞助活动的实时曝光、去重曝光、点击、CTR、每日趋势、语言/版位分布与 CSV 导出。
// 严格不泄露站长备注（note）、合同金额（amount_cny）或其他赞助商数据。
declare(strict_types=1);
require_once __DIR__ . '/api/lib/db.php';
require_once __DIR__ . '/api/lib/util.php';

header('X-Robots-Tag: noindex, nofollow');
header('Cache-Control: no-store, no-cache, must-revalidate');

$token = preg_replace('/[^a-f0-9]/i', '', (string) ($_GET['token'] ?? ''));
$lang = ((string) ($_GET['lang'] ?? 'zh') === 'en') ? 'en' : 'zh';
$isZh = $lang === 'zh';

$sp = null;
if (strlen($token) === 32) {
  try {
    ensure_sponsor_tables();
    $st = db()->prepare('SELECT id, ad_type, tool_id, slot, category, brand_name, title_zh, title_en, target_url, start_date, end_date, status, report_token FROM sponsorships WHERE report_token = ? LIMIT 1');
    $st->execute([$token]);
    $row = $st->fetch();
    if ($row && hash_equals((string) $row['report_token'], $token)) {
      $sp = $row;
    }
  } catch (Throwable $e) {
    $sp = null;
  }
}

if (!$sp) {
  http_response_code(404);
  header('Content-Type: text/html; charset=utf-8');
  echo '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Report Not Found</title></head>';
  echo '<body style="font-family:system-ui,-apple-system,sans-serif;background:#f8fafc;color:#0f172a;display:grid;place-items:center;min-height:100vh;margin:0">';
  echo '<div style="max-width:420px;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:28px;text-align:center;box-shadow:0 12px 30px -12px rgba(15,23,42,.12)">';
  echo '<h1 style="margin:0 0 10px;font-size:20px">报表链接无效或已失效</h1>';
  echo '<p style="margin:0;color:#64748b;font-size:14px">Invalid or expired sponsor report token. Please contact lfun.cloud for an updated link.</p>';
  echo '</div></body></html>';
  exit;
}

$spId = (int) $sp['id'];
$today = date('Y-m-d');
$defaultFrom = (string) ($sp['start_date'] ?: date('Y-m-d', time() - 29 * 86400));
$defaultTo = ((string) $sp['end_date'] !== '' && (string) $sp['end_date'] < $today) ? (string) $sp['end_date'] : $today;
if ($defaultFrom > $defaultTo) { $defaultFrom = $defaultTo; }

$from = preg_replace('/[^0-9\-]/', '', (string) ($_GET['from'] ?? ''));
$to = preg_replace('/[^0-9\-]/', '', (string) ($_GET['to'] ?? ''));
if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $from)) { $from = $defaultFrom; }
if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $to)) { $to = $defaultTo; }
if ($from > $to) { $tmp = $from; $from = $to; $to = $tmp; }

$fromTs = $from . ' 00:00:00';
$toTs = $to . ' 23:59:59';

$pdo = db();
$sumSt = $pdo->prepare(
  'SELECT event_type, COUNT(*) AS cnt, COUNT(DISTINCT visitor_hash) AS uniq ' .
  'FROM sponsor_events WHERE sponsor_id = ? AND created_at BETWEEN ? AND ? GROUP BY event_type'
);
$sumSt->execute([$spId, $fromTs, $toTs]);
$imp = 0; $impUniq = 0; $clk = 0; $clkUniq = 0;
foreach ($sumSt->fetchAll() as $r) {
  if ($r['event_type'] === 'imp') { $imp = (int) $r['cnt']; $impUniq = (int) $r['uniq']; }
  if ($r['event_type'] === 'click') { $clk = (int) $r['cnt']; $clkUniq = (int) $r['uniq']; }
}
$ctr = $imp > 0 ? round(($clk / $imp) * 100, 2) : 0.0;

$daySt = $pdo->prepare(
  'SELECT SUBSTR(created_at, 1, 10) AS day, event_type, COUNT(*) AS cnt, COUNT(DISTINCT visitor_hash) AS uniq ' .
  'FROM sponsor_events WHERE sponsor_id = ? AND created_at BETWEEN ? AND ? GROUP BY day, event_type ORDER BY day ASC'
);
$daySt->execute([$spId, $fromTs, $toTs]);
$byDay = [];
foreach ($daySt->fetchAll() as $r) {
  $d = (string) $r['day'];
  if (!isset($byDay[$d])) { $byDay[$d] = ['day' => $d, 'imp' => 0, 'imp_u' => 0, 'clk' => 0, 'clk_u' => 0]; }
  if ($r['event_type'] === 'imp') { $byDay[$d]['imp'] = (int) $r['cnt']; $byDay[$d]['imp_u'] = (int) $r['uniq']; }
  if ($r['event_type'] === 'click') { $byDay[$d]['clk'] = (int) $r['cnt']; $byDay[$d]['clk_u'] = (int) $r['uniq']; }
}

// 按语言 & 来源页拆分
$langSt = $pdo->prepare(
  'SELECT lang, event_type, COUNT(*) AS cnt FROM sponsor_events WHERE sponsor_id = ? AND created_at BETWEEN ? AND ? GROUP BY lang, event_type'
);
$langSt->execute([$spId, $fromTs, $toTs]);
$byLang = [];
foreach ($langSt->fetchAll() as $r) {
  $lk = ((string) $r['lang'] === 'zh') ? 'zh' : 'en';
  if (!isset($byLang[$lk])) { $byLang[$lk] = ['imp' => 0, 'clk' => 0]; }
  if ($r['event_type'] === 'imp') { $byLang[$lk]['imp'] += (int) $r['cnt']; }
  if ($r['event_type'] === 'click') { $byLang[$lk]['clk'] += (int) $r['cnt']; }
}

$pageSt = $pdo->prepare(
  "SELECT page_path, SUM(CASE WHEN event_type='imp' THEN 1 ELSE 0 END) AS imps, " .
  "SUM(CASE WHEN event_type='click' THEN 1 ELSE 0 END) AS clks " .
  "FROM sponsor_events WHERE sponsor_id = ? AND created_at BETWEEN ? AND ? AND page_path <> '' " .
  'GROUP BY page_path ORDER BY clks DESC, imps DESC LIMIT 12'
);
$pageSt->execute([$spId, $fromTs, $toTs]);
$topPages = $pageSt->fetchAll();

// CSV 导出
if ((string) ($_GET['export'] ?? '') === 'csv') {
  $fname = 'lfun-sponsor-' . $spId . '-' . $from . '_to_' . $to . '.csv';
  header('Content-Type: text/csv; charset=utf-8');
  header('Content-Disposition: attachment; filename="' . $fname . '"');
  echo "\xEF\xBB\xBF";
  echo "Date,Impressions,Unique_Impressions,Clicks,Unique_Clicks,CTR_Percent\n";
  foreach ($byDay as $d) {
    $dCtr = $d['imp'] > 0 ? number_format(($d['clk'] / $d['imp']) * 100, 2, '.', '') : '0.00';
    echo $d['day'] . ',' . $d['imp'] . ',' . $d['imp_u'] . ',' . $d['clk'] . ',' . $d['clk_u'] . ',' . $dCtr . "\n";
  }
  exit;
}

$slotNames = [
  'home_banner' => $isZh ? '首页顶部横幅' : 'Homepage Top Banner',
  'homepage' => $isZh ? '首页精选赞助区' : 'Homepage Featured',
  'category' => $isZh ? '分类页顶部' : 'Category Top',
  'tool_sidebar' => $isZh ? '工具详情页侧边栏' : 'Tool Detail Sidebar',
];
$statusNames = [
  'active' => $isZh ? '投放中' : 'Active',
  'scheduled' => $isZh ? '已排期' : 'Scheduled',
  'expired' => $isZh ? '已结束' : 'Completed',
  'cancelled' => $isZh ? '已取消' : 'Cancelled',
];
$displayName = (string) ($sp['brand_name'] ?: ($isZh ? $sp['title_zh'] : $sp['title_en']) ?: $sp['title_zh'] ?: $sp['title_en'] ?: $sp['tool_id'] ?: ('Campaign #' . $spId));
$slotLabel = $slotNames[(string) $sp['slot']] ?? (string) $sp['slot'];
if ((string) $sp['slot'] === 'category' && (string) $sp['category'] !== '') {
  $slotLabel .= ' (' . (string) $sp['category'] . ')';
}
$statusLabel = $statusNames[(string) $sp['status']] ?? (string) $sp['status'];
$maxImp = 1;
foreach ($byDay as $d) { if ($d['imp'] > $maxImp) { $maxImp = $d['imp']; } }

$qBase = 'token=' . urlencode($token) . '&lang=' . $lang;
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
:root{--bg:#f8fafc;--card:rgba(255,255,255,.92);--ink:#0f172a;--sub:#475569;--muted:#64748b;--line:#e2e8f0;--accent:#2563eb;--accent2:#06b6d4;--ok:#059669}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;color:var(--ink);font:14px/1.6 system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;background:radial-gradient(circle at 12% 10%,rgba(59,130,246,.12),transparent 42%),radial-gradient(circle at 88% 18%,rgba(6,182,212,.12),transparent 42%),var(--bg)}
.wrap{max-width:1040px;margin:0 auto;padding:28px 20px 60px}
.top{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap;margin-bottom:22px}
.brand{font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--accent);margin-bottom:6px}
h1{margin:0 0 8px;font-size:clamp(22px,3vw,30px);line-height:1.2}
.meta{display:flex;gap:10px;flex-wrap:wrap;color:var(--sub);font-size:13px}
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
.note{font-size:12.5px;color:var(--muted);margin-top:8px}
</style>
</head>
<body>
<div class="wrap">
  <div class="top">
    <div>
      <div class="brand">lfun.cloud · <?= $isZh ? '赞助商实时投放报表' : 'Sponsor Performance Report' ?></div>
      <h1><?= h($displayName) ?></h1>
      <div class="meta">
        <span class="pill <?= h((string) $sp['status']) ?>"><?= h($statusLabel) ?></span>
        <span><?= $isZh ? '版位：' : 'Slot: ' ?><b><?= h($slotLabel) ?></b></span>
        <span><?= $isZh ? '排期：' : 'Schedule: ' ?><?= h((string) $sp['start_date']) ?> ~ <?= h((string) $sp['end_date']) ?></span>
      </div>
    </div>
    <div class="top-actions">
      <a class="btn" href="?token=<?= urlencode($token) ?>&from=<?= urlencode($from) ?>&to=<?= urlencode($to) ?>&lang=<?= $switchLang ?>"><?= $isZh ? 'English' : '中文' ?></a>
      <a class="btn btn-primary" href="?<?= $qBase ?>&from=<?= urlencode($from) ?>&to=<?= urlencode($to) ?>&export=csv"><?= $isZh ? '导出 CSV 报表' : 'Export CSV' ?></a>
    </div>
  </div>

  <form class="filter" method="get">
    <input type="hidden" name="token" value="<?= h($token) ?>">
    <input type="hidden" name="lang" value="<?= h($lang) ?>">
    <label><?= $isZh ? '开始日期' : 'From' ?> <input type="date" name="from" value="<?= h($from) ?>"></label>
    <label><?= $isZh ? '结束日期' : 'To' ?> <input type="date" name="to" value="<?= h($to) ?>"></label>
    <button class="btn btn-primary" type="submit"><?= $isZh ? '查询' : 'Apply' ?></button>
    <a class="btn" href="?<?= $qBase ?>&from=<?= date('Y-m-d', time() - 6 * 86400) ?>&to=<?= $today ?>"><?= $isZh ? '近 7 天' : 'Last 7d' ?></a>
    <a class="btn" href="?<?= $qBase ?>&from=<?= date('Y-m-d', time() - 29 * 86400) ?>&to=<?= $today ?>"><?= $isZh ? '近 30 天' : 'Last 30d' ?></a>
    <a class="btn" href="?<?= $qBase ?>&from=<?= urlencode($defaultFrom) ?>&to=<?= urlencode($defaultTo) ?>"><?= $isZh ? '全排期' : 'Full Run' ?></a>
  </form>

  <div class="kpis">
    <div class="kpi">
      <span><?= $isZh ? '可见曝光量 (Impressions)' : 'Viewable Impressions' ?></span>
      <strong><?= number_format($imp) ?></strong>
      <small><?= $isZh ? '独立访客曝光：' : 'Unique visitors: ' ?><?= number_format($impUniq) ?></small>
    </div>
    <div class="kpi">
      <span><?= $isZh ? '总点击量 (Clicks)' : 'Total Clicks' ?></span>
      <strong><?= number_format($clk) ?></strong>
      <small><?= $isZh ? '独立访客点击：' : 'Unique clicks: ' ?><?= number_format($clkUniq) ?></small>
    </div>
    <div class="kpi">
      <span><?= $isZh ? '点击率 (CTR)' : 'Click-Through Rate (CTR)' ?></span>
      <strong><?= number_format($ctr, 2) ?>%</strong>
      <small><?= $isZh ? '统计口径：点击 / 可见曝光' : 'Clicks / Viewable Impressions' ?></small>
    </div>
    <div class="kpi">
      <span><?= $isZh ? '统计区间' : 'Date Range' ?></span>
      <strong style="font-size:18px;padding-top:8px"><?= h($from) ?></strong>
      <small>~ <?= h($to) ?> (<?= count($byDay) ?> <?= $isZh ? '天有数据' : 'active days' ?>)</small>
    </div>
  </div>

  <div class="card">
    <h2><?= $isZh ? '每日曝光与点击趋势' : 'Daily Impressions & Clicks' ?></h2>
    <?php if ($byDay): ?>
      <div class="legend">
        <span><i style="background:#2563eb"></i><?= $isZh ? '可见曝光' : 'Impressions' ?></span>
        <span><i style="background:#059669"></i><?= $isZh ? '点击' : 'Clicks' ?></span>
      </div>
      <div class="bars">
        <?php foreach ($byDay as $d):
          $hImp = max(2, (int) round(($d['imp'] / $maxImp) * 108));
          $hClk = $d['clk'] > 0 ? max(4, (int) round(($d['clk'] / $maxImp) * 108)) : 0;
        ?>
        <div class="bar-col" title="<?= h($d['day']) ?> · Imp: <?= $d['imp'] ?>, Click: <?= $d['clk'] ?>">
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
        <th class="num"><?= $isZh ? '曝光' : 'Impressions' ?></th>
        <th class="num"><?= $isZh ? '独立曝光' : 'Unique Imp.' ?></th>
        <th class="num"><?= $isZh ? '点击' : 'Clicks' ?></th>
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
      <h2><?= $isZh ? '语言受众分布' : 'Audience by Language' ?></h2>
      <table>
        <thead><tr><th><?= $isZh ? '站点语言' : 'Language' ?></th><th class="num"><?= $isZh ? '曝光' : 'Imp.' ?></th><th class="num"><?= $isZh ? '点击' : 'Clicks' ?></th><th class="num">CTR</th></tr></thead>
        <tbody>
        <?php foreach (['zh' => ($isZh ? '中文站 (/zh/)' : 'Chinese (/zh/)'), 'en' => ($isZh ? '英文站 (/)' : 'English (/)')] as $lk => $lbl):
          $li = $byLang[$lk]['imp'] ?? 0; $lc = $byLang[$lk]['clk'] ?? 0;
          $lctr = $li > 0 ? round(($lc / $li) * 100, 2) : 0.0;
        ?>
          <tr><td><?= h($lbl) ?></td><td class="num"><?= number_format($li) ?></td><td class="num"><?= number_format($lc) ?></td><td class="num"><?= number_format($lctr, 2) ?>%</td></tr>
        <?php endforeach; ?>
        </tbody>
      </table>
    </div>
    <div class="card">
      <h2><?= $isZh ? 'Top 展示与转化页面' : 'Top Performing Pages' ?></h2>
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
  <p class="note"><?= $isZh
    ? '说明：可见曝光仅在广告进入用户视口 30% 以上时记录，且同一访客 5 分钟内同版位自动去重；点击通过独立跳转链路实时统计。本报表仅含当前合作活动数据。'
    : 'Methodology: Viewable impressions are recorded only when >=30% of the ad enters the viewport and deduplicated per visitor within 5 minutes. Clicks are tracked server-side on redirect.' ?></p>
</div>
</body>
</html>
