<?php
// 公共工具：JSON 响应、IP 哈希、限流、蜜罐、管理员鉴权、CSRF
declare(strict_types=1);
require_once __DIR__ . '/config.php';

function json_out($data, int $code = 200): void {
  http_response_code($code);
  header('Content-Type: application/json; charset=utf-8');
  header('Cache-Control: no-store, no-cache, must-revalidate');
  header('X-Content-Type-Options: nosniff');
  echo json_encode($data, JSON_UNESCAPED_UNICODE);
  exit;
}

function fail(string $msg, int $code = 400): void {
  json_out(['ok' => false, 'error' => $msg], $code);
}

function post_str(string $key, int $max = 300): string {
  $v = $_POST[$key] ?? '';
  if (!is_string($v)) { return ''; }
  $v = trim($v);
  $v = str_replace(["\r", "\0"], '', $v);
  return mb_substr($v, 0, $max);
}

function valid_email(string $e): bool {
  return (bool) filter_var($e, FILTER_VALIDATE_EMAIL) && strlen($e) <= 200;
}

// 隐私：IP 只存 hash，不存原文（PRD §10）
// 使用 client_ip() 而非硬读 REMOTE_ADDR，避免挂了 Cloudflare/反向代理后全站访客共用同一代理 IP
function client_ip_hash(): string {
  $ip = client_ip();
  if ($ip === '') { $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? ''); }
  $salt = (string) cfg('db_pass') . '|lfun-ip';
  return substr(hash('sha256', $salt . $ip), 0, 32);
}

// 仅允许 http/https 外链，防止开放重定向或 javascript:/data: 注入
function is_http_url(string $url): bool {
  if ($url === '' || strlen($url) > 2000) { return false; }
  if (preg_match('/[\r\n]/', $url)) { return false; }
  $parts = parse_url($url);
  if (!is_array($parts)) { return false; }
  $scheme = strtolower((string) ($parts['scheme'] ?? ''));
  return ($scheme === 'http' || $scheme === 'https') && !empty($parts['host']);
}

// 提交时的客户端 IP：CDN/代理在前时优先取其转发的客户端 IP；仅用于国家解析与限流哈希，不入库
function client_ip(): string {
  $candidates = [];
  if (!empty($_SERVER['HTTP_CF_CONNECTING_IP'])) { $candidates[] = (string) $_SERVER['HTTP_CF_CONNECTING_IP']; }
  if (!empty($_SERVER['HTTP_X_FORWARDED_FOR'])) {
    foreach (explode(',', (string) $_SERVER['HTTP_X_FORWARDED_FOR']) as $part) { $candidates[] = trim($part); }
  }
  $candidates[] = (string) ($_SERVER['REMOTE_ADDR'] ?? '');
  foreach ($candidates as $ip) {
    if (filter_var($ip, FILTER_VALIDATE_IP)) { return $ip; }
  }
  return '';
}

// 机器人 / 爬虫 / 探针 User-Agent 识别：用于过滤广告曝光与点击统计中的非人类流量
function is_bot_request(): bool {
  $ua = trim((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''));
  if ($ua === '' || strlen($ua) < 12) { return true; }
  return (bool) preg_match(
    '/(bot|crawler|spider|slurp|bingpreview|facebookexternalhit|twitterbot|linkedinbot|discordbot|telegrambot|whatsapp|slackbot|applebot|yandex|baiduspider|sogou|bytespider|semrush|ahrefs|mj12bot|dotbot|petalbot|gptbot|claudebot|perplexity|ccbot|headlesschrome|phantomjs|puppeteer|playwright|selenium|python-requests|python-urllib|curl\/|wget\/|go-http-client|java\/|okhttp|axios\/|node-fetch|libwww|scrapy|httpclient|lighthouse|pagespeed|gtmetrix|pingdom|uptimerobot|statuscake|datadog|newrelic)/i',
    $ua
  );
}

// IP 归属国家（ip-api.com 免费接口，无 key）：失败、内网 IP、接口不可用时返回 ''，绝不阻塞提交
function ip_country(string $ip): string {
  if ($ip === '' || !filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) { return ''; }
  $ctx = stream_context_create(['http' => ['timeout' => 2, 'ignore_errors' => true]]);
  $raw = @file_get_contents('http://ip-api.com/json/' . urlencode($ip) . '?fields=status,country', false, $ctx);
  if ($raw === false) { return ''; }
  $data = json_decode($raw, true);
  if (!is_array($data) || ($data['status'] ?? '') !== 'success') { return ''; }
  return mb_substr(trim((string) ($data['country'] ?? '')), 0, 80);
}

// 简易限流：同一 IP 在 $window 秒内最多 $limit 次
function rate_limit(string $bucket, int $limit, int $window = 3600): void {
  $dir = sys_get_temp_dir() . '/lfun-rate';
  if (!is_dir($dir)) { @mkdir($dir, 0700, true); }
  $file = $dir . '/' . $bucket . '-' . substr(client_ip_hash(), 0, 16) . '.json';
  $now = time();
  $hits = [];
  if (is_file($file)) {
    $raw = @file_get_contents($file);
    $decoded = json_decode((string) $raw, true);
    if (is_array($decoded)) { $hits = $decoded; }
  }
  $hits = array_values(array_filter($hits, fn($t) => is_int($t) && $t > $now - $window));
  if (count($hits) >= $limit) { fail('请求过于频繁，请稍后再试', 429); }
  $hits[] = $now;
  @file_put_contents($file, json_encode($hits), LOCK_EX);
}

// 蜜罐字段：正常用户看不到也不会填
function honeypot_ok(string $field = '_hp'): bool {
  return trim((string) ($_POST[$field] ?? '')) === '';
}

function start_admin_session(): void {
  if (session_status() === PHP_SESSION_ACTIVE) { return; }
  $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
    || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
  session_set_cookie_params([
    'lifetime' => 0,
    'path' => '/',
    'httponly' => true,
    'secure' => $isHttps,
    'samesite' => 'Lax',
  ]);
  session_start();
}

function require_admin(): void {
  start_admin_session();
  if (empty($_SESSION['lfun_admin'])) {
    header('Location: /admin/?need=1');
    exit;
  }
}

function admin_login(string $user, string $pass): bool {
  if (!hash_equals((string) cfg('admin_user'), $user)) { return false; }
  $hash = (string) cfg('admin_pass_hash');
  if ($hash === '') { return false; }
  return password_verify($pass, $hash);
}

function csrf_token(): string {
  start_admin_session();
  if (empty($_SESSION['csrf'])) { $_SESSION['csrf'] = bin2hex(random_bytes(16)); }
  return $_SESSION['csrf'];
}

function csrf_check(): void {
  start_admin_session();
  $sent = (string) ($_POST['csrf'] ?? '');
  if (empty($_SESSION['csrf']) || !hash_equals((string) $_SESSION['csrf'], $sent)) {
    fail('CSRF 校验失败，请刷新页面重试', 403);
  }
}

function h(?string $s): string { return htmlspecialchars((string) $s, ENT_QUOTES, 'UTF-8'); }
