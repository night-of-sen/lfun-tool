<?php
// GET /api/slots.php?slot=home_banner|homepage|category|tool_sidebar&lang=zh|en&category=<key>
// 返回当前生效的赞助广告 HTML（支持「自定义品牌广告（如云主机/服务器商）」与「站内工具推荐」双模式）。
// 没有生效赞助时返回空，前端保持 hidden 不留空位。
declare(strict_types=1);
require_once __DIR__ . '/lib/db.php';
require_once __DIR__ . '/lib/util.php';

$slot = (string) ($_GET['slot'] ?? '');
if (!in_array($slot, ['home_banner', 'homepage', 'category', 'tool_sidebar'], true)) { fail('slot 不合法'); }
$lang = (($_GET['lang'] ?? 'zh') === 'en') ? 'en' : 'zh';
$cat = preg_replace('/[^a-z0-9_-]/i', '', (string) ($_GET['category'] ?? ''));
$limitMap = ['home_banner' => 1, 'homepage' => 3, 'category' => 1, 'tool_sidebar' => 1];
$limit = $limitMap[$slot];
$today = date('Y-m-d');

$rows = [];
try {
  ensure_sponsor_tables();
  $pdo = db();
  // 到期自动下架，且已到开始日期的 scheduled 排期自动激活
  $pdo->prepare('UPDATE sponsorships SET status = ? WHERE status = ? AND end_date < ?')
      ->execute(['expired', 'active', $today]);
  $pdo->prepare('UPDATE sponsorships SET status = ? WHERE status = ? AND start_date <= ? AND end_date >= ?')
      ->execute(['active', 'scheduled', $today, $today]);

  $st = $pdo->prepare('SELECT * FROM sponsorships WHERE slot = ? AND status = ? AND start_date <= ? AND end_date >= ? ORDER BY id ASC');
  $st->execute([$slot, 'active', $today, $today]);
  $rows = $st->fetchAll();
} catch (Throwable $e) {
  json_out(['ok' => true, 'html' => '', 'count' => 0]);
}

if (!$rows) { json_out(['ok' => true, 'html' => '', 'count' => 0]); }

// 仅在需要渲染 tool 类型广告时按需加载 tools-lookup.json
$items = null;
$loadTools = function () use (&$items): array {
  if ($items !== null) { return $items; }
  $items = [];
  $lookupFile = __DIR__ . '/../data/tools-lookup.json';
  if (is_file($lookupFile)) {
    $decoded = json_decode((string) file_get_contents($lookupFile), true);
    if (is_array($decoded)) { $items = $decoded; }
  }
  return $items;
};

$isZh = $lang === 'zh';
$defaultBadge = $isZh ? '赞助推荐' : 'Sponsored';
$defaultCta = $isZh ? '了解详情' : 'Learn more';
$langPrefix = $isZh ? '/zh' : '';
$rel = 'sponsored nofollow noopener';

function sponsor_img_safe(string $u): string {
  $u = trim($u);
  if ($u === '') { return ''; }
  if (str_starts_with($u, '/')) { return $u; }
  return is_http_url($u) ? $u : '';
}

$html = '';
$count = 0;
$idsOut = [];

foreach ($rows as $r) {
  if ($count >= $limit) { break; }
  $spId = (int) $r['id'];
  $adType = (string) ($r['ad_type'] ?? 'tool');
  $rowCat = (string) ($r['category'] ?? '');
  $clickHref = '/api/sponsor-click.php?id=' . $spId . '&slot=' . rawurlencode($slot) . '&lang=' . $lang;

  if ($adType === 'brand') {
    if ($slot === 'category' && $rowCat !== '' && $cat !== '' && $rowCat !== $cat) { continue; }
    $brand = (string) ($r['brand_name'] ?? '');
    $title = $isZh
      ? ((string) ($r['title_zh'] ?? '') ?: (string) ($r['title_en'] ?? '') ?: $brand)
      : ((string) ($r['title_en'] ?? '') ?: (string) ($r['title_zh'] ?? '') ?: $brand);
    $desc = $isZh
      ? ((string) ($r['desc_zh'] ?? '') ?: (string) ($r['desc_en'] ?? ''))
      : ((string) ($r['desc_en'] ?? '') ?: (string) ($r['desc_zh'] ?? ''));
    $cta = $isZh
      ? ((string) ($r['cta_zh'] ?? '') ?: (string) ($r['cta_en'] ?? '') ?: $defaultCta)
      : ((string) ($r['cta_en'] ?? '') ?: (string) ($r['cta_zh'] ?? '') ?: $defaultCta);
    $badge = $isZh
      ? ((string) ($r['badge_zh'] ?? '') ?: (string) ($r['badge_en'] ?? '') ?: $defaultBadge)
      : ((string) ($r['badge_en'] ?? '') ?: (string) ($r['badge_zh'] ?? '') ?: $defaultBadge);
    $img = sponsor_img_safe((string) ($r['image_url'] ?? ''));
    $targetUrl = trim((string) ($r['target_url'] ?? ''));
    if ($title === '' || !is_http_url($targetUrl)) { continue; }

    $dataAttrs = ' data-sponsor-id="' . $spId . '" data-sponsor-slot="' . h($slot) . '"';

    if ($slot === 'home_banner') {
      $mediaHtml = $img !== ''
        ? '<a class="sp-banner-media" href="' . h($clickHref) . '" target="_blank" rel="' . $rel . '"><img src="' . h($img) . '" alt="' . h($brand ?: $title) . '" loading="lazy"></a>'
        : '';
      $html .= '<article class="sp-banner fx-card' . ($img === '' ? ' sp-banner-noimg' : '') . '"' . $dataAttrs . '>'
        . $mediaHtml
        . '<div class="sp-banner-body">'
        . '<div class="sp-banner-top"><span class="sponsor-badge">' . h($badge) . '</span>'
        . ($brand !== '' ? '<span class="sp-brand-name">' . h($brand) . '</span>' : '')
        . '</div>'
        . '<h3 class="sp-banner-title"><a href="' . h($clickHref) . '" target="_blank" rel="' . $rel . '">' . h($title) . '</a></h3>'
        . ($desc !== '' ? '<p class="sp-banner-desc">' . h($desc) . '</p>' : '')
        . '</div>'
        . '<div class="sp-banner-cta"><a class="btn-primary" href="' . h($clickHref) . '" target="_blank" rel="' . $rel . '">' . h($cta) . ' →</a></div>'
        . '</article>';
    } elseif ($slot === 'tool_sidebar') {
      $mediaHtml = $img !== ''
        ? '<a class="sp-side-media" href="' . h($clickHref) . '" target="_blank" rel="' . $rel . '"><img src="' . h($img) . '" alt="' . h($brand ?: $title) . '" loading="lazy"></a>'
        : '';
      $html .= '<article class="aside-card fx-card sp-side-card"' . $dataAttrs . '>'
        . '<div class="sp-side-head"><span class="sponsor-badge">' . h($badge) . '</span>'
        . ($brand !== '' ? '<span class="sp-brand-name">' . h($brand) . '</span>' : '')
        . '</div>'
        . $mediaHtml
        . '<h3 class="sp-side-title"><a href="' . h($clickHref) . '" target="_blank" rel="' . $rel . '">' . h($title) . '</a></h3>'
        . ($desc !== '' ? '<p class="sp-side-desc">' . h($desc) . '</p>' : '')
        . '<a class="btn-primary btn-block" href="' . h($clickHref) . '" target="_blank" rel="' . $rel . '">' . h($cta) . ' →</a>'
        . '</article>';
    } else {
      $initial = mb_substr($brand ?: $title, 0, 1);
      $avatarHtml = $img !== ''
        ? '<img class="icon sp-brand-logo" src="' . h($img) . '" alt="' . h($brand ?: $title) . '" loading="lazy">'
        : '<span class="icon icon-fallback">' . h($initial) . '</span>';
      $html .= '<article class="card sponsor-card sp-brand-card"' . $dataAttrs . '>'
        . '<div class="card-head">'
        . $avatarHtml
        . '<div class="card-titles">'
        . '<h3 class="card-name"><a href="' . h($clickHref) . '" target="_blank" rel="' . $rel . '">' . h($title) . '</a> <span class="sponsor-badge">' . h($badge) . '</span></h3>'
        . ($brand !== '' ? '<div class="card-repo">' . h($brand) . '</div>' : '')
        . '</div></div>'
        . ($desc !== '' ? '<p class="card-desc">' . h($desc) . '</p>' : '')
        . '<div class="card-foot"><span class="stat">' . h($isZh ? '品牌合作' : 'Partner') . '</span>'
        . '<span class="actions"><a class="btn-primary" href="' . h($clickHref) . '" target="_blank" rel="' . $rel . '">' . h($cta) . '</a></span></div>'
        . '</article>';
    }
    $idsOut[] = $spId;
    $count++;
    continue;
  }

  // tool 类型（兼容原有站内工具推广排期）
  $id = (string) ($r['tool_id'] ?? '');
  if ($id === '') { continue; }
  $toolMap = $loadTools();
  $t = $toolMap[$id] ?? null;
  if (!$t) { continue; }
  $tCat = $rowCat !== '' ? $rowCat : (string) ($t['category'] ?? '');
  if ($slot === 'category' && $cat !== '' && $tCat !== '' && $tCat !== $cat) { continue; }

  $name = (string) ($t['name'] ?? $id);
  $repo = (string) ($t['repo'] ?? '');
  $desc = $isZh ? (string) ($t['desc'] ?? $t['descEn'] ?? '') : (string) ($t['descEn'] ?? $t['desc'] ?? '');
  $badge = $isZh
    ? ((string) ($r['badge_zh'] ?? '') ?: '赞助')
    : ((string) ($r['badge_en'] ?? '') ?: 'Sponsored');
  $cta = $isZh
    ? ((string) ($r['cta_zh'] ?? '') ?: '访问官网')
    : ((string) ($r['cta_en'] ?? '') ?: 'Visit site');
  $owner = $repo !== '' ? explode('/', $repo)[0] : '';
  $initial = mb_substr($name, 0, 1);
  $avatarHtml = $owner !== ''
    ? '<img class="icon" src="https://github.com/' . h($owner) . '.png?size=96" alt="" loading="lazy" data-initial="' . h($initial) . '" onerror="iconFail(this)">'
    : '<span class="icon icon-fallback">' . h($initial) . '</span>';
  $starsHtml = $repo !== ''
    ? '<span class="stat">★ <span class="star-n">' . h(number_format((int) ($t['stars'] ?? 0))) . '</span></span>'
    : '';
  $dataAttrs = ' data-sponsor-id="' . $spId . '" data-sponsor-slot="' . h($slot) . '"';

  if ($slot === 'tool_sidebar') {
    $html .= '<article class="aside-card fx-card sp-side-card"' . $dataAttrs . '>'
      . '<div class="sp-side-head"><span class="sponsor-badge">' . h($badge) . '</span></div>'
      . '<h3 class="sp-side-title"><a href="' . $langPrefix . '/tool/' . h($id) . '/">' . h($name) . '</a></h3>'
      . '<p class="sp-side-desc">' . h($desc) . '</p>'
      . '<a class="btn-primary btn-block" href="' . h($clickHref) . '" target="_blank" rel="' . $rel . '">' . h($cta) . ' →</a>'
      . '</article>';
  } else {
    $html .= '<article class="card sponsor-card"' . $dataAttrs . '>'
      . '<div class="card-head">'
      . $avatarHtml
      . '<div class="card-titles">'
      . '<h3 class="card-name"><a href="' . $langPrefix . '/tool/' . h($id) . '/">' . h($name) . '</a> <span class="sponsor-badge">' . h($badge) . '</span></h3>'
      . ($repo !== '' ? '<div class="card-repo">' . h($repo) . '</div>' : '')
      . '</div></div>'
      . '<p class="card-desc">' . h($desc) . '</p>'
      . '<div class="card-foot">' . $starsHtml
      . '<span class="actions"><a class="btn-primary" href="' . h($clickHref) . '" target="_blank" rel="' . $rel . '">' . h($cta) . '</a></span></div>'
      . '</article>';
  }
  $idsOut[] = $spId;
  $count++;
}

json_out(['ok' => true, 'html' => $html, 'count' => $count, 'ids' => $idsOut]);
