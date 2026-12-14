<?php
// 配置载入：优先 config.local.php（不提交），其次环境变量。
// 生产环境请复制 config.local.example.php 为 config.local.php 并填好凭据。
declare(strict_types=1);

function cfg(?string $key = null) {
  static $conf = null;
  if ($conf === null) {
    $conf = [
      'db_dsn'   => getenv('LFUN_DB_DSN') ?: '',
      'db_user'  => getenv('LFUN_DB_USER') ?: '',
      'db_pass'  => getenv('LFUN_DB_PASS') ?: '',
      'site_url' => getenv('LFUN_SITE_URL') ?: 'https://lfun.cloud',
      'admin_user' => getenv('LFUN_ADMIN_USER') ?: 'admin',
      // password_hash() 生成的串；明文密码不落盘
      'admin_pass_hash' => getenv('LFUN_ADMIN_PASS_HASH') ?: '',
      'mail_from' => getenv('LFUN_MAIL_FROM') ?: 'noreply@lfun.cloud',
      'notify_to' => getenv('LFUN_NOTIFY_TO') ?: '',
      // mail() | resend
      'mail_driver' => getenv('LFUN_MAIL_DRIVER') ?: 'mail',
      'resend_key'  => getenv('LFUN_RESEND_KEY') ?: '',
      // DeepSeek：仅服务端使用（分享文案）。GitHub Secrets 只在 Actions 内可用，线上需在 config.local.php 单独配置
      'deepseek_api_key' => getenv('LFUN_DEEPSEEK_API_KEY') ?: '',
      // GitHub OAuth App（可选）：回调地址 https://lfun.cloud/api/github-oauth.php
      'github_client_id' => getenv('LFUN_GITHUB_CLIENT_ID') ?: '',
      'github_client_secret' => getenv('LFUN_GITHUB_CLIENT_SECRET') ?: '',
      'selftest_token' => getenv('LFUN_SELFTEST_TOKEN') ?: '',
      // SEO 文章接收接口令牌：POST /api/v1/seo/ingest 用 Bearer 校验；未设置时接口一律 401
      'seo_ingest_token' => getenv('SEO_INGEST_TOKEN') ?: '',
      // 本站的 site_id：/guides 与 sitemap-guides.xml 只展示与之匹配的文章
      'site_id' => getenv('LFUN_SITE_ID') ?: 'tools',
      'debug' => false,
    ];
    $local = __DIR__ . '/../../config.local.php';
    if (is_file($local)) {
      $extra = require $local;
      if (is_array($extra)) { $conf = array_merge($conf, $extra); }
    }
  }
  if ($key === null) { return $conf; }
  return $conf[$key] ?? null;
}
