// 场景化专题工具组合栈页面 (/stacks/ 与 /stacks/<slug>/)

import {
  esc,
  abs,
  homePath,
  aiHubPath,
  stacksIndexPath,
  stackPath,
  toolPath,
} from "./config.mjs";
import { head, shellStart, shellEnd, breadcrumbJsonLd } from "./layout.mjs";
import { card, stackCard } from "./cards.mjs";
import { ICONS, toolIcon } from "./icons.mjs";

export function stacksIndexPage(ctx, lang) {
  const t = ctx.T[lang];
  const isZh = lang === "zh";
  const rel = stacksIndexPath(lang);
  const crumbs = [
    { name: t.navHome, url: homePath(lang) },
    { name: t.navStacks, url: rel },
  ];

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: t.stacksTitle,
      description: t.stacksDesc,
      url: abs(rel),
    },
    breadcrumbJsonLd(crumbs),
  ];

  const cardsHtml = ctx.stacks.map((st) => stackCard(ctx, st, lang)).join("");

  return `${head(ctx, { lang, title: `${t.stacksTitle} · ${t.siteName}`, desc: t.stacksDesc, rel, jsonLd })}
${shellStart(ctx, { lang, rel, activeNav: "stacks", crumbs })}
  <section class="hero-stage hero-compact fx-card">
    <canvas class="matrix-canvas" id="hero-matrix" aria-hidden="true"></canvas>
    <div class="hero-content">
      <div class="hero-kicker"><span class="pulse-dot"></span><span>[PLAYBOOK-STACKS] · ${ctx.stacks.length} ${esc(isZh ? "套验证组合方案" : "CURATED STACKS")}</span></div>
      <h1 class="hero-h1">${esc(t.stacksTitle)}</h1>
      <p class="hero-lead">${esc(t.stacksDesc)}</p>
      <div class="hero-actions">
        <a class="btn-primary" href="${esc(aiHubPath(lang))}">${ICONS.agentHub}<span>${esc(t.navAiHub)}</span></a>
      </div>
    </div>
  </section>

  <section class="section-block">
    <div class="stack-grid">${cardsHtml}</div>
  </section>
${shellEnd(ctx, { lang })}`;
}

export function stackDetailPage(ctx, lang, st) {
  const t = ctx.T[lang];
  const isZh = lang === "zh";
  const rel = stackPath(lang, st.slug);
  const title = isZh ? st.titleZh : st.titleEn;
  const desc = isZh ? st.descZh : st.descEn;
  const badge = isZh ? st.badgeZh : st.badgeEn;
  const faqs = (isZh ? st.faqZh : st.faqEn) || [];

  const resolvedNodes = (st.tools || [])
    .map((node) => ({
      tool: ctx.itemsById.get(node.id),
      role: isZh ? node.roleZh : node.roleEn,
      id: node.id,
    }))
    .filter((n) => !!n.tool);

  const toolIds = resolvedNodes.map((n) => n.id);

  const crumbs = [
    { name: t.navHome, url: homePath(lang) },
    { name: t.navStacks, url: stacksIndexPath(lang) },
    { name: title, url: rel },
  ];

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: title,
      description: desc,
      url: abs(rel),
    },
    breadcrumbJsonLd(crumbs),
    faqs.length
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map(([q, a]) => ({
            "@type": "Question",
            name: q,
            acceptedAnswer: { "@type": "Answer", text: a },
          })),
        }
      : null,
  ].filter(Boolean);

  const pipelineHtml = resolvedNodes
    .map(
      (n, idx) => `${idx > 0 ? `<div class="pipe-arrow" aria-hidden="true">${ICONS.chevronRight}</div>` : ""}
      <a class="pipe-node fx-card" href="${esc(toolPath(lang, n.tool.id))}">
        <div class="pipe-top">
          <span class="mono-idx">0${idx + 1}</span>
          <span class="icon-socket">${toolIcon(n.tool)}</span>
        </div>
        <strong>${esc(n.tool.name)}</strong>
        <span>${esc(n.role)}</span>
      </a>`
    )
    .join("");

  const fullCards = resolvedNodes
    .map((n, idx) => card(ctx, n.tool, lang, { rank: idx + 1, stackRole: n.role }))
    .join("");

  const otherStacks = ctx.stacks
    .filter((x) => x.slug !== st.slug)
    .slice(0, 4)
    .map((x) => stackCard(ctx, x, lang))
    .join("");

  const faqHtml = faqs.length
    ? `<section class="section-block">
      <div class="sec-head"><h2 class="sec-title"><span class="mono-idx">[FAQ]</span> ${esc(t.faqHeading)}</h2></div>
      <div class="faq-list">${faqs
        .map(
          ([q, a], i) => `<article class="acc-item" data-open="${i === 0 ? "true" : "false"}">
        <button type="button" class="faq-btn" aria-expanded="${i === 0 ? "true" : "false"}"><span>${esc(q)}</span><span class="faq-chev">${ICONS.chevronRight}</span></button>
        <div class="faq-body"><p>${esc(a)}</p></div>
      </article>`
        )
        .join("")}</div>
    </section>`
    : "";

  return `${head(ctx, { lang, title: `${title} · ${t.siteName}`, desc, rel, jsonLd })}
${shellStart(ctx, { lang, rel, activeNav: "stacks", crumbs })}
  <section class="hero-stage hero-compact fx-card">
    <canvas class="matrix-canvas" id="hero-matrix" aria-hidden="true"></canvas>
    <div class="hero-content">
      <div class="hero-kicker"><span class="icon-badge">${ICONS.stacks}</span><span>${esc(badge)}</span></div>
      <h1 class="hero-h1">${esc(title)}</h1>
      <p class="hero-lead">${esc(desc)}</p>
      <div class="hero-actions">
        <button type="button" class="btn-primary" id="collect-stack-btn" data-collect-stack="${esc(toolIds.join(","))}">${ICONS.star}<span>${esc(t.stackCollect)} (${toolIds.length})</span></button>
        <a class="btn-secondary" href="${esc(stacksIndexPath(lang))}">${ICONS.stacks}<span>${esc(t.navStacks)}</span></a>
      </div>
    </div>
  </section>

  <section class="section-block">
    <div class="sec-head">
      <h2 class="sec-title"><span class="mono-idx">[PIPELINE]</span> ${esc(t.stackToolsHeading)}</h2>
    </div>
    <div class="stack-pipeline">${pipelineHtml}</div>
  </section>

  <section class="section-block">
    <div class="card-grid">${fullCards}</div>
  </section>

  ${faqHtml}

  <section class="section-block">
    <div class="sec-head">
      <h2 class="sec-title"><span class="mono-idx">[MORE]</span> ${esc(t.stacksTitle)}</h2>
    </div>
    <div class="stack-grid">${otherStacks}</div>
  </section>
${shellEnd(ctx, { lang })}`;
}
