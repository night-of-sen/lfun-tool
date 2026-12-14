<?php
// POST /api/v1/seo/ingest —— SEO 文章接收（自动化写作管线调用）
// Bearer Token 校验（SEO_INGEST_TOKEN / config.local.php 的 seo_ingest_token），不匹配返回 401。
// 按 slug UPSERT 到 seo_articles 表；成功返回 HTTP 200 JSON {id, url, status}。
declare(strict_types=1);
require_once __DIR__ . '/../../lib/db.php';
require_once __DIR__ . '/../../lib/util.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') { fail('只接受 POST', 405); }

// ---- Bearer 校验（失败时不透露 token 是否已配置） ----
$auth = (string) ($_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
if ($auth === '' && function_exists('apache_request_headers')) {
  $hdrs = apache_request_headers();
  if (is_array($hdrs)) {
    foreach ($hdrs as $k => $v) {
      if (strtolower((string) $k) === 'authorization') { $auth = (string) $v; break; }
    }
  }
}
if (!preg_match('/^Bearer\s+(\S+)$/', trim($auth), $m)) { fail('未授权', 401); }
$configured = (string) cfg('seo_ingest_token');
if ($configured === '' || !hash_equals($configured, $m[1])) { fail('未授权', 401); }

// ---- 请求体 ----
$raw = file_get_contents('php://input');
$in = json_decode((string) $raw, true);
if (!is_array($in)) { fail('请求体不是合法 JSON', 400); }

function ingest_str($v, int $max): string {
  if (!is_string($v)) { return ''; }
  $v = trim(str_replace(["\r", "\0"], '', $v));
  return mb_substr($v, 0, $max);
}
function ingest_url(string $u): bool {
  if ($u === '' || strlen($u) > 500) { return false; }
  if (!filter_var($u, FILTER_VALIDATE_URL)) { return false; }
  $scheme = strtolower((string) parse_url($u, PHP_URL_SCHEME));
  return $scheme === 'http' || $scheme === 'https';
}

// ---- 字段校验 ----
$site_id = ingest_str($in['site_id'] ?? '', 40);
if ($site_id === '') { $site_id = (string) cfg('site_id'); }
$status = ingest_str($in['status'] ?? 'draft', 16);
if (!in_array($status, ['publish', 'draft'], true)) { fail('status 只接受 publish 或 draft', 400); }
$title = ingest_str($in['title'] ?? '', 200);
if ($title === '') { fail('title 必填', 400); }
$slug = ingest_str($in['slug'] ?? '', 120);
if (!preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/', $slug)) { fail('slug 格式不正确（仅小写字母、数字与连字符）', 400); }
$meta_title = ingest_str($in['meta_title'] ?? '', 200);
if ($meta_title === '') { $meta_title = $title; }
$meta_description = ingest_str($in['meta_description'] ?? '', 300);
$focus_keyword = ingest_str($in['focus_keyword'] ?? '', 120);
$content_html = is_string($in['content_html'] ?? null) ? (string) $in['content_html'] : '';
if (trim($content_html) === '') { fail('content_html 必填', 400); }
if (strlen($content_html) > 1000000) { fail('content_html 过大（上限 1MB）', 400); }

// 封面图：null 或 {url, alt, credit}
$img_url = ''; $img_alt = ''; $img_credit = '';
$featured = $in['featured_image'] ?? null;
if ($featured !== null) {
  if (!is_array($featured)) { fail('featured_image 应为对象或 null', 400); }
  $img_url = ingest_str($featured['url'] ?? '', 500);
  if ($img_url !== '' && !ingest_url($img_url)) { fail('featured_image.url 不正确，应为 http/https 链接', 400); }
  $img_alt = ingest_str($featured['alt'] ?? '', 200);
  $img_credit = ingest_str($featured['credit'] ?? '', 200);
}

// faq / tags：数组原样存 JSON
$faq = $in['faq'] ?? [];
if (!is_array($faq)) { fail('faq 应为数组', 400); }
$faq_json = json_encode(array_values($faq), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
if ($faq_json === false) { fail('faq 无法序列化', 400); }
$tags_raw = $in['tags'] ?? [];
if (!is_array($tags_raw)) { fail('tags 应为数组', 400); }
$tags = [];
foreach ($tags_raw as $t) {
  if (!is_string($t)) { continue; }
  $t = trim($t);
  if ($t !== '') { $tags[] = mb_substr($t, 0, 60); }
  if (count($tags) >= 20) { break; }
}
$tags_json = json_encode($tags, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
if ($tags_json === false) { $tags_json = '[]'; }

// published_at：接受 YYYY-MM-DD 或 YYYY-MM-DD HH:MM:SS；publish 且未给时取当前时间
$published_at = null;
$pub_raw = ingest_str($in['published_at'] ?? '', 30);
if ($pub_raw !== '') {
  $dt = DateTimeImmutable::createFromFormat('Y-m-d H:i:s', $pub_raw);
  $err = DateTimeImmutable::getLastErrors();
  if ($dt === false || ($err !== false && ($err['warning_count'] > 0 || $err['error_count'] > 0))) {
    $dt = DateTimeImmutable::createFromFormat('Y-m-d', $pub_raw);
    $err = DateTimeImmutable::getLastErrors();
    if ($dt === false || ($err !== false && ($err['warning_count'] > 0 || $err['error_count'] > 0))) {
      fail('published_at 格式不正确（YYYY-MM-DD 或 YYYY-MM-DD HH:MM:SS）', 400);
    }
  }
  $published_at = $dt->format('Y-m-d H:i:s');
} elseif ($status === 'publish') {
  $published_at = gmdate('Y-m-d H:i:s');
}

// ---- 写入（按 slug UPSERT） ----
try {
  ensure_seo_articles_table();
  $pdo = db();
  $cols = '(slug, site_id, status, title, meta_title, meta_description, focus_keyword, featured_image_url, featured_image_alt, featured_image_credit, content_html, faq_json, tags_json, published_at)';
  $vals = [$slug, $site_id, $status, $title, $meta_title, $meta_description, $focus_keyword, $img_url, $img_alt, $img_credit, $content_html, $faq_json, $tags_json, $published_at];
  if (db_is_sqlite()) {
    $sql = "INSERT INTO seo_articles $cols VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?) " .
      'ON CONFLICT(slug) DO UPDATE SET site_id=excluded.site_id, status=excluded.status, title=excluded.title, ' .
      'meta_title=excluded.meta_title, meta_description=excluded.meta_description, focus_keyword=excluded.focus_keyword, ' .
      'featured_image_url=excluded.featured_image_url, featured_image_alt=excluded.featured_image_alt, ' .
      'featured_image_credit=excluded.featured_image_credit, content_html=excluded.content_html, ' .
      "faq_json=excluded.faq_json, tags_json=excluded.tags_json, published_at=excluded.published_at, updated_at=datetime('now')";
  } else {
    $sql = "INSERT INTO seo_articles $cols VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?) " .
      'ON DUPLICATE KEY UPDATE site_id=VALUES(site_id), status=VALUES(status), title=VALUES(title), ' .
      'meta_title=VALUES(meta_title), meta_description=VALUES(meta_description), focus_keyword=VALUES(focus_keyword), ' .
      'featured_image_url=VALUES(featured_image_url), featured_image_alt=VALUES(featured_image_alt), ' .
      'featured_image_credit=VALUES(featured_image_credit), content_html=VALUES(content_html), ' .
      'faq_json=VALUES(faq_json), tags_json=VALUES(tags_json), published_at=VALUES(published_at), updated_at=NOW()';
  }
  $st = $pdo->prepare($sql);
  $st->execute($vals);
  $sel = $pdo->prepare('SELECT id, status FROM seo_articles WHERE slug = ?');
  $sel->execute([$slug]);
  $row = $sel->fetch();
  if (!$row) { fail('保存失败，请稍后重试', 500); }
} catch (Throwable $e) { fail('保存失败，请稍后重试', 500); }

$url = rtrim((string) cfg('site_url'), '/') . '/guides/' . $slug;
json_out(['id' => (string) $row['id'], 'url' => $url, 'status' => (string) $row['status']]);
