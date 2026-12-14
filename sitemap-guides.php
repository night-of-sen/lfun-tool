<?php
// GET /sitemap-guides.xml —— SEO 文章 sitemap（PHP 按库内已发布文章动态生成）
// 由 .htaccess 把 /sitemap-guides.xml 重写到本文件；robots.txt 另有一行 Sitemap 声明指向它。
// 注意：不要把 /guides/ URL 并入构建期生成的 sitemap.xml——
// seo-audit.mjs 要求 sitemap.xml 的 URL 数 == 构建产物可索引页面数，分开两个 sitemap 是刻意设计。
declare(strict_types=1);
require_once __DIR__ . '/api/lib/db.php';

try {
  ensure_seo_articles_table();
  $pdo = db();
  $st = $pdo->prepare('SELECT slug, published_at, updated_at FROM seo_articles WHERE site_id = ? AND status = ? ORDER BY published_at DESC, id DESC');
  $st->execute([(string) cfg('site_id'), 'publish']);
  $rows = $st->fetchAll();
} catch (Throwable $e) {
  http_response_code(503);
  header('Content-Type: text/plain; charset=utf-8');
  echo 'sitemap temporarily unavailable';
  exit;
}

$site = rtrim((string) cfg('site_url'), '/');
header('Content-Type: application/xml; charset=utf-8');
header('Cache-Control: public, max-age=300');
echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
echo '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' . "\n";
foreach ($rows as $r) {
  $loc = $site . '/guides/' . $r['slug'];
  $mod = !empty($r['updated_at']) ? substr((string) $r['updated_at'], 0, 10)
    : (!empty($r['published_at']) ? substr((string) $r['published_at'], 0, 10) : gmdate('Y-m-d'));
  echo '  <url>' . "\n";
  echo '    <loc>' . htmlspecialchars($loc, ENT_XML1, 'UTF-8') . '</loc>' . "\n";
  echo '    <lastmod>' . $mod . '</lastmod>' . "\n";
  echo '    <changefreq>monthly</changefreq>' . "\n";
  echo '    <priority>0.6</priority>' . "\n";
  echo '  </url>' . "\n";
}
echo '</urlset>' . "\n";
