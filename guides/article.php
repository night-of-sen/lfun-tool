<?php
// GET /guides/[slug] —— SEO 文章详情页（SSR）
// 动态输出 <title>（meta_title）、<meta name="description">（meta_description）、
// OpenGraph 封面图（featured_image_url）；正文直接渲染 content_html
// （调用方已自带排版样式与 FAQPage JSON-LD）；另附 Article JSON-LD。
// 只读：不存在或非 publish 的 slug 返回 404，不泄露草稿。
declare(strict_types=1);
require_once __DIR__ . '/_layout.php';
require_once __DIR__ . '/../api/lib/db.php';

$slug = (string) ($_GET['slug'] ?? '');
$row = null;
$db_ok = true;
if (preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/', $slug)) {
  try {
    $pdo = db();
    $st = $pdo->prepare('SELECT * FROM seo_articles WHERE slug = ? AND site_id = ? AND status = ? LIMIT 1');
    $st->execute([$slug, (string) cfg('site_id'), 'publish']);
    $row = $st->fetch();
    if (!$row) { $row = null; }
  } catch (Throwable $e) {
    $db_ok = false;
  }
}

$site = guides_site_url();
if ($row === null) {
  if (!$db_ok) {
    http_response_code(503);
    guides_open([
      'title' => 'Guides temporarily unavailable · Open Source Toolkit',
      'description' => 'Guides are temporarily unavailable — please check back later.',
      'canonical' => $site . '/guides/',
    ]);
    ?>
  <nav class="crumbs">
    <a href="/">All tools</a>
    <span>/</span><a href="/guides/">Guides</a>
  </nav>
  <h1 class="hero-title">Guides temporarily unavailable</h1>
  <p class="hero-sub">Guides are temporarily unavailable — please check back later.</p>
  <p class="back-link"><a href="/guides/">← All guides</a></p>
    <?php
    guides_close();
    exit;
  }
  http_response_code(404);
  guides_open([
    'title' => 'Guide not found · Open Source Toolkit',
    'description' => 'This guide does not exist or is no longer published.',
    'canonical' => $site . '/guides/',
  ]);
  ?>
  <nav class="crumbs">
    <a href="/">All tools</a>
    <span>/</span><a href="/guides/">Guides</a>
  </nav>
  <h1 class="hero-title">Guide not found</h1>
  <p class="hero-sub">This guide does not exist or is no longer published.</p>
  <p class="back-link"><a href="/guides/">← All guides</a></p>
  <?php
  guides_close();
  exit;
}

$title = (string) $row['title'];
$meta_title = (string) ($row['meta_title'] ?? '') !== '' ? (string) $row['meta_title'] : $title;
$meta_desc = (string) ($row['meta_description'] ?? '');
if ($meta_desc === '') { $meta_desc = guides_excerpt((string) $row['content_html']); }
$url = $site . '/guides/' . $slug;
$img = (string) ($row['featured_image_url'] ?? '');
$img_alt = (string) ($row['featured_image_alt'] ?? '');
$img_credit = (string) ($row['featured_image_credit'] ?? '');
$published = !empty($row['published_at']) ? substr((string) $row['published_at'], 0, 10) : '';
$updated = !empty($row['updated_at']) ? substr((string) $row['updated_at'], 0, 10) : $published;
$tags = json_decode((string) ($row['tags_json'] ?? '[]'), true);
if (!is_array($tags)) { $tags = []; }
$focus = (string) ($row['focus_keyword'] ?? '');

// Article JSON-LD（content_html 自带的 FAQPage JSON-LD 不受影响，另起一块输出）
$ld = [
  '@context' => 'https://schema.org',
  '@type' => 'Article',
  'headline' => $meta_title,
  'description' => $meta_desc,
  'url' => $url,
  'inLanguage' => 'en',
  'author' => ['@type' => 'Organization', 'name' => 'Open Source Toolkit', 'url' => $site . '/'],
  'publisher' => ['@type' => 'Organization', 'name' => 'Open Source Toolkit', 'url' => $site . '/'],
  'mainEntityOfPage' => $url,
];
if ($published !== '') { $ld['datePublished'] = $published; }
if ($updated !== '') { $ld['dateModified'] = $updated; }
if ($img !== '') { $ld['image'] = $img; }
$ld_json = '<script type="application/ld+json">' . json_encode($ld, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) . '</script>';

guides_open([
  'title' => $meta_title,
  'description' => $meta_desc,
  'canonical' => $url,
  'og_type' => 'article',
  'og_title' => $meta_title,
  'og_description' => $meta_desc,
  'og_url' => $url,
  'og_image' => $img !== '' ? $img : $site . '/og.png',
  'extra' => $ld_json,
]);
?>
  <nav class="crumbs">
    <a href="/">All tools</a>
    <span>/</span><a href="/guides/">Guides</a>
    <span>/</span><strong><?= h($title) ?></strong>
  </nav>
  <article class="guide-article">
    <h1 class="hero-title"><?= h($title) ?></h1>
    <p class="guide-meta">
<?php if ($published !== ''): ?><span>Published <?= h($published) ?></span><?php endif; ?>
<?php if ($focus !== ''): ?><span>Focus: <?= h($focus) ?></span><?php endif; ?>
<?php foreach (array_slice($tags, 0, 5) as $t): ?><span class="tag"><?= h((string) $t) ?></span><?php endforeach; ?>
    </p>
<?php if ($img !== ''): ?>
    <figure class="guide-cover">
      <img src="<?= h($img) ?>" alt="<?= h($img_alt) ?>" loading="eager">
<?php if ($img_credit !== ''): ?>
      <figcaption><?= h($img_credit) ?></figcaption>
<?php endif; ?>
    </figure>
<?php endif; ?>
    <div class="guide-content">
<?= (string) $row['content_html'] ?>
    </div>
  </article>
  <p class="back-link"><a href="/guides/">← All guides</a></p>
<?php guides_close(); ?>
