// 排行榜 /rankings/：星级（SSR）+ 使用量 + 点赞（来自 /api/rankings.php 的真实统计）

import { ADS_RISK_IDS, esc, abs, homePath, rankingsPath, toolPath, fmtStars } from "./config.mjs";
import { head, shellStart, shellEnd, breadcrumbJsonLd } from "./layout.mjs";
import { ICONS } from "./icons.mjs";
import { networkPromoBanner } from "./cards.mjs";

export function rankingsPage(ctx, lang) {
  const t = ctx.T[lang];
  const rel = rankingsPath(lang);
  const crumbs = [
    { name: t.navHome, url: homePath(lang) },
    { name: t.navRankings, url: rel },
  ];
  const top = ctx.items
    .filter((x) => !x.archived && !ADS_RISK_IDS.has(x.id) && x.stars > 0)
    .slice()
    .sort((a, b) => b.stars - a.stars)
    .slice(0, 50);

  const maxStars = top.length ? Math.max(1, top[0].stars) : 1;
  const rows = top
    .map(
      (x, i) => {
        const pct = Math.max(8, Math.round((x.stars / maxStars) * 100));
        return `<li class="rk-row spotlight-card${i < 3 ? " rk-top" : ""}"><span class="rk-pos">${i + 1}</span><a class="rk-name" href="${esc(toolPath(lang, x.id))}">${esc(x.name)}<small>${esc(x.repo || "")}</small><span class="lb-bar-track"><span class="lb-bar-pulse" style="width:${pct}%"></span></span></a><span class="rk-val">${ICONS.starFill}<b>${esc(fmtStars(x.stars))}</b></span><button type="button" class="vote-btn" data-vote="${esc(x.id)}">${ICONS.heart}<span class="vote-n">0</span></button></li>`;
      }
    )
    .join("");

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: t.rkTitle,
      url: abs(rel),
      itemListElement: top.slice(0, 20).map((x, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: abs(toolPath(lang, x.id)),
        name: x.name,
      })),
    },
    breadcrumbJsonLd(crumbs),
  ];

  const labels = JSON.stringify({
    empty: t.rkEmpty,
    loading: t.rkLoading,
    usage: t.rkUsageUnit,
    votes: t.rkVotesUnit,
    usageNote: t.rkUsageNote,
  });

  return `${head(ctx, { lang, title: `${t.rkTitle} · ${t.siteName}`, desc: t.rkDesc, rel, jsonLd })}
${shellStart(ctx, { lang, rel, activeNav: "rankings", crumbs })}
  <section class="hero-stage hero-compact fx-card">
    <canvas class="matrix-canvas" id="hero-matrix" aria-hidden="true"></canvas>
    <div class="hero-content">
      <div class="hero-kicker"><span class="pulse-dot"></span><span>[LEADERBOARDS]</span></div>
      <h1 class="hero-h1">${esc(t.rkTitle)}</h1>
      <p class="hero-lead">${esc(t.rkDesc)}</p>
    </div>
  </section>
  <section class="section-block" data-rankings data-labels="${esc(labels)}" data-lang="${lang}">
    <div class="tab-bar rk-tabs" role="tablist">
      <button type="button" class="tab-btn active" data-rk-tab="stars">${ICONS.starFill}<span>${esc(t.rkTabStars)}</span></button>
      <button type="button" class="tab-btn" data-rk-tab="usage">${ICONS.bolt}<span>${esc(t.rkTabUsage)}</span></button>
      <button type="button" class="tab-btn" data-rk-tab="votes">${ICONS.heart}<span>${esc(t.rkTabVotes)}</span></button>
    </div>
    <div class="rk-range" data-rk-range hidden>
      <button type="button" class="chip" data-range="7d">${esc(t.rk7d)}</button>
      <button type="button" class="chip active" data-range="30d">${esc(t.rk30d)}</button>
      <button type="button" class="chip" data-range="all">${esc(t.rkAll)}</button>
      <span class="rk-note" data-rk-note></span>
    </div>
    <ol class="rk-list" data-rk-panel="stars">${rows}</ol>
    <ol class="rk-list" data-rk-panel="usage" hidden></ol>
    <ol class="rk-list" data-rk-panel="votes" hidden></ol>
  </section>
  ${networkPromoBanner(lang)}
${shellEnd(ctx, { lang })}`;
}
