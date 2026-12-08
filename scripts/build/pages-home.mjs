// 首页模板：Style 03 精密极客硬件仪器 App Shell + 交互点阵 Hero + 3 步选型向导 + 11 大 AI Agent 生态 + 专题栈 + 24 条 SSR 目录

import {
  PAGE_SIZE,
  ONLINE_APP_META,
  AI_ECOSYSTEM_ORDER,
  esc,
  abs,
  homePath,
  aiHubPath,
  stacksIndexPath,
  rankingsPath,
  fmtStars,
  explorePath,
  toolPath,
  catPath,
  categoriesPath,
  onlineIndexPath,
  contentPath,
} from "./config.mjs";
import { head, shellStart, shellEnd } from "./layout.mjs";
import { card, ecoTile, stackCard, onlineTile } from "./cards.mjs";
import { ICONS, catIcon } from "./icons.mjs";

export function homePage(ctx, lang) {
  const L0 = ctx.T[lang];
  const isZh = lang === "zh";
  const n = String(ctx.items.length);
  const L = {
    ...L0,
    homeTitle: String(L0.homeTitle || "").split("{n}").join(n),
    homeDesc: String(L0.homeDesc || "").split("{n}").join(n),
  };
  const rel = homePath(lang);
  const official = ctx.items.filter((t) => t.homepage || t.work_url).length;

  const sorted = ctx.items.slice().sort((a, b) => {
    const sa = ctx.affiliateOf(a) ? 1 : 0;
    const sb = ctx.affiliateOf(b) ? 1 : 0;
    if (sb !== sa) return sb - sa;
    return String(b.addedAt || b.pushedAt || "").localeCompare(String(a.addedAt || a.pushedAt || ""));
  });
  const initialCards = sorted.slice(0, PAGE_SIZE).map((t) => card(ctx, t, lang)).join("\n");

  const wizardInitial = ctx.items
    .filter((t) => !t.archived && (t.ecosystems || []).length > 0)
    .sort((a, b) => (b.stars || 0) - (a.stars || 0))
    .slice(0, 3);
  const wizardCardsHtml = wizardInitial.map((t) => card(ctx, t, lang)).join("\n");

  const ecoGridHtml = AI_ECOSYSTEM_ORDER.map((slug) => ecoTile(ctx, slug, lang)).join("");
  const stackCardsHtml = ctx.stacks.slice(0, 4).map((st) => stackCard(ctx, st, lang)).join("");
  const top5 = ctx.items
    .filter((x) => !x.archived && x.stars > 0)
    .slice()
    .sort((a, b) => b.stars - a.stars)
    .slice(0, 5);
  const rkPreviewHtml = top5
    .map(
      (x, i) =>
        `<a class="rk-mini" href="${esc(toolPath(lang, x.id))}"><span class="rk-pos">${i + 1}</span><span class="rk-mini-info"><b>${esc(x.name)}</b><small>${ICONS.starFill} ${esc(fmtStars(x.stars))}</small></span></a>`
    )
    .join("");

  const quickApps = ctx.APPS.filter((a) => (ONLINE_APP_META[a.id] || {}).featured).slice(0, 6);
  const quickAppsHtml = quickApps.map((a) => onlineTile(ctx, a, lang)).join("");

  const catOrder = Object.keys(L0.categories || {}).filter((k) => (ctx.byCat[k] || []).length > 0);
  const catTilesHtml = catOrder
    .map(
      (k) =>
        `<a class="cat-chip fx-card" href="${esc(catPath(lang, k))}">${catIcon(k)}<span>${esc(ctx.catLabel(lang, k))}</span><span class="mono-count">${(ctx.byCat[k] || []).length}</span></a>`
    )
    .join("");

  const wizGoalsHtml = Object.entries(L0.wizardGoals || {})
    .map(
      ([k, v], i) =>
        `<button type="button" class="pill-btn${i === 0 ? " active" : ""}" data-wiz-goal="${esc(k)}">${esc(v)}</button>`
    )
    .join("");
  const wizTiersHtml = Object.entries(L0.wizardTiers || {})
    .map(
      ([k, v], i) =>
        `<button type="button" class="pill-btn${i === 0 ? " active" : ""}" data-wiz-tier="${esc(k)}">${esc(v)}</button>`
    )
    .join("");
  const wizEcosHtml = Object.entries(L0.wizardEcos || {})
    .map(
      ([k, v], i) =>
        `<button type="button" class="pill-btn${i === 0 ? " active" : ""}" data-wiz-eco="${esc(k)}">${esc(v)}</button>`
    )
    .join("");

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: L.siteName,
      url: abs(rel),
      inLanguage: L.htmlLang,
      description: L.homeDesc,
      potentialAction: {
        "@type": "SearchAction",
        target: `${abs(explorePath(lang))}?q={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: L.siteName,
      numberOfItems: ctx.items.length,
      itemListElement: sorted.slice(0, PAGE_SIZE).map((t, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: abs(toolPath(lang, t.id)),
        name: t.name,
      })),
    },
  ];

  const syncLabel = isZh
    ? `共 ${ctx.items.length} 个项目 · 数据同步于 ${ctx.syncedAt}`
    : `${ctx.items.length} indexed tools · synced ${ctx.syncedAt}`;

  return `${head(ctx, { lang, title: L.homeTitle, desc: L.homeDesc, rel, jsonLd })}
${shellStart(ctx, { lang, rel, activeNav: "home", crumbs: [{ name: L.navHome, url: rel }] })}
<div class="home-page" data-page="home">
  <section class="hero-stage fx-card">
    <canvas class="matrix-canvas" id="hero-matrix" aria-hidden="true"></canvas>
    <div class="hero-content">
      <div class="hero-kicker">
        <span class="pulse-dot"></span>
        <span>[HARDWARE-CURATED] · ${esc(ctx.items.length)} ${esc(isZh ? "开源项目" : "TOOLS")} · ${official} ${esc(isZh ? "在线可用" : "LIVE WEB/CLOUD")} · 20 ${esc(isZh ? "本地在线工具" : "LOCAL UTILITIES")}</span>
      </div>
      <h1 class="hero-h1">${esc(L.homeTitle)}</h1>
      <p class="hero-lead">${esc(L.heroTagline)}</p>
      <div class="search-box">
        <span class="search-ico" aria-hidden="true">${ICONS.search}</span>
        <input id="search" type="search" placeholder="${esc(L.searchPlaceholder)}" autocomplete="off">
        <button id="clear-search" class="search-clear" type="button" hidden aria-label="Clear">${ICONS.close}</button>
      </div>
      <div class="hero-actions">
        <a class="btn-primary" href="${esc(aiHubPath(lang))}">${ICONS.agentHub}<span>${esc(L.navAiHub)}</span></a>
        <a class="btn-secondary" href="${esc(explorePath(lang))}">${ICONS.compass}<span>${esc(L.exploreAll)} (${ctx.items.length})</span></a>
        <a class="btn-secondary" href="${esc(stacksIndexPath(lang))}">${ICONS.stacks}<span>${esc(L.navStacks)} (${ctx.stacks.length})</span></a>
        <a class="btn-secondary" href="${esc(onlineIndexPath(lang))}">${ICONS.bolt}<span>${esc(L.navOnline)} (20)</span></a>
      </div>
      <div class="meta-row">
        <span id="result-count">${esc(syncLabel)}</span>
        <a class="meta-link" href="${esc(contentPath(lang, "submit"))}">${esc(L.submitH1)} →</a>
      </div>
    </div>
  </section>

  <section id="search-stage" class="search-stage section-block" hidden>
    <div class="sec-head">
      <h2 class="sec-title"><span class="mono-idx">[SEARCH]</span> ${esc(L.searchResultsTitle)} <span id="search-count" class="mono-count"></span></h2>
      <button id="exit-search" class="btn-ghost" type="button">${esc(L.clearSearchBtn)}</button>
    </div>
    <div id="search-grid" class="card-grid"></div>
    <div id="search-pager" class="pager"></div>
    <div id="empty" class="empty-box fx-card" hidden>
      <span class="icon-socket">${ICONS.search}</span>
      <p id="empty-text">${esc(L.emptyMatch)}</p>
      <button id="reset-filters" class="btn-primary" type="button">${esc(L.clearFilters)}</button>
    </div>
  </section>

  <div id="home-showcase">
    <section class="section-block wizard-box fx-card" id="tool-wizard">
      <div class="sec-head">
        <div>
          <h2 class="sec-title"><span class="mono-idx">[02]</span> ${esc(L.wizardTitle)}</h2>
          <p class="sec-sub">${esc(L.wizardSub)}</p>
        </div>
        <div class="wiz-status">
          <span class="mono-count" id="wizard-count">${wizardInitial.length} / ${ctx.items.length}</span>
          <a class="sec-more" id="wizard-explore-link" href="${esc(explorePath(lang))}">${esc(L.exploreAll)} →</a>
        </div>
      </div>
      <div class="wiz-rows">
        <div class="wiz-row">
          <span class="wiz-label">${esc(L.wizardStep1)}</span>
          <div class="pill-group">${wizGoalsHtml}</div>
        </div>
        <div class="wiz-row">
          <span class="wiz-label">${esc(L.wizardStep2)}</span>
          <div class="pill-group">${wizTiersHtml}</div>
        </div>
        <div class="wiz-row">
          <span class="wiz-label">${esc(L.wizardStep3)}</span>
          <div class="pill-group">${wizEcosHtml}</div>
        </div>
      </div>
      <div id="wizard-grid" class="card-grid">${wizardCardsHtml}</div>
    </section>

    <section class="section-block reveal-box">
      <div class="sec-head">
        <h2 class="sec-title"><span class="mono-idx">[03]</span> ${esc(L.aiEcoHeading)}</h2>
        <a class="sec-more" href="${esc(aiHubPath(lang))}">${esc(L.navAiHub)} →</a>
      </div>
      <div class="eco-grid">${ecoGridHtml}</div>
    </section>

    <section class="section-block reveal-box">
      <div class="sec-head">
        <h2 class="sec-title"><span class="mono-idx">[04]</span> ${esc(L.stacksTitle)}</h2>
        <a class="sec-more" href="${esc(stacksIndexPath(lang))}">${esc(L.quickOnlineMore)} →</a>
      </div>
      <div class="stack-grid">${stackCardsHtml}</div>
    </section>

    <section class="section-block reveal-box">
      <div class="sec-head">
        <h2 class="sec-title"><span class="mono-idx">[TOP 5]</span> ${esc(L.rkTitle)}</h2>
        <div class="rk-home-links">
          <a class="chip" href="${esc(rankingsPath(lang))}?tab=usage">${esc(L.rkTabUsage)}</a>
          <a class="chip" href="${esc(rankingsPath(lang))}?tab=votes">${esc(L.rkTabVotes)}</a>
          <a class="sec-more" href="${esc(rankingsPath(lang))}">${esc(L.navRankings)} →</a>
        </div>
      </div>
      <div class="rk-home-grid">${rkPreviewHtml}</div>
    </section>

    <section class="section-block" id="recent-strip" hidden>
      <div class="sec-head">
        <h2 class="sec-title"><span class="mono-idx">[RECENT]</span> ${esc(L.recentHeading)}</h2>
      </div>
      <div class="recent-row" id="recent-list"></div>
    </section>

    <section class="sponsor-block section-block" id="sponsor-home" data-slot="homepage" hidden>
      <div class="sec-head">
        <h2 class="sec-title"><span class="mono-idx">[FEATURED]</span> ${esc(L.weeklyPicks)}</h2>
      </div>
      <div class="grid card-grid" id="sponsor-home-grid"></div>
    </section>

    <section class="section-block reveal-box">
      <div class="sec-head tabs-head">
        <div class="tab-bar" id="home-tabs" role="tablist">
          <button class="tab-btn active" type="button" data-tab="latest">${esc(L.tabLatest)}</button>
          <button class="tab-btn" type="button" data-tab="stars">${esc(L.tabPopular)}</button>
          <button class="tab-btn" type="button" data-tab="online">${esc(L.tabOnline)}</button>
          <button class="tab-btn" type="button" data-tab="community">${esc(L.tabCommunity)}</button>
        </div>
        <a class="sec-more" href="${esc(explorePath(lang))}">${esc(L.exploreAll)} →</a>
      </div>
      <div id="grid" class="card-grid" data-total="${ctx.items.length}">${initialCards}</div>
      <div class="load-more-wrap">
        <button id="home-load-more" class="btn-secondary" type="button">${esc(L.loadMore)}</button>
        <a class="btn-primary" href="${esc(explorePath(lang))}">${esc(L.exploreAll)} (${ctx.items.length}) →</a>
      </div>
    </section>

    <section class="section-block reveal-box">
      <div class="sec-head">
        <h2 class="sec-title"><span class="mono-idx">[06]</span> ${esc(L.quickOnlineTitle)}</h2>
        <a class="sec-more" href="${esc(onlineIndexPath(lang))}">${esc(L.quickOnlineMore)} →</a>
      </div>
      <div class="online-grid">${quickAppsHtml}</div>
    </section>

    <section class="section-block reveal-box">
      <div class="sec-head">
        <h2 class="sec-title"><span class="mono-idx">[07]</span> ${esc(L.catTilesTitle)}</h2>
        <a class="sec-more" href="${esc(categoriesPath(lang))}">${esc(L.categoriesHeading)} →</a>
      </div>
      <div class="cat-strip">${catTilesHtml}</div>
    </section>
  </div>
</div>
${shellEnd(ctx, { lang, extraScripts: [{ src: `/sponsors.js?v=${ctx.ASSET_V}`, defer: true }] })}`;
}
