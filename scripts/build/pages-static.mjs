import {
  LANGS, USAGE_WORD, PLATFORM_WORD, esc, fmtStars, abs,
  homePath, toolPath, catPath, authorPath, compareIndexPath, comparePath, contentPath
} from "./config.mjs";
import { head, header, footer } from "./layout.mjs";
import { card, visualHtml } from "./cards.mjs";

export function authorPage(ctx, g, lang) {
  const L = ctx.T[lang];
  const paths = {};
  LANGS.forEach((l) => { paths[l] = authorPath(l, g.slug); });
  const works = g.works.slice().sort((a, b) => (b.stars || 0) - (a.stars || 0));
  const title = g.name + " · " + L.authorTitle + " · " + L.siteName;
  const desc = g.name + " · " + works.length + (lang === "zh" ? " 个作品：" : " works: ") +
    works.map((x) => x.name).join(lang === "zh" ? "、" : ", ");
  const jsonld = [{
    "@context": "https://schema.org",
    "@type": "WebPage",
    "name": title,
    "url": abs(paths[lang]),
    "inLanguage": L.htmlLang,
    "description": desc
  }, {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": L.navHome, "item": abs(homePath(lang)) },
      { "@type": "ListItem", "position": 2, "name": g.name, "item": abs(paths[lang]) }
    ]
  }];
  const cards = works.map((x) => card(ctx, x, lang)).join("\n");
  return [
    head(ctx, lang, { title, desc, paths, jsonld, ogType: "website" }),
    header(ctx, lang, { active: "explore", paths }),
    '<main class="wrap">',
    '  <nav class="crumbs"><a href="' + homePath(lang) + '">' + esc(L.navHome) + "</a><span>/</span><strong>" + esc(g.name) + "</strong></nav>",
    '  <div class="creator-head">',
    '    <img class="icon icon-lg" src="https://github.com/' + esc(g.name) + '.png?size=160" alt="" data-initial="' + esc(g.name.charAt(0)) + '" onerror="iconFail(this)">',
    "    <div>",
    "      <h1>" + esc(g.name) + "</h1>",
    "      <p>" + works.length + esc(L.creatorWorks) + "</p>",
    "    </div>",
    "  </div>",
    '  <div class="grid">',
    cards,
    "  </div>",
    "</main>",
    footer(ctx, lang, { paths }),
    '<script src="/app.js?v=' + ctx.ASSET_V + '"></script>',
    "</div></body></html>"
  ].join("\n");
}

export function contentPage(ctx, lang, key) {
  const L = ctx.T[lang];
  const C = ctx.PAGES[key][lang];
  const paths = {};
  LANGS.forEach((l) => { paths[l] = contentPath(l, key); });

  const jsonld = [{
    "@context": "https://schema.org",
    "@type": key === "about" ? "AboutPage" : "WebPage",
    "name": C.title,
    "url": abs(paths[lang]),
    "inLanguage": L.htmlLang,
    "description": C.desc
  }, {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": L.navHome, "item": abs(homePath(lang)) },
      { "@type": "ListItem", "position": 2, "name": C.h1, "item": abs(paths[lang]) }
    ]
  }];

  const blocks = C.blocks.map((b) =>
    '  <section class="prose-block"><h2>' + esc(b.h) + "</h2><p>" + esc(b.p) + "</p></section>"
  ).join("\n");

  return [
    head(ctx, lang, { title: C.title + " · " + L.siteName, desc: C.desc, paths, jsonld, ogType: "article" }),
    header(ctx, lang, { paths }),
    '<main class="wrap">',
    '  <nav class="crumbs"><a href="' + homePath(lang) + '">' + esc(L.navHome) + "</a><span>/</span><strong>" + esc(C.h1) + "</strong></nav>",
    '  <h1 class="hero-title">' + esc(C.h1) + "</h1>",
    '  <p class="hero-sub">' + esc(C.sub) + "</p>",
    '  <div class="prose">',
    blocks,
    "  </div>",
    '  <p class="back-link"><a href="' + homePath(lang) + '">← ' + esc(L.navHome) + "</a></p>",
    "</main>",
    footer(ctx, lang, { paths }),
    '<script src="/app.js?v=' + ctx.ASSET_V + '"></script>',
    "</div></body></html>"
  ].join("\n");
}

function compareAdvice(pair, lang) {
  const { a, b } = pair;
  const W = USAGE_WORD[lang], P = PLATFORM_WORD[lang];
  const tips = [];
  const onlyA = (a.usage || []).filter((u) => !(b.usage || []).includes(u));
  const onlyB = (b.usage || []).filter((u) => !(a.usage || []).includes(u));
  const words = (arr) => arr.map((u) => W[u] || u).join(lang === "zh" ? "、" : ", ");
  if (onlyA.length) tips.push(lang === "zh" ? "只有 " + a.name + " 支持" + words(onlyA) + "。" : "Only " + a.name + " supports " + words(onlyA) + ".");
  if (onlyB.length) tips.push(lang === "zh" ? "只有 " + b.name + " 支持" + words(onlyB) + "。" : "Only " + b.name + " supports " + words(onlyB) + ".");
  if (!onlyA.length && !onlyB.length) tips.push(lang === "zh" ? "两者的使用方式完全一致，差别主要在生态、性能取向与实现细节。" : "They share the same usage modes; choose based on ecosystem, performance trade-offs, and workflow fit.");
  const pa = (a.platforms || []).filter((p) => !(b.platforms || []).includes(p));
  const pb = (b.platforms || []).filter((p) => !(a.platforms || []).includes(p));
  if (pa.length) tips.push(lang === "zh" ? a.name + " 额外支持 " + pa.map((x) => P[x] || x).join("、") + "。" : a.name + " additionally supports " + pa.map((x) => P[x] || x).join(", ") + ".");
  if (pb.length) tips.push(lang === "zh" ? b.name + " 额外支持 " + pb.map((x) => P[x] || x).join("、") + "。" : b.name + " additionally supports " + pb.map((x) => P[x] || x).join(", ") + ".");
  const big = a.stars >= b.stars ? a : b, small = a.stars >= b.stars ? b : a;
  const ratio = small.stars > 0 ? big.stars / small.stars : 1;
  if (ratio >= 1.5) {
    tips.push(lang === "zh"
      ? big.name + " 的社区规模明显更大（" + fmtStars(big.stars) + " vs " + fmtStars(small.stars) + "），遇到问题更容易搜到答案、插件和教程。"
      : big.name + " has a larger community (" + fmtStars(big.stars) + " vs " + fmtStars(small.stars) + "), making tutorials and plugins easier to find.");
  } else {
    tips.push(lang === "zh" ? "两者关注度接近，建议优先按实际功能体验与技术栈偏好选择。" : "Both have comparable traction — pick based on features and stack preference.");
  }
  if (a.pushedAt && b.pushedAt && a.pushedAt !== b.pushedAt) {
    const fresh = a.pushedAt > b.pushedAt ? a : b;
    tips.push(lang === "zh" ? fresh.name + " 最近更新更晚（" + fresh.pushedAt + "），近期维护更活跃。" : fresh.name + " was updated more recently (" + fresh.pushedAt + ").");
  }
  if (a.license && b.license && a.license !== b.license) {
    tips.push(lang === "zh" ? "许可证不同（" + a.license + " vs " + b.license + "），商用前请确认条款。" : "Different licenses (" + a.license + " vs " + b.license + ") — check terms before commercial use.");
  }
  return tips;
}

export function compareIndexPage(ctx, lang) {
  const L = ctx.T[lang];
  const paths = {};
  LANGS.forEach((l) => { paths[l] = compareIndexPath(l); });
  const title = L.compareHeading + " · " + L.siteName;
  const desc = L.compareSub;

  const cards = ctx.comparePairList.map((p) =>
    '<a class="cat-card" href="' + comparePath(lang, p.a.id, p.b.id) + '">' +
    '<div class="cat-card-info"><span class="cat-name">' + esc(p.a.name) + " vs " + esc(p.b.name) + "</span>" +
    '<span class="cat-sample">' + esc(ctx.catLabel(lang, p.a.category)) + "</span></div>" +
    '<span class="cat-count">→</span></a>'
  ).join("\n");

  const jsonld = [{
    "@context": "https://schema.org", "@type": "CollectionPage",
    "name": title, "url": abs(paths[lang]), "inLanguage": L.htmlLang, "description": desc
  }];

  return [
    head(ctx, lang, { title, desc, paths, jsonld, ogType: "website" }),
    header(ctx, lang, { paths }),
    '<main class="wrap">',
    '  <nav class="crumbs"><a href="' + homePath(lang) + '">' + esc(L.navHome) + "</a><span>/</span><strong>" + esc(L.compareHeading) + "</strong></nav>",
    '  <h1 class="hero-title">' + esc(L.compareHeading) + "</h1>",
    '  <p class="hero-sub">' + esc(L.compareSub) + "</p>",
    '  <div class="cat-grid">',
    cards,
    "  </div>",
    '  <p class="back-link"><a href="' + homePath(lang) + '">← ' + esc(L.navHome) + "</a></p>",
    "</main>",
    footer(ctx, lang, { paths }),
    '<script src="/app.js?v=' + ctx.ASSET_V + '"></script>',
    "</div></body></html>"
  ].join("\n");
}

export function comparePage(ctx, lang, pair) {
  const L = ctx.T[lang];
  const { a, b } = pair;
  const paths = {};
  LANGS.forEach((l) => { paths[l] = comparePath(l, a.id, b.id); });
  const title = lang === "zh" ? a.name + " 和 " + b.name + " 怎么选？· " + L.siteName : a.name + " vs " + b.name + " · " + L.siteName;
  const desc = (lang === "zh"
    ? a.name + " 与 " + b.name + " 的对比：星数、许可证、使用方式、支持平台逐项对照，并给出怎么选的建议。"
    : "A side-by-side comparison of " + a.name + " and " + b.name + ": stars, license, usage modes and platforms, plus how to choose.").slice(0, 300);

  const rows = [
    [L.specStars, "★ " + fmtStars(a.stars), "★ " + fmtStars(b.stars)],
    [L.specLang, a.language || "—", b.language || "—"],
    [L.specLicense, a.license || "—", b.license || "—"],
    [L.specUpdated, a.pushedAt || "—", b.pushedAt || "—"],
    [lang === "zh" ? "使用门槛" : "Setup", ctx.tierLabel(a, lang), ctx.tierLabel(b, lang)],
    [lang === "zh" ? "使用方式" : "Usage", (a.usage || []).map((u) => (L.usages || {})[u] || u).join(" / "), (b.usage || []).map((u) => (L.usages || {})[u] || u).join(" / ")],
    [lang === "zh" ? "平台" : "Platforms", (a.platforms || []).map((p) => PLATFORM_WORD[lang][p] || p).join(" ") || "—", (b.platforms || []).map((p) => PLATFORM_WORD[lang][p] || p).join(" ") || "—"],
    [L.specCategory, ctx.catLabel(lang, a.category), ctx.catLabel(lang, b.category)]
  ];

  const table = rows.map((r) => "    <tr><th>" + esc(r[0]) + "</th><td>" + esc(r[1]) + "</td><td>" + esc(r[2]) + "</td></tr>").join("\n");
  const tips = compareAdvice(pair, lang).map((t) => "    <li>" + esc(t) + "</li>").join("\n");
  const cardFor = (t) => [
    '  <div class="cmp-col">',
    "    " + visualHtml(t, lang),
    '    <h2 class="cmp-name"><a href="' + toolPath(lang, t.id) + '">' + esc(t.name) + "</a></h2>",
    '    <p class="cmp-desc">' + esc(ctx.descOf(t, lang)) + "</p>",
    '    <div class="tags">' + (t.tags || []).slice(0, 4).map((x) => '<span class="tag">' + esc(ctx.tagLabel(lang, x)) + "</span>").join("") + "</div>",
    '    <p class="cmp-link"><a href="' + toolPath(lang, t.id) + '">' + esc(lang === "zh" ? "查看详情 →" : "View details →") + "</a></p>",
    "  </div>"
  ].join("\n");

  const jsonld = [{
    "@context": "https://schema.org", "@type": "Article",
    "headline": title, "url": abs(paths[lang]), "inLanguage": L.htmlLang, "description": desc,
    "about": [
      { "@type": "SoftwareApplication", "name": a.name, "url": abs(toolPath(lang, a.id)) },
      { "@type": "SoftwareApplication", "name": b.name, "url": abs(toolPath(lang, b.id)) }
    ]
  }, {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": L.navHome, "item": abs(homePath(lang)) },
      { "@type": "ListItem", "position": 2, "name": L.compareHeading, "item": abs(compareIndexPath(lang)) },
      { "@type": "ListItem", "position": 3, "name": a.name + " vs " + b.name, "item": abs(paths[lang]) }
    ]
  }];

  return [
    head(ctx, lang, { title, desc, paths, jsonld, ogType: "article" }),
    header(ctx, lang, { paths }),
    '<main class="wrap">',
    '  <nav class="crumbs">',
    '    <a href="' + homePath(lang) + '">' + esc(L.navHome) + "</a>",
    '    <span>/</span><a href="' + compareIndexPath(lang) + '">' + esc(L.compareHeading) + "</a>",
    '    <span>/</span><strong>' + esc(a.name + " vs " + b.name) + "</strong>",
    "  </nav>",
    '  <h1 class="hero-title">' + esc(lang === "zh" ? a.name + " 和 " + b.name + " 怎么选？" : a.name + " vs " + b.name) + "</h1>",
    '  <p class="hero-sub">' + esc(lang === "zh" ? "同赛道热门开源工具逐项对照" : "Side-by-side comparison of popular open-source alternatives") + "</p>",
    '  <div class="cmp">',
    cardFor(a),
    cardFor(b),
    "  </div>",
    '  <table class="cmp-table"><thead><tr><th></th><th>' + esc(a.name) + "</th><th>" + esc(b.name) + "</th></tr></thead><tbody>",
    table,
    "  </tbody></table>",
    '  <section class="prose"><h2>' + esc(lang === "zh" ? "怎么选" : "How to choose") + '</h2><ul class="cmp-advice">',
    tips,
    "  </ul></section>",
    '  <p class="back-link"><a href="' + compareIndexPath(lang) + '">← ' + esc(L.compareHeading) + "</a></p>",
    "</main>",
    footer(ctx, lang, { paths }),
    '<script src="/app.js?v=' + ctx.ASSET_V + '"></script>',
    "</div></body></html>"
  ].join("\n");
}

export function partnerPage(ctx, lang) {
  const L = ctx.T[lang];
  const PRICING = ctx.PRICING;
  const paths = {};
  LANGS.forEach((l) => { paths[l] = contentPath(l, "partner"); });
  const jsonld = [{
    "@context": "https://schema.org", "@type": "WebPage",
    "name": L.partnerTitle, "url": abs(paths[lang]), "inLanguage": L.htmlLang, "description": L.partnerDesc
  }, {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": L.navHome, "item": abs(homePath(lang)) },
      { "@type": "ListItem", "position": 2, "name": L.partnerH1, "item": abs(paths[lang]) }
    ]
  }];
  const ways = (L.ways || []).map((w) => '    <div class="way"><h3>' + esc(w[0]) + "</h3><p>" + esc(w[1]) + "</p></div>").join("\n");
  const rows = (PRICING.items || []).map((it) =>
    '      <tr><td>' + esc(lang === "zh" ? it.zh : it.en) + '</td><td class="price" data-price-key="' + esc(it.key) + '">$' + it.price + "</td></tr>"
  ).join("\n");
  const action = (PRICING.partner && PRICING.partner.form_action) || "";
  const mail = (PRICING.partner && PRICING.partner.contact_email) || "";
  const typeCodes = ["affiliate", "featured", "paid_review", "newsletter", "other"];
  const types = (L.partnerTypes || []).map((x, i) => '<option value="' + (typeCodes[i] || "other") + '">' + esc(x) + "</option>").join("");
  const contact = mail
    ? '  <p class="partner-contact">' + esc(L.partnerContact || "") + ' <a data-mailto href="mailto:' + esc(mail) + '">' + esc(mail) + "</a></p>"
    : "";
  const form = action
    ? '    <form id="partner-form" class="partner-form" method="POST" action="' + esc(action) + '">' +
      '<input type="text" name="_hp" class="hp" tabindex="-1" autocomplete="off">' +
      '<input type="hidden" name="_ts" id="partner-ts" value="">' +
      "<label>" + esc(L.partnerName) + '<input name="name" required maxlength="120"></label>' +
      "<label>" + esc(L.partnerCompany) + '<input name="company" maxlength="160"></label>' +
      "<label>" + esc(L.partnerEmail) + '<input type="email" name="email" required maxlength="200"></label>' +
      "<label>" + esc(L.partnerType) + '<select name="type">' + types + "</select></label>" +
      "<label>" + esc(L.partnerMessage) + '<textarea name="message" rows="4" maxlength="4000"></textarea></label>' +
      '<button class="btn-primary btn-lg" type="submit">' + esc(L.partnerSubmit) + "</button></form>" +
      '    <p id="partner-msg" class="form-msg" aria-live="polite"></p>'
    : '    <p class="partner-note">' + esc(L.partnerNoBackend) + (mail ? ' <a href="mailto:' + esc(mail) + '">' + esc(mail) + "</a>" : "") + "</p>";

  const partnerJs = [
    "(function(){",
    "var form=document.getElementById('partner-form');",
    "var msg=document.getElementById('partner-msg');",
    "function lead(m){try{if(typeof gtag==='function'){gtag('event','generate_lead',{method:m});}}catch(e){}}",
    "var links=document.querySelectorAll('[data-mailto]');",
    "for(var i=0;i<links.length;i++){links[i].addEventListener('click',function(){lead('email');});}",
    "if(!form||!msg)return;",
    "var ts=document.getElementById('partner-ts');",
    "if(ts){ts.value=Math.floor(Date.now()/1000);}",
    "var SENDING=" + JSON.stringify(L.submitSending || "") + ",ERR=" + JSON.stringify(L.partnerErr || "") + ",OK=" + JSON.stringify(L.partnerSent || "") + ";",
    "form.addEventListener('submit',function(ev){",
    "ev.preventDefault();",
    "msg.textContent=SENDING;msg.className='form-msg';",
    "fetch(form.action,{method:'POST',body:new FormData(form),credentials:'same-origin'})",
    ".then(function(r){return r.json().then(function(d){return{ok:r.ok&&d&&d.ok,d:d};});})",
    ".then(function(res){",
    "if(res.ok){msg.textContent=OK;msg.className='form-msg ok';form.reset();if(ts){ts.value=Math.floor(Date.now()/1000);}lead('form');}",
    "else{msg.textContent=(res.d&&res.d.error)||ERR;msg.className='form-msg err';}",
    "})",
    ".catch(function(){msg.textContent=ERR;msg.className='form-msg err';});",
    "});",
    "})();"
  ].join("\n");

  return [
    head(ctx, lang, { title: L.partnerTitle + " · " + L.siteName, desc: L.partnerDesc, paths, jsonld, ogType: "website" }),
    header(ctx, lang, { paths }),
    '<main class="wrap partner-page">',
    '  <nav class="crumbs"><a href="' + homePath(lang) + '">' + esc(L.navHome) + "</a><span>/</span><strong>" + esc(L.partnerH1) + "</strong></nav>",
    '  <h1 class="partner-h1">' + esc(L.partnerH1) + "</h1>",
    '  <p class="partner-intro">' + esc(L.partnerIntro) + "</p>",
    contact,
    '  <h2 class="partner-h2">' + esc(L.partnerWays) + "</h2>",
    '  <div class="ways">',
    ways,
    "  </div>",
    '  <h2 class="partner-h2">' + esc(L.partnerPricing) + "</h2>",
    '  <table class="price-table"><thead><tr><th>' + esc(L.partnerPriceCol) + "</th><th>" + esc(L.partnerPriceVal) + "</th></tr></thead><tbody>",
    rows,
    "  </tbody></table>",
    '  <h2 class="partner-h2">' + esc(L.partnerForm) + "</h2>",
    '  <p class="partner-hint">' + esc(L.partnerFormHint) + "</p>",
    form,
    "</main>",
    footer(ctx, lang, { paths }),
    "<script>" + partnerJs + "</script>",
    '<script src="/app.js?v=' + ctx.ASSET_V + '"></script>',
    "</div></body></html>"
  ].join("\n");
}

export function submitPage(ctx, lang) {
  const L = ctx.T[lang];
  const PRICING = ctx.PRICING;
  const paths = {};
  LANGS.forEach((l) => { paths[l] = contentPath(l, "submit"); });
  const jsonld = [{
    "@context": "https://schema.org", "@type": "WebPage",
    "name": L.submitTitle, "url": abs(paths[lang]), "inLanguage": L.htmlLang, "description": L.submitDesc
  }, {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": L.navHome, "item": abs(homePath(lang)) },
      { "@type": "ListItem", "position": 2, "name": L.submitH1, "item": abs(paths[lang]) }
    ]
  }];

  const priceOf = (key) => {
    const hit = (PRICING.items || []).find((x) => x.key === key);
    return hit ? hit.price : 0;
  };
  const fastPrice = priceOf("fast_review"), featPrice = priceOf("spotlight");
  const cfg = PRICING.submit || {};
  const formAction = cfg.form_action || "/api/submit.php";
  const statusAction = cfg.status_action || "/api/submit-status.php";
  const payHint = lang === "zh" ? (cfg.payment_hint_zh || "") : (cfg.payment_hint_en || "");
  const payGo = L.submitPayGo || "";
  const tiers = [
    { key: "free", pkey: "", name: L.submitTierFree, desc: L.submitTierFreeDesc, price: 0 },
    { key: "fast", pkey: "fast_review", name: L.submitTierFast, desc: L.submitTierFastDesc, price: fastPrice },
    { key: "featured", pkey: "spotlight", name: L.submitTierFeatured, desc: L.submitTierFeaturedDesc, price: featPrice }
  ];
  const tierCards = tiers.map((t) => {
    const h = t.price ? esc(t.name) + ' · <span data-price-key="' + t.pkey + '">$' + t.price + "</span>" : esc(t.name);
    return '    <div class="way"><h3>' + h + "</h3><p>" + esc(t.desc) + "</p></div>";
  }).join("\n");
  const tierOpts = tiers.map((t, i) => {
    const label = t.price ? esc(t.name) + ' · <span data-price-key="' + t.pkey + '">$' + t.price + "</span>" : esc(t.name);
    return '      <label class="tier-opt"><input type="radio" name="tier" value="' + t.key + '"' +
      (i === 0 ? " checked" : "") + "><span><strong>" + label + "</strong><span>" + esc(t.desc) + "</span></span></label>";
  }).join("\n");

  const js = [
    "(function(){",
    "var form=document.getElementById('submit-form');if(!form)return;",
    "var msg=document.getElementById('submit-msg');",
    "var done=document.getElementById('submit-done');",
    "var SENDING=" + JSON.stringify(L.submitSending) + ",ERR=" + JSON.stringify(L.submitErr) + ",",
    "OK_TITLE=" + JSON.stringify(L.submitOkTitle) + ",CODE_LABEL=" + JSON.stringify(L.submitCodeLabel) + ",",
    "OK_FREE=" + JSON.stringify(L.submitOkFree) + ",OK_PAID=" + JSON.stringify(L.submitOkPaid) + ",",
    "PAY_TITLE=" + JSON.stringify(L.submitPayTitle) + ",",
    "PAY_HINT=" + JSON.stringify(payHint) + ",",
    "PAY_GO=" + JSON.stringify(payGo) + ",",
    "PAY_URL={fast:" + JSON.stringify(cfg.pay_url_fast || "") + ",featured:" + JSON.stringify(cfg.pay_url_featured || "") + "},",
    "PRICE={fast:" + fastPrice + ",featured:" + featPrice + "};",
    "function px(t){var w=window.__PRICING__||{};return (w[t]!=null?w[t]:PRICE[t]);}",
    "form.addEventListener('submit',function(ev){",
    "ev.preventDefault();",
    "var shot=(form.querySelector('[name=screenshot_url]')||{}).value||'';",
    "var vid=(form.querySelector('[name=video_url]')||{}).value||'';",
    "if(!shot.trim()&&!vid.trim()){msg.textContent=ERR;msg.className='form-msg err';return;}",
    "msg.textContent=SENDING;msg.className='form-msg';",
    "fetch(form.action,{method:'POST',body:new FormData(form),credentials:'same-origin'})",
    ".then(function(r){return r.json().then(function(d){return{ok:r.ok&&d&&d.ok,d:d};});})",
    ".then(function(res){",
    "var d=res.d||{};",
    "if(res.ok&&d.ok){",
    "form.style.display='none';msg.textContent='';",
    "var html='<h3>'+OK_TITLE+'</h3><p>'+CODE_LABEL+'：<code class=\"query-code\">'+d.query_code+'</code></p>';",
    "if(d.tier==='free'){html+='<p>'+OK_FREE+'</p>';}",
    "else{html+='<p>'+OK_PAID+'</p>';",
    "var pu=PAY_URL[d.tier]||'';",
    "if(pu){html+='<p><a class=\"btn-primary\" style=\"display:inline-block;text-decoration:none\" target=\"_blank\" rel=\"noopener\" href=\"'+pu+'\">'+PAY_GO+' · $'+px(d.tier)+'</a></p>';}",
    "if(PAY_HINT){html+='<h4>'+PAY_TITLE+'</h4><p>'+PAY_HINT.replace('{price}','$'+px(d.tier)).replace('{code}',d.query_code)+'</p>';}}",
    "done.innerHTML=html;done.hidden=false;done.scrollIntoView();",
    "}else{msg.textContent=(d&&d.error)||ERR;msg.className='form-msg err';}",
    "})",
    ".catch(function(){msg.textContent=ERR;msg.className='form-msg err';});",
    "});",
    "})();"
  ].join("\n");

  const catOptions = Object.keys(L.categories || {})
    .map((k) => '<option value="' + esc(k) + '">' + esc(ctx.catLabel(lang, k)) + "</option>").join("");

  return [
    head(ctx, lang, { title: L.submitTitle + " · " + L.siteName, desc: L.submitDesc, paths, jsonld, ogType: "website" }),
    header(ctx, lang, { paths }),
    '<main class="wrap submit-page">',
    '  <nav class="crumbs"><a href="' + homePath(lang) + '">' + esc(L.navHome) + "</a><span>/</span><strong>" + esc(L.submitH1) + "</strong></nav>",
    '  <h1 class="partner-h1">' + esc(L.submitH1) + "</h1>",
    '  <p class="partner-intro">' + esc(L.submitIntro) + "</p>",
    '  <div class="ways">',
    tierCards,
    "  </div>",
    '  <h2 class="partner-h2">' + esc(L.submitH1) + "</h2>",
    '  <form id="submit-form" class="partner-form" method="POST" action="' + esc(formAction) + '">',
    '    <input type="text" name="_hp" class="hp" tabindex="-1" autocomplete="off">',
    '    <fieldset class="form-group"><legend>' + esc(lang === "zh" ? "1. 基础信息" : "1. Basic info") + "</legend>",
    '      <label>' + esc(L.submitNameLabel) + '<input name="tool_name" required maxlength="120" placeholder="' + esc(lang === "zh" ? "例如：我的图片压缩工具" : "e.g. My Image Compressor") + '"></label>',
    '      <label>' + esc(L.submitOnelineLabel) + '<input name="oneliner" required maxlength="200" placeholder="' + esc(lang === "zh" ? "一句话说清它解决什么问题" : "One sentence: what problem does it solve?") + '"></label>',
    '      <label>' + esc(L.submitWorkLabel) + '<input name="work_url" required type="url" maxlength="500" placeholder="' + esc(L.submitWorkPh) + '"></label>',
    '      <label>' + esc(L.submitRepoLabel) + '<input name="repo_url" maxlength="300" placeholder="' + esc(L.submitRepoPh) + '"></label>',
    '      <label>' + esc(L.submitCategoryLabel) + '<select name="primary_category" required>' + catOptions + "</select></label>",
    '      <label>' + esc(L.submitTagsLabel) + '<input name="tags" required maxlength="300" placeholder="' + esc(lang === "zh" ? "例如：图片, 压缩, 免费" : "e.g. image, compress, free") + '"></label>',
    "    </fieldset>",
    '    <fieldset class="form-group"><legend>' + esc(lang === "zh" ? "2. 展示素材与属性" : "2. Media & details") + "</legend>",
    '      <label>' + esc(L.submitScreenshotLabel) + '<input name="screenshot_url" type="url" maxlength="500"></label>',
    '      <label>' + esc(L.submitVideoLabel) + '<input name="video_url" type="url" maxlength="500"></label>',
    '      <p class="partner-hint">' + esc(L.submitScreenshotHint) + "</p>",
    '      <label>' + esc(L.submitPriceLabel) + '<select name="price_model" required><option value="free">' + esc(L.priceFree) + '</option><option value="freemium">' + esc(L.priceFreemium) + '</option><option value="paid">' + esc(L.pricePaid) + '</option><option value="opensource">' + esc(L.priceOpenSource) + "</option></select></label>",
    '      <label>' + esc(L.submitFormLabel) + '<select name="form" required><option value="web">' + esc(L.formWeb) + '</option><option value="mobile">' + esc(L.formMobile) + '</option><option value="desktop">' + esc(L.formDesktop) + '</option><option value="extension">' + esc(L.formExtension) + '</option><option value="plugin">' + esc(L.formPlugin) + '</option><option value="api">' + esc(L.formApi) + '</option><option value="template">' + esc(L.formTemplate) + "</option></select></label>",
    '      <label>' + esc(L.submitHighlightsLabel) + '<textarea name="highlights" maxlength="1000" rows="3"></textarea></label>',
    '      <label>' + esc(L.submitPriceDetailLabel) + '<input name="price_detail" maxlength="300"></label>',
    "    </fieldset>",
    '    <fieldset class="form-group"><legend>' + esc(lang === "zh" ? "3. 创作者与审核档位" : "3. Creator & review tier") + "</legend>",
    '      <label>' + esc(L.submitAuthorLabel) + '<input name="author_name" required maxlength="120"></label>',
    '      <label>' + esc(L.submitAuthorUrlLabel) + '<input name="author_url" type="url" maxlength="500"></label>',
    '      <label>' + esc(L.submitEmailLabel) + '<input type="email" name="email" required></label>',
    '      <fieldset class="tier-field"><legend>' + esc(L.submitTierLabel) + "</legend>",
    tierOpts,
    "      </fieldset>",
    "    </fieldset>",
    '    <button class="btn-primary btn-lg" type="submit">' + esc(L.submitButton) + "</button>",
    "  </form>",
    '  <p id="submit-msg" class="form-msg" aria-live="polite"></p>',
    '  <div id="submit-done" class="submit-done" hidden></div>',
    '  <h2 class="partner-h2">' + esc(L.submitStatusTitle) + "</h2>",
    '  <form class="partner-form inline-form" method="GET" action="' + esc(statusAction) + '">',
    '    <input type="hidden" name="lang" value="' + lang + '">',
    '    <label class="sr-only">' + esc(L.submitStatusTitle) + '<input name="code" required minlength="12" maxlength="12" placeholder="' + esc(L.submitStatusPh) + '" style="text-transform:uppercase"></label>',
    '    <button class="btn-primary" type="submit">' + esc(L.submitStatusButton) + "</button>",
    "  </form>",
    '  <p class="partner-hint">' + esc(L.submitFreeAlt) + "</p>",
    "</main>",
    footer(ctx, lang, { paths }),
    "<script>" + js + "</script>",
    '<script src="/app.js?v=' + ctx.ASSET_V + '"></script>',
    "</div></body></html>"
  ].join("\n");
}
