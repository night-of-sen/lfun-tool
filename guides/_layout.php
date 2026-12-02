<?php
// /guides 共享外壳：与构建产物（index.html 等）同一套顶栏 / 页脚 / 样式，
// 这样 SEO 文章页在视觉上与站内其他页面一致。
// 注意：构建产物里没有指向 /guides/ 的链接（seo-audit.mjs 只认静态页，
// /guides/ 是 PHP 动态页，进构建产物会把“死内链”检查拖垮）；
// /guides/ 的发现入口是 sitemap-guides.xml 与站内面包屑。
declare(strict_types=1);
require_once __DIR__ . '/../api/lib/util.php';

function guides_site_url(): string {
  return rtrim((string) cfg('site_url'), '/');
}

// 正文纯文本摘要（meta description 缺失时的回落）
function guides_excerpt(string $html, int $len = 160): string {
  $t = html_entity_decode(strip_tags($html), ENT_QUOTES, 'UTF-8');
  $t = trim((string) preg_replace('/\s+/u', ' ', $t));
  return mb_substr($t, 0, $len);
}

// $o: title, description, canonical, og_type, og_title, og_description, og_url, og_image, extra（head 内原样输出的 HTML，如 JSON-LD）
function guides_head(array $o): void {
  $title = (string) ($o['title'] ?? 'Guides · Open Source Toolkit');
  $desc = (string) ($o['description'] ?? '');
  $canonical = (string) ($o['canonical'] ?? guides_site_url() . '/guides/');
  $og_type = (string) ($o['og_type'] ?? 'website');
  $og_title = (string) ($o['og_title'] ?? $title);
  $og_desc = (string) ($o['og_description'] ?? $desc);
  $og_url = (string) ($o['og_url'] ?? $canonical);
  $og_image = (string) ($o['og_image'] ?? guides_site_url() . '/og.png');
  $extra = (string) ($o['extra'] ?? '');
  $site = guides_site_url();
  echo '<!doctype html>' . "\n";
  echo '<html lang="en" data-theme="dark">' . "\n";
  echo '<head>' . "\n";
  echo '<meta charset="utf-8">' . "\n";
  echo '<meta name="viewport" content="width=device-width, initial-scale=1">' . "\n";
  echo '<!-- Google tag (gtag.js) -->' . "\n";
  echo '<script async src="https://www.googletagmanager.com/gtag/js?id=G-573M99RHVE"></script>' . "\n";
  echo '<script>' . "\n";
  echo '  window.dataLayer = window.dataLayer || [];' . "\n";
  echo '  function gtag(){dataLayer.push(arguments);}' . "\n";
  echo "  gtag('js', new Date());" . "\n";
  echo "\n";
  echo "  gtag('config', 'G-573M99RHVE');" . "\n";
  echo '</script>' . "\n";
  echo '<title>' . h($title) . '</title>' . "\n";
  if ($desc !== '') { echo '<meta name="description" content="' . h($desc) . '">' . "\n"; }
  echo '<meta name="theme-color" content="#0b0b0b">' . "\n";
  echo '<link rel="canonical" href="' . h($canonical) . '">' . "\n";
  echo '<meta property="og:type" content="' . h($og_type) . '">' . "\n";
  echo '<meta property="og:title" content="' . h($og_title) . '">' . "\n";
  if ($og_desc !== '') { echo '<meta property="og:description" content="' . h($og_desc) . '">' . "\n"; }
  echo '<meta property="og:url" content="' . h($og_url) . '">' . "\n";
  echo '<meta property="og:image" content="' . h($og_image) . '">' . "\n";
  echo '<meta property="og:site_name" content="Open Source Toolkit">' . "\n";
  echo '<meta name="twitter:card" content="summary_large_image">' . "\n";
  if ($extra !== '') { echo $extra . "\n"; }
  echo '<link rel="icon" href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>🧰</text></svg>">' . "\n";
  echo '<link rel="stylesheet" href="/styles.css">' . "\n";
  echo '<script>window.__LANG__="en";</script>' . "\n";
  echo '</head>' . "\n";
}

function guides_open(array $head): void {
  guides_head($head);
  echo '<body>' . "\n";
  echo '<div class="app-frame">' . "\n";
  echo "\n";
  echo '<div class="news-top">' . "\n";
  echo '  <div class="news-text"><strong>Weekly digest</strong><span>One email a week: top 5 new tools + trending stars. Unsubscribe anytime.</span></div>' . "\n";
  echo '<form class="news-form" data-news-form data-ctx="top" method="POST" action="/api/subscribe.php">' . "\n";
  echo '  <input type="text" name="_hp" class="hp" tabindex="-1" autocomplete="off">' . "\n";
  echo '  <div class="news-row">' . "\n";
  echo '    <input type="email" name="email" required placeholder="you@example.com" aria-label="Weekly digest">' . "\n";
  echo '    <button type="submit" class="btn-primary">Subscribe</button>' . "\n";
  echo '  </div>' . "\n";
  echo '  <p class="news-msg" data-news-msg aria-live="polite" hidden></p>' . "\n";
  echo '</form>' . "\n";
  echo '</div>' . "\n";
  echo '<header class="topbar">' . "\n";
  echo '  <div class="topbar-inner">' . "\n";
  echo '    <a class="brand" href="/">' . "\n";
  echo '      <span class="brand-mark">🧰</span>' . "\n";
  echo '      <div>' . "\n";
  echo '        <span class="brand-name">Open Source Toolkit</span>' . "\n";
  echo '        <p class="brand-sub">online, self-hosted, desktop, CLI</p>' . "\n";
  echo '      </div>' . "\n";
  echo '    </a>' . "\n";
  echo '    <nav class="topnav">' . "\n";
  echo '      <a class="nav-item" href="/"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/></svg>Home</a>' . "\n";
  echo '      <a class="nav-item" href="/online/"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2 4.5 13H11l-1 9 8.5-11H12l1-9z"/></svg>Online tools</a>' . "\n";
  echo '      <a class="nav-item" href="/categories/"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>Categories</a>' . "\n";
  echo '      <a class="nav-item" href="/about/"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 7.5h.01"/></svg>About</a>' . "\n";
  echo '      <a class="nav-item" href="/submit/"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8v8"/><path d="M8 12h8"/></svg>Submit a tool</a>' . "\n";
  echo '      <a class="nav-item" href="/partner/"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/><path d="M3 13h18"/></svg>Partnerships</a>' . "\n";
  echo '      <a class="nav-item" href="/news/"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h4v4H7z"/><path d="M14 8h3"/><path d="M14 11h3"/><path d="M7 15h10"/></svg>News</a>' . "\n";
  echo '      <a class="nav-item" href="https://globalfacthub.com" target="_blank" rel="noopener"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M19 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h6"/></svg>GlobalFactHub</a>' . "\n";
  echo '    </nav>' . "\n";
  echo '    <div class="topbar-actions">' . "\n";
  echo '      <a class="btn-primary topbar-submit" href="/submit/">Submit your tool</a>' . "\n";
  echo '      <a class="btn-ghost" href="/zh/">中文</a>' . "\n";
  echo '      <button id="theme-toggle" class="btn-ghost" title="Toggle theme">🌙</button>' . "\n";
  echo '    </div>' . "\n";
  echo '  </div>' . "\n";
  echo '</header>' . "\n";
  echo "\n";
  echo '<main class="wrap">' . "\n";
}

function guides_close(): void {
  echo '</main>' . "\n";
  echo '</div>' . "\n";
  echo "\n";
  echo '<footer class="footer wrap">' . "\n";
  echo '  <p>Open Source Toolkit · Star counts change over time; synced weekly by GitHub Actions.</p>' . "\n";
  echo '  <p class="footer-links"><a href="/online/">Online tools</a><a href="/categories/">All categories</a><a href="/about/">About</a><a href="/partner/">Partnerships</a><a href="/news/">News</a><a href="/submit/">Submit a tool</a><a href="/disclaimer/">Disclaimer</a><a href="/zh/">中文</a></p>' . "\n";
  echo '  <p class="footer-disclosure">Some outbound links on this site are affiliate links. They never affect ranking or inclusion.</p>' . "\n";
  echo '</footer>' . "\n";
  echo '<script>(function(){' . "\n";
  echo 'var OK="Confirmation email sent — click the link in it to finish subscribing.",ALREADY="This email is already subscribed.",ERR="Subscription failed, please try again later.";' . "\n";
  echo 'function stamp(){try{localStorage.setItem(\'nl_ts\',String(Date.now()));}catch(e){}}' . "\n";
  echo 'function bind(form){' . "\n";
  echo 'var msg=form.querySelector(\'[data-news-msg]\');' . "\n";
  echo 'form.addEventListener(\'submit\',function(ev){' . "\n";
  echo 'ev.preventDefault();' . "\n";
  echo 'fetch(form.action,{method:\'POST\',body:new FormData(form),credentials:\'same-origin\'})' . "\n";
  echo '.then(function(r){return r.json().then(function(d){return{ok:r.ok&&d&&d.ok,already:!!(d&&d.already),err:d&&d.error};});})' . "\n";
  echo '.then(function(res){' . "\n";
  echo 'msg.hidden=false;' . "\n";
  echo 'if(res.ok){msg.textContent=res.already?ALREADY:OK;msg.className=\'news-msg ok\';stamp();form.querySelector(\'input[type=email]\').value=\'\';}' . "\n";
  echo 'else{msg.textContent=res.err||ERR;msg.className=\'news-msg err\';}' . "\n";
  echo '})' . "\n";
  echo '.catch(function(){msg.hidden=false;msg.textContent=ERR;msg.className=\'news-msg err\';});' . "\n";
  echo '});}' . "\n";
  echo 'var forms=document.querySelectorAll(\'[data-news-form]\');' . "\n";
  echo 'for(var i=0;i<forms.length;i++)bind(forms[i]);' . "\n";
  echo 'var pop=document.querySelector(\'[data-news-popup]\');' . "\n";
  echo 'if(pop){' . "\n";
  echo 'var last=0;try{last=parseInt(localStorage.getItem(\'nl_ts\')||\'0\',10)||0;}catch(e){}' . "\n";
  echo 'function hide(){pop.hidden=true;stamp();}' . "\n";
  echo 'var closeBtn=pop.querySelector(\'[data-news-close]\');' . "\n";
  echo 'if(closeBtn)closeBtn.addEventListener(\'click\',hide);' . "\n";
  echo 'pop.addEventListener(\'click\',function(ev){if(ev.target===pop)hide();});' . "\n";
  echo 'if(Date.now()-last>30*24*3600*1000){setTimeout(function(){pop.hidden=false;},10000);}' . "\n";
  echo '}' . "\n";
  echo '})();</script>' . "\n";
  echo '<div class="news-popup" data-news-popup hidden>' . "\n";
  echo '  <div class="news-popup-card" role="dialog" aria-modal="true" aria-label="Weekly digest">' . "\n";
  echo '    <button class="news-popup-close" data-news-close aria-label="✕">✕</button>' . "\n";
  echo '    <h3>Weekly digest</h3>' . "\n";
  echo '    <p>One email a week: top 5 new tools + trending stars. Unsubscribe anytime.</p>' . "\n";
  echo '<form class="news-form" data-news-form data-ctx="popup" method="POST" action="/api/subscribe.php">' . "\n";
  echo '  <input type="text" name="_hp" class="hp" tabindex="-1" autocomplete="off">' . "\n";
  echo '  <div class="news-row">' . "\n";
  echo '    <input type="email" name="email" required placeholder="you@example.com" aria-label="Weekly digest">' . "\n";
  echo '    <button type="submit" class="btn-primary">Subscribe</button>' . "\n";
  echo '  </div>' . "\n";
  echo '  <p class="news-msg" data-news-msg aria-live="polite" hidden></p>' . "\n";
  echo '</form>' . "\n";
  echo '  </div>' . "\n";
  echo '</div>' . "\n";
  echo '<script src="/app.js"></script>' . "\n";
  echo '</div>' . "\n";
  echo '</body>' . "\n";
  echo '</html>' . "\n";
}
