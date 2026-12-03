import {
  LANGS, PAGE_SIZE, esc, abs,
  homePath, explorePath, toolPath, catPath, categoriesPath, comparePath
} from "./config.mjs";
import { head, header, footer } from "./layout.mjs";
import { card } from "./cards.mjs";

export function categoriesIndexPage(ctx, lang) {
  const L = ctx.T[lang];
  const paths = {};
  LANGS.forEach((l) => { paths[l] = categoriesPath(l); });

  const keys = Object.keys(ctx.byCat).sort((a, b) => (ctx.byCat[b] || []).length - (ctx.byCat[a] || []).length);
  const title = L.categoriesHeading + " · " + L.siteName;
  const desc = (lang === "zh"
    ? "按分类浏览 " + ctx.items.length + " 个精选开源项目：" + keys.map((k) => ctx.catLabel(lang, k)).join("、") + "。"
    : "Browse " + ctx.items.length + " curated open-source projects by category: " + keys.map((k) => ctx.catLabel(lang, k)).join(", ") + ".").slice(0, 300);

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
    "numberOfItems": keys.length,
    "itemListElement": keys.map((k, i) => ({
      "@type": "ListItem", "position": i + 1, "url": abs(catPath(lang, k)), "name": ctx.catLabel(lang, k)
    }))
  }];

  const cards = keys.map((k) => {
    const topNames = (ctx.byCat[k] || []).slice().sort((a, b) => (b.stars || 0) - (a.stars || 0)).slice(0, 3).map((x) => x.name).join(" · ");
    return '<a class="cat-card" href="' + catPath(lang, k) + '">' +
      '<div class="cat-card-info"><span class="cat-name">' + esc(ctx.catLabel(lang, k)) + "</span>" +
      '<span class="cat-sample">' + esc(topNames) + "</span></div>" +
      '<span class="cat-count">' + (ctx.byCat[k] || []).length + "</span></a>";
  }).join("\n");

  return [
    head(ctx, lang, { title, desc, paths, jsonld, ogType: "website" }),
    header(ctx, lang, { active: "categories", paths }),
    '<main class="wrap">',
    '  <nav class="crumbs">',
    '    <a href="' + homePath(lang) + '">' + esc(L.navHome) + "</a>",
    '    <span>/</span><strong>' + esc(L.categoriesHeading) + "</strong>",
    "  </nav>",
    '  <h1 class="hero-title">' + esc(L.categoriesHeading) + "</h1>",
    '  <p class="hero-sub">' + esc(L.catPageSub.replace("{n}", String(ctx.items.length))) + "</p>",
    '  <div class="cat-grid">',
    cards,
    "  </div>",
    '  <p class="back-link"><a href="' + explorePath(lang) + '">→ ' + esc(L.exploreAll) + "</a></p>",
    "</main>",
    footer(ctx, lang, { paths }),
    '<script src="/app.js?v=' + ctx.ASSET_V + '"></script>',
    "</div>",
    "</body>",
    "</html>"
  ].join("\n");
}

// 分类页：静态渲染前 24 个高星项目（保 SEO + 体积从 2.5 MB 降到 ~55 KB），支持前端分页与分类内排序/筛选
export function categoryPage(ctx, lang, key) {
  const L = ctx.T[lang];
  const list = (ctx.byCat[key] || []).slice().sort((a, b) => (b.stars || 0) - (a.stars || 0));
  const initialCards = list.slice(0, PAGE_SIZE).map((t) => card(ctx, t, lang)).join("\n");
  const label = ctx.catLabel(lang, key);
  const paths = {};
  LANGS.forEach((l) => { paths[l] = catPath(l, key); });

  const title = lang === "zh"
    ? "开源" + label + "精选 · 按星数排行 · " + L.siteName
    : "Top open source " + label + " by stars · " + L.siteName;
  const desc = (lang === "zh"
    ? "开源" + label + "工具推荐，共 " + list.length + " 个精选项目，按使用门槛清晰标注。"
    : "Curated open-source " + label + " tools — " + list.length + " projects with clear deployment notes.").slice(0, 300);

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
    "numberOfItems": list.length,
    "itemListElement": list.slice(0, PAGE_SIZE).map((t, i) => ({
      "@type": "ListItem", "position": i + 1, "url": abs(toolPath(lang, t.id)), "name": t.name
    }))
  }, {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": L.navHome, "item": abs(homePath(lang)) },
      { "@type": "ListItem", "position": 2, "name": L.categoriesHeading, "item": abs(categoriesPath(lang)) },
      { "@type": "ListItem", "position": 3, "name": label, "item": abs(paths[lang]) }
    ]
  }];

  // 纯分类侧栏：不再重复顶栏的 9 个导航链接
  const catNav = Object.keys(L.categories || {})
    .filter((k) => (ctx.byCat[k] || []).length > 0)
    .map((k) => {
      const active = k === key ? " active" : "";
      const current = k === key ? ' aria-current="page"' : "";
      return '<a class="chip' + active + '" href="' + catPath(lang, k) + '"' + current + ">" +
        esc(ctx.catLabel(lang, k)) + ' <span class="chip-n">' + (ctx.byCat[k] || []).length + "</span></a>";
    }).join("");

  // 该分类下的策展对比页入口（打破孤岛，增加高意图内链）
  const catPairs = ctx.comparePairList.filter((p) => p.a.category === key || p.b.category === key);
  const compareStrip = catPairs.length
    ? '<section class="cat-compares"><h2>' + esc(L.compareRelated) + '</h2><div class="compare-pills">' +
      catPairs.map((p) =>
        '<a class="compare-pill" href="' + comparePath(lang, p.a.id, p.b.id) + '">' + esc(p.a.name) + " vs " + esc(p.b.name) + " →</a>"
      ).join("") + "</div></section>"
    : "";

  return [
    head(ctx, lang, { title, desc, paths, jsonld, ogType: "website" }),
    header(ctx, lang, { active: "categories", paths, showMenu: true }),
    '<div class="layout" id="layout" data-page="category" data-category="' + esc(key) + '">',
    '  <aside class="sidebar" id="sidebar">',
    '    <div class="sidebar-head">',
    '      <span>' + esc(L.sideCategory) + "</span>",
    '      <button class="sidebar-close" id="sidebar-close" type="button" aria-label="close">✕</button>',
    "    </div>",
    '    <div class="side-block">',
    '      <h3 class="side-title">' + esc(L.sideCategory) + "</h3>",
    '      <div class="chips chips-catnav">',
    '        <a class="chip" href="' + explorePath(lang) + '">' + esc(L.backToAll) + ' <span class="chip-n">' + ctx.items.length + "</span></a>",
    catNav,
    "      </div>",
    "    </div>",
    "  </aside>",
    '  <div class="sidebar-backdrop" id="sidebar-backdrop"></div>',
    '  <main class="content">',
    '    <nav class="crumbs">',
    '      <a href="' + homePath(lang) + '">' + esc(L.navHome) + "</a>",
    '      <span>/</span><a href="' + categoriesPath(lang) + '">' + esc(L.categoriesHeading) + "</a>",
    '      <span>/</span><strong>' + esc(label) + "</strong>",
    "    </nav>",
    '    <div class="cat-header">',
    '      <div>',
    '        <h1 class="hero-title">' + esc(label) + "</h1>",
    '        <p class="hero-sub">' + esc(L.catPageSub.replace("{n}", String(list.length))) + "</p>",
    "      </div>",
    '      <div class="cat-controls">',
    '        <select id="cat-sort" class="sort" aria-label="sort">',
    '          <option value="stars">' + esc(L.sortStars) + "</option>",
    '          <option value="latest">' + esc(L.sortLatest) + "</option>",
    '          <option value="updated">' + esc(L.sortUpdated) + "</option>",
    '          <option value="name">' + esc(L.sortName) + "</option>",
    "        </select>",
    "      </div>",
    "    </div>",
    compareStrip,
    '    <section class="sponsor-block" id="sponsor-cat" data-slot="category" data-category="' + esc(key) + '" hidden>',
    '      <div class="grid" id="sponsor-cat-grid"></div>',
    "    </section>",
    '    <div id="grid" class="grid" data-total="' + list.length + '">',
    initialCards,
    "    </div>",
    '    <div id="pager" class="pager"></div>',
    '    <p class="back-link"><a href="' + categoriesPath(lang) + '">← ' + esc(L.categoriesHeading) + "</a></p>",
    "  </main>",
    "</div>",
    footer(ctx, lang, { paths }),
    '<script src="/sponsors.js?v=' + ctx.ASSET_V + '" defer></script>',
    '<script src="/app.js?v=' + ctx.ASSET_V + '"></script>',
    "</div>",
    "</body>",
    "</html>"
  ].join("\n");
}
