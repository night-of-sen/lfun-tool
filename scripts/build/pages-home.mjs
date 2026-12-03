import {
  LANGS, PAGE_SIZE, ONLINE_APP_META, esc, abs,
  homePath, explorePath, toolPath, catPath, categoriesPath, authorPath, onlinePath, onlineIndexPath, contentPath
} from "./config.mjs";
import { head, header, footer } from "./layout.mjs";
import { card } from "./cards.mjs";

export function homePage(ctx, lang) {
  const L0 = ctx.T[lang];
  const n = String(ctx.items.length);
  const L = {
    ...L0,
    homeTitle: String(L0.homeTitle || "").split("{n}").join(n),
    homeDesc: String(L0.homeDesc || "").split("{n}").join(n)
  };
  const paths = {};
  LANGS.forEach((l) => { paths[l] = homePath(l); });

  const official = ctx.items.filter((t) => t.homepage || t.work_url).length;

  // 首页首屏仅静态渲染最新 24 张卡（联盟赞助优先置顶），其余通过 /data/index.<lang>.json 按需分页/搜索
  // 彻底解决旧版 7.55 MB HTML 渲染 1,748 张卡的灾难性体积问题
  const sorted = ctx.items.slice().sort((a, b) => {
    const sa = ctx.affiliateOf(a) ? 1 : 0;
    const sb = ctx.affiliateOf(b) ? 1 : 0;
    if (sb !== sa) return sb - sa;
    return String(b.addedAt || b.pushedAt || "").localeCompare(String(a.addedAt || a.pushedAt || ""));
  });
  const initialCards = sorted.slice(0, PAGE_SIZE).map((t) => card(ctx, t, lang)).join("\n");

  // 快捷在线工具条（6 个高频零上传浏览器工具，激活高留存入口）
  const quickApps = ctx.APPS.filter((a) => (ONLINE_APP_META[a.id] || {}).featured).slice(0, 6);
  const quickAppsHtml = quickApps.map((a) => {
    const name = lang === "zh" ? a.zhName : a.enName;
    const desc = lang === "zh" ? a.zhDesc : a.enDesc;
    return '<a class="quick-app" href="' + onlinePath(lang, a.id) + '">' +
      '<span class="quick-app-icon">' + esc(a.icon) + "</span>" +
      '<span class="quick-app-body"><strong>' + esc(name) + "</strong><span>" + esc(desc) + "</span></span></a>";
  }).join("\n");

  // 14 个再平衡分类入口
  const catOrder = Object.keys(L0.categories || {}).filter((k) => (ctx.byCat[k] || []).length > 0);
  const catTilesHtml = catOrder.map((k) =>
    '<a class="cat-tile" href="' + catPath(lang, k) + '"><strong>' + esc(ctx.catLabel(lang, k)) +
    '</strong><span>' + (ctx.byCat[k] || []).length + "</span></a>"
  ).join("");

  // 创作者推荐（6 位高产开源作者/组织）
  const creators = ctx.allAuthors
    .map((g) => ({ g, stars: g.works.reduce((sum, x) => sum + (x.stars || 0), 0) }))
    .sort((a, b) => (b.g.works.length !== a.g.works.length ? b.g.works.length - a.g.works.length : b.stars - a.stars))
    .slice(0, 6);
  const creatorHtml = creators.map(({ g }) => {
    const top = g.works.slice().sort((a, b) => (b.stars || 0) - (a.stars || 0)).slice(0, 3);
    const nameHtml = ctx.multiAuthorSlugs.has(g.slug)
      ? '<a href="' + authorPath(lang, g.slug) + '">' + esc(g.name) + "</a>"
      : esc(g.name);
    return '<article class="creator-card">' +
      '<div class="creator-card-head">' +
      '<img class="icon" src="https://github.com/' + esc(g.name) + '.png?size=96" alt="" loading="lazy" data-initial="' + esc(g.name.charAt(0)) + '" onerror="iconFail(this)">' +
      '<div><h3>' + nameHtml + "</h3><p>" + g.works.length + esc(L.creatorWorks) + "</p></div>" +
      "</div>" +
      '<ul>' + top.map((x) => '<li><a href="' + toolPath(lang, x.id) + '">' + esc(x.name) + "</a></li>").join("") + "</ul></article>";
  }).join("");

  // 首页 JSON-LD 仅包含 WebSite + SearchAction + 前 24 个精选 ItemList（替代旧版 188 KB 全量列表）
  const jsonld = [{
    "@context": "https://schema.org",
    "@type": "WebSite",
    "name": L.siteName,
    "url": abs(homePath(lang)),
    "inLanguage": L.htmlLang,
    "description": L.homeDesc,
    "potentialAction": {
      "@type": "SearchAction",
      "target": abs(explorePath(lang)) + "?q={search_term_string}",
      "query-input": "required name=search_term_string"
    }
  }, {
    "@context": "https://schema.org",
    "@type": "ItemList",
    "name": L.siteName,
    "numberOfItems": ctx.items.length,
    "itemListElement": sorted.slice(0, PAGE_SIZE).map((t, i) => ({
      "@type": "ListItem", "position": i + 1, "url": abs(toolPath(lang, t.id)), "name": t.name
    }))
  }];

  const syncLabel = lang === "zh"
    ? "共 " + ctx.items.length + " 个工具 · 数据更新于 " + ctx.syncedAt
    : ctx.items.length + " tools · synced " + ctx.syncedAt;

  return [
    head(ctx, lang, { title: L.homeTitle, desc: L.homeDesc, paths, jsonld, ogType: "website" }),
    header(ctx, lang, { active: "home", paths, showFav: true }),
    '<main class="wrap home-main" data-page="home">',
    '  <section class="hero home-hero">',
    '    <h1 class="hero-title">' + esc(L.homeTitle) + "</h1>",
    '    <p class="hero-tagline">' + esc(L.heroTagline) + "</p>",
    '    <p class="hero-sub">' + ctx.items.length + " " +
      (lang === "zh" ? "个项目 · 其中 " + official + " 个有在线版或官网 · 20 个零上传浏览器工具" : "projects · " + official + " with live website or cloud · 20 local browser tools") + "</p>",
    '    <div class="search-box">',
    '      <span class="search-icon" aria-hidden="true">🔍</span>',
    '      <input id="search" type="search" placeholder="' + esc(L.searchPlaceholder) + '" autocomplete="off">',
    '      <button id="clear-search" class="search-clear" type="button" hidden>✕</button>',
    "    </div>",
    '    <div class="hero-actions">',
    '      <a class="btn-primary" href="' + explorePath(lang) + '">' + esc(L.exploreAll) + " (" + ctx.items.length + ") →</a>",
    '      <a class="btn-secondary" href="' + onlineIndexPath(lang) + '">' + esc(L.navOnline) + " (20)</a>",
    '      <a class="btn-secondary" href="' + contentPath(lang, "submit") + '">' + esc(L.submitH1) + "</a>",
    "    </div>",
    '    <div class="meta-row">',
    '      <span id="result-count">' + esc(syncLabel) + "</span>",
    "    </div>",
    "  </section>",
    // 即时搜索结果区：输入关键词立刻在首屏正上方显示结果，不再被下方展示区挡住
    '  <section id="search-stage" class="search-stage" hidden>',
    '    <div class="section-head">',
    '      <h2>' + esc(L.searchResultsTitle) + ' <span id="search-count" class="muted-count"></span></h2>',
    '      <button id="exit-search" class="btn-ghost btn-sm" type="button">' + esc(L.clearSearchBtn) + "</button>",
    "    </div>",
    '    <div id="search-grid" class="grid"></div>',
    '    <div id="search-pager" class="pager"></div>',
    '    <div id="empty" class="empty" hidden>',
    '      <p class="empty-emoji">🫥</p>',
    '      <p id="empty-text">' + esc(L.emptyMatch) + "</p>",
    '      <button id="reset-filters" class="btn-primary" type="button">' + esc(L.clearFilters) + "</button>",
    "    </div>",
    "  </section>",
    '  <div id="home-showcase">',
    '    <section class="showcase">',
    '      <div class="section-head">',
    '        <h2>' + esc(L.quickOnlineTitle) + "</h2>",
    '        <a class="section-link" href="' + onlineIndexPath(lang) + '">' + esc(L.quickOnlineMore) + "</a>",
    "      </div>",
    '      <div class="quick-app-grid">',
    quickAppsHtml,
    "      </div>",
    "    </section>",
    '    <section class="showcase">',
    '      <div class="section-head">',
    '        <h2>' + esc(L.catTilesTitle) + "</h2>",
    '        <a class="section-link" href="' + categoriesPath(lang) + '">' + esc(L.categoriesHeading) + " →</a>",
    "      </div>",
    '      <div class="cat-tiles">' + catTilesHtml + "</div>",
    "    </section>",
    '    <section class="sponsor-block" id="sponsor-home" data-slot="homepage" hidden>',
    '      <h2 class="sponsor-title">' + esc(L.weeklyPicks) + "</h2>",
    '      <div class="grid" id="sponsor-home-grid"></div>',
    "    </section>",
    '    <section class="showcase">',
    '      <div class="section-head tabs-head">',
    '        <div class="tab-bar" id="home-tabs" role="tablist">',
    '          <button class="tab-btn active" type="button" data-tab="latest">' + esc(L.tabLatest) + "</button>",
    '          <button class="tab-btn" type="button" data-tab="stars">' + esc(L.tabPopular) + "</button>",
    '          <button class="tab-btn" type="button" data-tab="online">' + esc(L.tabOnline) + "</button>",
    '          <button class="tab-btn" type="button" data-tab="community">' + esc(L.tabCommunity) + "</button>",
    "        </div>",
    '        <a class="section-link" href="' + explorePath(lang) + '">' + esc(L.exploreAll) + " →</a>",
    "      </div>",
    '      <div id="grid" class="grid" data-total="' + ctx.items.length + '">',
    initialCards,
    "      </div>",
    '      <div class="load-more-wrap">',
    '        <button id="home-load-more" class="btn-secondary btn-lg" type="button">' + esc(L.loadMore) + "</button>",
    '        <a class="btn-primary btn-lg" href="' + explorePath(lang) + '">' + esc(L.exploreAll) + " (" + ctx.items.length + ") →</a>",
    "      </div>",
    "    </section>",
    '    <section class="showcase">',
    '      <h2>' + esc(L.creatorSpotlight) + "</h2>",
    '      <div class="creator-grid">' + creatorHtml + "</div>",
    "    </section>",
    "  </div>",
    "</main>",
    footer(ctx, lang, { paths }),
    '<script src="/sponsors.js?v=' + ctx.ASSET_V + '" defer></script>',
    '<script src="/app.js?v=' + ctx.ASSET_V + '"></script>',
    "</div>",
    "</body>",
    "</html>"
  ].join("\n");
}
