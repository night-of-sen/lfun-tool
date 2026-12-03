import { LANGS, PAGE_SIZE, esc, abs, homePath, explorePath, toolPath } from "./config.mjs";
import { head, header, footer } from "./layout.mjs";
import { card } from "./cards.mjs";

// 全量交互筛选页 /explore/：纯筛选侧栏（不重复顶栏导航）+ 24 条分页网格 + URL 查询同步
export function explorePage(ctx, lang) {
  const L = ctx.T[lang];
  const n = String(ctx.items.length);
  const paths = {};
  LANGS.forEach((l) => { paths[l] = explorePath(l); });

  const title = L.exploreTitle + " · " + L.siteName;
  const desc = String(L.exploreDesc || "").split("{n}").join(n);

  const sorted = ctx.items.slice().sort((a, b) => {
    const sa = ctx.affiliateOf(a) ? 1 : 0;
    const sb = ctx.affiliateOf(b) ? 1 : 0;
    if (sb !== sa) return sb - sa;
    return String(b.addedAt || b.pushedAt || "").localeCompare(String(a.addedAt || a.pushedAt || ""));
  });
  const initialCards = sorted.slice(0, PAGE_SIZE).map((t) => card(ctx, t, lang)).join("\n");

  const scenes = ["all", "general", "overseas"].map((k) =>
    '<button class="scene-btn' + (k === "all" ? " active" : "") + '" type="button" data-scene="' + k + '">' + esc(L.scenes[k]) + "</button>"
  ).join("");

  const jsonld = [{
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "name": title,
    "url": abs(paths[lang]),
    "inLanguage": L.htmlLang,
    "description": desc
  }, {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": L.navHome, "item": abs(homePath(lang)) },
      { "@type": "ListItem", "position": 2, "name": L.navExplore, "item": abs(paths[lang]) }
    ]
  }];

  return [
    head(ctx, lang, { title, desc, paths, jsonld, ogType: "website" }),
    header(ctx, lang, { active: "explore", paths, showMenu: true, showFav: true }),
    '<div class="layout" id="layout" data-page="explore">',
    '  <aside class="sidebar" id="sidebar">',
    '    <div class="sidebar-head">',
    '      <span>' + esc(L.filterHint) + "</span>",
    '      <button class="sidebar-close" id="sidebar-close" type="button" aria-label="close">✕</button>',
    "    </div>",
    '    <div class="side-block">',
    '      <h3 class="side-title">' + esc(L.sideScene) + "</h3>",
    '      <div class="scene-switch">' + scenes + "</div>",
    "    </div>",
    '    <div class="side-block">',
    '      <h3 class="side-title">' + esc(L.sideUsage) + "</h3>",
    '      <div id="usage-chips" class="chips chips-usage"></div>',
    "    </div>",
    '    <div class="side-block">',
    '      <h3 class="side-title">' + esc(L.sideCategory) + "</h3>",
    '      <div id="chips" class="chips"></div>',
    "    </div>",
    '    <div class="side-block">',
    '      <h3 class="side-title">' + esc(L.sideSort) + "</h3>",
    '      <select id="sort" class="sort" aria-label="sort">',
    '        <option value="latest">' + esc(L.sortLatest) + "</option>",
    '        <option value="stars">' + esc(L.sortStars) + "</option>",
    '        <option value="name">' + esc(L.sortName) + "</option>",
    '        <option value="updated">' + esc(L.sortUpdated) + "</option>",
    "      </select>",
    '      <label class="sort-label">' + esc(L.filterSource) + '<select id="source-filter" class="sort">' +
      '<option value="all">' + esc(L.sourceAll) + "</option>" +
      '<option value="opensource">' + esc(L.sourceOpenSource) + "</option>" +
      '<option value="community">' + esc(L.sourceCommunity) + "</option>" +
      "</select></label>",
    '      <label class="sort-label">' + esc(L.filterForm) + '<select id="form-filter" class="sort"><option value="all">' + esc(L.formAll) + "</option>" +
      [["web", L.formWeb], ["mobile", L.formMobile], ["desktop", L.formDesktop], ["extension", L.formExtension], ["plugin", L.formPlugin], ["api", L.formApi], ["template", L.formTemplate]]
        .map((o) => '<option value="' + o[0] + '">' + esc(o[1]) + "</option>").join("") + "</select></label>",
    '      <label class="sort-label">' + esc(L.filterPrice) + '<select id="price-filter" class="sort"><option value="all">' + esc(L.priceAll) + "</option>" +
      [["free", L.priceFree], ["freemium", L.priceFreemium], ["paid", L.pricePaid], ["opensource", L.priceOpenSource]]
        .map((o) => '<option value="' + o[0] + '">' + esc(o[1]) + "</option>").join("") + "</select></label>",
    "    </div>",
    "  </aside>",
    '  <div class="sidebar-backdrop" id="sidebar-backdrop"></div>',
    '  <main class="content">',
    '    <nav class="crumbs"><a href="' + homePath(lang) + '">' + esc(L.navHome) + "</a><span>/</span><strong>" + esc(L.exploreTitle) + "</strong></nav>",
    '    <section class="hero compact-hero">',
    '      <h1 class="hero-title">' + esc(L.exploreTitle) + "</h1>",
    '      <p class="hero-sub">' + esc(desc) + "</p>",
    '      <div class="search-box">',
    '        <span class="search-icon" aria-hidden="true">🔍</span>',
    '        <input id="search" type="search" placeholder="' + esc(L.searchPlaceholder) + '" autocomplete="off">',
    '        <button id="clear-search" class="search-clear" type="button" hidden>✕</button>',
    "      </div>",
    '      <div class="meta-row">',
    '        <span id="result-count">' + esc(L.countTemplate.replace("{n}", n).replace("{total}", n)) + "</span>",
    '        <span class="dot-sep">·</span>',
    '        <span class="sync-time">' + esc(ctx.syncedAt) + "</span>",
    "      </div>",
    "    </section>",
    '    <div id="grid" class="grid" data-total="' + ctx.items.length + '">',
    initialCards,
    "    </div>",
    '    <div id="pager" class="pager"></div>',
    '    <div id="empty" class="empty" hidden>',
    '      <p class="empty-emoji">🫥</p>',
    '      <p id="empty-text">' + esc(L.emptyMatch) + "</p>",
    '      <button id="reset-filters" class="btn-primary" type="button">' + esc(L.clearFilters) + "</button>",
    "    </div>",
    "  </main>",
    "</div>",
    footer(ctx, lang, { paths }),
    '<script src="/app.js?v=' + ctx.ASSET_V + '"></script>',
    "</div>",
    "</body>",
    "</html>"
  ].join("\n");
}
