<?php
// GitHub OAuth 登录：GET（无 code）跳转授权；GET ?code&state 回调。
// 只读取 GitHub 登录名和已验证的主邮箱；登录后把仓库 owner 与登录名一致的投稿标记为"已验证归属"。
declare(strict_types=1);
require_once __DIR__ . '/lib/user.php';

$cid = (string) cfg('github_client_id');
$secret = (string) cfg('github_client_secret');
if ($cid === '' || $secret === '') { fail('GitHub 登录尚未配置', 503); }
start_user_session();
$site = rtrim((string) cfg('site_url'), '/');

function gh_http(string $url, array $headers, ?array $post = null): ?array {
  $ch = curl_init($url);
  curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 15,
    CURLOPT_HTTPHEADER => array_merge(['Accept: application/json', 'User-Agent: tools.lfun.cloud'], $headers)]);
  if ($post !== null) { curl_setopt($ch, CURLOPT_POST, true); curl_setopt($ch, CURLOPT_POSTFIELDS, http_build_query($post)); }
  $res = curl_exec($ch);
  $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
  curl_close($ch);
  $j = $res !== false && $code === 200 ? json_decode((string) $res, true) : null;
  return is_array($j) ? $j : null;
}

if (isset($_GET['error'])) {
  header('Location: /account/');
  exit;
}

if (!isset($_GET['code'])) {
  rate_limit('gh_oauth', 20, 3600);
  $_SESSION['gh_state'] = bin2hex(random_bytes(16));
  header('Location: https://github.com/login/oauth/authorize?' . http_build_query([
    'client_id' => $cid, 'redirect_uri' => $site . '/api/github-oauth.php',
    'scope' => 'read:user user:email', 'state' => $_SESSION['gh_state'],
  ]));
  exit;
}

$state = (string) ($_GET['state'] ?? '');
if (empty($_SESSION['gh_state']) || !hash_equals((string) $_SESSION['gh_state'], $state)) { fail('state 校验失败，请重新登录', 400); }
unset($_SESSION['gh_state']);

$tok = gh_http('https://github.com/login/oauth/access_token', [], [
  'client_id' => $cid, 'client_secret' => $secret, 'code' => (string) $_GET['code'], 'redirect_uri' => $site . '/api/github-oauth.php',
]);
$access = (string) ($tok['access_token'] ?? '');
if ($access === '') { fail('GitHub 授权失败', 400); }
$auth = ['Authorization: Bearer ' . $access];
$gu = gh_http('https://api.github.com/user', $auth);
$login = (string) ($gu['login'] ?? '');
$emails = gh_http('https://api.github.com/user/emails', $auth);
$email = '';
foreach ((array) ($emails ?? []) as $e) {
  if (!empty($e['primary']) && !empty($e['verified'])) { $email = strtolower((string) $e['email']); break; }
}
if ($login === '' || !valid_email($email)) { fail('无法获取 GitHub 已验证邮箱', 400); }

try { ensure_schema(); ensure_user_tables(); } catch (Throwable $e) { fail('服务暂不可用', 503); }
$pdo = db();
$st = $pdo->prepare('SELECT * FROM users WHERE email = ?');
$st->execute([$email]);
$user = $st->fetch();
if (!$user) { $pdo->prepare('INSERT INTO users (email) VALUES (?)')->execute([$email]); $st->execute([$email]); $user = $st->fetch(); }
$pdo->prepare('UPDATE users SET github_login = ?, last_login = ? WHERE id = ?')->execute([$login, date('Y-m-d H:i:s'), $user['id']]);
$pdo->prepare('UPDATE submissions SET user_id = ? WHERE user_id IS NULL AND LOWER(contact_email) = ?')->execute([$user['id'], $email]);
claim_by_github((int) $user['id'], $login);

session_regenerate_id(true);
$_SESSION['uid'] = (int) $user['id'];
$_SESSION['ucsrf'] = bin2hex(random_bytes(16));
header('Location: /account/');
