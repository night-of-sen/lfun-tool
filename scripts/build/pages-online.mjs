// 站内零上传浏览器在线工具目录 (/online/) 与工具工作台 (/online/<id>/)
// 重要契约：必须原样保留 <div class="app" data-app="..."> 内部控件，且不在外部放置 data-act/data-alg/data-copy

import {
  ONLINE_APP_META,
  esc,
  abs,
  homePath,
  onlinePath,
  onlineIndexPath,
  catPath,
} from "./config.mjs";
import { head, shellStart, shellEnd, breadcrumbJsonLd } from "./layout.mjs";
import { card } from "./cards.mjs";
import { ICONS, onlineIcon } from "./icons.mjs";

export function onlineIndexPage(ctx, lang) {
  const L = ctx.T[lang];
  const isZh = lang === "zh";
  const rel = onlineIndexPath(lang);
  const title = `${L.onlineHeading} · ${L.siteName}`;
  const desc = L.onlineSub;

  const groups = [
    { key: "all", label: L.onlineCatAll },
    { key: "dev", label: L.onlineCatDev },
    { key: "crypto", label: L.onlineCatCrypto },
    { key: "text", label: L.onlineCatText },
    { key: "media", label: L.onlineCatMedia },
  ];

  const tabsHtml = `<div class="tab-bar online-tabs" id="online-tabs">${groups
    .map(
      (g, i) =>
        `<button class="tab-btn${i === 0 ? " active" : ""}" type="button" data-online-group="${esc(g.key)}">${esc(g.label)}</button>`
    )
    .join("")}</div>`;

  const cards = ctx.APPS.map((a) => {
    const name = isZh ? a.zhName : a.enName;
    const d = isZh ? a.zhDesc : a.enDesc;
    const grp = (ONLINE_APP_META[a.id] || {}).group || "dev";
    return `<a class="app-card fx-card" data-group="${esc(grp)}" href="${esc(onlinePath(lang, a.id))}">
  <span class="icon-socket">${onlineIcon(a.id)}</span>
  <span class="app-card-name scramble-target"><span>${esc(name)}</span></span>
  <span class="app-card-desc">${esc(d)}</span>
</a>`;
  }).join("\n");

  const crumbs = [
    { name: L.navHome, url: homePath(lang) },
    { name: L.onlineHeading, url: rel },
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
      numberOfItems: ctx.APPS.length,
      itemListElement: ctx.APPS.map((a, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: abs(onlinePath(lang, a.id)),
        name: isZh ? a.zhName : a.enName,
      })),
    },
    breadcrumbJsonLd(crumbs),
  ];

  return `${head(ctx, { lang, title, desc, rel, jsonLd })}
${shellStart(ctx, { lang, rel, activeNav: "online", crumbs })}
<section class="hero-stage hero-compact fx-card">
  <canvas class="matrix-canvas" id="hero-matrix" aria-hidden="true"></canvas>
  <div class="hero-content">
    <div class="hero-kicker"><span class="pulse-dot"></span><span>[LOCAL-WASM / ZERO-UPLOAD] · ${ctx.APPS.length} ${esc(isZh ? "款在线工具" : "UTILITIES")}</span></div>
    <h1 class="hero-h1">${esc(L.onlineHeading)}</h1>
    <p class="hero-lead">${esc(L.onlineSub)}</p>
  </div>
</section>

<section class="section-block">
  ${tabsHtml}
  <div class="app-grid" id="online-grid">
    ${cards}
  </div>
  <p class="privacy-note">${ICONS.lock}<span>${esc(L.privacyNote)}</span></p>
</section>
${shellEnd(ctx, { lang })}`;
}

export function onlineAppPage(ctx, lang, app) {
  const L = ctx.T[lang];
  const isZh = lang === "zh";
  const rel = onlinePath(lang, app.id);
  const name = isZh ? app.zhName : app.enName;
  const desc = isZh ? app.zhDesc : app.enDesc;
  const bodyText = isZh ? app.body : app.bodyEn || app.body;
  const title = `${name} · ${L.siteName}`;

  const meta = ONLINE_APP_META[app.id] || { relCat: "dev-tools" };
  const relTools = (ctx.byCat[meta.relCat] || [])
    .slice()
    .sort((a, b) => (b.stars || 0) - (a.stars || 0))
    .slice(0, 3);

  const crumbs = [
    { name: L.navHome, url: homePath(lang) },
    { name: L.onlineHeading, url: onlineIndexPath(lang) },
    { name: name, url: rel },
  ];

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name,
      description: desc,
      url: abs(rel),
      inLanguage: L.htmlLang,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Any modern browser",
      browserRequirements: "Requires JavaScript",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    },
    breadcrumbJsonLd(crumbs),
  ];

  return `${head(ctx, { lang, title, desc, rel, jsonLd })}
${shellStart(ctx, { lang, rel, activeNav: "online", crumbs })}
<section class="hero-stage hero-compact fx-card">
  <div class="hero-content">
    <div class="hero-kicker"><span class="icon-badge">${onlineIcon(app.id)}</span><span>[BROWSER-LOCAL] · ${esc(app.id.toUpperCase())}</span></div>
    <h1 class="hero-h1">${esc(name)}</h1>
    <p class="hero-lead">${esc(desc)}</p>
  </div>
</section>

<div class="app fx-card" data-app="${esc(app.id)}">
${app.html.split("\n").map((l) => `  ${l}`).join("\n")}
</div>

<p class="privacy-note">${ICONS.lock}<span>${esc(L.privacyNote)}</span></p>

<section class="detail-main fx-card prose">
  <h2>${esc(L.aboutThisTool)}</h2>
  <p>${esc(bodyText)}</p>
</section>

${
  relTools.length
    ? `<section class="section-block">
    <div class="sec-head">
      <h2 class="sec-title"><span class="mono-idx">[OSS]</span> ${esc(L.relatedOpenSource)}</h2>
      <a class="sec-more" href="${esc(catPath(lang, meta.relCat))}">${esc(ctx.catLabel(lang, meta.relCat))} →</a>
    </div>
    <div class="card-grid">${relTools.map((t) => card(ctx, t, lang)).join("\n")}</div>
  </section>`
    : ""
}
${shellEnd(ctx, { lang, extraScripts: [{ src: `/online.js?v=${ctx.ASSET_V}`, defer: true }] })}`;
}
