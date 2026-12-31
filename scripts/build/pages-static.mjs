// 创作者页、关于/免责声明、横向对比目录与对比详情、商务合作页、创作者投稿页（统一 Style 03 App Shell）

import {
  PLATFORM_WORD,
  USAGE_WORD,
  esc,
  fmtStars,
  abs,
  homePath,
  toolPath,
  authorPath,
  compareIndexPath,
  comparePath,
  contentPath,
} from "./config.mjs";
import { head, shellStart, shellEnd, breadcrumbJsonLd } from "./layout.mjs";
import { card, visualHtml } from "./cards.mjs";
import { ICONS, toolIcon } from "./icons.mjs";

export function authorPage(ctx, g, lang) {
  const L = ctx.T[lang];
  const isZh = lang === "zh";
  const rel = authorPath(lang, g.slug);
  const works = g.works.slice().sort((a, b) => (b.stars || 0) - (a.stars || 0));
  const title = `${g.name} · ${L.authorTitle} · ${L.siteName}`;
  const desc = `${g.name} · ${works.length}${isZh ? " 个开源作品：" : " open-source projects: "}${works.map((x) => x.name).join(isZh ? "、" : ", ")}`;
  const crumbs = [
    { name: L.navHome, url: homePath(lang) },
    { name: g.name, url: rel },
  ];
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: title,
      url: abs(rel),
      inLanguage: L.htmlLang,
      description: desc,
    },
    breadcrumbJsonLd(crumbs),
  ];
  const cards = works.map((x) => card(ctx, x, lang)).join("\n");
  const isIndexable = ctx.indexableAuthorSlugs.has(g.slug);

  return `${head(ctx, { lang, title, desc, rel, jsonLd, noindex: !isIndexable })}
${shellStart(ctx, { lang, rel, activeNav: "explore", crumbs })}
<section class="hero-stage hero-compact fx-card">
  <div class="hero-content">
    <div class="creator-head">
      <span class="icon-socket icon-socket-lg">${ICONS.compass}</span>
      <div>
        <h1 class="hero-h1">${esc(g.name)}</h1>
        <p class="hero-lead">${works.length} ${esc(L.creatorWorks)}</p>
      </div>
    </div>
  </div>
</section>
<section class="section-block">
  <div class="card-grid">${cards}</div>
</section>
${shellEnd(ctx, { lang })}`;
}

export function contentPage(ctx, lang, key) {
  const L = ctx.T[lang];
  const C = ctx.PAGES[key][lang];
  const rel = contentPath(lang, key);
  const crumbs = [
    { name: L.navHome, url: homePath(lang) },
    { name: C.h1, url: rel },
  ];
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": key === "about" ? "AboutPage" : "WebPage",
      name: C.title,
      url: abs(rel),
      inLanguage: L.htmlLang,
      description: C.desc,
    },
    breadcrumbJsonLd(crumbs),
  ];

  const blocks = C.blocks
    .map((b) => {
      const linksHtml =
        Array.isArray(b.links) && b.links.length
          ? `<ul class="prose-links">${b.links
              .map((lk) => {
                const ext = lk.external ? ` target="_blank" rel="noopener noreferrer"` : "";
                return `<li><a href="${esc(lk.href)}"${ext}>${esc(lk.label)}</a></li>`;
              })
              .join("")}</ul>`
          : "";
      return `<section class="prose-block detail-main fx-card">
  <h2>${esc(b.h)}</h2>
  <p>${esc(b.p)}</p>
  ${linksHtml}
</section>`;
    })
    .join("\n");

  return `${head(ctx, { lang, title: `${C.title} · ${L.siteName}`, desc: C.desc, rel, ogType: "article", jsonLd })}
${shellStart(ctx, { lang, rel, activeNav: key, crumbs })}
<section class="hero-stage hero-compact fx-card">
  <div class="hero-content">
    <h1 class="hero-h1">${esc(C.h1)}</h1>
    <p class="hero-lead">${esc(C.sub)}</p>
  </div>
</section>
<div class="prose">${blocks}</div>
${shellEnd(ctx, { lang })}`;
}

function compareAdvice(pair, lang) {
  const { a, b } = pair;
  const W = USAGE_WORD[lang];
  const P = PLATFORM_WORD[lang];
  const tips = [];
  const onlyA = (a.usage || []).filter((u) => !(b.usage || []).includes(u));
  const onlyB = (b.usage || []).filter((u) => !(a.usage || []).includes(u));
  const words = (arr) => arr.map((u) => W[u] || u).join(lang === "zh" ? "、" : ", ");
  if (onlyA.length) tips.push(lang === "zh" ? `只有 ${a.name} 支持${words(onlyA)}。` : `Only ${a.name} supports ${words(onlyA)}.`);
  if (onlyB.length) tips.push(lang === "zh" ? `只有 ${b.name} 支持${words(onlyB)}。` : `Only ${b.name} supports ${words(onlyB)}.`);
  if (!onlyA.length && !onlyB.length) {
    tips.push(
      lang === "zh"
        ? "两者的使用方式完全一致，差别主要在生态、性能取向与实现细节。"
        : "They share the same usage modes; choose based on ecosystem, performance trade-offs, and workflow fit."
    );
  }
  const pa = (a.platforms || []).filter((p) => !(b.platforms || []).includes(p));
  const pb = (b.platforms || []).filter((p) => !(a.platforms || []).includes(p));
  if (pa.length) tips.push(lang === "zh" ? `${a.name} 额外支持 ${pa.map((x) => P[x] || x).join("、")}。` : `${a.name} additionally supports ${pa.map((x) => P[x] || x).join(", ")}.`);
  if (pb.length) tips.push(lang === "zh" ? `${b.name} 额外支持 ${pb.map((x) => P[x] || x).join("、")}。` : `${b.name} additionally supports ${pb.map((x) => P[x] || x).join(", ")}.`);
  const big = a.stars >= b.stars ? a : b;
  const small = a.stars >= b.stars ? b : a;
  const ratio = small.stars > 0 ? big.stars / small.stars : 1;
  if (ratio >= 1.5) {
    tips.push(
      lang === "zh"
        ? `${big.name} 的社区规模明显更大（${fmtStars(big.stars)} vs ${fmtStars(small.stars)}），遇到问题更容易搜到答案、插件和教程。`
        : `${big.name} has a larger community (${fmtStars(big.stars)} vs ${fmtStars(small.stars)}), making tutorials and plugins easier to find.`
    );
  } else {
    tips.push(
      lang === "zh"
        ? "两者关注度接近，建议优先按实际功能体验与技术栈偏好选择。"
        : "Both have comparable traction — pick based on features and stack preference."
    );
  }
  if (a.pushedAt && b.pushedAt && a.pushedAt !== b.pushedAt) {
    const fresh = a.pushedAt > b.pushedAt ? a : b;
    tips.push(lang === "zh" ? `${fresh.name} 最近更新更晚（${fresh.pushedAt}），近期维护更活跃。` : `${fresh.name} was updated more recently (${fresh.pushedAt}).`);
  }
  if (a.license && b.license && a.license !== b.license) {
    tips.push(lang === "zh" ? `许可证不同（${a.license} vs ${b.license}），商用前请确认条款。` : `Different licenses (${a.license} vs ${b.license}) — check terms before commercial use.`);
  }
  return tips;
}

export function compareIndexPage(ctx, lang) {
  const L = ctx.T[lang];
  const rel = compareIndexPath(lang);
  const title = `${L.compareHeading} · ${L.siteName}`;
  const desc = L.compareSub;
  const crumbs = [
    { name: L.navHome, url: homePath(lang) },
    { name: L.compareHeading, url: rel },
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

  const cards = ctx.comparePairList
    .map(
      (p) => `<a class="cat-card fx-card" href="${esc(comparePath(lang, p.a.id, p.b.id))}">
  <div class="cat-card-top">
    <span class="icon-socket">${ICONS.scale}</span>
    <span class="mono-count">VS</span>
  </div>
  <h2 class="cat-name scramble-target"><span>${esc(p.a.name)} vs ${esc(p.b.name)}</span></h2>
  <p class="cat-sample">${esc(ctx.catLabel(lang, p.a.category))}</p>
</a>`
    )
    .join("\n");

  return `${head(ctx, { lang, title, desc, rel, jsonLd })}
${shellStart(ctx, { lang, rel, activeNav: "compare", crumbs })}
<section class="hero-stage hero-compact fx-card">
  <canvas class="matrix-canvas" id="hero-matrix" aria-hidden="true"></canvas>
  <div class="hero-content">
    <div class="hero-kicker"><span class="pulse-dot"></span><span>[COMPARE] · ${ctx.comparePairList.length} PAIRINGS</span></div>
    <h1 class="hero-h1">${esc(L.compareHeading)}</h1>
    <p class="hero-lead">${esc(L.compareSub)}</p>
  </div>
</section>
<section class="section-block">
  <div class="cat-grid">${cards}</div>
</section>
${shellEnd(ctx, { lang })}`;
}

export function comparePage(ctx, lang, pair) {
  const L = ctx.T[lang];
  const isZh = lang === "zh";
  const { a, b } = pair;
  const rel = comparePath(lang, a.id, b.id);
  const title = isZh ? `${a.name} 和 ${b.name} 怎么选？· ${L.siteName}` : `${a.name} vs ${b.name} · ${L.siteName}`;
  const desc = (
    isZh
      ? `${a.name} 与 ${b.name} 的对比：星数、许可证、使用方式、支持平台逐项对照，并给出怎么选的建议。`
      : `A side-by-side comparison of ${a.name} and ${b.name}: stars, license, usage modes and platforms, plus how to choose.`
  ).slice(0, 300);

  const crumbs = [
    { name: L.navHome, url: homePath(lang) },
    { name: L.compareHeading, url: compareIndexPath(lang) },
    { name: `${a.name} vs ${b.name}`, url: rel },
  ];

  const rows = [
    [L.specStars, `★ ${fmtStars(a.stars)}`, `★ ${fmtStars(b.stars)}`],
    [L.specLang, a.language || "—", b.language || "—"],
    [L.specLicense, a.license || "—", b.license || "—"],
    [L.specUpdated, a.pushedAt || "—", b.pushedAt || "—"],
    [isZh ? "使用门槛" : "Setup", ctx.tierLabel(a, lang), ctx.tierLabel(b, lang)],
    [isZh ? "使用方式" : "Usage", (a.usage || []).map((u) => (L.usages || {})[u] || u).join(" / "), (b.usage || []).map((u) => (L.usages || {})[u] || u).join(" / ")],
    [isZh ? "平台" : "Platforms", (a.platforms || []).map((p) => PLATFORM_WORD[lang][p] || p).join(" ") || "—", (b.platforms || []).map((p) => PLATFORM_WORD[lang][p] || p).join(" ") || "—"],
    [L.specCategory, ctx.catLabel(lang, a.category), ctx.catLabel(lang, b.category)],
  ];

  const table = rows.map((r) => `<tr><th>${esc(r[0])}</th><td>${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`).join("\n");
  const tips = compareAdvice(pair, lang).map((tip) => `<li>${esc(tip)}</li>`).join("\n");
  const cardFor = (t) => `<article class="cmp-col fx-card">
  <div class="cmp-head">
    <span class="icon-socket">${toolIcon(t)}</span>
    <div>
      <h2 class="cmp-name"><a href="${esc(toolPath(lang, t.id))}">${esc(t.name)}</a></h2>
      <div class="card-repo">${esc(t.repo || t.homepage || "")}</div>
    </div>
  </div>
  ${visualHtml(t, lang)}
  <p class="cmp-desc">${esc(ctx.descOf(t, lang))}</p>
  <div class="tags-row">${(t.tags || []).slice(0, 4).map((x) => `<span class="chip">${esc(ctx.tagLabel(lang, x))}</span>`).join("")}</div>
  <p class="cmp-link"><a class="btn-secondary" href="${esc(toolPath(lang, t.id))}">${esc(isZh ? "查看详情 →" : "View details →")}</a></p>
</article>`;

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: title,
      url: abs(rel),
      inLanguage: L.htmlLang,
      description: desc,
      about: [
        { "@type": "SoftwareApplication", name: a.name, url: abs(toolPath(lang, a.id)) },
        { "@type": "SoftwareApplication", name: b.name, url: abs(toolPath(lang, b.id)) },
      ],
    },
    breadcrumbJsonLd(crumbs),
  ];

  return `${head(ctx, { lang, title, desc, rel, ogType: "article", jsonLd })}
${shellStart(ctx, { lang, rel, activeNav: "compare", crumbs })}
<section class="hero-stage hero-compact fx-card">
  <div class="hero-content">
    <h1 class="hero-h1">${esc(isZh ? `${a.name} 和 ${b.name} 怎么选？` : `${a.name} vs ${b.name}`)}</h1>
    <p class="hero-lead">${esc(isZh ? "同赛道热门开源工具逐项对照" : "Side-by-side comparison of popular open-source alternatives")}</p>
  </div>
</section>
<div class="cmp">${cardFor(a)}${cardFor(b)}</div>
<table class="cmp-table fx-card">
  <thead><tr><th></th><th>${esc(a.name)}</th><th>${esc(b.name)}</th></tr></thead>
  <tbody>${table}</tbody>
</table>
<section class="detail-main fx-card prose">
  <h2>${esc(isZh ? "怎么选" : "How to choose")}</h2>
  <ul class="cmp-advice">${tips}</ul>
</section>
${shellEnd(ctx, { lang })}`;
}

export function partnerPage(ctx, lang) {
  const L = ctx.T[lang];
  const PRICING = ctx.PRICING;
  const rel = contentPath(lang, "partner");
  const crumbs = [
    { name: L.navHome, url: homePath(lang) },
    { name: L.partnerH1, url: rel },
  ];
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: L.partnerTitle,
      url: abs(rel),
      inLanguage: L.htmlLang,
      description: L.partnerDesc,
    },
    breadcrumbJsonLd(crumbs),
  ];

  const ways = (L.ways || []).map((w) => `<div class="way fx-card"><h3>${esc(w[0])}</h3><p>${esc(w[1])}</p></div>`).join("\n");
  const rows = (PRICING.items || [])
    .map((it) => `<tr><td>${esc(lang === "zh" ? it.zh : it.en)}</td><td class="price" data-price-key="${esc(it.key)}">$${it.price}</td></tr>`)
    .join("\n");
  const action = (PRICING.partner && PRICING.partner.form_action) || "";
  const mail = (PRICING.partner && PRICING.partner.contact_email) || "";
  const typeCodes = ["affiliate", "featured", "paid_review", "newsletter", "other"];
  const types = (L.partnerTypes || []).map((x, i) => `<option value="${typeCodes[i] || "other"}">${esc(x)}</option>`).join("");
  const contact = mail ? `<p class="partner-contact">${esc(L.partnerContact || "")} <a data-mailto href="mailto:${esc(mail)}">${esc(mail)}</a></p>` : "";
  const form = action
    ? `<form id="partner-form" class="partner-form fx-card" method="POST" action="${esc(action)}">
  <input type="text" name="_hp" class="hp-field" tabindex="-1" autocomplete="off">
  <input type="hidden" name="_ts" id="partner-ts" value="">
  <label>${esc(L.partnerName)}<input name="name" required maxlength="120"></label>
  <label>${esc(L.partnerCompany)}<input name="company" maxlength="160"></label>
  <label>${esc(L.partnerEmail)}<input type="email" name="email" required maxlength="200"></label>
  <label>${esc(L.partnerType)}<select name="type">${types}</select></label>
  <label>${esc(L.partnerMessage)}<textarea name="message" rows="4" maxlength="4000"></textarea></label>
  <button class="btn-primary" type="submit">${esc(L.partnerSubmit)}</button>
</form>
<p id="partner-msg" class="form-msg" aria-live="polite"></p>`
    : `<p class="partner-note">${esc(L.partnerNoBackend)}${mail ? ` <a href="mailto:${esc(mail)}">${esc(mail)}</a>` : ""}</p>`;

  const partnerJs = `(function(){
var form=document.getElementById('partner-form');
var msg=document.getElementById('partner-msg');
function lead(m){try{if(typeof gtag==='function'){gtag('event','generate_lead',{method:m});}}catch(e){}}
var links=document.querySelectorAll('[data-mailto]');
for(var i=0;i<links.length;i++){links[i].addEventListener('click',function(){lead('email');});}
if(!form||!msg)return;
var ts=document.getElementById('partner-ts');
if(ts){ts.value=Math.floor(Date.now()/1000);}
var SENDING=${JSON.stringify(L.submitSending || "")},ERR=${JSON.stringify(L.partnerErr || "")},OK=${JSON.stringify(L.partnerSent || "")};
form.addEventListener('submit',function(ev){
ev.preventDefault();
msg.textContent=SENDING;msg.className='form-msg';
fetch(form.action,{method:'POST',body:new FormData(form),credentials:'same-origin'})
.then(function(r){return r.json().then(function(d){return{ok:r.ok&&d&&d.ok,d:d};});})
.then(function(res){
if(res.ok){msg.textContent=OK;msg.className='form-msg ok';form.reset();if(ts){ts.value=Math.floor(Date.now()/1000);}lead('form');}
else{msg.textContent=(res.d&&res.d.error)||ERR;msg.className='form-msg err';}
})
.catch(function(){msg.textContent=ERR;msg.className='form-msg err';});
});
})();`;

  const isZh = lang === "zh";
  const termsItems = isZh
    ? [
        ["中英文双站覆盖与直链 GitHub", "单次 Featured 投放同时覆盖英文站（/）与中文站（/zh/）。卡片支持明确 Sponsored/Featured 标识，可直接链接至公开 GitHub 仓库或项目官网（不绕经工具详情页），维护者可自行提供中英文文案素材。"],
        ["独立只读报表与反作弊口径", "每次投放配备免登录实时只读数据报表链接与 CSV 导出，曝光与点击数据与普通收录及 /go/ 联盟链接完全隔离。可见曝光按 ≥30% 进入视口统计并 5 分钟去重；点击按 60 秒连点去重并同时展示有效总点击与每日独立点击，服务端自动过滤爬虫与监控 Bot。"],
        ["代理商与多项目批量投放", "支持代理机构凭项目维护者书面授权代付并自主向客户开票。支持 1 / 3 / 5 个及以上独立项目投放（无需绑定长期量级承诺），并可提供统一到期管理与代理商汇总只读报表链接。"],
        ["取消与退款条款", "投放开始前取消可全额退还；已启动的投放周期不支持中途部分退款，但支持投放期内免费更新一次文案或目标链接，或按双方协商顺延未消耗展示天数。若因本站故障导致展示中断超过 24 小时，按中断天数免费顺延补足。"],
      ]
    : [
        ["Bilingual Coverage & Direct GitHub Links", "A single Featured placement covers both the English (/) and Chinese (/zh/) editions. Labelled Sponsored/Featured cards can link directly to a public GitHub repository or official site (bypassing the internal detail page), using copy supplied by the maintainer."],
        ["Isolated Reporting & Bot Filtering", "Every campaign includes a passwordless read-only report link with CSV export. Impressions and clicks are logged in an isolated table—completely separate from organic listings and /go/ affiliate links. Viewable impressions require >=30% viewport visibility (5-min dedup); clicks suppress <60s accidental repeats, report both Valid Clicks and Daily Unique Clicks, and filter known bot/crawler User-Agents."],
        ["Agency & Multi-Project Placements", "Agencies may pay on behalf of maintainers (with written maintainer permission) and invoice their clients independently. Available for 1, 3, 5+ independent projects with no volume commitment, including unified expiry management and a consolidated agency report link."],
        ["Cancellation & Refund Terms", "Full refund if cancelled before the scheduled start date. Once live, active terms are non-refundable on a pro-rata basis, but you may update copy/destination once free of charge or pause/carry over remaining days by mutual agreement. Any site downtime exceeding 24 hours is compensated with free extension days."],
      ];
  const termsHtml = termsItems
    .map(([h, p]) => `<div class="way fx-card"><h3>${esc(h)}</h3><p>${esc(p)}</p></div>`)
    .join("\n");

  return `${head(ctx, { lang, title: `${L.partnerTitle} · ${L.siteName}`, desc: L.partnerDesc, rel, jsonLd })}
${shellStart(ctx, { lang, rel, activeNav: "partner", crumbs })}
<section class="hero-stage hero-compact fx-card">
  <div class="hero-content">
    <h1 class="hero-h1">${esc(L.partnerH1)}</h1>
    <p class="hero-lead">${esc(L.partnerIntro)}</p>
    ${contact}
  </div>
</section>
<section class="section-block">
  <h2 class="sec-title"><span class="mono-idx">[01]</span> ${esc(L.partnerWays)}</h2>
  <div class="ways">${ways}</div>
</section>
<section class="section-block">
  <h2 class="sec-title"><span class="mono-idx">[02]</span> ${esc(L.partnerPricing)}</h2>
  <table class="price-table fx-card"><thead><tr><th>${esc(L.partnerPriceCol)}</th><th>${esc(L.partnerPriceVal)}</th></tr></thead><tbody>${rows}</tbody></table>
</section>
<section class="section-block">
  <h2 class="sec-title"><span class="mono-idx">[03]</span> ${esc(isZh ? "投放规则、数据报表与退款条款" : "Placement Terms, Reporting & Refund Policy")}</h2>
  <div class="ways">${termsHtml}</div>
</section>
<section class="section-block">
  <h2 class="sec-title"><span class="mono-idx">[04]</span> ${esc(L.partnerForm)}</h2>
  <p class="sec-sub">${esc(L.partnerFormHint)}</p>
  ${form}
</section>
${shellEnd(ctx, { lang, extraScripts: [{ inline: partnerJs }] })}`;
}

export function submitPage(ctx, lang) {
  const L = ctx.T[lang];
  const isZh = lang === "zh";
  const PRICING = ctx.PRICING;
  const rel = contentPath(lang, "submit");
  const crumbs = [
    { name: L.navHome, url: homePath(lang) },
    { name: L.submitH1, url: rel },
  ];
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: L.submitTitle,
      url: abs(rel),
      inLanguage: L.htmlLang,
      description: L.submitDesc,
    },
    breadcrumbJsonLd(crumbs),
  ];

  const priceOf = (key) => {
    const hit = (PRICING.items || []).find((x) => x.key === key);
    return hit ? hit.price : 0;
  };
  const fastPrice = priceOf("fast_review");
  const featPrice = priceOf("spotlight");
  const cfg = PRICING.submit || {};
  const formAction = cfg.form_action || "/api/submit.php";
  const statusAction = cfg.status_action || "/api/submit-status.php";
  const payHint = isZh ? cfg.payment_hint_zh || "" : cfg.payment_hint_en || "";
  const payGo = L.submitPayGo || "";

  const tiers = [
    { key: "free", pkey: "", name: L.submitTierFree, desc: L.submitTierFreeDesc, price: 0 },
    { key: "fast", pkey: "fast_review", name: L.submitTierFast, desc: L.submitTierFastDesc, price: fastPrice },
    { key: "featured", pkey: "spotlight", name: L.submitTierFeatured, desc: L.submitTierFeaturedDesc, price: featPrice },
  ];
  const tierCards = tiers
    .map((tr) => {
      const h = tr.price ? `${esc(tr.name)} · <span data-price-key="${esc(tr.pkey)}">$${tr.price}</span>` : esc(tr.name);
      return `<div class="way fx-card"><h3>${h}</h3><p>${esc(tr.desc)}</p></div>`;
    })
    .join("\n");
  const tierOpts = tiers
    .map((tr, i) => {
      const label = tr.price ? `${esc(tr.name)} · <span data-price-key="${esc(tr.pkey)}">$${tr.price}</span>` : esc(tr.name);
      return `<label class="tier-opt"><input type="radio" name="tier" value="${tr.key}"${i === 0 ? " checked" : ""}><span><strong>${label}</strong><span>${esc(tr.desc)}</span></span></label>`;
    })
    .join("\n");

  const submitJs = `(function(){
var form=document.getElementById('submit-form');if(!form)return;
var msg=document.getElementById('submit-msg');
var done=document.getElementById('submit-done');
var SENDING=${JSON.stringify(L.submitSending)},ERR=${JSON.stringify(L.submitErr)},
OK_TITLE=${JSON.stringify(L.submitOkTitle)},CODE_LABEL=${JSON.stringify(L.submitCodeLabel)},
OK_FREE=${JSON.stringify(L.submitOkFree)},OK_PAID=${JSON.stringify(L.submitOkPaid)},
PAY_TITLE=${JSON.stringify(L.submitPayTitle)},PAY_HINT=${JSON.stringify(payHint)},PAY_GO=${JSON.stringify(payGo)},
PAY_URL={fast:${JSON.stringify(cfg.pay_url_fast || "")},featured:${JSON.stringify(cfg.pay_url_featured || "")}},
PRICE={fast:${fastPrice},featured:${featPrice}};
function px(t){var w=window.__PRICING__||{};return(w[t]!=null?w[t]:PRICE[t]);}
form.addEventListener('submit',function(ev){
ev.preventDefault();
msg.textContent=SENDING;msg.className='form-msg';
fetch(form.action,{method:'POST',body:new FormData(form),credentials:'same-origin'})
.then(function(r){return r.json().then(function(d){return{ok:r.ok&&d&&d.ok,d:d};});})
.then(function(res){
var d=res.d||{};
if(res.ok&&d.ok){
form.style.display='none';msg.textContent='';
var html='<h3>'+OK_TITLE+'</h3><p>'+CODE_LABEL+'：<code class="query-code">'+d.query_code+'</code></p>';
if(d.tier==='free'){html+='<p>'+OK_FREE+'</p>';}
else{html+='<p>'+OK_PAID+'</p>';
var pu=PAY_URL[d.tier]||'';
if(pu){html+='<p><a class="btn-primary" target="_blank" rel="noopener" href="'+pu+'">'+PAY_GO+' · $'+px(d.tier)+'</a></p>';}
if(PAY_HINT){html+='<h4>'+PAY_TITLE+'</h4><p>'+PAY_HINT.replace('{price}','$'+px(d.tier)).replace('{code}',d.query_code)+'</p>';}}
done.innerHTML=html;done.hidden=false;done.scrollIntoView();
}else{msg.textContent=(d&&d.error)||ERR;msg.className='form-msg err';}
})
.catch(function(){msg.textContent=ERR;msg.className='form-msg err';});
});
})();`;

  const catOptions = Object.keys(L.categories || {})
    .map((k) => `<option value="${esc(k)}">${esc(ctx.catLabel(lang, k))}</option>`)
    .join("");

  return `${head(ctx, { lang, title: `${L.submitTitle} · ${L.siteName}`, desc: L.submitDesc, rel, jsonLd, noAds: true })}
${shellStart(ctx, { lang, rel, activeNav: "submit", crumbs })}
<section class="hero-stage hero-compact fx-card">
  <div class="hero-content">
    <h1 class="hero-h1">${esc(L.submitH1)}</h1>
    <p class="hero-lead">${esc(L.submitIntro)}</p>
  </div>
</section>

<section class="section-block">
  <div class="ways">${tierCards}</div>
</section>

<section class="section-block">
  <h2 class="sec-title"><span class="mono-idx">[FORM]</span> ${esc(L.submitH1)}</h2>
  <form id="submit-form" class="partner-form fx-card" method="POST" action="${esc(formAction)}">
    <input type="text" name="_hp" class="hp-field" tabindex="-1" autocomplete="off">
    <fieldset class="form-group"><legend>${esc(isZh ? "1. 核心信息（30 秒快速提交）" : "1. Essential info (30s quick submit)")}</legend>
      <label>${esc(L.submitNameLabel)}<input name="tool_name" required maxlength="120" placeholder="${esc(isZh ? "例如：DeepSeek MCP Server" : "e.g. DeepSeek MCP Server")}"></label>
      <label>${esc(L.submitOnelineLabel)}<input name="oneliner" required maxlength="200" placeholder="${esc(isZh ? "一句话说清它解决什么问题" : "One sentence: what problem does it solve?")}"></label>
      <label>${esc(L.submitWorkLabel)}<input name="work_url" required type="url" maxlength="500" placeholder="${esc(L.submitWorkPh)}"></label>
      <label>${esc(L.submitCategoryLabel)}<select name="primary_category" required>${catOptions}</select></label>
      <label>${esc(L.submitAuthorLabel)}<input name="author_name" required maxlength="120"></label>
      <label>${esc(L.submitEmailLabel)}<input type="email" name="email" required></label>
      <fieldset class="tier-field"><legend>${esc(L.submitTierLabel)}</legend>${tierOpts}</fieldset>
    </fieldset>
    <details class="form-more">
      <summary>${esc(isZh ? "+ 展开选填项（GitHub 仓库、标签、截图/视频、价格与形态）" : "+ Optional details (GitHub repo, tags, screenshot/video, pricing & form)")}</summary>
      <div class="form-group">
        <label>${esc(L.submitRepoLabel)}<input name="repo_url" maxlength="300" placeholder="${esc(L.submitRepoPh)}"></label>
        <label>${esc(L.submitTagsLabel)}<input name="tags" maxlength="300" placeholder="${esc(isZh ? "选填，1-3 个，逗号分隔" : "Optional, 1-3 comma-separated tags")}"></label>
        <label>${esc(L.submitScreenshotLabel)}<input name="screenshot_url" type="url" maxlength="500" placeholder="${esc(isZh ? "选填：https://..." : "Optional: https://...")}"></label>
        <label>${esc(L.submitVideoLabel)}<input name="video_url" type="url" maxlength="500" placeholder="${esc(isZh ? "选填：https://..." : "Optional: https://...")}"></label>
        <label>${esc(L.submitPriceLabel)}<select name="price_model"><option value="opensource">${esc(L.priceOpenSource)}</option><option value="free">${esc(L.priceFree)}</option><option value="freemium">${esc(L.priceFreemium)}</option><option value="paid">${esc(L.pricePaid)}</option></select></label>
        <label>${esc(L.submitFormLabel)}<select name="form"><option value="web">${esc(L.formWeb)}</option><option value="plugin">${esc(L.formPlugin)}</option><option value="desktop">${esc(L.formDesktop)}</option><option value="extension">${esc(L.formExtension)}</option><option value="api">${esc(L.formApi)}</option><option value="mobile">${esc(L.formMobile)}</option><option value="template">${esc(L.formTemplate)}</option></select></label>
        <label>${esc(L.submitHighlightsLabel)}<textarea name="highlights" maxlength="1000" rows="3"></textarea></label>
        <label>${esc(L.submitPriceDetailLabel)}<input name="price_detail" maxlength="300"></label>
        <label>${esc(L.submitAuthorUrlLabel)}<input name="author_url" type="url" maxlength="500"></label>
      </div>
    </details>
    <button class="btn-primary" type="submit">${esc(L.submitButton)}</button>
  </form>
  <p id="submit-msg" class="form-msg" aria-live="polite"></p>
  <div id="submit-done" class="submit-done fx-card" hidden></div>
</section>

<section class="section-block">
  <h2 class="sec-title"><span class="mono-idx">[STATUS]</span> ${esc(L.submitStatusTitle)}</h2>
  <form class="partner-form inline-form fx-card" method="GET" action="${esc(statusAction)}">
    <input type="hidden" name="lang" value="${lang}">
    <label class="sr-only">${esc(L.submitStatusTitle)}<input name="code" required minlength="12" maxlength="12" placeholder="${esc(L.submitStatusPh)}" style="text-transform:uppercase"></label>
    <button class="btn-primary" type="submit">${esc(L.submitStatusButton)}</button>
  </form>
  <p class="partner-hint">${esc(L.submitFreeAlt)}</p>
</section>
${shellEnd(ctx, { lang, extraScripts: [{ inline: submitJs }] })}`;
}
