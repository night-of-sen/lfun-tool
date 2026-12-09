// Style 03 精密极客硬件卡片、AI 生态卡、专题栈卡、在线工具卡渲染器（零 raw emoji，纯 SVG 主题跟随）

import {
  LANG_COLORS,
  esc,
  fmtStars,
  toolPath,
  catPath,
  aiEcoPath,
  stackPath,
  onlinePath,
} from "./config.mjs";
import { ICONS, toolIcon, ecoIcon, onlineIcon } from "./icons.mjs";

export function card(ctx, t, lang, opt = {}) {
  const { rank = 0, stackRole = "" } = opt;
  const ti = ctx.T[lang];
  const needOwner = ctx.titleNeedsOwner ? ctx.titleNeedsOwner(t) : false;
  const owner = t.repo && t.repo.includes("/") ? t.repo.split("/")[0] : "";
  const titleText = needOwner && owner ? `${t.name} (${owner})` : t.name;
  const desc = ctx.descOf(t, lang);
  const tier = ctx.deployTier(t);
  const tierLabel = ctx.tierLabel(t, lang);
  const priceKey = ctx.priceKeyOf(t);
  const priceLabel = ctx.priceLabelOf(t, lang);
  const act = ctx.primaryAction(t, lang);
  const ecos = Array.isArray(t.ecosystems) ? t.ecosystems.slice(0, 2) : [];

  const ecoChips = ecos
    .map(
      (slug) =>
        `<a class="chip chip-eco" href="${esc(aiEcoPath(lang, slug))}">${ecoIcon(slug)}<span>${esc(ctx.ecoShort(lang, slug))}</span></a>`
    )
    .join("");

  const roleHtml = stackRole
    ? `<div class="stack-role-pill">${ICONS.bolt}<span>${esc(stackRole)}</span></div>`
    : "";

  const rankBadge = rank > 0 ? `<span class="rank-pill">#${rank}</span>` : "";
  const sponsoredBadge = ctx.affiliateOf(t) ? `<span class="chip chip-sponsored">${esc(ti.sponsored)}</span>` : "";
  const archBadge = t.archived ? `<span class="chip chip-warn">${esc(ti.archived)}</span>` : "";
  const commBadge = t.approved ? `<span class="chip chip-comm">${esc(ti.communityBadge)}</span>` : "";
  const cautionBadge = t.caution ? `<span class="chip chip-warn">${esc((ti.cautions || {})[t.caution] || t.caution)}</span>` : "";
  const priceChip =
    priceKey && priceKey !== "opensource"
      ? `<span class="chip chip-price">${esc(priceLabel)}</span>`
      : "";

  const starsHtml =
    t.stars > 0
      ? `<span class="stat-stars">${ICONS.starFill}<span>${fmtStars(t.stars)}</span></span>`
      : "";

  const langColor = LANG_COLORS[t.language] || "#64748b";
  const langHtml = t.language
    ? `<span class="stat-lang"><i style="background:${esc(langColor)}"></i><span>${esc(t.language)}</span></span>`
    : "";

  const actHref = act.url || toolPath(lang, t.id);
  const actExternal = !!act.url;
  const actBtn = actExternal
    ? `<a class="btn-card-go" href="${esc(actHref)}" target="_blank" rel="${esc(ctx.outRel(t))}" data-try="${esc(t.id)}"><span>${esc(act.label)}</span>${ICONS.arrowUpRight}</a>`
    : `<a class="btn-card-go" href="${esc(toolPath(lang, t.id))}"><span>${esc(ti.aboutThisTool)}</span>${ICONS.chevronRight}</a>`;

  return `<article class="tool-card fx-card spotlight-card" data-id="${esc(t.id)}">` +
    `<div class="card-visual-wrap card-visual-tool" data-visual-kind="tool" data-visual-id="${esc(t.id)}" data-visual-name="${esc(titleText)}" data-visual-repo="${esc(t.repo || "")}" data-visual-cat="${esc(t.category)}"></div>` +
    `<div class="card-head">` +
    `<a class="icon-socket" href="${esc(toolPath(lang, t.id))}" aria-label="${esc(titleText)}">${toolIcon(t)}</a>` +
    `<div class="card-titles"><div class="card-title-row">${rankBadge}<h3 class="card-title"><a class="scramble-target" href="${esc(toolPath(lang, t.id))}"><span>${esc(titleText)}</span></a></h3>${commBadge}${sponsoredBadge}${archBadge}${cautionBadge}</div><div class="card-repo">${esc(t.repo || t.homepage || t.work_url || "")}</div></div>` +
    `<div class="card-quick"><button type="button" class="icon-btn" data-compare-toggle="${esc(t.id)}" title="${esc(ti.compareAdd)}" aria-label="${esc(ti.compareAdd)}">${ICONS.scale}</button><button type="button" class="icon-btn" data-fav="${esc(t.id)}" title="${esc(ti.favTitle)}" aria-label="${esc(ti.favTitle)}">${ICONS.star}</button></div>` +
    `</div>${roleHtml}<p class="card-desc">${esc(desc)}</p>` +
    `<div class="card-meta"><a class="chip chip-cat" href="${esc(catPath(lang, t.category))}">${esc(ctx.catLabel(lang, t.category))}</a>${ecoChips}<span class="chip chip-tier tier-${esc(tier)}">${esc(tierLabel)}</span>${priceChip}</div>` +
    `<div class="card-foot"><div class="card-stats"><button type="button" class="vote-btn" data-vote="${esc(t.id)}" aria-label="${esc(ti.voteLabel)}">${ICONS.heart}<span class="vote-n">0</span></button>${starsHtml}${langHtml}</div><div class="card-actions">${actBtn}</div></div>` +
    `</article>`;
}

export function ecoTile(ctx, slug, lang, opt = {}) {
  const { active = false, count = (ctx.byEco[slug] || []).length } = opt;
  return `<a class="eco-tile fx-card spotlight-card${active ? " active" : ""}" href="${esc(aiEcoPath(lang, slug))}"><div class="card-visual-wrap card-visual-eco" data-visual-kind="eco" data-visual-id="${esc(slug)}"></div><div class="eco-tile-top"><span class="icon-socket">${ecoIcon(slug)}</span><span class="mono-count">${count}</span></div><h3 class="eco-tile-name scramble-target"><span>${esc(ctx.ecoLabel(lang, slug))}</span></h3><p class="eco-tile-desc">${esc(ctx.ecoDesc(lang, slug))}</p></a>`;
}

export function stackCard(ctx, st, lang) {
  const isZh = lang === "zh";
  const title = isZh ? st.titleZh : st.titleEn;
  const desc = isZh ? st.descZh : st.descEn;
  const badge = isZh ? st.badgeZh : st.badgeEn;
  const nodesHtml = (st.tools || [])
    .slice(0, 5)
    .map((node, i) => {
      const tool = ctx.itemsById.get(node.id);
      const label = tool ? tool.name : node.id;
      return `${i > 0 ? `<span class="node-arrow">→</span>` : ""}<span class="node-pill">${esc(label)}</span>`;
    })
    .join("");

  const stackToolsList = (st.tools || []).slice(0, 4).map((node) => { const tool = ctx.itemsById.get(node.id); return tool ? tool.name : node.id; }).join("|");
  return `<a class="stack-card fx-card spotlight-card" href="${esc(stackPath(lang, st.slug))}"><div class="card-visual-wrap card-visual-stack" data-visual-kind="stack" data-visual-id="${esc(st.slug)}" data-visual-tools="${esc(stackToolsList)}"></div><div class="stack-card-head"><span class="chip chip-eco">${ICONS.stacks}<span>${esc(badge)}</span></span><span class="mono-count">${(st.tools || []).length} ${esc(isZh ? "个工具" : "tools")}</span></div><h3 class="stack-card-title scramble-target"><span>${esc(title)}</span></h3><p class="stack-card-desc">${esc(desc)}</p><div class="stack-nodes">${nodesHtml}</div></a>`;
}

export function onlineTile(ctx, app, lang) {
  const isZh = lang === "zh";
  const name = isZh ? app.zhName : app.enName;
  const desc = isZh ? app.zhDesc : app.enDesc;
  return `<a class="online-tile fx-card spotlight-card" href="${esc(onlinePath(lang, app.id))}"><div class="card-visual-wrap card-visual-online" data-visual-kind="online" data-visual-id="${esc(app.id)}"></div><div class="online-tile-row"><span class="icon-socket">${onlineIcon(app.id)}</span><div class="online-tile-body"><h3 class="online-tile-name scramble-target"><span>${esc(name)}</span></h3><p class="online-tile-desc">${esc(desc)}</p></div><span class="online-tile-go">${ICONS.arrowUpRight}</span></div></a>`;
}

export function visualHtml(t, lang) {
  if (t.screenshot_url) {
    const label = lang === "zh" ? `${t.name} 界面截图` : `${t.name} screenshot`;
    return `<figure class="detail-visual fx-card"><img src="${esc(t.screenshot_url)}" alt="${esc(label)}" loading="lazy"></figure>`;
  }
  return "";
}



export function networkPromoBanner(lang) {
  const isZh = lang === "zh";
  const kicker = isZh ? "[ECOSYSTEM · 旗下站点轮播]" : "[ECOSYSTEM · SISTER SITES]";
  const slides = [
    {
      cls: "promo-gfh",
      chipCls: "promo-chip-gfh",
      url: "https://globalfacthub.com",
      domain: "globalfacthub.com",
      img: "/img/banner-globalfacthub.jpg",
      alt: "Global Fact Hub — GEO, SEO & AIO Audit Platform",
      tab: "Global Fact Hub",
      badge: isZh ? "官方主站 · GEO / SEO / AIO" : "FLAGSHIP · GEO / SEO / AIO",
      title: isZh ? "Global Fact Hub — 一站式 AI 搜索与 SEO 审计" : "Global Fact Hub — GEO, SEO & AIO in One Audit",
      desc: isZh
        ? "实时采样 ChatGPT、Gemini、Perplexity、Google AI Overview 等 8 大 AI 引擎对品牌的引用表现，几分钟自动生成 llms.txt 与 Schema 修复补丁并复测提升。"
        : "Sample how ChatGPT, Gemini, Perplexity, Google AI Overview & 4 more AI engines cite your brand, auto-ship llms.txt & Schema fixes, and re-measure lift.",
      tags: ["GEO Audit", "8 AI Engines", "Auto Fix PR"],
      cta: isZh ? "访问 globalfacthub.com" : "Visit globalfacthub.com",
    },
    {
      cls: "promo-sp",
      chipCls: "promo-chip-sp",
      url: "https://synthplay.games",
      domain: "synthplay.games",
      img: "/img/banner-synthplay.jpg",
      alt: "SYNTHPLAY — Free HTML5 & Indie Web Game Platform",
      tab: "SYNTHPLAY",
      badge: isZh ? "旗下游戏站 · HTML5 / WebGL" : "GAMES · HTML5 & INDIE WEB GAMES",
      title: isZh ? "SYNTHPLAY — 免费独立网页游戏即玩与发布平台" : "SYNTHPLAY — Play & Publish Free HTML5 Web Games",
      desc: isZh
        ? "零下载即点即玩 60+ 款精品 HTML5 / WebGL 独立游戏；独立与 AI 游戏创作者可 100% 免费上传单文件或 ZIP 构建，自带全球榜单与免费嵌入，0% 抽成。"
        : "Play 60+ free HTML5, WebGL & indie browser games instantly with zero downloads. Creators upload single-file or ZIP builds 100% free with 0% cut.",
      tags: ["60+ Free Games", "Zero Download", "0% Cut"],
      cta: isZh ? "畅玩 synthplay.games" : "Play on synthplay.games",
    },
  ];

  const slidesHtml = slides
    .map(
      (s, i) => `<div class="promo-slide ${s.cls}${i === 0 ? " is-active" : ""}" data-promo-slide="${i}"${i > 0 ? " aria-hidden=\"true\"" : ""}>
        <a class="promo-shot-link" href="${esc(s.url)}" target="_blank" rel="noopener">
          <div class="promo-shot-frame">
            <div class="promo-shot-bar"><i></i><i></i><i></i><span>${esc(s.domain)}</span></div>
            <img class="promo-shot-img" src="${esc(s.img)}" alt="${esc(s.alt)}" width="1280" height="720" loading="lazy" decoding="async">
          </div>
        </a>
        <div class="promo-slide-body">
          <div class="promo-banner-top">
            <span class="chip ${s.chipCls}">${esc(s.badge)}</span>
            <span class="promo-domain">${esc(s.domain)}</span>
          </div>
          <h3 class="promo-title"><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a></h3>
          <p class="promo-desc">${esc(s.desc)}</p>
          <div class="card-meta">${s.tags.map((tg) => `<span class="chip chip-eco">${esc(tg)}</span>`).join("")}</div>
          <a class="promo-cta btn-shimmer" href="${esc(s.url)}" target="_blank" rel="noopener"><span>${esc(s.cta)}</span>${ICONS.arrowUpRight}</a>
        </div>
      </div>`
    )
    .join("");

  const tabsHtml = slides
    .map(
      (s, i) => `<button type="button" class="promo-tab${i === 0 ? " active" : ""}" data-promo-to="${i}" aria-pressed="${i === 0 ? "true" : "false"}"><span class="promo-tab-dot"></span><span>${esc(s.tab)}</span></button>`
    )
    .join("");

  return `<section class="section-block promo-network-sec reveal-box" aria-label="${esc(isZh ? "旗下站点轮播推荐" : "Sister sites carousel")}">
    <div class="sec-head">
      <h2 class="sec-title"><span class="mono-idx">${esc(kicker)}</span> ${esc(isZh ? "探索同系列精选产品" : "Explore Our Sister Products")}</h2>
      <div class="promo-controls">
        <div class="promo-tabs" role="tablist">${tabsHtml}</div>
        <div class="promo-arrows">
          <button type="button" class="icon-btn promo-arrow" data-promo-dir="-1" aria-label="${esc(isZh ? "上一张" : "Previous")}">&lsaquo;</button>
          <button type="button" class="icon-btn promo-arrow" data-promo-dir="1" aria-label="${esc(isZh ? "下一张" : "Next")}">&rsaquo;</button>
        </div>
      </div>
    </div>
    <div class="promo-carousel spotlight-card" data-promo-carousel>
      <div class="promo-track">${slidesHtml}</div>
    </div>
  </section>`;
}

export function featuredSisterCard(lang, key) {
  const isZh = lang === "zh";
  const items = {
    "marketing-growth": {
      id: "globalfacthub",
      url: "https://globalfacthub.com",
      domain: "globalfacthub.com",
      img: "/img/banner-globalfacthub.jpg",
      name: "Global Fact Hub",
      badge: isZh ? "加精置顶 · 官方主站" : "FEATURED · PINNED",
      desc: isZh
        ? "一站式 GEO、SEO 与 AIO 审计平台：检测 ChatGPT、Gemini、Perplexity、Google AI Overview 等 8 大 AI 引擎如何引用你的品牌，自动生成修复补丁并复测提升可见度。"
        : "GEO, SEO and AIO in one audit: see how ChatGPT, Gemini, Perplexity, Google AI Overview & 4 more AI engines cite your brand, auto-generate fix patches in minutes, and re-measure.",
      tags: ["GEO Audit", "SEO", "AIO", "AI Visibility"],
      cta: isZh ? "立即免费审计" : "Run Audit",
    },
    "fun-games": {
      id: "synthplay",
      url: "https://synthplay.games",
      domain: "synthplay.games",
      img: "/img/banner-synthplay.jpg",
      name: "SYNTHPLAY",
      badge: isZh ? "加精置顶 · 合作游戏站" : "FEATURED · PINNED",
      desc: isZh
        ? "免费 HTML5、WebGL 与独立网页游戏即玩与发布平台：零下载打开即玩，独立与 AI 创作者可 100% 免费将单文件 HTML5 或 ZIP 游戏发布到隔离沙盒。"
        : "Play free HTML5, WebGL & indie browser games instantly with zero downloads. Independent & AI creators publish single-file HTML5 or ZIP games 100% free on isolated sandboxes.",
      tags: ["HTML5 Games", "WebGL", "Zero Download", "Indie Creators"],
      cta: isZh ? "立即开玩 / 发布" : "Play & Publish",
    },
  };
  const item = items[key];
  if (!item) return "";
  const tagsHtml = item.tags.map((tg) => `<span class="chip chip-eco">${esc(tg)}</span>`).join("");
  return `<section class="section-block pinned-featured-wrap">
    <article class="pinned-featured-card spotlight-card">
      <a class="pinned-shot-link" href="${esc(item.url)}" target="_blank" rel="noopener">
        <div class="promo-shot-frame pinned-shot-frame">
          <div class="promo-shot-bar"><i></i><i></i><i></i><span>${esc(item.domain)}</span></div>
          <img class="promo-shot-img" src="${esc(item.img)}" alt="${esc(item.name)}" width="1280" height="720" loading="lazy" decoding="async">
        </div>
      </a>
      <div class="pinned-body">
        <div class="pinned-head">
          <span class="chip pinned-badge">${ICONS.starFill}<span>${esc(item.badge)}</span></span>
          <span class="promo-domain">${esc(item.domain)}</span>
        </div>
        <h2 class="pinned-title"><a href="${esc(item.url)}" target="_blank" rel="noopener">${esc(item.name)}</a></h2>
        <p class="pinned-desc">${esc(item.desc)}</p>
        <div class="pinned-foot">
          <div class="card-meta">${tagsHtml}</div>
          <a class="btn-primary btn-shimmer" href="${esc(item.url)}" target="_blank" rel="noopener"><span>${esc(item.cta)}</span>${ICONS.arrowUpRight}</a>
        </div>
      </div>
    </article>
  </section>`;
}
