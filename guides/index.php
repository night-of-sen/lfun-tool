<?php
// GET /guides —— SEO 文章列表页（SSR）
// 只展示 status='publish' 且 site_id 与本站一致的文章，按 published_at 倒序，每页 12 条。
// 只读：不建表、不写库；库或表不存在时返回 503（表由接收接口建，或手工执行 migration SQL）。
declare(strict_types=1);
require_once __DIR__ . '/_layout.php';
require_once __DIR__ . '/../api/lib/db.php';

$per_page = 12;
$page = (int) ($_GET['page'] ?? 1);
if ($page < 1) { $page = 1; }

$rows = [];
$total = 0;
$total_pages = 1;
$db_ok = true;
try {
  $pdo = db();
  $site_id = (string) cfg('site_id');
  $cnt = $pdo->prepare('SELECT COUNT(*) FROM seo_articles WHERE site_id = ? AND status = ?');
  $cnt->execute([$site_id, 'publish']);
  $total = (int) $cnt->fetchColumn();
  $total_pages = max(1, (int) ceil($total / $per_page));
  if ($page > $total_pages) { $page = $total_pages; }
  $offset = ($page - 1) * $per_page;
  $st = $pdo->prepare('SELECT slug, title, meta_description, featured_image_url, featured_image_alt, tags_json, published_at FROM seo_articles WHERE site_id = ? AND status = ? ORDER BY published_at DESC, id DESC LIMIT ? OFFSET ?');
  $st->bindValue(1, $site_id, PDO::PARAM_STR);
  $st->bindValue(2, 'publish', PDO::PARAM_STR);
  $st->bindValue(3, $per_page, PDO::PARAM_INT);
  $st->bindValue(4, $offset, PDO::PARAM_INT);
  $st->execute();
  $rows = $st->fetchAll();
} catch (Throwable $e) {
  $db_ok = false;
}

$site = guides_site_url();
$canonical = $site . '/guides/' . ($page > 1 ? '?page=' . $page : '');
if (!$db_ok) { http_response_code(503); }
guides_open([
  'title' => 'Guides · Open Source Toolkit',
  'description' => 'Practical guides for builders and operators: how to pick, self-host and get value from open-source tools.',
  'canonical' => $canonical,
  'og_title' => 'Guides · Open Source Toolkit',
  'og_description' => 'Practical guides for builders and operators: how to pick, self-host and get value from open-source tools.',
  'og_url' => $canonical,
]);
?>
  <nav class="crumbs">
    <a href="/">All tools</a>
    <span>/</span><strong>Guides</strong>
  </nav>
  <h1 class="hero-title">Guides</h1>
  <p class="hero-sub">Practical guides for builders and operators — how to pick, self-host and get value from open-source tools.</p>
<?php if (!$db_ok): ?>
  <p class="guide-empty">Guides are being set up — please check back later.</p>
<?php elseif ($total === 0): ?>
  <p class="guide-empty">No guides yet. Check back soon.</p>
<?php else: ?>
  <div class="guide-list">
<?php foreach ($rows as $r):
  $url = $site . '/guides/' . $r['slug'];
  $desc = (string) ($r['meta_description'] ?? '');
  $tags = json_decode((string) ($r['tags_json'] ?? '[]'), true);
  if (!is_array($tags)) { $tags = []; }
  $date = '';
  if (!empty($r['published_at'])) { $date = substr((string) $r['published_at'], 0, 10); }
?>
    <article class="guide-card">
<?php if (!empty($r['featured_image_url'])): ?>
      <a class="guide-cover" href="<?= h($url) ?>"><img src="<?= h((string) $r['featured_image_url']) ?>" alt="<?= h((string) ($r['featured_image_alt'] ?? '')) ?>" loading="lazy"></a>
<?php endif; ?>
      <div class="guide-body">
        <h2 class="guide-title"><a href="<?= h($url) ?>"><?= h((string) $r['title']) ?></a></h2>
<?php if ($desc !== ''): ?>
        <p class="guide-desc"><?= h($desc) ?></p>
<?php endif; ?>
        <p class="guide-meta">
<?php if ($date !== ''): ?><span><?= h($date) ?></span><?php endif; ?>
<?php foreach (array_slice($tags, 0, 4) as $t): ?><span class="tag"><?= h((string) $t) ?></span><?php endforeach; ?>
        </p>
      </div>
    </article>
<?php endforeach; ?>
  </div>
<?php if ($total_pages > 1): ?>
  <nav class="pagination" aria-label="Guides pages">
<?php if ($page > 1): ?><a class="btn-secondary" href="/guides/?page=<?= $page - 1 ?>">← Previous</a><?php endif; ?>
    <span class="page-info">Page <?= $page ?> of <?= $total_pages ?></span>
<?php if ($page < $total_pages): ?><a class="btn-secondary" href="/guides/?page=<?= $page + 1 ?>">Next →</a><?php endif; ?>
  </nav>
<?php endif; ?>
<?php endif; ?>
  <p class="back-link"><a href="/">← All tools</a></p>
<?php guides_close(); ?>
