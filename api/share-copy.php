<?php
// POST /api/share-copy.php  tool_id,name,desc,repo,stars,platform,lang[,refresh=1]
// 优先级：
// 1. 若未强制刷新且 data/share-copy.json 中存在 GitHub Actions 用 DeepSeek 预制的文案 → 直接返回（source=deepseek_preset）
// 2. 若服务器 config.local.php 也配置了 deepseek_api_key → 实时调用 DeepSeek（source=deepseek）
// 3. 否则退回预制文案或固定模板（source=template）
declare(strict_types=1);
require_once __DIR__ . '/lib/config.php';
require_once __DIR__ . '/lib/util.php';

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') { fail('仅支持 POST', 405); }
rate_limit('share_copy', 30, 3600);

$platforms = ['x', 'xiaohongshu', 'jike', 'reddit', 'linkedin', 'wechat', 'telegram'];
$platform = (string) ($_POST['platform'] ?? 'x');
if (!in_array($platform, $platforms, true)) { fail('platform 不正确', 400); }
$lang = (($_POST['lang'] ?? 'zh') === 'en') ? 'en' : 'zh';
$toolId = preg_replace('/[^a-z0-9._-]/i', '', (string) ($_POST['tool_id'] ?? ''));
$name = post_str('name', 80);
$desc = post_str('desc', 300);
$repo = post_str('repo', 120);
$stars = max(0, (int) ($_POST['stars'] ?? 0));
$refresh = (string) ($_POST['refresh'] ?? '') === '1';
if ($toolId === '' || $name === '') { fail('缺少工具信息', 400); }

$site = rtrim((string) cfg('site_url'), '/');
$url = $site . ($lang === 'zh' ? '/zh' : '') . '/tool/' . $toolId . '/';

function preset_copy(string $toolId, string $lang, string $platform, string $url): ?string {
  static $cache = null;
  if ($cache === null) {
    $file = __DIR__ . '/../data/share-copy.json';
    $raw = is_file($file) ? @file_get_contents($file) : false;
    $dec = $raw !== false ? json_decode($raw, true) : null;
    $cache = is_array($dec['items'] ?? null) ? $dec['items'] : [];
  }
  $bucket = $cache[$toolId][$lang] ?? null;
  if (!is_array($bucket)) { return null; }
  $slot = $platform;
  if (!isset($bucket[$slot])) {
    $slot = $lang === 'zh' ? 'pro' : 'casual';
  }
  $txt = trim((string) ($bucket[$slot] ?? ''));
  if ($txt === '') { return null; }
  return strpos($txt, $url) === false ? $txt . "\n" . $url : $txt;
}

function fallback_copy(string $p, string $lang, string $name, string $desc, int $stars, string $url): string {
  $s = $stars > 0 ? ($lang === 'zh' ? "（GitHub {$stars} Stars）" : " ({$stars} GitHub stars)") : '';
  if ($lang === 'zh') {
    return match ($p) {
      'xiaohongshu' => "挖到一个好用的开源工具：{$name}{$s}\n{$desc}\n\n详情和部署方式见 tools.lfun.cloud\n#开源工具 #效率工具 #AI工具\n{$url}",
      'jike' => "发现一个值得收藏的开源项目：{$name}{$s}。{$desc}\n{$url}",
      'wechat' => "推荐一个开源工具：{$name}{$s}\n{$desc}\n{$url}",
      default => "{$name}{$s}：{$desc}\n{$url}",
    };
  }
  return match ($p) {
    'reddit' => "{$name}{$s} - {$desc}\nMore details: {$url}",
    'linkedin' => "Worth a look: {$name}{$s}. {$desc}\nDetails and setup notes: {$url}",
    default => "{$name}{$s}: {$desc}\n{$url}",
  };
}

$preset = preset_copy($toolId, $lang, $platform, $url);
$copy = $preset ?? fallback_copy($platform, $lang, $name, $desc, $stars, $url);
$source = $preset !== null ? 'deepseek_preset' : 'template';

$key = (string) cfg('deepseek_api_key');
if ($key !== '' && function_exists('curl_init') && ($refresh || $preset === null)) {
  $styles = [
    'x' => 'X/Twitter, under 230 characters, punchy, max 2 hashtags',
    'xiaohongshu' => '小红书 post: catchy title line, short bullet highlights, 3-5 hashtags, friendly tone',
    'jike' => '即刻 post, casual and concise, no hashtag spam',
    'reddit' => 'Reddit post title + 2 sentence body, understated, no marketing hype',
    'linkedin' => 'LinkedIn post, professional, 3 short paragraphs max',
    'wechat' => '微信朋友圈/群分享，2-3 句，亲切',
    'telegram' => 'Telegram channel post, short, one emoji-free line plus link',
  ];
  $sys = 'You write social media share copy for an open-source tool directory. Use ONLY the facts provided; never invent features, numbers or claims. Write in ' .
    ($lang === 'zh' ? 'Simplified Chinese' : 'English') . '. Style: ' . $styles[$platform] . '. Always include the URL exactly once. Output the post text only.';
  $user = json_encode(['name' => $name, 'description' => $desc, 'repo' => $repo, 'github_stars' => $stars, 'url' => $url], JSON_UNESCAPED_UNICODE);
  $ch = curl_init('https://api.deepseek.com/chat/completions');
  curl_setopt_array($ch, [
    CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 20,
    CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'Authorization: Bearer ' . $key],
    CURLOPT_POSTFIELDS => json_encode(['model' => 'deepseek-chat', 'temperature' => 0.7, 'max_tokens' => 400,
      'messages' => [['role' => 'system', 'content' => $sys], ['role' => 'user', 'content' => $user]]]),
  ]);
  $res = curl_exec($ch);
  $http = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
  curl_close($ch);
  if ($res !== false && $http === 200) {
    $txt = trim((string) (json_decode((string) $res, true)['choices'][0]['message']['content'] ?? ''));
    if ($txt !== '' && mb_strlen($txt) < 1500) {
      if (strpos($txt, $url) === false) { $txt .= "\n" . $url; }
      $copy = $txt; $source = 'deepseek';
    }
  }
}
json_out(['ok' => true, 'platform' => $platform, 'copy' => $copy, 'source' => $source, 'url' => $url]);
