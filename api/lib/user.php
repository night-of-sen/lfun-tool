<?php
// 用户账号（邮箱魔法链接，无密码）。独立 session 名，与站长后台完全隔离。
declare(strict_types=1);
require_once __DIR__ . '/db.php';
require_once __DIR__ . '/util.php';

function ensure_user_tables(): void {
  $pdo = db();
  $mysql = !db_is_sqlite();
  $id = $mysql ? 'INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY' : 'INTEGER PRIMARY KEY AUTOINCREMENT';
  $ai = $mysql ? 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci' : '';
  $ts = $mysql ? 'DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP' : "TEXT NOT NULL DEFAULT (datetime('now'))";
  $tsn = $mysql ? 'DATETIME NULL' : 'TEXT NULL';
  $sqls = [
    "CREATE TABLE IF NOT EXISTS users (id $id, email VARCHAR(200) NOT NULL, created_at $ts, last_login $tsn) $ai",
    "CREATE TABLE IF NOT EXISTS login_tokens (id $id, token_hash CHAR(64) NOT NULL, email VARCHAR(200) NOT NULL, expires_at $ts, used_at $tsn, created_at $ts) $ai",
    "CREATE TABLE IF NOT EXISTS submission_edits (id $id, submission_id INT NOT NULL, user_id INT NOT NULL, fields TEXT, status VARCHAR(16) NOT NULL DEFAULT 'pending', created_at $ts) $ai",
    "CREATE TABLE IF NOT EXISTS share_presets (user_id INT NOT NULL PRIMARY KEY, preset TEXT, updated_at $ts) $ai",
    'CREATE UNIQUE INDEX idx_users_email ON users (email)',
    'CREATE INDEX idx_login_tokens_hash ON login_tokens (token_hash)',
    'CREATE INDEX idx_sub_edits_status ON submission_edits (status)',
  ];
  foreach ($sqls as $sql) { try { $pdo->exec($sql); } catch (Throwable $e) { /* 已存在 */ } }
  foreach (['users' => ['github_login' => "VARCHAR(80) NOT NULL DEFAULT ''"], 'submissions' => ['repo_verified' => 'TINYINT NOT NULL DEFAULT 0']] as $tbl => $cols) {
    foreach ($cols as $col => $def) {
      try {
        if (db_is_sqlite()) { $ex = array_column($pdo->query("PRAGMA table_info($tbl)")->fetchAll(), 'name'); }
        else { $q = $pdo->prepare('SELECT COLUMN_NAME FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?'); $q->execute([$tbl]); $ex = $q->fetchAll(PDO::FETCH_COLUMN); }
        if (!in_array($col, $ex, true)) { $pdo->exec("ALTER TABLE $tbl ADD COLUMN $col $def"); }
      } catch (Throwable $e) { /* 忽略 */ }
    }
  }
  // submissions.user_id（可空，旧投稿不受影响）
  try {
    $has = false;
    if (db_is_sqlite()) {
      foreach ($pdo->query('PRAGMA table_info(submissions)') as $c) { if (($c['name'] ?? '') === 'user_id') { $has = true; } }
    } else {
      $st = $pdo->prepare("SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'submissions' AND COLUMN_NAME = 'user_id'");
      $st->execute();
      $has = (int) $st->fetchColumn() > 0;
    }
    if (!$has) { $pdo->exec('ALTER TABLE submissions ADD COLUMN user_id INT NULL'); }
  } catch (Throwable $e) { /* 忽略 */ }
}

function start_user_session(): void {
  if (session_status() === PHP_SESSION_ACTIVE) { return; }
  $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
  session_name('lfun_user');
  session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'httponly' => true, 'secure' => $https, 'samesite' => 'Lax']);
  session_start();
}

function user_csrf(): string {
  start_user_session();
  if (empty($_SESSION['ucsrf'])) { $_SESSION['ucsrf'] = bin2hex(random_bytes(16)); }
  return $_SESSION['ucsrf'];
}

function user_csrf_check(): void {
  start_user_session();
  if (empty($_SESSION['ucsrf']) || !hash_equals((string) $_SESSION['ucsrf'], (string) ($_POST['csrf'] ?? ''))) {
    fail('CSRF 校验失败，请刷新页面重试', 403);
  }
}

function user_csrf_check_header(): void { user_csrf_check(); }

/** 创建一次性登录令牌（15 分钟），返回明文令牌；库里只存 SHA-256。 */
function create_login_token(string $email): string {
  $raw = bin2hex(random_bytes(24));
  $exp = date('Y-m-d H:i:s', time() + 900);
  db()->prepare('INSERT INTO login_tokens (token_hash, email, expires_at) VALUES (?,?,?)')
    ->execute([hash('sha256', $raw), $email, $exp]);
  return $raw;
}

/** 校验令牌并一次性消费；成功返回 user 行（首次登录自动注册并认领同邮箱投稿）。 */
function consume_login_token(string $raw): ?array {
  if (!preg_match('/^[a-f0-9]{48}$/', $raw)) { return null; }
  $pdo = db();
  $st = $pdo->prepare('SELECT id, email FROM login_tokens WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?');
  $st->execute([hash('sha256', $raw), date('Y-m-d H:i:s')]);
  $t = $st->fetch();
  if (!$t) { return null; }
  // 原子消费：并发点击两次只有一次成功
  $up = $pdo->prepare('UPDATE login_tokens SET used_at = ? WHERE id = ? AND used_at IS NULL');
  $up->execute([date('Y-m-d H:i:s'), $t['id']]);
  if ($up->rowCount() !== 1) { return null; }
  $email = strtolower((string) $t['email']);
  $u = $pdo->prepare('SELECT * FROM users WHERE email = ?');
  $u->execute([$email]);
  $user = $u->fetch();
  if (!$user) {
    $pdo->prepare('INSERT INTO users (email) VALUES (?)')->execute([$email]);
    $u->execute([$email]);
    $user = $u->fetch();
  }
  $pdo->prepare('UPDATE users SET last_login = ? WHERE id = ?')->execute([date('Y-m-d H:i:s'), $user['id']]);
  $pdo->prepare('UPDATE submissions SET user_id = ? WHERE user_id IS NULL AND LOWER(contact_email) = ?')->execute([$user['id'], $email]);
  return $user;
}

function current_user(): ?array {
  start_user_session();
  $uid = (int) ($_SESSION['uid'] ?? 0);
  if ($uid <= 0) { return null; }
  $st = db()->prepare('SELECT * FROM users WHERE id = ?');
  $st->execute([$uid]);
  return $st->fetch() ?: null;
}

/** 由仓库地址推测工具 id（与构建脚本 slugify(repoName) 一致的尽力匹配）。 */
function guess_tool_id(string $repoUrl): string {
  $path = trim((string) parse_url($repoUrl, PHP_URL_PATH), '/');
  $name = strtolower(basename($path));
  return preg_replace('/[^a-z0-9._-]+/', '-', $name) ?: '';
}

/** 仓库 URL → owner（小写），非 github.com 返回空。 */
function repo_owner(string $repoUrl): string {
  $host = strtolower((string) parse_url($repoUrl, PHP_URL_HOST));
  if ($host !== 'github.com' && $host !== 'www.github.com') { return ''; }
  $parts = explode('/', trim((string) parse_url($repoUrl, PHP_URL_PATH), '/'));
  return strtolower($parts[0] ?? '');
}

/** GitHub 登录后：把 owner 与登录名一致的仓库标记为已验证并归属该用户。 */
function claim_by_github(int $uid, string $login): void {
  $login = strtolower($login);
  $st = db()->prepare('SELECT id, repo_url, user_id FROM submissions WHERE user_id IS NULL OR user_id = ?');
  $st->execute([$uid]);
  foreach ($st->fetchAll() as $r) {
    if ($login !== '' && repo_owner((string) $r['repo_url']) === $login) {
      db()->prepare('UPDATE submissions SET user_id = ?, repo_verified = 1 WHERE id = ? AND (user_id IS NULL OR user_id = ?)')->execute([$uid, $r['id'], $uid]);
    }
  }
}
