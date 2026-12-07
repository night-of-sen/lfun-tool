// 全量交互筛选页 /explore/：统一 Style 03 App Shell + AI 生态筛选 + 多维筛选条 + 24 条分页网格

import {
  PAGE_SIZE,
  AI_ECOSYSTEM_ORDER,
  esc,
  abs,
  homePath,
  explorePath,
  aiHubPath,
} from "./config.mjs";
import { head, shellStart, shellEnd, breadcrumbJsonLd } from "./layout.mjs";
import { card } from "./cards.mjs";
import { ICONS } from "./icons.mjs";

export function explorePage(ctx, lang) {
  const L = ctx.T[lang];
  const isZh = lang === "zh";
  const n = String(ctx.items.length);
  const rel = explorePath(lang);
  const title = `${L.exploreTitle} · ${L.siteName}`;
  const desc = String(L.exploreDesc || "").split("{n}").join(n);

  const sorted = ctx.items.slice().sort((a, b) => {
    const sa = ctx.affiliateOf(a) ? 1 : 0;
    const sb = ctx.affiliateOf(b) ? 1 : 0;
    if (sb !== sa) return sb - sa;
    return String(b.addedAt || b.pushedAt || "").localeCompare(String(a.addedAt || a.pushedAt || ""));
  });
  const initialCards = sorted.slice(0, PAGE_SIZE).map((t) => card(ctx, t, lang)).join("\n");

  const scenes = ["all", "general", "overseas"]
    .map(
      (k) =>
        `<button class="scene-btn${k === "all" ? " active" : ""}" type="button" data-scene="${esc(k)}">${esc(L.scenes[k])}</button>`
    )
    .join("");

  const ecoOpts = `<option value="all">${esc(L.ecoAll)}</option>` +
    AI_ECOSYSTEM_ORDER.map((slug) => `<option value="${esc(slug)}">${esc(ctx.ecoShort(lang, slug))}</option>`).join("");

  const crumbs = [
    { name: L.navHome, url: homePath(lang) },
    { name: L.navExplore, url: rel },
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
    breadcrumbJsonLd(crumbs),
  ];

  return `${head(ctx, { lang, title, desc, rel, jsonLd })}
${shellStart(ctx, { lang, rel, activeNav: "explore", crumbs })}
<div class="explore-page" data-page="explore">
  <section class="hero-stage hero-compact fx-card">
    <canvas class="matrix-canvas" id="hero-matrix" aria-hidden="true"></canvas>
    <div class="hero-content">
      <div class="hero-kicker"><span class="pulse-dot"></span><span>[CATALOG] · ${esc(n)} ${esc(isZh ? "开源项目与插件" : "VERIFIED TOOLS")} · ${esc(ctx.syncedAt)}</span></div>
      <h1 class="hero-h1">${esc(L.exploreTitle)}</h1>
      <p class="hero-lead">${esc(desc)}</p>
      <div class="search-row">
        <div class="search-box">
          <span class="search-ico" aria-hidden="true">${ICONS.search}</span>
          <input id="search" type="search" placeholder="${esc(L.searchPlaceholder)}" autocomplete="off">
          <button id="clear-search" class="search-clear" type="button" hidden aria-label="Clear">${ICONS.close}</button>
        </div>
        <button type="button" class="ctrl-btn fav-filter-btn" id="fav-toggle">${ICONS.star}<span>${esc(L.favOnly)}</span><span class="mono-count" id="fav-count">0</span></button>
      </div>
      <div class="meta-row">
        <span id="result-count">${esc(L.countTemplate.replace("{n}", n).replace("{total}", n))}</span>
        <a class="meta-link" href="${esc(aiHubPath(lang))}">${esc(L.navAiHub)} →</a>
      </div>
    </div>
  </section>

  <section class="explore-filters fx-card" aria-label="${esc(L.filterHint)}">
    <div class="filter-row">
      <div class="filter-cell">
        <span class="filter-lbl">${esc(L.sideScene)}</span>
        <div class="scene-switch">${scenes}</div>
      </div>
      <label class="filter-cell">
        <span class="filter-lbl">${esc(L.filterEco)}</span>
        <select id="eco-filter" class="sort">${ecoOpts}</select>
      </label>
      <label class="filter-cell">
        <span class="filter-lbl">${esc(L.sideSort)}</span>
        <select id="sort" class="sort" aria-label="sort">
          <option value="latest">${esc(L.sortLatest)}</option>
          <option value="stars">${esc(L.sortStars)}</option>
          <option value="name">${esc(L.sortName)}</option>
          <option value="updated">${esc(L.sortUpdated)}</option>
        </select>
      </label>
      <label class="filter-cell">
        <span class="filter-lbl">${esc(L.filterSource)}</span>
        <select id="source-filter" class="sort">
          <option value="all">${esc(L.sourceAll)}</option>
          <option value="opensource">${esc(L.sourceOpenSource)}</option>
          <option value="community">${esc(L.sourceCommunity)}</option>
        </select>
      </label>
      <label class="filter-cell">
        <span class="filter-lbl">${esc(L.filterForm)}</span>
        <select id="form-filter" class="sort">
          <option value="all">${esc(L.formAll)}</option>
          ${[["web", L.formWeb], ["mobile", L.formMobile], ["desktop", L.formDesktop], ["extension", L.formExtension], ["plugin", L.formPlugin], ["api", L.formApi], ["template", L.formTemplate]]
            .map((o) => `<option value="${esc(o[0])}">${esc(o[1])}</option>`)
            .join("")}
        </select>
      </label>
      <label class="filter-cell">
        <span class="filter-lbl">${esc(L.filterPrice)}</span>
        <select id="price-filter" class="sort">
          <option value="all">${esc(L.priceAll)}</option>
          ${[["free", L.priceFree], ["freemium", L.priceFreemium], ["paid", L.pricePaid], ["opensource", L.priceOpenSource]]
            .map((o) => `<option value="${esc(o[0])}">${esc(o[1])}</option>`)
            .join("")}
        </select>
      </label>
    </div>
    <div class="filter-chips-group">
      <span class="filter-lbl">${esc(L.sideUsage)}</span>
      <div id="usage-chips" class="chips chips-usage"></div>
    </div>
    <div class="filter-chips-group">
      <span class="filter-lbl">${esc(L.sideCategory)}</span>
      <div id="chips" class="chips"></div>
    </div>
  </section>

  <div id="grid" class="card-grid" data-total="${ctx.items.length}">
    ${initialCards}
  </div>
  <div id="pager" class="pager"></div>
  <div id="empty" class="empty-box fx-card" hidden>
    <span class="icon-socket">${ICONS.search}</span>
    <p id="empty-text">${esc(L.emptyMatch)}</p>
    <button id="reset-filters" class="btn-primary" type="button">${esc(L.clearFilters)}</button>
  </div>
</div>
${shellEnd(ctx, { lang })}`;
}
