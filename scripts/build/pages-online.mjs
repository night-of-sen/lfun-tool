import {
  LANGS, ONLINE_APP_META, esc, abs,
  homePath, onlinePath, onlineIndexPath, catPath
} from "./config.mjs";
import { head, header, footer } from "./layout.mjs";
import { card } from "./cards.mjs";

export function onlineIndexPage(ctx, lang) {
  const L = ctx.T[lang];
  const paths = {};
  LANGS.forEach((l) => { paths[l] = onlineIndexPath(l); });
  const title = L.onlineHeading + " · " + L.siteName;
  const desc = L.onlineSub;

  const groups = [
    { key: "all", label: L.onlineCatAll },
    { key: "dev", label: L.onlineCatDev },
    { key: "crypto", label: L.onlineCatCrypto },
    { key: "text", label: L.onlineCatText },
    { key: "media", label: L.onlineCatMedia }
  ];

  const tabsHtml = '<div class="tab-bar online-tabs" id="online-tabs">' +
    groups.map((g, i) =>
      '<button class="tab-btn' + (i === 0 ? " active" : "") + '" type="button" data-online-group="' + g.key + '">' + esc(g.label) + "</button>"
    ).join("") + "</div>";

  const cards = ctx.APPS.map((a) => {
    const name = lang === "zh" ? a.zhName : a.enName;
    const d = lang === "zh" ? a.zhDesc : a.enDesc;
    const grp = (ONLINE_APP_META[a.id] || {}).group || "dev";
    return '<a class="app-card" data-group="' + esc(grp) + '" href="' + onlinePath(lang, a.id) + '">' +
      '<span class="app-card-icon">' + esc(a.icon) + "</span>" +
      '<span class="app-card-name">' + esc(name) + "</span>" +
      '<span class="app-card-desc">' + esc(d) + "</span></a>";
  }).join("\n");

  const jsonld = [{
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "name": title,
    "url": abs(paths[lang]),
    "inLanguage": L.htmlLang,
    "description": desc
  }, {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "numberOfItems": ctx.APPS.length,
    "itemListElement": ctx.APPS.map((a, i) => ({
      "@type": "ListItem", "position": i + 1, "url": abs(onlinePath(lang, a.id)),
      "name": lang === "zh" ? a.zhName : a.enName
    }))
  }];

  return [
    head(ctx, lang, { title, desc, paths, jsonld, ogType: "website" }),
    header(ctx, lang, { active: "online", paths }),
    '<main class="wrap">',
    '  <nav class="crumbs">',
    '    <a href="' + homePath(lang) + '">' + esc(L.navHome) + "</a>",
    '    <span>/</span><strong>' + esc(L.onlineHeading) + "</strong>",
    "  </nav>",
    '  <h1 class="hero-title">' + esc(L.onlineHeading) + "</h1>",
    '  <p class="hero-sub">' + esc(L.onlineSub) + "</p>",
    "  " + tabsHtml,
    '  <div class="app-grid" id="online-grid">',
    cards,
    "  </div>",
    '  <p class="privacy-note">' + esc(L.privacyNote) + "</p>",
    '  <p class="back-link"><a href="' + homePath(lang) + '">← ' + esc(L.navHome) + "</a></p>",
    "</main>",
    footer(ctx, lang, { paths }),
    '<script src="/app.js?v=' + ctx.ASSET_V + '"></script>',
    "</div>",
    "</body>",
    "</html>"
  ].join("\n");
}

export function onlineAppPage(ctx, lang, app) {
  const L = ctx.T[lang];
  const paths = {};
  LANGS.forEach((l) => { paths[l] = onlinePath(l, app.id); });
  const name = lang === "zh" ? app.zhName : app.enName;
  const desc = lang === "zh" ? app.zhDesc : app.enDesc;
  const bodyText = lang === "zh" ? app.body : (app.bodyEn || app.body);
  const title = name + " · " + L.siteName;

  // 相关开源项目双向导流（按在线工具关联分类取星数 Top 3）
  const meta = ONLINE_APP_META[app.id] || { relCat: "dev-tools" };
  const relTools = (ctx.byCat[meta.relCat] || [])
    .slice().sort((a, b) => (b.stars || 0) - (a.stars || 0)).slice(0, 3);

  const jsonld = [{
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "name": name,
    "description": desc,
    "url": abs(paths[lang]),
    "inLanguage": L.htmlLang,
    "applicationCategory": "UtilitiesApplication",
    "operatingSystem": "Any modern browser",
    "browserRequirements": "Requires JavaScript",
    "offers": { "@type": "Offer", "price": "0", "priceCurrency": "USD" }
  }, {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": L.navHome, "item": abs(homePath(lang)) },
      { "@type": "ListItem", "position": 2, "name": L.onlineHeading, "item": abs(onlineIndexPath(lang)) },
      { "@type": "ListItem", "position": 3, "name": name, "item": abs(paths[lang]) }
    ]
  }];

  return [
    head(ctx, lang, { title, desc, paths, jsonld, ogType: "website" }),
    header(ctx, lang, { active: "online", paths }),
    '<main class="wrap">',
    '  <nav class="crumbs">',
    '    <a href="' + homePath(lang) + '">' + esc(L.navHome) + "</a>",
    '    <span>/</span><a href="' + onlineIndexPath(lang) + '">' + esc(L.onlineHeading) + "</a>",
    '    <span>/</span><strong>' + esc(name) + "</strong>",
    "  </nav>",
    '  <h1 class="hero-title">' + esc(app.icon + " " + name) + "</h1>",
    '  <p class="hero-sub">' + esc(desc) + "</p>",
    '  <div class="app" data-app="' + esc(app.id) + '">',
    app.html.split("\n").map((l) => "    " + l).join("\n"),
    "  </div>",
    '  <p class="privacy-note">' + esc(L.privacyNote) + "</p>",
    '  <section class="prose"><h2>' + esc(L.aboutThisTool) + "</h2><p>" + esc(bodyText) + "</p></section>",
    (relTools.length
      ? '  <section class="related"><div class="section-head"><h2>' + esc(L.relatedOpenSource) + '</h2><a class="section-link" href="' + catPath(lang, meta.relCat) + '">' + esc(ctx.catLabel(lang, meta.relCat)) + ' →</a></div><div class="grid">' +
        relTools.map((t) => card(ctx, t, lang)).join("\n") + "</div></section>"
      : ""),
    '  <p class="back-link"><a href="' + onlineIndexPath(lang) + '">← ' + esc(L.onlineHeading) + "</a></p>",
    "</main>",
    footer(ctx, lang, { paths }),
    '<script src="/app.js?v=' + ctx.ASSET_V + '"></script>',
    '<script src="/online.js?v=' + ctx.ASSET_V + '"></script>',
    "</div>",
    "</body>",
    "</html>"
  ].join("\n");
}
