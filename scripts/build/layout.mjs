import {
  DOMAIN, LANGS, DEFAULT_LANG, esc, abs, otherLang,
  homePath, explorePath, categoriesPath, onlineIndexPath, compareIndexPath,
  newsPath, newsRssPath, contentPath
} from "./config.mjs";

export const ICON = {
  home: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/></svg>',
  compass: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>',
  bolt: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2 4.5 13H11l-1 9 8.5-11H12l1-9z"/></svg>',
  grid: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
  news: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h4v4H7z"/><path d="M14 8h3"/><path d="M14 11h3"/><path d="M7 15h10"/></svg>'
};

const SHARE_SVG = {
  x: '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>',
  fb: '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>',
  li: '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>'
};

export function shareButtons(ctx, lang, pageUrl, title) {
  const L = ctx.T[lang];
  const u = encodeURIComponent(pageUrl);
  const t = encodeURIComponent(title || "");
  return '<div class="share-row">' +
    '<span class="share-label">' + esc(L.share) + "</span>" +
    '<a class="share-btn" href="https://twitter.com/intent/tweet?url=' + u + "&text=" + t + '" target="_blank" rel="noopener" title="X" aria-label="X">' + SHARE_SVG.x + "</a>" +
    '<a class="share-btn" href="https://www.facebook.com/sharer/sharer.php?u=' + u + '" target="_blank" rel="noopener" title="Facebook" aria-label="Facebook">' + SHARE_SVG.fb + "</a>" +
    '<a class="share-btn" href="https://www.linkedin.com/sharing/share-offsite/?url=' + u + '" target="_blank" rel="noopener" title="LinkedIn" aria-label="LinkedIn">' + SHARE_SVG.li + "</a>" +
    '<button class="share-btn share-copy" type="button" data-share-copy="' + esc(pageUrl) + '">' + esc(L.shareCopy) + "</button>" +
    "</div>";
}

export function newsForm(ctx, lang, formCtx) {
  const L = ctx.T[lang];
  return [
    '<form class="news-form" data-news-form data-ctx="' + esc(formCtx) + '" method="POST" action="/api/subscribe.php">',
    '  <input type="text" name="_hp" class="hp" tabindex="-1" autocomplete="off">',
    '  <div class="news-row">',
    '    <input type="email" name="email" required placeholder="you@example.com" aria-label="' + esc(L.newsTitle) + '">',
    '    <button type="submit" class="btn-primary">' + esc(L.newsBtn) + "</button>",
    "  </div>",
    '  <p class="news-msg" data-news-msg aria-live="polite" hidden></p>',
    "</form>"
  ].join("\n");
}

export function head(ctx, lang, opt) {
  const L = ctx.T[lang];
  const alts = LANGS.map((l) =>
    '<link rel="alternate" hreflang="' + (l === "zh" ? "zh-CN" : "en") + '" href="' + esc(abs(opt.paths[l])) + '">'
  ).join("\n");
  const jsonld = opt.jsonld ? opt.jsonld.map((o) =>
    '<script type="application/ld+json">' + JSON.stringify(o).split("</").join("<\\/") + "</script>"
  ).join("\n") : "";

  return [
    "<!doctype html>",
    '<html lang="' + L.htmlLang + '" data-theme="dark">',
    "<head>",
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    "<!-- Google tag (gtag.js) -->",
    '<script async src="https://www.googletagmanager.com/gtag/js?id=G-573M99RHVE"></script>',
    "<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-573M99RHVE');</script>",
    "<title>" + esc(opt.title) + "</title>",
    '<meta name="description" content="' + esc(opt.desc) + '">',
    '<meta name="theme-color" content="#0b0b0b">',
    '<link rel="canonical" href="' + esc(abs(opt.paths[lang])) + '">',
    alts,
    '<link rel="alternate" hreflang="x-default" href="' + esc(abs(opt.paths[DEFAULT_LANG])) + '">',
    '<link rel="alternate" type="application/rss+xml" title="' + esc(L.newsColTitle + " · " + L.siteName) + '" href="' + esc(abs(newsRssPath(lang))) + '">',
    '<meta property="og:type" content="' + (opt.ogType || "website") + '">',
    '<meta property="og:title" content="' + esc(opt.title) + '">',
    '<meta property="og:description" content="' + esc(opt.desc) + '">',
    '<meta property="og:url" content="' + esc(abs(opt.paths[lang])) + '">',
    '<meta property="og:image" content="' + DOMAIN + '/og.png">',
    '<meta property="og:site_name" content="' + esc(L.siteName) + '">',
    '<meta name="twitter:card" content="summary_large_image">',
    jsonld,
    '<link rel="icon" href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>🧰</text></svg>">',
    '<link rel="stylesheet" href="/styles.css?v=' + ctx.ASSET_V + '">',
    '<script>window.__LANG__=' + JSON.stringify(lang) + ';window.__ASSET_V__=' + JSON.stringify(ctx.ASSET_V) + ';</script>',
    '<script src="/assets/i18n.' + lang + '.js?v=' + ctx.ASSET_V + '"></script>',
    "</head>",
    "<body>",
    '<div class="app-frame">'
  ].join("\n");
}

// 精简顶栏：5 个核心主导航 + 右侧操作区，语言切换精准对切当前页
export function header(ctx, lang, opt = {}) {
  const L = ctx.T[lang];
  const active = opt.active || "";
  const showMenu = !!opt.showMenu;
  const showFav = !!opt.showFav;
  const switchHref = (opt.paths && opt.paths[otherLang(lang)]) || L.langSwitchHref;

  const navItems = [
    { key: "home", href: homePath(lang), icon: ICON.home, label: L.navHome },
    { key: "explore", href: explorePath(lang), icon: ICON.compass, label: L.navExplore },
    { key: "online", href: onlineIndexPath(lang), icon: ICON.bolt, label: L.navOnline },
    { key: "categories", href: categoriesPath(lang), icon: ICON.grid, label: L.navCategories },
    { key: "news", href: newsPath(lang), icon: ICON.news, label: L.navNews }
  ];

  return [
    '<header class="topbar">',
    '  <div class="topbar-inner">',
    '    <a class="brand" href="' + homePath(lang) + '">',
    '      <span class="brand-mark">🧰</span>',
    '      <span class="brand-name">' + esc(L.siteName) + "</span>",
    "    </a>",
    '    <nav class="topnav" aria-label="' + esc(L.sideNav) + '">',
    ...navItems.map((it) =>
      '      <a class="nav-item' + (active === it.key ? " active" : "") + '" href="' + it.href + '">' + it.icon + "<span>" + esc(it.label) + "</span></a>"
    ),
    "    </nav>",
    '    <div class="topbar-actions">',
    '      <a class="btn-primary topbar-submit" href="' + contentPath(lang, "submit") + '">' + esc(L.navSubmit) + "</a>",
    (showMenu ? '      <button id="menu-toggle" class="btn-ghost" type="button" title="' + esc(L.menuToggle) + '">☰ <span class="menu-label">' + esc(L.filterHint) + "</span></button>" : ""),
    (showFav ? '      <button id="fav-toggle" class="btn-ghost" type="button" title="' + esc(L.favOnly) + '">★ <span id="fav-count">0</span></button>' : ""),
    '      <a class="btn-ghost lang-switch" href="' + esc(switchHref) + '" hreflang="' + (lang === "en" ? "zh-CN" : "en") + '">' + esc(L.langSwitch) + "</a>",
    '      <button id="theme-toggle" class="btn-ghost" type="button" title="' + esc(L.themeTitle) + '">🌙</button>',
    "    </div>",
    "  </div>",
    "</header>",
    '<nav class="mobile-nav" aria-label="Mobile navigation">',
    ...navItems.map((it) =>
      '  <a class="mobile-nav-item' + (active === it.key ? " active" : "") + '" href="' + it.href + '">' + esc(it.label) + "</a>"
    ),
    "</nav>"
  ].filter(Boolean).join("\n");
}

export function footer(ctx, lang, opt = {}) {
  const L = ctx.T[lang];
  const switchHref = (opt.paths && opt.paths[otherLang(lang)]) || L.langSwitchHref;

  return [
    '<footer class="footer">',
    '  <div class="footer-grid">',
    '    <div class="footer-brand">',
    '      <a class="brand" href="' + homePath(lang) + '"><span class="brand-mark">🧰</span><span class="brand-name">' + esc(L.siteName) + "</span></a>",
    '      <p class="footer-sub">' + esc(L.brandSub) + "</p>",
    '      <p class="footer-note">' + esc(L.footerNote) + "</p>",
    "    </div>",
    '    <div class="footer-news">',
    '      <div class="news-text"><strong>' + esc(L.newsTitle) + "</strong><span>" + esc(L.newsDesc) + "</span></div>",
    newsForm(ctx, lang, "footer"),
    "    </div>",
    "  </div>",
    '  <div class="footer-bottom">',
    '    <p class="footer-links">' +
      '<a href="' + explorePath(lang) + '">' + esc(L.navExplore) + "</a>" +
      '<a href="' + onlineIndexPath(lang) + '">' + esc(L.onlineHeading) + "</a>" +
      '<a href="' + categoriesPath(lang) + '">' + esc(L.categoriesHeading) + "</a>" +
      '<a href="' + compareIndexPath(lang) + '">' + esc(L.compareHeading) + "</a>" +
      '<a href="' + newsPath(lang) + '">' + esc(L.navNews) + "</a>" +
      '<a href="' + newsRssPath(lang) + '">' + esc(L.rssLabel) + "</a>" +
      '<a href="' + contentPath(lang, "submit") + '">' + esc(L.navSubmit) + "</a>" +
      '<a href="' + contentPath(lang, "partner") + '">' + esc(L.navPartner) + "</a>" +
      '<a href="' + contentPath(lang, "about") + '">' + esc(L.aboutLabel) + "</a>" +
      '<a href="' + contentPath(lang, "disclaimer") + '">' + esc(L.disclaimerLabel) + "</a>" +
      '<a href="https://globalfacthub.com" target="_blank" rel="noopener">' + esc(L.navGlobalFactHub) + "</a>" +
      '<a href="' + esc(switchHref) + '">' + esc(L.langSwitch) + "</a></p>",
    '    <p class="footer-disclosure">' + esc(L.affiliateDisclosure) + "</p>",
    "  </div>",
    "</footer>"
  ].join("\n");
}
