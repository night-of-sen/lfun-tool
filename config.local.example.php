<?php
// 复制为 config.local.php 并填入真实值。此文件不提交（见 .gitignore）。
// 也可以用环境变量（LFUN_DB_DSN 等）覆盖，见 api/lib/config.php。
return [
  // Hostinger 面板里创建 MySQL 数据库后会给出这四项
  'db_dsn'  => 'mysql:host=localhost;dbname=你的库名;charset=utf8mb4',
  'db_user' => '你的用户名',
  'db_pass' => '你的密码',

  'site_url' => 'https://lfun.cloud',

  // 后台登录：用户名 + password_hash() 生成的密码散列
  // 生成方法（本地有 PHP 时）: php -r "echo password_hash('你的密码', PASSWORD_DEFAULT);"
  'admin_user' => 'admin',
  'admin_pass_hash' => '',

  // 邮件：mail() 或 resend
  'mail_driver' => 'mail',
  'mail_from'   => 'noreply@lfun.cloud',
  'notify_to'   => '你的收件邮箱',
  'resend_key'  => '',

  // 分享文案（DeepSeek）。不填则使用固定模板文案
  'deepseek_api_key' => '',

  // GitHub 登录（可选）：在 GitHub → Settings → Developer settings → OAuth Apps 创建，
  // Authorization callback URL 填 https://lfun.cloud/api/github-oauth.php
  'github_client_id' => '',
  'github_client_secret' => '',

  // 自检接口的令牌：访问 /api/selftest.php?token=xxx 时用
  'selftest_token' => '',

  // SEO 文章接收接口令牌：POST /api/v1/seo/ingest 的 Bearer Token，随机字符串，至少 32 位
  // 生成方法: php -r "echo bin2hex(random_bytes(24));"
  'seo_ingest_token' => '',

  // 本站的 site_id（/guides 与 sitemap-guides.xml 只展示这个 site_id 的文章），默认 'tools'
  'site_id' => 'tools',
];
