<?php
// /guides/ 公共页壳：对齐主站 Aurora Liquid Glass 亮色视觉、零 emoji、含 GA4 / AdSense（404/503 错误页自动禁用广告）与隐私政策页脚。
declare(strict_types=1);
require_once __DIR__ . '/../api/lib/config.php';

function h(string $s): string {
  return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function guides_site_url(): string {
  return rtrim((string) cfg('site_url'), '/');
}

function guides_excerpt(string $html, int $len = 160): string {
  $t = trim(preg_replace('/\s+/u', ' ', strip_tags($html)) ?? '');
  return mb_substr($t, 0, $len);
}

// $o: title, description, canonical, og_type, og_title, og_description, og_url, og_image, extra, no_ads, noindex
function guides_head(array $o): void {
  $title = (string) ($o['title'] ?? 'Guides · Open Source Toolkit');
  $desc = (string) ($o['description'] ?? '');
  $site = guides_site_url();
  $canonical = (string) ($o['canonical'] ?? $site . '/guides/');
  $og_type = (string) ($o['og_type'] ?? 'website');
  $og_title = (string) ($o['og_title'] ?? $title);
  $og_desc = (string) ($o['og_description'] ?? $desc);
  $og_url = (string) ($o['og_url'] ?? $canonical);
  $og_image = (string) ($o['og_image'] ?? '');
  $extra = (string) ($o['extra'] ?? '');
  $no_ads = !empty($o['no_ads']);
  $noindex = !empty($o['noindex']);
  $favicon = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%232563eb'/%3E%3Cpath d='M9 22V10h4v8h9v4H9z' fill='%23fff'/%3E%3C/svg%3E";

  echo '<!doctype html>' . "\n";
  echo '<html lang="en" data-theme="light" data-palette="aurora">' . "\n";
  echo '<head>' . "\n";
  echo '<meta charset="utf-8">' . "\n";
  echo '<meta name="viewport" content="width=device-width,initial-scale=1">' . "\n";
  echo '<!-- Google tag (gtag.js) -->' . "\n";
  echo '<script async src="https://www.googletagmanager.com/gtag/js?id=G-573M99RHVE"></script>' . "\n";
  echo '<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag("js",new Date());gtag("config","G-573M99RHVE");</script>' . "\n";
  if (!$no_ads) {
    echo '<meta name="google-adsense-account" content="ca-pub-9713722525832645">' . "\n";
    echo '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-9713722525832645" crossorigin="anonymous"></script>' . "\n";
  }
  echo '<title>' . h($title) . '</title>' . "\n";
  if ($desc !== '') { echo '<meta name="description" content="' . h($desc) . '">' . "\n"; }
  if ($noindex) { echo '<meta name="robots" content="noindex, follow">' . "\n"; }
  echo '<link rel="canonical" href="' . h($canonical) . '">' . "\n";
  echo '<meta property="og:type" content="' . h($og_type) . '">' . "\n";
  echo '<meta property="og:site_name" content="Open Source Toolkit">' . "\n";
  echo '<meta property="og:title" content="' . h($og_title) . '">' . "\n";
  if ($og_desc !== '') { echo '<meta property="og:description" content="' . h($og_desc) . '">' . "\n"; }
  echo '<meta property="og:url" content="' . h($og_url) . '">' . "\n";
  if ($og_image !== '') {
    echo '<meta property="og:image" content="' . h($og_image) . '">' . "\n";
    echo '<meta name="twitter:card" content="summary_large_image">' . "\n";
  } else {
    echo '<meta name="twitter:card" content="summary">' . "\n";
  }
  echo '<meta name="twitter:title" content="' . h($og_title) . '">' . "\n";
  if ($og_desc !== '') { echo '<meta name="twitter:description" content="' . h($og_desc) . '">' . "\n"; }
  echo '<link rel="icon" href="' . $favicon . '">' . "\n";
  echo '<script>!function(){try{var p=localStorage.getItem("lfun:palette");if(p==="aurora"||p==="mint"||p==="peach")document.documentElement.setAttribute("data-palette",p);}catch(e){}}();</script>' . "\n";
  echo '<link rel="stylesheet" href="/styles.css">' . "\n";
  if ($extra !== '') { echo $extra . "\n"; }
  echo '</head>' . "\n";
}

function guides_open(array $head): void {
  guides_head($head);
  echo '<body data-lang="en" data-nav="guides" data-palette="aurora">' . "\n";
  echo '<div class="aurora-bg" aria-hidden="true"><div class="aurora-orb orb-1"></div><div class="aurora-orb orb-2"></div><div class="aurora-orb orb-3"></div></div>' . "\n";
  echo '<div class="guide-shell">' . "\n";
  echo '  <header class="guide-topbar">' . "\n";
  echo '    <div class="guide-topbar-inner">' . "\n";
  echo '      <a class="guide-brand" href="/">' . "\n";
  echo '        <span class="guide-brand-mark" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M5 19V5h4v10h10v4H5z"/></svg></span>' . "\n";
  echo '        <span><strong>Open Source Toolkit</strong><small>lfun.cloud</small></span>' . "\n";
  echo '      </a>' . "\n";
  echo '      <nav class="guide-nav" aria-label="Primary">' . "\n";
  echo '        <a href="/">Home</a>' . "\n";
  echo '        <a href="/ai-agents/">AI Agents</a>' . "\n";
  echo '        <a href="/stacks/">Stacks</a>' . "\n";
  echo '        <a href="/rankings/">Rankings</a>' . "\n";
  echo '        <a href="/explore/">Explore</a>' . "\n";
  echo '        <a href="/online/">Online Tools</a>' . "\n";
  echo '        <a class="active" href="/guides/">Guides</a>' . "\n";
  echo '      </nav>' . "\n";
  echo '      <a class="btn-primary guide-submit-btn" href="/submit/">Submit Tool</a>' . "\n";
  echo '    </div>' . "\n";
  echo '  </header>' . "\n";
  echo '  <main class="guide-main" id="main-content">' . "\n";
}

function guides_close(): void {
  echo '  </main>' . "\n";
  echo '  <footer class="guide-footer">' . "\n";
  echo '    <div class="guide-footer-inner">' . "\n";
  echo '      <div class="guide-footer-links">' . "\n";
  echo '        <a href="/">Home</a>' . "\n";
  echo '        <a href="/guides/">Guides</a>' . "\n";
  echo '        <a href="/about/">About</a>' . "\n";
  echo '        <a href="/privacy/">Privacy Policy</a>' . "\n";
  echo '        <a href="/disclaimer/">Disclaimer</a>' . "\n";
  echo '        <a href="/partner/">Partner</a>' . "\n";
  echo '        <a href="/submit/">Submit</a>' . "\n";
  echo '      </div>' . "\n";
  echo '      <p class="guide-footer-note">Open Source Toolkit · lfun.cloud — Curated open-source &amp; AI creator tools.</p>' . "\n";
  echo '    </div>' . "\n";
  echo '  </footer>' . "\n";
  echo '</div>' . "\n";
  echo '</body>' . "\n";
  echo '</html>' . "\n";
}
