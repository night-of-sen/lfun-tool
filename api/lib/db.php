<?php
// 数据库：PDO 单例 + 自动建表。
// 生产用 MySQL；本地开发没有 MySQL 时可用 SQLite 跑通全部逻辑（`sqlite:` DSN）。
declare(strict_types=1);
require_once __DIR__ . '/config.php';

function db(): PDO {
  static $pdo = null;
  if ($pdo instanceof PDO) { return $pdo; }
  $dsn = cfg('db_dsn');
  if ($dsn === '') {
    throw new RuntimeException('数据库未配置：请在 config.local.php 里设置 db_dsn');
  }
  $opts = [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES => false,
  ];
  if (strpos($dsn, 'sqlite:') === 0) {
    $pdo = new PDO($dsn, null, null, $opts);
    $pdo->exec('PRAGMA journal_mode=WAL');
  } else {
    $pdo = new PDO($dsn, (string) cfg('db_user'), (string) cfg('db_pass'), $opts);
  }
  return $pdo;
}

function db_is_sqlite(): bool {
  return strpos((string) cfg('db_dsn'), 'sqlite:') === 0;
}

// 建表：幂等，可在 selftest 里一键初始化，省得手工导 SQL
function ensure_schema(): array {
  $pdo = db();
  $mysql = !db_is_sqlite();
  $id = $mysql ? 'INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY' : 'INTEGER PRIMARY KEY AUTOINCREMENT';
  $ai = $mysql ? 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci' : '';
  $ts = $mysql ? 'DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP' : "TEXT NOT NULL DEFAULT (datetime('now'))";
  $d = $mysql ? 'DATE' : 'TEXT';
  $created = [];
  $tables = [
    'partner_inquiries' =>
      "CREATE TABLE IF NOT EXISTS partner_inquiries (id $id, name VARCHAR(120) NOT NULL, company VARCHAR(160) NOT NULL DEFAULT '', " .
      "email VARCHAR(200) NOT NULL, type VARCHAR(24) NOT NULL DEFAULT 'other', message TEXT, status VARCHAR(16) NOT NULL DEFAULT 'new', " .
      "created_at $ts) $ai",
    'clicks' =>
      "CREATE TABLE IF NOT EXISTS clicks (id $id, tool_id VARCHAR(80) NOT NULL, target_type VARCHAR(16) NOT NULL DEFAULT 'affiliate', " .
      "target_url VARCHAR(500) NOT NULL DEFAULT '', referer VARCHAR(500) NOT NULL DEFAULT '', user_agent VARCHAR(300) NOT NULL DEFAULT '', " .
      "ip_hash CHAR(32) NOT NULL DEFAULT '', created_at $ts) $ai",
    'sponsorships' =>
      "CREATE TABLE IF NOT EXISTS sponsorships (id $id, tool_id VARCHAR(80) NOT NULL, slot VARCHAR(16) NOT NULL DEFAULT 'homepage', " .
      "start_date $d NOT NULL, end_date $d NOT NULL, status VARCHAR(16) NOT NULL DEFAULT 'scheduled', note VARCHAR(300) NOT NULL DEFAULT '', " .
      "created_at $ts) $ai",
    'submissions' =>
      "CREATE TABLE IF NOT EXISTS submissions (id $id, repo_url VARCHAR(300) NOT NULL, tier VARCHAR(16) NOT NULL DEFAULT 'free', " .
      "contact_email VARCHAR(200) NOT NULL DEFAULT '', status VARCHAR(20) NOT NULL DEFAULT 'pending', sla_deadline $d NULL, " .
      "query_code CHAR(12) NOT NULL DEFAULT '', submitter_country VARCHAR(80) NOT NULL DEFAULT '', " .
      "tool_name VARCHAR(120) NOT NULL DEFAULT '', oneliner VARCHAR(200) NOT NULL DEFAULT '', work_url VARCHAR(500) NOT NULL DEFAULT '', " .
      "author_name VARCHAR(120) NOT NULL DEFAULT '', author_url VARCHAR(500) NOT NULL DEFAULT '', primary_category VARCHAR(40) NOT NULL DEFAULT '', " .
      "tags VARCHAR(300) NOT NULL DEFAULT '', screenshot_url VARCHAR(500) NOT NULL DEFAULT '', video_url VARCHAR(500) NOT NULL DEFAULT '', " .
      "price_model VARCHAR(20) NOT NULL DEFAULT '', form VARCHAR(20) NOT NULL DEFAULT '', highlights TEXT, price_detail VARCHAR(300) NOT NULL DEFAULT '', created_at $ts) $ai",
    'tool_votes' =>
      "CREATE TABLE IF NOT EXISTS tool_votes (id $id, tool_id VARCHAR(80) NOT NULL, voter_hash CHAR(32) NOT NULL DEFAULT '', " .
      "created_at $ts) $ai",
    'tool_views' =>
      "CREATE TABLE IF NOT EXISTS tool_views (id $id, tool_id VARCHAR(80) NOT NULL, view_hash CHAR(32) NOT NULL DEFAULT '', " .
      "created_at $ts) $ai",
    'affiliates' =>
      "CREATE TABLE IF NOT EXISTS affiliates (tool_id VARCHAR(80) NOT NULL PRIMARY KEY, url VARCHAR(500) NOT NULL DEFAULT '', " .
      "enabled TINYINT NOT NULL DEFAULT 1, note VARCHAR(200) NOT NULL DEFAULT '', updated_at $ts) $ai",
    'subscribers' =>
      "CREATE TABLE IF NOT EXISTS subscribers (id $id, email VARCHAR(200) NOT NULL, status VARCHAR(16) NOT NULL DEFAULT 'pending', " .
      "confirm_token CHAR(32) NOT NULL DEFAULT '', unsub_token CHAR(32) NOT NULL DEFAULT '', confirmed_at $ts NULL, " .
      "unsubscribed_at $ts NULL, created_at $ts) $ai",
  ];
  foreach ($tables as $name => $sql) {
    try { $pdo->exec($sql); $created[] = $name; } catch (Throwable $e) { throw new RuntimeException("建表 $name 失败: " . $e->getMessage()); }
  }
  // 索引（重复创建会抛错，忽略即可）
  $idx = [
    'CREATE INDEX idx_clicks_tool ON clicks (tool_id)',
    'CREATE INDEX idx_clicks_created ON clicks (created_at)',
    'CREATE UNIQUE INDEX idx_subscribers_email ON subscribers (email)',
    'CREATE UNIQUE INDEX idx_submissions_code ON submissions (query_code)',
    'CREATE INDEX idx_sponsorships_slot ON sponsorships (slot, status)',
  ];
  foreach ($idx as $sql) { try { $pdo->exec($sql); } catch (Throwable $e) { /* 已存在 */ } }
  return $created;
}

// 存量表补列：幂等。CREATE TABLE IF NOT EXISTS 不会给老表加列，所以提交写入前调用一次；
// 查不到列信息时直接返回，不阻塞提交（写入失败由 submit.php 兜底报错）。
function ensure_submission_geo_columns(): void {
  $pdo = db();
  $has = false;
  try {
    if (db_is_sqlite()) {
      foreach ($pdo->query('PRAGMA table_info(submissions)') as $col) {
        if (($col['name'] ?? '') === 'submitter_country') { $has = true; break; }
      }
    } else {
      $st = $pdo->prepare("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'submissions' AND COLUMN_NAME = 'submitter_country'");
      $st->execute();
      $has = (int) $st->fetchColumn() > 0;
    }
  } catch (Throwable $e) { return; }
  if (!$has) {
    try { $pdo->exec("ALTER TABLE submissions ADD COLUMN submitter_country VARCHAR(80) NOT NULL DEFAULT ''"); } catch (Throwable $e) { /* 并发建列时忽略 */ }
  }
}

// P2 创作者投稿补列：幂等，只加列不删列；与 geo 补列同一模式。
// 上线前也可在测试库先跑 api/migrations/2026-10-23-showcase-submissions.sql，本函数是运行时兜底。
function ensure_submission_showcase_columns(): void {
  $pdo = db();
  $cols = [
    'tool_name' => "VARCHAR(120) NOT NULL DEFAULT ''",
    'oneliner' => "VARCHAR(200) NOT NULL DEFAULT ''",
    'work_url' => "VARCHAR(500) NOT NULL DEFAULT ''",
    'author_name' => "VARCHAR(120) NOT NULL DEFAULT ''",
    'author_url' => "VARCHAR(500) NOT NULL DEFAULT ''",
    'primary_category' => "VARCHAR(40) NOT NULL DEFAULT ''",
    'tags' => "VARCHAR(300) NOT NULL DEFAULT ''",
    'screenshot_url' => "VARCHAR(500) NOT NULL DEFAULT ''",
    'video_url' => "VARCHAR(500) NOT NULL DEFAULT ''",
    'price_model' => "VARCHAR(20) NOT NULL DEFAULT ''",
    'form' => "VARCHAR(20) NOT NULL DEFAULT ''",
    'highlights' => 'TEXT',
    'price_detail' => "VARCHAR(300) NOT NULL DEFAULT ''",
  ];
  try {
    $existing = [];
    if (db_is_sqlite()) {
      foreach ($pdo->query('PRAGMA table_info(submissions)') as $col) { $existing[] = (string) ($col['name'] ?? ''); }
    } else {
      $st = $pdo->prepare("SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'submissions'");
      $st->execute();
      $existing = $st->fetchAll(PDO::FETCH_COLUMN) ?: [];
    }
    foreach ($cols as $name => $def) {
      if (!in_array($name, $existing, true)) {
        try { $pdo->exec("ALTER TABLE submissions ADD COLUMN $name $def"); } catch (Throwable $e) { /* 并发建列时忽略 */ }
      }
    }
  } catch (Throwable $e) { return; }
}

// SEO 文章表（/guides）：只新建表，不改旧表；接收接口写入前调用一次。
// 与 ensure_tool_vote_tables() 同一模式；另有 api/migrations/2026-12-02-seo-articles.sql 可手工执行。
function ensure_seo_articles_table(): void {
  $pdo = db();
  $mysql = !db_is_sqlite();
  $id = $mysql ? 'INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY' : 'INTEGER PRIMARY KEY AUTOINCREMENT';
  $ai = $mysql ? 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci' : '';
  $ts = $mysql ? 'DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP' : "TEXT NOT NULL DEFAULT (datetime('now'))";
  $tsUpd = $mysql ? 'DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP' : "TEXT NOT NULL DEFAULT (datetime('now'))";
  $sqls = [
    "CREATE TABLE IF NOT EXISTS seo_articles (id $id, slug VARCHAR(120) NOT NULL, site_id VARCHAR(40) NOT NULL DEFAULT 'tools', " .
    "status VARCHAR(16) NOT NULL DEFAULT 'draft', title VARCHAR(200) NOT NULL, meta_title VARCHAR(200) NOT NULL DEFAULT '', " .
    "meta_description VARCHAR(300) NOT NULL DEFAULT '', focus_keyword VARCHAR(120) NOT NULL DEFAULT '', " .
    "featured_image_url VARCHAR(500) NOT NULL DEFAULT '', featured_image_alt VARCHAR(200) NOT NULL DEFAULT '', " .
    "featured_image_credit VARCHAR(200) NOT NULL DEFAULT '', content_html MEDIUMTEXT NOT NULL, " .
    "faq_json TEXT NOT NULL DEFAULT '[]', tags_json TEXT NOT NULL DEFAULT '[]', published_at DATETIME NULL, " .
    "created_at $ts, updated_at $tsUpd) $ai",
    'CREATE UNIQUE INDEX idx_seo_articles_slug ON seo_articles (slug)',
    'CREATE INDEX idx_seo_articles_list ON seo_articles (site_id, status, published_at)',
  ];
  foreach ($sqls as $sql) { try { $pdo->exec($sql); } catch (Throwable $e) { /* 已存在时忽略 */ } }
}

// P6 点赞与浏览表：只新建表，不改旧表；调用方在写入前调用一次。
function ensure_tool_vote_tables(): void {
  $pdo = db();
  $mysql = !db_is_sqlite();
  $id = $mysql ? 'INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY' : 'INTEGER PRIMARY KEY AUTOINCREMENT';
  $ai = $mysql ? 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci' : '';
  $ts = $mysql ? 'DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP' : "TEXT NOT NULL DEFAULT (datetime('now'))";
  $sqls = [
    "CREATE TABLE IF NOT EXISTS tool_votes (id $id, tool_id VARCHAR(80) NOT NULL, voter_hash CHAR(32) NOT NULL DEFAULT '', created_at $ts) $ai",
    "CREATE TABLE IF NOT EXISTS tool_views (id $id, tool_id VARCHAR(80) NOT NULL, view_hash CHAR(32) NOT NULL DEFAULT '', created_at $ts) $ai",
    'CREATE INDEX idx_votes_tool ON tool_votes (tool_id)',
    'CREATE INDEX idx_views_tool ON tool_views (tool_id)',
  ];
  foreach ($sqls as $sql) { try { $pdo->exec($sql); } catch (Throwable $e) { /* 已存在时忽略 */ } }
}
