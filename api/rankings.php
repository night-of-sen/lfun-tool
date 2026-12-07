<?php
// GET /api/rankings.php?type=usage|votes&range=7d|30d|all&limit=50
// 公开只读榜单：使用量 = 官网/试用点击(clicks) + 详情页浏览(tool_views)；点赞 = tool_votes。
// 数据库不可用或无数据时返回空列表（前端展示诚实的空状态）。
declare(strict_types=1);
require_once __DIR__ . '/lib/db.php';
require_once __DIR__ . '/lib/util.php';

$type = (string) ($_GET['type'] ?? 'usage');
$range = (string) ($_GET['range'] ?? '30d');
$limit = max(1, min(100, (int) ($_GET['limit'] ?? 50)));
if (!in_array($type, ['usage', 'votes'], true)) { fail('type 不正确', 400); }
if (!in_array($range, ['7d', '30d', 'all'], true)) { fail('range 不正确', 400); }

$since = $range === 'all' ? null : date('Y-m-d H:i:s', time() - ($range === '7d' ? 7 : 30) * 86400);

function rank_counts(string $table, ?string $since): array {
  $sql = "SELECT tool_id, COUNT(*) AS n FROM $table" . ($since !== null ? ' WHERE created_at >= ?' : '') . ' GROUP BY tool_id';
  $st = db()->prepare($sql);
  $st->execute($since !== null ? [$since] : []);
  $out = [];
  foreach ($st->fetchAll() as $r) { $out[(string) $r['tool_id']] = (int) $r['n']; }
  return $out;
}

try {
  if (function_exists('ensure_tool_vote_tables')) { ensure_tool_vote_tables(); }
  $rows = [];
  if ($type === 'votes') {
    foreach (rank_counts('tool_votes', $since) as $id => $n) { $rows[] = ['id' => $id, 'votes' => $n]; }
    usort($rows, fn($a, $b) => $b['votes'] <=> $a['votes']);
  } else {
    $clicks = rank_counts('clicks', $since);
    $views = rank_counts('tool_views', $since);
    foreach (array_unique(array_merge(array_keys($clicks), array_keys($views))) as $id) {
      $c = $clicks[$id] ?? 0; $v = $views[$id] ?? 0;
      $rows[] = ['id' => (string) $id, 'clicks' => $c, 'views' => $v, 'score' => $c * 3 + $v];
    }
    usort($rows, fn($a, $b) => $b['score'] <=> $a['score']);
  }
  json_out(['ok' => true, 'type' => $type, 'range' => $range, 'items' => array_slice($rows, 0, $limit)]);
} catch (Throwable $e) {
  json_out(['ok' => true, 'type' => $type, 'range' => $range, 'items' => [], 'degraded' => true]);
}
