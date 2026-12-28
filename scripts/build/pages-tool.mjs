// 工具详情页：L2(Top380 旗舰可索引) / L3(noindex,follow 长尾) + 6 大结构化模块 + 4 维关联推荐 + Style 03 统一样式

import {
  PLATFORM_LABELS,
  TIER_DESC,
  ONLINE_APP_META,
  ADS_RISK_IDS,
  esc,
  fmtStars,
  sceneKey,
  abs,
  authorSlug,
  homePath,
  toolPath,
  catPath,
  aiEcoPath,
  authorPath,
  comparePath,
} from "./config.mjs";
import { head, shellStart, shellEnd, shareButtons, breadcrumbJsonLd } from "./layout.mjs";
import { card, stackCard, onlineTile, visualHtml } from "./cards.mjs";
import { ICONS, toolIcon, ecoIcon } from "./icons.mjs";

function buildToolFaqs(ctx, t, lang, tier) {
  const isZh = lang === "zh";
  const priceLabel = ctx.priceLabelOf(t, lang);
  const tierLabel = ctx.tierLabel(t, lang);
  const lic = t.license && t.license !== "-" ? t.license : isZh ? "未单独声明 SPDX 协议" : "License not explicitly detected";
  const plats = (t.platforms || []).map((p) => PLATFORM_LABELS[p] || p);
  const ecos = (t.ecosystems || []).map((slug) => ctx.ecoLabel(lang, slug));
  const catName = ctx.catLabel(lang, t.category);

  return isZh
    ? [
        [
          `${t.name} 的定价与开源许可证情况如何？`,
          `${t.name} 当前标注为「${priceLabel || "开源"}」，项目声明协议为 ${lic}${t.price_detail ? `（补充说明：${t.price_detail}）` : ""}。商用前建议核对原仓库 LICENSE 文件。`,
        ],
        [
          `${t.name} 的部署门槛与运行环境要求是什么？`,
          `${t.name} 属于「${tierLabel}」模式：${TIER_DESC.zh[tier]}${plats.length ? ` 标注支持平台：${plats.join(" / ")}。` : ""}`,
        ],
        [
          `${t.name} 属于哪个技术生态或适用领域？`,
          `本项目归类在「${catName}」${ecos.length ? `，并适配以下 AI Agent / 模型生态：${ecos.join("、")}` : ""}，适合在对应技术栈中集成或对比选型。`,
        ],
      ]
    : [
        [
          `What are the pricing and license terms for ${t.name}?`,
          `${t.name} is classified as "${priceLabel || "Open Source"}" (${lic})${t.price_detail ? ` — Pricing note: ${t.price_detail}` : ""}. Always verify the upstream LICENSE file before commercial redistribution.`,
        ],
        [
          `How easy is it to set up or deploy ${t.name}?`,
          `Setup tier is "${tierLabel}": ${TIER_DESC.en[tier]}${plats.length ? ` Supported platforms: ${plats.join(", ")}.` : ""}`,
        ],
        [
          `Which domain and AI agent ecosystems does ${t.name} fit into?`,
          `It is indexed under ${catName}${ecos.length ? ` and tagged compatible with: ${ecos.join(", ")}` : ""}. Check the ecosystem matrix and comparison links on this page for alternatives.`,
        ],
      ];
}

export function toolPage(ctx, t, lang) {
  const L = ctx.T[lang];
  const isZh = lang === "zh";
  const isFlagship = ctx.flagshipIds.has(t.id);
  const rel = toolPath(lang, t.id);
  const owner = t.repo && t.repo.includes("/") ? t.repo.split("/")[0] : "";
  const a = ctx.primaryAction(t, lang);
  const tier = ctx.deployTier(t);
  const ecos = Array.isArray(t.ecosystems) ? t.ecosystems : [];

  const titleName = ctx.titleNeedsOwner(t) && t.repo ? `${t.name} (${owner})` : t.name;
  const pageTitle = `${titleName} · ${ctx.catLabel(lang, t.category)} · ${L.siteName}`;
  const lead = ctx.leadOf(t, lang);
  const rawDesc = ctx.descOf(t, lang);
  const bodyLead = lead && lead !== rawDesc ? lead : "";
  const descBase = `${titleName}${isZh ? " - " : ": "}${lead || rawDesc}`;
  const metaDesc = t.repo
    ? `${descBase} ★ ${fmtStars(t.stars)} · ${t.language || ""} · ${t.license || ""}`.slice(0, 300)
    : descBase.slice(0, 300);

  const crumbs = [
    { name: L.navHome, url: homePath(lang) },
    { name: ctx.catLabel(lang, t.category), url: catPath(lang, t.category) },
    { name: t.name, url: rel },
  ];

  const faqs = buildToolFaqs(ctx, t, lang, tier);

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: t.name,
      description: rawDesc,
      url: abs(rel),
      inLanguage: L.htmlLang,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: (t.platforms || []).map((p) => PLATFORM_LABELS[p] || p).join(" / ") || "Web",
      author: { "@type": "Organization", name: ctx.authorOf(t) || owner || L.siteName },
      keywords: (t.tags || []).map((x) => ctx.tagLabel(lang, x)).join(", "),
      ...(t.repo ? { codeRepository: `https://github.com/${t.repo}` } : {}),
      ...(ctx.priceKeyOf(t) === "free" || ctx.priceKeyOf(t) === "opensource"
        ? { offers: { "@type": "Offer", price: "0", priceCurrency: "USD" } }
        : t.price_detail
          ? { offers: { "@type": "Offer", priceCurrency: "USD", description: t.price_detail } }
          : {}),
    },
    breadcrumbJsonLd(crumbs),
    isFlagship
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map(([q, ans]) => ({
            "@type": "Question",
            name: q,
            acceptedAnswer: { "@type": "Answer", text: ans },
          })),
        }
      : null,
  ].filter(Boolean);

  // Badges & Header Chips
  let badges = "";
  if (t.approved) badges += `<span class="chip chip-comm">${esc(L.communityBadge)}</span>`;
  if (ctx.affiliateOf(t)) badges += `<span class="chip chip-sponsored">${esc(L.sponsored)}</span>`;
  if (t.archived) badges += `<span class="chip chip-warn">${esc(L.archived)}</span>`;
  if (t.caution) badges += `<span class="chip chip-warn">${esc((L.cautions || {})[t.caution] || t.caution)}</span>`;

  const plats = (t.platforms || [])
    .filter((p) => PLATFORM_LABELS[p])
    .map((p) => `<span class="chip chip-plat">${esc(PLATFORM_LABELS[p])}</span>`)
    .join("");
  const priceLbl = ctx.priceLabelOf(t, lang);
  const tags = (t.tags || []).map((x) => `<span class="chip">${esc(ctx.tagLabel(lang, x))}</span>`).join("");

  // Module 2: Ecosystem Compatibility Matrix
  const ecoMatrixHtml =
    ecos.length || t.pluginRole
      ? `<section class="detail-sec compat-box">
      <h2><span class="mono-idx">[02]</span> ${esc(L.compatHeading)}</h2>
      <div class="compat-grid">
        <div class="compat-row">
          <span class="compat-k">${esc(L.aiEcoHeading)}</span>
          <div class="compat-vals">${
            ecos.length
              ? ecos
                  .map(
                    (slug) =>
                      `<a class="chip chip-eco" href="${esc(aiEcoPath(lang, slug))}">${ecoIcon(slug)}<span>${esc(ctx.ecoLabel(lang, slug))}</span></a>`
                  )
                  .join("")
              : `<span class="chip">—</span>`
          }</div>
        </div>
        ${
          t.pluginRole
            ? `<div class="compat-row"><span class="compat-k">${esc(isZh ? "插件角色" : "Plugin Role")}</span><div class="compat-vals"><span class="chip chip-tier">${esc(t.pluginRole.toUpperCase())}</span></div></div>`
            : ""
        }
        ${
          plats
            ? `<div class="compat-row"><span class="compat-k">${esc(isZh ? "支持平台" : "Platforms")}</span><div class="compat-vals">${plats}</div></div>`
            : ""
        }
      </div>
    </section>`
      : "";

  // Module 3: Quick Start / Deploy Command
  const quickCmd = t.dockerCmd || (t.repo ? `git clone https://github.com/${t.repo}.git` : "");
  const quickCmdNote = t.dockerCmd
    ? isZh
      ? "摘自项目 README。需要已安装 Docker 的运行环境，生产使用请补充必要的环境变量。"
      : "Extracted from project README. Requires Docker runtime; review required environment variables before production use."
    : isZh
      ? "官方 GitHub 仓库克隆命令，安装与配置步骤请查阅原仓库文档。"
      : "Clone the official repository directly; follow upstream docs for dependencies and configuration.";
  const quickStartHtml = quickCmd
    ? `<section class="detail-sec deploy-block">
      <div class="deploy-head">
        <h2><span class="mono-idx">[03]</span> ${esc(L.quickStartHeading)}</h2>
        <button class="ctrl-btn copy-btn" type="button" data-copy="${esc(quickCmd)}">${ICONS.copy}<span>${esc(isZh ? "复制" : "Copy")}</span></button>
      </div>
      <pre><code>${esc(quickCmd)}</code></pre>
      <p class="deploy-note">${esc(quickCmdNote)}</p>
    </section>`
    : "";

  // Module 4: Strictly bilingual README summary (no EN fallback on ZH)
  const readmeText = ctx.readmeOf(t, lang);
  const readmeHtml = readmeText
    ? `<section class="detail-sec readme">
      <h2><span class="mono-idx">[04]</span> ${esc(L.readmeHeading)}</h2>
      <p>${esc(readmeText)}</p>
    </section>`
    : "";

  // Module 5: 3 Factual FAQs
  const faqHtml = `<section class="detail-sec">
    <h2><span class="mono-idx">[05]</span> ${esc(L.faqHeading)}</h2>
    <div class="faq-list">${faqs
      .map(
        ([q, ans], i) => `<article class="acc-item" data-open="${i === 0 ? "true" : "false"}">
      <button type="button" class="faq-btn" aria-expanded="${i === 0 ? "true" : "false"}"><span>${esc(q)}</span><span class="faq-chev">${ICONS.chevronRight}</span></button>
      <div class="faq-body"><p>${esc(ans)}</p></div>
    </article>`
      )
      .join("")}</div>
  </section>`;

  // Specs table in aside
  const specRows = [];
  if (t.repo) specRows.push([L.specStars, `★ ${fmtStars(t.stars)}`]);
  const catRank = ctx.catRankMap.get(t.id) || 0;
  if (catRank && t.repo) specRows.push([L.specRank, isZh ? `第 ${catRank} 名` : `#${catRank}`]);
  if (t.language) specRows.push([L.specLang, t.language]);
  if (t.license && t.license !== "-") specRows.push([L.specLicense, t.license]);
  else if (t.repo) specRows.push([L.specLicense, L.noLicense]);
  if (priceLbl || t.price_detail) {
    specRows.push([L.detailPricing, [priceLbl, t.price_detail].filter(Boolean).join(" · ")]);
  }
  specRows.push([L.specCategory, `<a href="${esc(catPath(lang, t.category))}">${esc(ctx.catLabel(lang, t.category))}</a>`, true]);
  if (t.pushedAt) specRows.push([L.specUpdated, t.pushedAt]);
  if (t.addedAt) specRows.push([L.detailAdded, t.addedAt]);
  const specsHtml = specRows
    .map((r) => `<div class="spec-row"><dt>${esc(r[0])}</dt><dd>${r[2] ? r[1] : esc(r[1])}</dd></div>`)
    .join("");

  const author = ctx.authorOf(t);
  const aSlug = author ? authorSlug(author) : "";
  const authorWorks = author ? ctx.items.filter((x) => x.id !== t.id && ctx.authorOf(x) === author).slice(0, 5) : [];
  const authorLink = t.author_url
    ? `<a href="${esc(t.author_url)}" target="_blank" rel="noopener">${esc(author)}</a>`
    : ctx.multiAuthorSlugs.has(aSlug)
      ? `<a href="${esc(authorPath(lang, aSlug))}">${esc(author)}</a>`
      : esc(author);

  // Module 6: 4-Dimensional Associations
  // 1) Belonging Playbook Stacks
  const toolStacks = ctx.stacksByTool.get(t.id) || [];
  // 2) Ecosystem Siblings / Category Peers
  const sharedTags = (x) => (x.tags || []).filter((v) => (t.tags || []).includes(v)).length;
  const sharedEcos = (x) => (x.ecosystems || []).filter((e) => ecos.includes(e)).length;
  const pool = ctx.items.filter((x) => x.id !== t.id);
  const sameCatOrEco = pool
    .filter((x) => x.category === t.category || sharedEcos(x) > 0)
    .sort((x, y) => sharedEcos(y) - sharedEcos(x) || sharedTags(y) - sharedTags(x) || (y.stars || 0) - (x.stars || 0))
    .slice(0, 4);
  // 3) Cross-category Combo Tools
  const siblingIds = new Set(sameCatOrEco.map((x) => x.id));
  const comboScene = t.scene && t.scene !== "general" ? t.scene : null;
  let combo = comboScene
    ? pool
        .filter((x) => x.category !== t.category && sceneKey(x) === comboScene && !siblingIds.has(x.id))
        .sort((x, y) => (y.stars || 0) - (x.stars || 0))
        .slice(0, 4)
    : [];
  if (combo.length < 3) {
    const comboIds = new Set(combo.map((x) => x.id));
    combo = combo.concat(
      pool
        .filter((x) => x.category !== t.category && sharedTags(x) > 0 && !siblingIds.has(x.id) && !comboIds.has(x.id))
        .sort((x, y) => sharedTags(y) - sharedTags(x) || (y.stars || 0) - (x.stars || 0))
        .slice(0, 4 - combo.length)
    );
  }
  // 4) Related Browser Online Tools & Curated Comparisons
  const relatedCompares = ctx.comparePairList.filter((p) => p.a.id === t.id || p.b.id === t.id);
  const relApps = ctx.APPS.filter((ap) => (ONLINE_APP_META[ap.id] || {}).relCat === t.category).slice(0, 3);
  const onlineAssoc = relApps.length
    ? relApps
    : ctx.APPS.filter((ap) => (ONLINE_APP_META[ap.id] || {}).featured).slice(0, 3);

  const isAdsRisk = ADS_RISK_IDS.has(t.id);
  return `${head(ctx, { lang, title: pageTitle, desc: metaDesc, rel, ogType: "article", jsonLd, noindex: !isFlagship || isAdsRisk, noAds: isAdsRisk })}
${shellStart(ctx, { lang, rel, activeNav: "explore", activeCat: t.category, activeEco: ecos[0] || "", crumbs, readProgress: true })}
<div class="detail-wrap">
  <div class="detail-layout">
    <article class="detail-main fx-card" data-id="${esc(t.id)}" data-name="${esc(t.name)}" data-repo="${esc(t.repo || "")}" data-cat="${esc(t.category)}" data-stars="${esc(String(t.stars || 0))}" data-desc="${esc(ctx.descOf(t, lang))}">
      <header class="detail-head">
        <span class="icon-socket icon-socket-lg">${toolIcon(t)}</span>
        <div class="detail-head-info">
          <div class="detail-title-row">
            <h1 class="detail-name">${esc(t.name)}</h1>
            ${badges}
          </div>
          ${t.repo ? `<div class="card-repo">${esc(t.repo)}</div>` : ""}
          <div class="card-meta">${plats}${priceLbl ? `<span class="chip chip-price">${esc(priceLbl)}</span>` : ""}</div>
        </div>
        <div class="detail-head-btns">
          <button type="button" class="ctrl-btn" data-compare-toggle="${esc(t.id)}" aria-label="${esc(L.compareAdd)}">${ICONS.scale}<span>${esc(L.compareAdd)}</span></button>
          <button type="button" class="ctrl-btn" data-share-open>${ICONS.arrowUpRight}<span>${esc(L.shareBtn)}</span></button>
          <button type="button" class="icon-btn fav-lg" data-fav="${esc(t.id)}" title="${esc(L.favTitle)}" aria-label="${esc(L.favTitle)}">${ICONS.star}</button>
        </div>
      </header>

      <section class="detail-sec">
        <h2 class="sr-only">${esc(L.positionHeading)}</h2>
        <div class="tier-banner tier-${esc(tier)}">
          <strong>${esc(ctx.tierLabel(t, lang))}</strong>
          <span>${esc(TIER_DESC[lang][tier])}</span>
        </div>
        ${bodyLead ? `<p class="detail-lead">${esc(bodyLead)}</p>` : ""}
        <p class="detail-desc">${esc(rawDesc)}</p>
        ${t.approved ? `<p class="detail-notice">${esc(L.submitNotice)}</p>` : ""}
        ${tags ? `<div class="tags-row">${tags}</div>` : ""}
        ${visualHtml(t, lang)}
        ${t.video_url ? `<p><a class="btn-secondary" href="${esc(t.video_url)}" target="_blank" rel="noopener">${ICONS.arrowUpRight}<span>${esc(L.detailVideo)}</span></a></p>` : ""}
        ${
          t.highlights
            ? `<div class="highlights-box"><h3>${esc(L.detailHighlights)}</h3><ul>${String(t.highlights)
                .split(/\n/)
                .map((x) => x.trim())
                .filter(Boolean)
                .slice(0, 5)
                .map((x) => `<li>${esc(x)}</li>`)
                .join("")}</ul></div>`
            : ""
        }
      </section>

      ${ecoMatrixHtml}
      ${quickStartHtml}
      ${readmeHtml}
      ${faqHtml}
    </article>

    <aside class="detail-aside">
      <div class="aside-card fx-card">
        <div class="aside-actions">
          ${a.url ? `<a class="btn-primary btn-block" href="${esc(a.url)}" target="_blank" rel="${esc(ctx.outRel(t))}" data-try="${esc(t.id)}"><span>${esc(a.label)}</span>${ICONS.arrowUpRight}</a>` : ""}
          ${t.repo ? `<a class="btn-secondary btn-block" href="https://github.com/${esc(t.repo)}" target="_blank" rel="noopener"><span>${esc(L.btnRepo)}</span>${ICONS.arrowUpRight}</a>` : ""}
          <button type="button" class="vote-btn vote-btn-lg" data-vote="${esc(t.id)}">${ICONS.heart}<span>${esc(L.voteLabel)}</span><span class="vote-n" data-vote-n="${esc(t.id)}">0</span></button>
        </div>
        <dl class="specs-list">${specsHtml}</dl>
        ${
          author
            ? `<div class="aside-author">
            <h3>${esc(L.detailAuthor)}</h3>
            <p>${authorLink}</p>
            ${authorWorks.length ? `<ul class="aside-works">${authorWorks.map((x) => `<li><a href="${esc(toolPath(lang, x.id))}">${esc(x.name)}</a></li>`).join("")}</ul>` : ""}
          </div>`
            : ""
        }
        <div class="aside-share">${shareButtons(ctx, lang, abs(rel), t.name)}</div>
      </div>

      ${
        relatedCompares.length
          ? `<div class="aside-card fx-card">
          <h3>${esc(L.compareRelated)}</h3>
          <ul class="aside-works">${relatedCompares.map((p) => `<li><a href="${esc(comparePath(lang, p.a.id, p.b.id))}">${esc(p.a.name)} vs ${esc(p.b.name)} →</a></li>`).join("")}</ul>
        </div>`
          : ""
      }

      ${isAdsRisk ? "" : `<div class="sponsor-block aside-sponsor" id="sponsor-tool-aside" data-slot="tool_sidebar" hidden><div class="grid"></div></div>`}
    </aside>
  </div>

  ${
    toolStacks.length
      ? `<section class="section-block">
      <div class="sec-head"><h2 class="sec-title"><span class="mono-idx">[STACKS]</span> ${esc(L.belongsStacks)}</h2></div>
      <div class="stack-grid">${toolStacks.map((st) => stackCard(ctx, st, lang)).join("")}</div>
    </section>`
      : ""
  }

  ${
    sameCatOrEco.length
      ? `<section class="section-block">
      <div class="sec-head"><h2 class="sec-title"><span class="mono-idx">[PEERS]</span> ${esc(L.ecoSiblings)}</h2></div>
      <div class="card-grid">${sameCatOrEco.map((r) => card(ctx, r, lang)).join("")}</div>
    </section>`
      : ""
  }

  ${
    combo.length
      ? `<section class="section-block">
      <div class="sec-head">
        <div>
          <h2 class="sec-title"><span class="mono-idx">[COMBO]</span> ${esc(L.comboTitle)}</h2>
          <p class="sec-sub">${esc(L.comboNote)}</p>
        </div>
      </div>
      <div class="card-grid">${combo.map((r) => card(ctx, r, lang)).join("")}</div>
    </section>`
      : ""
  }

  ${
    onlineAssoc.length
      ? `<section class="section-block">
      <div class="sec-head"><h2 class="sec-title"><span class="mono-idx">[ONLINE]</span> ${esc(L.quickOnlineTitle)}</h2></div>
      <div class="online-grid">${onlineAssoc.map((ap) => onlineTile(ctx, ap, lang)).join("")}</div>
    </section>`
      : ""
  }
</div>
${shellEnd(ctx, { lang, extraScripts: isAdsRisk ? [] : [{ src: `/sponsors.js?v=${ctx.ASSET_V}`, defer: true }] })}`;
}
