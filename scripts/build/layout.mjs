// 全站统一 App Shell 布局（Style 03: 精密极客硬件仪器 × 交互点阵矩阵）
// 覆盖首页、AI Agent Hub、专题栈、探索页、分类页、详情页、在线工具、新闻与静态页

import {
  DOMAIN,
  AI_ECOSYSTEM_ORDER,
  esc,
  abs,
  otherLang,
  homePath,
  aiHubPath,
  aiEcoPath,
  stacksIndexPath,
  rankingsPath,
  stackPath,
  explorePath,
  catPath,
  categoriesPath,
  onlineIndexPath,
  compareIndexPath,
  newsPath,
  newsRssPath,
  contentPath,
} from "./config.mjs";
import { ICONS, FAVICON_DATA_URI, ecoIcon, catIcon } from "./icons.mjs";

const GA_TAG = `<!-- Google tag (gtag.js) -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-573M99RHVE"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', 'G-573M99RHVE');
</script>`;

const ADSENSE_TAG = `<meta name="google-adsense-account" content="ca-pub-9713722525832645">
<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-9713722525832645" crossorigin="anonymous"></script>`;

export function alternatePaths(rel) {
  const clean = rel || "/";
  if (clean === "/zh" || clean.startsWith("/zh/")) {
    const zh = clean === "/zh" ? "/zh/" : clean;
    const en = clean.slice(3) || "/";
    return { zh, en };
  }
  const en = clean;
  const zh = clean === "/" ? "/zh/" : `/zh${clean}`;
  return { zh, en };
}

export function head(ctx, opt) {
  const {
    lang,
    title,
    desc,
    rel,
    ogType = "website",
    jsonLd = [],
    noindex = false,
    noAds = false,
  } = opt;
  const t = ctx.T[lang];
  const alt = alternatePaths(rel);
  const canonicalUrl = abs(rel);
  const zhUrl = abs(alt.zh);
  const enUrl = abs(alt.en);
  const ldScripts = (Array.isArray(jsonLd) ? jsonLd : [jsonLd])
    .filter(Boolean)
    .map((obj) => `<script type="application/ld+json">${JSON.stringify(obj)}</script>`)
    .join("\n");

  return `<!doctype html>
<html lang="${esc(t.htmlLang)}" data-theme="light" data-palette="aurora">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
${GA_TAG}
${noAds ? "" : ADSENSE_TAG + "\n"}<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${noindex ? `<meta name="robots" content="noindex, follow">\n` : ""}<link rel="canonical" href="${esc(canonicalUrl)}">
<link rel="alternate" hreflang="en" href="${esc(enUrl)}">
<link rel="alternate" hreflang="zh-CN" href="${esc(zhUrl)}">
<link rel="alternate" hreflang="x-default" href="${esc(enUrl)}">
<link rel="alternate" type="application/rss+xml" title="${esc(t.siteName)} RSS" href="${esc(abs(newsRssPath(lang)))}">
<meta property="og:type" content="${esc(ogType)}">
<meta property="og:site_name" content="${esc(t.siteName)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(canonicalUrl)}">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<link rel="icon" href="${FAVICON_DATA_URI}">
<script>!function(){try{var p=localStorage.getItem("lfun:palette");if(p==="aurora"||p==="mint"||p==="peach")document.documentElement.setAttribute("data-palette",p);var c=localStorage.getItem("gh-tools:sb-collapsed");if(c==="1")document.documentElement.setAttribute("data-sb-collapsed","1")}catch(e){}}();</script>
<link rel="stylesheet" href="/styles.css?v=${esc(ctx.ASSET_V)}">
${ldScripts}
</head>`;
}

export function breadcrumbJsonLd(items) {
  if (!items || !items.length) return null;
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: it.name,
      ...(it.url ? { item: abs(it.url) } : {}),
    })),
  };
}

export function shellStart(ctx, opt) {
  const {
    lang,
    rel = "/",
    activeNav = "home",
    activeCat = "",
    activeEco = "",
    crumbs = [],
    readProgress = false,
  } = opt;
  const t = ctx.T[lang];
  const alt = alternatePaths(rel);
  const switchHref = lang === "zh" ? alt.en : alt.zh;

  const aiTotalCount = new Set(
    AI_ECOSYSTEM_ORDER.flatMap((slug) => (ctx.byEco[slug] || []).map((x) => x.id))
  ).size;

  const coreLinks = [
    { id: "home", href: homePath(lang), icon: ICONS.home, label: t.navHome, count: "" },
    { id: "ai", href: aiHubPath(lang), icon: ICONS.agentHub, label: t.navAiHub, count: String(aiTotalCount) },
    { id: "stacks", href: stacksIndexPath(lang), icon: ICONS.stacks, label: t.navStacks, count: String(ctx.stacks.length) },
    { id: "rankings", href: rankingsPath(lang), icon: ICONS.trophy, label: t.navRankings, count: "" },
    { id: "explore", href: explorePath(lang), icon: ICONS.compass, label: t.navExplore, count: String(ctx.items.length) },
    { id: "online", href: onlineIndexPath(lang), icon: ICONS.bolt, label: t.navOnline, count: String(ctx.APPS.length) },
    { id: "compare", href: compareIndexPath(lang), icon: ICONS.scale, label: t.navCompare, count: "" },
    { id: "news", href: newsPath(lang), icon: ICONS.news, label: t.navNews, count: "" },
  ];

  const coreHtml = coreLinks
    .map((item) => {
      const cls = `sb-item${activeNav === item.id && !activeEco && !activeCat ? " active" : ""}`;
      const badge = item.count ? `<span class="sb-count">${esc(item.count)}</span>` : "";
      return `<a class="${cls}" href="${esc(item.href)}"><span class="sb-ico">${item.icon}</span><span class="sb-txt">${esc(item.label)}</span>${badge}</a>`;
    })
    .join("");

  const ecosHtml = AI_ECOSYSTEM_ORDER.map((slug) => {
    const cnt = (ctx.byEco[slug] || []).length;
    const active = activeEco === slug ? " active" : "";
    return `<a class="sb-item sb-sub${active}" href="${esc(aiEcoPath(lang, slug))}"><span class="sb-ico">${ecoIcon(slug)}</span><span class="sb-txt">${esc(ctx.ecoShort(lang, slug))}</span><span class="sb-count">${cnt}</span></a>`;
  }).join("");

  const catKeys = Object.keys(t.categories);
  const catsHtml = catKeys
    .map((k) => {
      const cnt = (ctx.byCat[k] || []).length;
      const active = activeCat === k ? " active" : "";
      return `<a class="sb-item sb-sub${active}" href="${esc(catPath(lang, k))}"><span class="sb-ico">${catIcon(k)}</span><span class="sb-txt">${esc(ctx.catLabel(lang, k))}</span><span class="sb-count">${cnt}</span></a>`;
    })
    .join("");

  const ecoOpen = activeNav === "ai" || !!activeEco || activeNav === "home";
  const catOpen = activeNav === "categories" || !!activeCat;

  const crumbHtml = (crumbs.length ? crumbs : [{ name: t.navHome, url: homePath(lang) }])
    .map((c, idx, arr) => {
      const sep = idx > 0 ? `<span class="crumb-sep">/</span>` : "";
      if (idx === arr.length - 1 || !c.url) {
        return `${sep}<span class="crumb-cur">${esc(c.name)}</span>`;
      }
      return `${sep}<a href="${esc(c.url)}">${esc(c.name)}</a>`;
    })
    .join("");

  const mcpCount = (ctx.byEco["mcp"] || []).length;
  return `<body data-lang="${esc(lang)}" data-nav="${esc(activeNav)}" data-rel="${esc(rel)}" data-palette="aurora">
<div class="aurora-bg" aria-hidden="true">
  <div class="aurora-orb orb-1"></div>
  <div class="aurora-orb orb-2"></div>
  <div class="aurora-orb orb-3"></div>
  <div class="aurora-orb orb-4"></div>
</div>
<div class="dot-grid" aria-hidden="true"></div>
<div id="scrollProgressBar" aria-hidden="true"></div>
<canvas id="fxDotCanvas" aria-hidden="true"></canvas>
<div id="cursorAura" aria-hidden="true"></div>
<div id="parallaxFloatLayer" class="parallax-float-layer" aria-hidden="true">
  <div class="glass-prism prism-1" data-parallax-depth="0.28" data-float-phase="0.4"><span class="prism-dot"></span>MCP · ${mcpCount}</div>
  <div class="glass-ring ring-1" data-parallax-depth="-0.22" data-float-phase="1.8"></div>
  <div class="glass-prism prism-2" data-parallax-depth="0.34" data-float-phase="3.1">Zero Upload</div>
  <div class="glass-prism prism-3" data-parallax-depth="-0.30" data-float-phase="4.5">&lt;/&gt;</div>
  <div class="glass-ring ring-2" data-parallax-depth="0.20" data-float-phase="2.4"></div>
  <div class="glass-prism prism-4" data-parallax-depth="-0.26" data-float-phase="5.2">AI Agents</div>
</div>
<a class="skip-link" href="#main-content">${esc(lang === "zh" ? "跳到正文" : "Skip to content")}</a>
<div class="app-shell">
  <div class="sidebar-backdrop" id="sidebar-backdrop" aria-hidden="true"></div>
  <aside class="sidebar" id="app-sidebar" aria-label="${esc(t.sideNav)}">
    <div class="sb-head">
      <a class="sb-brand" href="${esc(homePath(lang))}">
        <span class="brand-logo">${ICONS.brandMark}</span>
        <span class="brand-meta">
          <strong>${esc(t.siteName)}</strong>
          <small>lfun.cloud</small>
        </span>
      </a>
      <button type="button" class="icon-btn sb-close" id="sidebar-close" aria-label="${esc(t.menuToggle)}">${ICONS.close}</button>
    </div>

    <div class="sb-scroll">
      <div class="sb-group">
        <div class="sb-label"><span class="mono-idx">[01]</span> ${esc(t.coreChannels)}</div>
        <nav class="sb-list">${coreHtml}</nav>
      </div>

      <div class="sb-group sb-acc" data-open="${ecoOpen ? "1" : "0"}">
        <button type="button" class="sb-label sb-acc-btn" aria-expanded="${ecoOpen ? "true" : "false"}">
          <span><span class="mono-idx">[02]</span> ${esc(t.aiEcoHeading)}</span>
          <span class="sb-chev">${ICONS.chevronRight}</span>
        </button>
        <nav class="sb-list sb-acc-body">${ecosHtml}</nav>
      </div>

      <div class="sb-group sb-acc" data-open="${catOpen ? "1" : "0"}">
        <button type="button" class="sb-label sb-acc-btn" aria-expanded="${catOpen ? "true" : "false"}">
          <span><span class="mono-idx">[03]</span> ${esc(t.allDomains)}</span>
          <span class="sb-chev">${ICONS.chevronRight}</span>
        </button>
        <nav class="sb-list sb-acc-body">${catsHtml}</nav>
      </div>
    </div>

    <div class="sb-foot">
      <a class="sb-item" href="${esc(explorePath(lang))}#fav">
        <span class="sb-ico">${ICONS.starFill}</span>
        <span class="sb-txt">${esc(t.savedFavorites)}</span>
        <span class="sb-count" id="sb-fav-count">0</span>
      </a>
      <a class="sb-item${activeNav === "submit" ? " active" : ""}" href="${esc(contentPath(lang, "submit"))}">
        <span class="sb-ico">${ICONS.plus}</span>
        <span class="sb-txt">${esc(t.navSubmit)}</span>
      </a>
      <a class="sb-item" href="/account/">
        <span class="sb-ico">${ICONS.shield}</span>
        <span class="sb-txt">${esc(t.navAccount)}</span>
      </a>
      <a class="sb-item${activeNav === "partner" ? " active" : ""}" href="${esc(contentPath(lang, "partner"))}">
        <span class="sb-ico">${ICONS.briefcase}</span>
        <span class="sb-txt">${esc(t.navPartner)}</span>
      </a>
    </div>
  </aside>

  <div class="app-main">
    <header class="topbar">
      <div class="topbar-left">
        <button type="button" class="icon-btn mobile-only" id="sidebar-toggle" aria-label="${esc(t.menuToggle)}">${ICONS.menu}</button>
        <button type="button" class="icon-btn desktop-only" id="sidebar-collapse" aria-label="${esc(t.menuToggle)}" title="${esc(t.menuToggle)}">${ICONS.menu}</button>
        <nav class="topbar-crumbs" aria-label="Breadcrumb">${crumbHtml}</nav>
      </div>

      <button type="button" class="cmdk-trigger" id="cmdk-open" aria-label="${esc(t.cmdkPlaceholder)}">
        <span class="cmdk-ico">${ICONS.search}</span>
        <span class="cmdk-ph">${esc(t.cmdkPlaceholder)}</span>
        <span class="cmdk-kbd"><kbd>/</kbd><kbd>⌘K</kbd></span>
      </button>

      <div class="topbar-right">
        <div class="palette-group" role="group" aria-label="${esc(lang === "zh" ? "切换亮色主题色系" : "Switch light palette")}">
          <button type="button" class="palette-btn active" data-set-palette="aurora" aria-label="Aurora Sky" aria-pressed="true"><span class="pal-dot pal-aurora"></span></button>
          <button type="button" class="palette-btn" data-set-palette="mint" aria-label="Mint Breeze" aria-pressed="false"><span class="pal-dot pal-mint"></span></button>
          <button type="button" class="palette-btn" data-set-palette="peach" aria-label="Peach Bloom" aria-pressed="false"><span class="pal-dot pal-peach"></span></button>
        </div>
        <button type="button" class="ctrl-btn fx-toggle-btn" id="fxModeToggleBtn" aria-pressed="true" title="${esc(lang === "zh" ? "切换全景动效强度" : "Toggle FX intensity")}">
          ${ICONS.bolt}<span id="fxModeLabel">${esc(lang === "zh" ? "炫技全景" : "Panoramic")}</span>
        </button>
        <a class="ctrl-btn lang-btn" href="${esc(switchHref)}" hreflang="${lang === "zh" ? "en" : "zh-CN"}">${esc(t.langSwitch)}</a>
        <a class="btn-primary btn-shimmer topbar-submit" href="${esc(contentPath(lang, "submit"))}">${ICONS.plus}<span>${esc(t.navSubmit)}</span></a>
      </div>
    </header>
    ${readProgress ? `<div class="read-progress" id="read-progress" aria-hidden="true"></div>` : ""}
    <main class="page-body" id="main-content">`;
}

export function shellEnd(ctx, opt) {
  const { lang, extraScripts = [], includeMainJs = true } = opt;
  const t = ctx.T[lang];
  const isZh = lang === "zh";

  const quickEcosystemChips = AI_ECOSYSTEM_ORDER.slice(0, 6)
    .map(
      (slug) =>
        `<a class="cmdk-chip" href="${esc(aiEcoPath(lang, slug))}">${ecoIcon(slug)}<span>${esc(ctx.ecoShort(lang, slug))}</span></a>`
    )
    .join("");

  const footerCols = [
    {
      title: t.coreChannels,
      links: [
        [t.navHome, homePath(lang)],
        [t.navAiHub, aiHubPath(lang)],
        [t.navStacks, stacksIndexPath(lang)],
        [t.navRankings, rankingsPath(lang)],
        [t.navExplore, explorePath(lang)],
        [t.navOnline, onlineIndexPath(lang)],
      ],
    },
    {
      title: t.aiEcoHeading,
      links: [
        ["Claude Code & Skills", aiEcoPath(lang, "claude-code")],
        ["ChatGPT / OpenAI", aiEcoPath(lang, "chatgpt")],
        ["DeepSeek", aiEcoPath(lang, "deepseek")],
        ["Gemini / Qwen", aiEcoPath(lang, "gemini-qwen")],
        ["MCP Protocol", aiEcoPath(lang, "mcp")],
        ["OpenClaw", aiEcoPath(lang, "openclaw")],
      ],
    },
    {
      title: isZh ? "站务与合作" : "Project & Partner",
      links: [
        [t.navCompare, compareIndexPath(lang)],
        [t.navCategories, categoriesPath(lang)],
        [t.navNews, newsPath(lang)],
        [t.rssLabel, newsRssPath(lang)],
        [t.navSubmit, contentPath(lang, "submit")],
        [t.navAccount, "/account/"],
        [t.navPartner, contentPath(lang, "partner")],
        [t.aboutLabel, contentPath(lang, "about")],
        [t.privacyLabel, contentPath(lang, "privacy")],
        [t.disclaimerLabel, contentPath(lang, "disclaimer")],
      ],
    },
  ];

  const footerColsHtml = footerCols
    .map(
      (col) => `<div class="ft-col">
        <h4>${esc(col.title)}</h4>
        <ul>${col.links.map(([label, href]) => `<li><a href="${esc(href)}">${esc(label)}</a></li>`).join("")}</ul>
      </div>`
    )
    .join("");

  const extraScriptTags = extraScripts
    .map((s) => (s.src ? `<script src="${esc(s.src)}"${s.defer ? " defer" : ""}></script>` : `<script>${s.inline}</script>`))
    .join("\n");

  const syncedDate = ctx.syncedAt ? ctx.syncedAt.slice(0, 10) : "";

  return `</main>
    <footer class="site-footer">
      <div class="ft-inner">
        <div class="ft-brand">
          <div class="ft-brand-top">
            <span class="brand-logo">${ICONS.brandMark}</span>
            <div>
              <strong>${esc(t.siteName)}</strong>
              <p class="ft-sub">${esc(t.brandSub)}</p>
            </div>
          </div>
          <form class="nl-box" id="newsletter-form" data-news-form action="/api/subscribe.php" method="post">
            <label for="nl-email" class="nl-label">${esc(t.newsTitle)}</label>
            <p class="nl-desc">${esc(t.newsDesc)}</p>
            <div class="nl-row">
              <input type="text" name="_hp" tabindex="-1" autocomplete="off" class="hp-field" aria-hidden="true">
              <input id="nl-email" type="email" name="email" required placeholder="you@domain.com" autocomplete="email">
              <button type="submit" class="btn-primary">${esc(t.newsBtn)}</button>
            </div>
            <p class="nl-msg" id="nl-msg" data-news-msg aria-live="polite" hidden></p>
          </form>
        </div>
        ${footerColsHtml}
      </div>
      <div class="ft-bottom">
        <p>${esc(t.footerNote)}${syncedDate ? ` · Sync ${esc(syncedDate)}` : ""}</p>
        <p>${esc(t.affiliateDisclosure)}</p>
      </div>
    </footer>
  </div>
</div>

<!-- ⌘K Global Command Palette -->
<div class="modal-backdrop" id="cmdk-modal" hidden role="dialog" aria-modal="true" aria-labelledby="cmdk-label">
  <div class="modal-panel cmdk-panel">
    <div class="cmdk-head">
      <span class="cmdk-ico">${ICONS.search}</span>
      <label id="cmdk-label" class="sr-only">${esc(t.cmdkPlaceholder)}</label>
      <input type="search" id="cmdk-input" placeholder="${esc(t.cmdkPlaceholder)}" autocomplete="off" spellcheck="false">
      <button type="button" class="icon-btn" id="cmdk-close" aria-label="Close">${ICONS.close}</button>
    </div>
    <div class="cmdk-ecos">${quickEcosystemChips}</div>
    <div class="cmdk-list" id="cmdk-list"></div>
    <div class="cmdk-foot">
      <span>${esc(t.cmdkHint)}</span>
      <a href="${esc(explorePath(lang))}">${esc(t.exploreAll)} →</a>
    </div>
  </div>
</div>

<!-- Floating Compare Tray -->
<div class="compare-tray" id="compare-tray" hidden>
  <div class="compare-tray-inner">
    <div class="compare-tray-label">${ICONS.scale}<span>${esc(t.compareQueue)}</span></div>
    <div class="compare-chips" id="compare-chips"></div>
    <div class="compare-tray-actions">
      <button type="button" class="btn-primary" id="compare-open">${esc(t.compareNow)}</button>
      <button type="button" class="btn-ghost" id="compare-clear">${esc(t.compareClear)}</button>
    </div>
  </div>
</div>

<!-- Compare Matrix Modal -->
<div class="modal-backdrop" id="compare-modal" hidden role="dialog" aria-modal="true" aria-labelledby="compare-modal-title">
  <div class="modal-panel compare-panel">
    <div class="modal-head">
      <h3 id="compare-modal-title">${ICONS.scale}<span>${esc(t.compareHeading)}</span></h3>
      <button type="button" class="icon-btn" id="compare-modal-close" aria-label="Close">${ICONS.close}</button>
    </div>
    <div class="modal-body" id="compare-body"></div>
  </div>
</div>

<div class="toast-box" id="toast-box" aria-live="polite"></div>
<script>window.__LANG__=${JSON.stringify(lang)};window.__ASSET_V__=${JSON.stringify(ctx.ASSET_V)};</script>
<script src="/assets/i18n.${esc(lang)}.js?v=${esc(ctx.ASSET_V)}" defer></script>
${includeMainJs ? `<script src="/app.js?v=${esc(ctx.ASSET_V)}" defer></script>` : ""}
<script src="/fx/panoramic-bg.js?v=${esc(ctx.ASSET_V)}" defer></script>
<script src="/fx/spotlight-card.js?v=${esc(ctx.ASSET_V)}" defer></script>
<script src="/fx/topic-visual.js?v=${esc(ctx.ASSET_V)}" defer></script>
${extraScriptTags}
</body>
</html>`;
}

export function shareButtons(ctx, lang, url, title) {
  const t = ctx.T[lang];
  const tweetHref = `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`;
  return `<div class="share-row">
  <span class="share-label">${esc(t.share)}</span>
  <button type="button" class="ctrl-btn share-btn" data-share-copy="${esc(url)}">${ICONS.copy}<span>${esc(t.shareCopy)}</span></button>
  <a class="ctrl-btn share-btn" href="${esc(tweetHref)}" target="_blank" rel="noopener"><span>X</span>${ICONS.arrowUpRight}</a>
</div>`;
}
