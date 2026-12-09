// 分类目录索引 (/categories/) 与 14 大领域着陆页 (/category/<slug>/)

import {
  PAGE_SIZE,
  esc,
  abs,
  homePath,
  aiHubPath,
  explorePath,
  toolPath,
  catPath,
  categoriesPath,
  comparePath,
} from "./config.mjs";
import { head, shellStart, shellEnd, breadcrumbJsonLd } from "./layout.mjs";
import { card, featuredSisterCard } from "./cards.mjs";
import { ICONS, catIcon } from "./icons.mjs";

export function categoriesIndexPage(ctx, lang) {
  const L = ctx.T[lang];
  const isZh = lang === "zh";
  const rel = categoriesPath(lang);
  const keys = Object.keys(ctx.byCat).sort((a, b) => (ctx.byCat[b] || []).length - (ctx.byCat[a] || []).length);
  const title = `${L.categoriesHeading} · ${L.siteName}`;
  const desc = (
    isZh
      ? `按 14 大技术领域浏览 ${ctx.items.length} 个精选开源项目：${keys.map((k) => ctx.catLabel(lang, k)).join("、")}。`
      : `Browse ${ctx.items.length} curated open-source projects across 14 domains: ${keys.map((k) => ctx.catLabel(lang, k)).join(", ")}.`
  ).slice(0, 300);

  const crumbs = [
    { name: L.navHome, url: homePath(lang) },
    { name: L.categoriesHeading, url: rel },
  ];

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: title,
      url: abs(rel),
      inLanguage: L.htmlLang,
      description: desc,
    },
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      numberOfItems: keys.length,
      itemListElement: keys.map((k, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: abs(catPath(lang, k)),
        name: ctx.catLabel(lang, k),
      })),
    },
    breadcrumbJsonLd(crumbs),
  ];

  const cards = keys
    .map((k) => {
      const list = (ctx.byCat[k] || []).slice().sort((a, b) => (b.stars || 0) - (a.stars || 0));
      const topNames = list.slice(0, 3).map((x) => x.name).join(" · ");
      return `<a class="cat-card fx-card" href="${esc(catPath(lang, k))}">
  <div class="cat-card-top">
    <span class="icon-socket">${catIcon(k)}</span>
    <span class="mono-count">${list.length}</span>
  </div>
  <h2 class="cat-name scramble-target"><span>${esc(ctx.catLabel(lang, k))}</span></h2>
  <p class="cat-sample">${esc(topNames)}</p>
</a>`;
    })
    .join("\n");

  return `${head(ctx, { lang, title, desc, rel, jsonLd })}
${shellStart(ctx, { lang, rel, activeNav: "categories", crumbs })}
<section class="hero-stage hero-compact fx-card">
  <canvas class="matrix-canvas" id="hero-matrix" aria-hidden="true"></canvas>
  <div class="hero-content">
    <div class="hero-kicker"><span class="pulse-dot"></span><span>[DOMAINS] · ${keys.length} ${esc(isZh ? "个垂直分类" : "CATEGORIES")}</span></div>
    <h1 class="hero-h1">${esc(L.categoriesHeading)}</h1>
    <p class="hero-lead">${esc(L.catPageSub.replace("{n}", String(ctx.items.length)))}</p>
    <div class="hero-actions">
      <a class="btn-primary" href="${esc(aiHubPath(lang))}">${ICONS.agentHub}<span>${esc(L.navAiHub)}</span></a>
      <a class="btn-secondary" href="${esc(explorePath(lang))}">${ICONS.compass}<span>${esc(L.exploreAll)}</span></a>
    </div>
  </div>
</section>
<section class="section-block">
  <div class="cat-grid">${cards}</div>
</section>
${shellEnd(ctx, { lang })}`;
}

export function categoryPage(ctx, lang, key) {
  const L = ctx.T[lang];
  const isZh = lang === "zh";
  const rel = catPath(lang, key);
  const list = (ctx.byCat[key] || []).slice().sort((a, b) => (b.stars || 0) - (a.stars || 0));
  const initialCards = list.slice(0, PAGE_SIZE).map((t) => card(ctx, t, lang)).join("\n");
  const label = ctx.catLabel(lang, key);

  const title = isZh
    ? `开源${label}精选 · 按星数排行 · ${L.siteName}`
    : `Top Open-Source ${label} by Stars · ${L.siteName}`;
  const desc = (
    isZh
      ? `开源${label}工具精选，共 ${list.length} 个项目，按使用门槛与兼容生态清晰标注。`
      : `Curated open-source ${label} projects — ${list.length} tools ranked by traction with setup requirements.`
  ).slice(0, 300);

  const crumbs = [
    { name: L.navHome, url: homePath(lang) },
    { name: L.categoriesHeading, url: categoriesPath(lang) },
    { name: label, url: rel },
  ];

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: title,
      url: abs(rel),
      inLanguage: L.htmlLang,
      description: desc,
    },
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      numberOfItems: list.length,
      itemListElement: list.slice(0, PAGE_SIZE).map((t, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: abs(toolPath(lang, t.id)),
        name: t.name,
      })),
    },
    breadcrumbJsonLd(crumbs),
  ];

  const catNav = Object.keys(L.categories || {})
    .filter((k) => (ctx.byCat[k] || []).length > 0)
    .map(
      (k) =>
        `<a class="eco-pill${k === key ? " active" : ""}" href="${esc(catPath(lang, k))}">${catIcon(k)}<span>${esc(ctx.catLabel(lang, k))}</span><span class="mono-count">${(ctx.byCat[k] || []).length}</span></a>`
    )
    .join("");

  const catPairs = ctx.comparePairList.filter((p) => p.a.category === key || p.b.category === key);
  const compareStrip = catPairs.length
    ? `<section class="section-block">
      <div class="sec-head"><h2 class="sec-title"><span class="mono-idx">[COMPARE]</span> ${esc(L.compareRelated)}</h2></div>
      <div class="compare-pills">${catPairs
        .map((p) => `<a class="compare-pill fx-card" href="${esc(comparePath(lang, p.a.id, p.b.id))}">${ICONS.scale}<span>${esc(p.a.name)} vs ${esc(p.b.name)}</span></a>`)
        .join("")}</div>
    </section>`
    : "";

  return `${head(ctx, { lang, title, desc, rel, jsonLd })}
${shellStart(ctx, { lang, rel, activeNav: "categories", activeCat: key, crumbs })}
<div class="cat-page" data-page="category" data-category="${esc(key)}">
  <section class="hero-stage hero-compact fx-card">
    <canvas class="matrix-canvas" id="hero-matrix" aria-hidden="true"></canvas>
    <div class="hero-content">
      <div class="hero-kicker"><span class="icon-badge">${catIcon(key)}</span><span>[CATEGORY] · ${list.length} ${esc(isZh ? "个项目" : "TOOLS")}</span></div>
      <div class="cat-hero-row">
        <div>
          <h1 class="hero-h1">${esc(label)}</h1>
          <p class="hero-lead">${esc(L.catPageSub.replace("{n}", String(list.length)))}</p>
        </div>
        <div class="cat-controls">
          <select id="cat-sort" class="sort" aria-label="sort">
            <option value="stars">${esc(L.sortStars)}</option>
            <option value="latest">${esc(L.sortLatest)}</option>
            <option value="updated">${esc(L.sortUpdated)}</option>
            <option value="name">${esc(L.sortName)}</option>
          </select>
        </div>
      </div>
    </div>
  </section>

  <div class="eco-strip">${catNav}</div>
  ${compareStrip}

  ${featuredSisterCard(lang, key)}

  <section class="sponsor-block section-block" id="sponsor-cat" data-slot="category" data-category="${esc(key)}" hidden>
    <div class="grid card-grid" id="sponsor-cat-grid"></div>
  </section>

  <section class="section-block">
    <div id="grid" class="card-grid" data-total="${list.length}">
      ${initialCards}
    </div>
    <div id="pager" class="pager"></div>
  </section>
</div>
${shellEnd(ctx, { lang, extraScripts: [{ src: `/sponsors.js?v=${ctx.ASSET_V}`, defer: true }] })}`;
}
