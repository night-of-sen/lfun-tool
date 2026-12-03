import {
  LANGS, esc, abs,
  homePath, toolPath, newsPath, newsDayPath, newsRssPath
} from "./config.mjs";
import { head, header, footer, shareButtons } from "./layout.mjs";

function newsItemHtml(it, lang) {
  const title = lang === "zh" && it.zhTitle ? it.zhTitle : it.title;
  const sum = lang === "zh" ? it.zh : it.en;
  return '  <li class="news-item"><h3><a href="' + esc(it.link) + '" target="_blank" rel="noopener">' + esc(title) + "</a></h3>" +
    '<p class="news-meta">' + esc(it.source) + " · " + esc(it.date) + "</p>" +
    (sum ? '<p class="news-sum">' + esc(sum) + "</p>" : "") + "</li>";
}

function newsToolsHtml(ctx, day, lang) {
  const out = [];
  if (day.toolsNew && day.toolsNew.length) {
    out.push("  <h2>" + esc(ctx.T[lang].newsToolsNew) + "</h2>");
    out.push('  <ul class="news-tools">' + day.toolsNew.map((t) =>
      '<li><a href="' + esc(toolPath(lang, t.id)) + '">' + esc(t.name) + "</a> ★ " + (t.stars || 0) + "</li>"
    ).join("") + "</ul>");
  }
  if (day.toolsTrending && day.toolsTrending.length) {
    out.push("  <h2>" + esc(ctx.T[lang].newsTrending) + "</h2>");
    out.push('  <ul class="news-tools">' + day.toolsTrending.map((t) =>
      '<li><a href="' + esc(toolPath(lang, t.id)) + '">' + esc(t.name) + "</a> ★ " + (t.stars || 0) + " (+" + (t.gain || 0) + ")</li>"
    ).join("") + "</ul>");
  }
  return out.join("\n");
}

function newsDaySections(ctx, day, lang) {
  const L = ctx.T[lang];
  const parts = [];
  const rollup = lang === "zh" ? (day.rollupZh || day.rollup) : day.rollupEn;
  if (rollup) {
    parts.push('  <section class="news-rollup"><h2>' + esc(L.newsRollup) + "</h2><p>" + esc(rollup) + "</p></section>");
  }
  if (day.items && day.items.length) {
    parts.push("  <h2>" + esc(L.newsItems) + "</h2>");
    parts.push('  <ul class="news-list">' + day.items.map((it) => newsItemHtml(it, lang)).join("\n") + "</ul>");
  } else {
    parts.push("  <p>" + esc(L.newsEmpty) + "</p>");
  }
  const tools = newsToolsHtml(ctx, day, lang);
  if (tools) parts.push(tools);
  if (day.failures && day.failures.length) {
    parts.push('  <p class="news-meta">' + esc(L.newsFailures) + "：" + esc(day.failures.join("、")) + "</p>");
  }
  return parts.join("\n");
}

function newsPageShell(ctx, lang, paths, h1, desc, body, backHref, backText, jsonld, currentDate) {
  const L = ctx.T[lang];
  // 修复旧版多余 </span> 的 HTML 闭合错误
  const sideItems = ctx.newsDays.map((d) => {
    const cnt = d.items ? d.items.length : 0;
    if (d.date === currentDate) {
      return '<span class="chip active"><span>' + esc(d.date) + '</span><span class="chip-n">' + cnt + "</span></span>";
    }
    return '<a class="chip" href="' + esc(newsDayPath(lang, d.date)) + '"><span>' + esc(d.date) + '</span><span class="chip-n">' + cnt + "</span></a>";
  }).join("");

  return [
    head(ctx, lang, { title: h1 + " · " + L.siteName, desc, paths, ogType: "article", jsonld }),
    header(ctx, lang, { active: "news", paths, showMenu: true }),
    '<div class="layout" id="layout">',
    '  <aside class="sidebar" id="sidebar">',
    '    <div class="sidebar-head">',
    '      <span>' + esc(L.newsArchive) + "</span>",
    '      <button class="sidebar-close" id="sidebar-close" type="button" aria-label="close">✕</button>',
    "    </div>",
    '    <div class="side-block">',
    '      <h3 class="side-title">' + esc(L.newsArchive) + "</h3>",
    '      <div class="chips">' + sideItems + "</div>",
    "    </div>",
    "  </aside>",
    '  <div class="sidebar-backdrop" id="sidebar-backdrop"></div>',
    '  <main class="content">',
    '    <nav class="crumbs">',
    '      <a href="' + homePath(lang) + '">' + esc(L.navHome) + "</a>",
    '      <span>/</span><strong>' + esc(L.navNews) + "</strong>",
    "    </nav>",
    '    <div class="cat-header">',
    '      <div>',
    '        <h1 class="hero-title">' + esc(h1) + "</h1>",
    '        <p class="hero-sub">' + esc(L.newsColDesc) + "</p>",
    "      </div>",
    '      <a class="btn-secondary btn-sm" href="' + newsRssPath(lang) + '">RSS</a>',
    "    </div>",
    "    " + shareButtons(ctx, lang, abs(paths[lang]), h1),
    body,
    '    <p class="back-link"><a href="' + backHref + '">← ' + esc(backText) + "</a></p>",
    "  </main>",
    "</div>",
    footer(ctx, lang, { paths }),
    '<script src="/app.js?v=' + ctx.ASSET_V + '"></script>',
    "</div>",
    "</body>",
    "</html>"
  ].join("\n");
}

export function newsIndexPage(ctx, lang) {
  const L = ctx.T[lang];
  const paths = {};
  LANGS.forEach((l) => { paths[l] = newsPath(l); });
  const body = [];
  const latest = ctx.newsDays[0] || null;
  if (latest) {
    body.push("  <h2>" + esc(latest.date) + "</h2>");
    body.push(newsDaySections(ctx, latest, lang));
  } else {
    body.push("  <p>" + esc(L.newsEmpty) + "</p>");
  }
  const jsonld = [{
    "@context": "https://schema.org", "@type": "Blog",
    "name": L.newsColTitle, "url": abs(paths[lang]), "inLanguage": L.htmlLang, "description": L.newsColDesc
  }, {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": L.navHome, "item": abs(homePath(lang)) },
      { "@type": "ListItem", "position": 2, "name": L.navNews, "item": abs(paths[lang]) }
    ]
  }];
  return newsPageShell(ctx, lang, paths, L.newsColTitle, L.newsColDesc, body.join("\n"), homePath(lang), L.navHome, jsonld, latest ? latest.date : null);
}

export function newsDayPage(ctx, lang, day) {
  const L = ctx.T[lang];
  const paths = {};
  LANGS.forEach((l) => { paths[l] = newsDayPath(l, day.date); });
  const jsonld = [{
    "@context": "https://schema.org", "@type": "CollectionPage",
    "name": day.date + " " + L.newsColTitle, "url": abs(paths[lang]), "inLanguage": L.htmlLang,
    "description": day.date + " " + L.newsColDesc, "datePublished": day.date
  }, {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": L.navHome, "item": abs(homePath(lang)) },
      { "@type": "ListItem", "position": 2, "name": L.navNews, "item": abs(newsPath(lang)) },
      { "@type": "ListItem", "position": 3, "name": day.date, "item": abs(paths[lang]) }
    ]
  }];
  return newsPageShell(ctx, lang, paths, day.date + " " + L.newsColTitle, day.date + " " + L.newsColDesc,
    newsDaySections(ctx, day, lang), newsPath(lang), L.newsBack, jsonld, day.date);
}
