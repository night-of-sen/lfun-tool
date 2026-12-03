import {
  LANGS, PLATFORM_LABELS, TIER_DESC, esc, fmtStars, sceneKey, abs, authorSlug,
  homePath, toolPath, catPath, authorPath, comparePath
} from "./config.mjs";
import { head, header, footer, shareButtons } from "./layout.mjs";
import { card, visualHtml } from "./cards.mjs";

// 改版后的双栏详情页：左栏专注内容与部署，右栏吸顶行动卡 + 统一紧凑规格表（消除重复信息区块）
export function toolPage(ctx, t, lang) {
  const L = ctx.T[lang];
  const owner = t.repo ? t.repo.split("/")[0] : "";
  const initial = (t.name || "?").charAt(0);
  const a = ctx.primaryAction(t, lang);
  const tier = ctx.deployTier(t);
  const paths = {};
  LANGS.forEach((l) => { paths[l] = toolPath(l, t.id); });

  let badges = "";
  if (t.approved) badges += '<span class="badge community">' + esc(L.communityBadge) + "</span>";
  if (ctx.affiliateOf(t)) badges += '<span class="badge sponsored">' + esc(L.sponsored) + "</span>";
  if (t.archived) badges += '<span class="badge">' + esc(L.archived) + "</span>";
  if (t.caution) badges += '<span class="badge warn">' + esc((L.cautions || {})[t.caution] || t.caution) + "</span>";

  const plats = (t.platforms || []).filter((p) => PLATFORM_LABELS[p])
    .map((p) => '<span class="tag plat">' + PLATFORM_LABELS[p] + "</span>").join("");
  const priceLbl = ctx.priceLabelOf(t, lang);
  const tags = (t.tags || []).map((x) => '<span class="tag">' + esc(ctx.tagLabel(lang, x)) + "</span>").join("");

  // 同类工具：同分类 + 共享标签优先，不足 6 个按星数补齐
  function sharedTags(x) {
    const ta = t.tags || [], tb = x.tags || [];
    return tb.filter((v) => ta.includes(v)).length;
  }
  const sameCat = (ctx.byCat[t.category] || []).filter((x) => x.id !== t.id);
  let related = sameCat.filter((x) => sharedTags(x) > 0)
    .sort((x, y) => (sharedTags(y) - sharedTags(x)) || ((y.stars || 0) - (x.stars || 0)))
    .slice(0, 6);
  if (related.length < 3) {
    const relSet = new Set(related.map((x) => x.id));
    related = related.concat(
      sameCat.filter((x) => !relSet.has(x.id)).sort((x, y) => (y.stars || 0) - (x.stars || 0)).slice(0, 6 - related.length)
    );
  }

  // 常搭配使用
  const relIds = new Set(related.map((x) => x.id));
  const comboScene = (t.scene && t.scene !== "general") ? t.scene : null;
  let combo = [];
  if (comboScene) {
    combo = ctx.items.filter((x) => x.id !== t.id && x.category !== t.category && sceneKey(x) === comboScene && !relIds.has(x.id))
      .sort((x, y) => (y.stars || 0) - (x.stars || 0)).slice(0, 6);
  }
  if (combo.length < 3) {
    const comboIds = new Set(combo.map((x) => x.id));
    combo = combo.concat(
      ctx.items.filter((x) => x.id !== t.id && x.category !== t.category && sharedTags(x) > 0 && !relIds.has(x.id) && !comboIds.has(x.id))
        .sort((x, y) => (sharedTags(y) - sharedTags(x)) || ((y.stars || 0) - (x.stars || 0)))
        .slice(0, 6 - combo.length)
    );
  }

  // 该工具关联的策展横向对比
  const relatedCompares = ctx.comparePairList.filter((p) => p.a.id === t.id || p.b.id === t.id);

  // 合并规格表（将旧版分散在 Pricing / Updates / Trust / Specs 四个重复区的元数据统一收纳）
  const specRows = [];
  if (t.repo) specRows.push([L.specStars, "★ " + fmtStars(t.stars)]);
  const catRank = ctx.catRankMap.get(t.id) || 0;
  if (catRank && t.repo) specRows.push([L.specRank, lang === "zh" ? "第 " + catRank + " 名" : "#" + catRank]);
  if (t.language) specRows.push([L.specLang, t.language]);
  if (t.license && t.license !== "-") specRows.push([L.specLicense, t.license]);
  else if (t.repo) specRows.push([L.specLicense, L.noLicense]);
  if (priceLbl || t.price_detail) {
    specRows.push([L.detailPricing, [priceLbl, t.price_detail].filter(Boolean).join(" · ")]);
  }
  specRows.push([L.specCategory, '<a href="' + catPath(lang, t.category) + '">' + esc(ctx.catLabel(lang, t.category)) + "</a>", true]);
  if (t.pushedAt) specRows.push([L.specUpdated, t.pushedAt]);
  if (t.addedAt) specRows.push([L.detailAdded, t.addedAt]);

  const specsHtml = specRows.map((row) =>
    '<div class="spec-row"><dt>' + esc(row[0]) + "</dt><dd>" + (row[2] ? row[1] : esc(row[1])) + "</dd></div>"
  ).join("");

  const author = ctx.authorOf(t);
  const aSlug = author ? authorSlug(author) : "";
  const authorWorks = author
    ? ctx.items.filter((x) => x.id !== t.id && ctx.authorOf(x) === author).slice(0, 5)
    : [];
  const authorLink = t.author_url
    ? '<a href="' + esc(t.author_url) + '" target="_blank" rel="noopener">' + esc(author) + "</a>"
    : (ctx.multiAuthorSlugs.has(aSlug) ? '<a href="' + authorPath(lang, aSlug) + '">' + esc(author) + "</a>" : esc(author));

  const jsonld = [{
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "name": t.name,
    "description": ctx.descOf(t, lang),
    "url": abs(paths[lang]),
    "inLanguage": L.htmlLang,
    "applicationCategory": "UtilitiesApplication",
    "operatingSystem": (t.platforms || []).map((p) => PLATFORM_LABELS[p] || p).join(" / ") || "Web",
    "author": { "@type": "Organization", "name": author || owner },
    "keywords": (t.tags || []).map((x) => ctx.tagLabel(lang, x)).join(", ")
  }, {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      { "@type": "ListItem", "position": 1, "name": L.navHome, "item": abs(homePath(lang)) },
      { "@type": "ListItem", "position": 2, "name": ctx.catLabel(lang, t.category), "item": abs(catPath(lang, t.category)) },
      { "@type": "ListItem", "position": 3, "name": t.name, "item": abs(paths[lang]) }
    ]
  }];
  if (t.repo) jsonld[0].codeRepository = "https://github.com/" + t.repo;
  if (ctx.priceKeyOf(t) === "free" || ctx.priceKeyOf(t) === "opensource") {
    jsonld[0].offers = { "@type": "Offer", "price": "0", "priceCurrency": "USD" };
  } else if (t.price_detail) {
    jsonld[0].offers = { "@type": "Offer", "priceCurrency": "USD", "description": t.price_detail };
  }

  const titleName = (ctx.titleNeedsOwner(t) && t.repo) ? t.name + " (" + owner + ")" : t.name;
  const title = titleName + " · " + ctx.catLabel(lang, t.category) + " · " + L.siteName;
  const lead = ctx.leadOf(t, lang);
  const rawDesc = ctx.descOf(t, lang);
  // 避免 lead 与 desc 完全重复时在正文里写两遍相同的话
  const bodyLead = (lead && lead !== rawDesc) ? lead : "";
  const descBase = t.name + (lang === "en" ? ": " : " - ") + (lead || rawDesc);
  const metaDesc = t.repo
    ? (descBase + " ⭐ " + fmtStars(t.stars) + " · " + (t.language || "") + " · " + (t.license || "")).slice(0, 300)
    : descBase.slice(0, 300);

  const avatar = t.repo
    ? '<img class="icon icon-lg" src="https://github.com/' + esc(owner) + '.png?size=160" alt="" data-initial="' + esc(initial) + '" onerror="iconFail(this)">'
    : (t.screenshot_url
      ? '<img class="icon icon-lg" src="' + esc(t.screenshot_url) + '" alt="" data-initial="' + esc(initial) + '" onerror="iconFail(this)">'
      : '<span class="icon icon-lg icon-fallback">' + esc(initial) + "</span>");

  const lines = [
    head(ctx, lang, { title, desc: metaDesc, paths, jsonld, ogType: "article" }),
    header(ctx, lang, { active: "explore", paths }),
    '<main class="wrap detail-wrap">',
    '  <nav class="crumbs">',
    '    <a href="' + homePath(lang) + '">' + esc(L.navHome) + "</a>",
    '    <span>/</span><a href="' + catPath(lang, t.category) + '">' + esc(ctx.catLabel(lang, t.category)) + "</a>",
    '    <span>/</span><strong>' + esc(t.name) + "</strong>",
    "  </nav>",
    '  <div class="detail-layout">',
    '    <article class="detail detail-main" data-id="' + esc(t.id) + '">',
    '      <header class="detail-head">',
    "        " + avatar,
    "        <div>",
    '          <h1 class="detail-name">' + esc(t.name) + badges + "</h1>",
    (t.repo ? '          <div class="card-repo">' + esc(t.repo) + "</div>" : ""),
    '          <div class="card-meta">' + plats + (priceLbl ? '<span class="tag price-badge">' + esc(priceLbl) + "</span>" : "") + "</div>",
    "        </div>",
    '        <button class="fav fav-lg" type="button" data-fav="' + esc(t.id) + '" title="' + esc(L.favTitle) + '">☆</button>',
    "      </header>",
    '      <div class="tier-banner tier-' + tier + '">',
    '        <strong>' + esc(ctx.tierLabel(t, lang)) + "</strong>",
    '        <span>' + esc(TIER_DESC[lang][tier]) + "</span>",
    "      </div>",
    (bodyLead ? '      <p class="detail-lead">' + esc(bodyLead) + "</p>" : ""),
    '      <p class="detail-desc">' + esc(rawDesc) + "</p>",
    (t.approved ? '      <p class="detail-notice">' + esc(L.submitNotice) + "</p>" : ""),
    (tags ? '      <div class="tags">' + tags + "</div>" : ""),
    "      " + visualHtml(t, lang),
    (t.video_url ? '      <p><a class="btn-secondary btn-lg" href="' + esc(t.video_url) + '" target="_blank" rel="noopener">' + esc(L.detailVideo) + "</a></p>" : ""),
    (t.highlights ? '      <section class="detail-sec"><h2>' + esc(L.detailHighlights) + "</h2><ul>" +
      String(t.highlights).split(/\n/).map((x) => x.trim()).filter(Boolean).slice(0, 5).map((x) => "<li>" + esc(x) + "</li>").join("") +
      "</ul></section>" : ""),
    (t.dockerCmd ? '      <div class="deploy-block"><div class="deploy-head"><h2>' + esc(lang === "zh" ? "一键部署命令" : "Quick deploy command") + "</h2>" +
      '<button class="copy-btn" type="button" data-copy="' + esc(t.dockerCmd) + '">' + esc(lang === "zh" ? "复制" : "Copy") + "</button></div>" +
      "<pre><code>" + esc(t.dockerCmd) + "</code></pre>" +
      '<p class="deploy-note">' + esc(lang === "zh"
        ? "摘自项目 README。需要一台装了 Docker 的服务器，命令可能还需补充环境变量。"
        : "Taken from the project README. Requires a server with Docker; you may need to add environment variables.") + "</p></div>" : ""),
    (ctx.readmeOf(t, lang) ? '      <section class="readme"><h2>' + esc(L.readmeHeading) + "</h2><p>" + esc(ctx.readmeOf(t, lang)) + "</p></section>" : ""),
    "    </article>",
    '    <aside class="detail-aside">',
    '      <div class="aside-card">',
    '        <div class="aside-actions">',
    (a.url ? '          <a class="btn-primary btn-lg btn-block" href="' + esc(a.url) + '" target="_blank" rel="' + ctx.outRel(t) + '">' + esc(a.label) + "</a>" : ""),
    (t.repo ? '          <a class="btn-secondary btn-lg btn-block" href="https://github.com/' + esc(t.repo) + '" target="_blank" rel="noopener">' + esc(L.btnRepo) + "</a>" : ""),
    '          <button class="vote-btn vote-btn-lg" data-vote="' + esc(t.id) + '" type="button">' + esc(L.voteLabel) + ' ♡ <span class="vote-n">0</span></button>',
    "        </div>",
    '        <dl class="specs-list">' + specsHtml + "</dl>",
    (author ? '        <div class="aside-author"><h3>' + esc(L.detailAuthor) + '</h3><p>' + authorLink + "</p>" +
      (authorWorks.length ? '<ul class="aside-works">' + authorWorks.map((x) => '<li><a href="' + toolPath(lang, x.id) + '">' + esc(x.name) + "</a></li>").join("") + "</ul>" : "") +
      "</div>" : ""),
    '        <div class="aside-share">' + shareButtons(ctx, lang, abs(paths[lang]), t.name) + "</div>",
    "      </div>",
    (relatedCompares.length
      ? '      <div class="aside-card"><h3>' + esc(L.compareRelated) + '</h3><ul class="aside-works">' +
        relatedCompares.map((p) => '<li><a href="' + comparePath(lang, p.a.id, p.b.id) + '">' + esc(p.a.name) + " vs " + esc(p.b.name) + "</a></li>").join("") +
        "</ul></div>"
      : ""),
    "    </aside>",
    "  </div>"
  ];

  if (related.length) {
    lines.push('  <section class="related"><h2>' + esc(L.related) + '</h2><div class="grid">');
    related.forEach((r) => lines.push(card(ctx, r, lang)));
    lines.push("  </div></section>");
  }
  if (combo.length) {
    lines.push('  <section class="related"><h2>' + esc(L.comboTitle) + '</h2><p class="combo-note">' + esc(L.comboNote) + '</p><div class="grid">');
    combo.forEach((r) => lines.push(card(ctx, r, lang)));
    lines.push("  </div></section>");
  }

  lines.push('  <p class="back-link"><a href="' + catPath(lang, t.category) + '">← ' + esc(ctx.catLabel(lang, t.category)) + "</a></p>");
  lines.push("</main>");
  lines.push(footer(ctx, lang, { paths }));
  lines.push('<script src="/app.js?v=' + ctx.ASSET_V + '"></script>');
  lines.push("</div></body></html>");
  return lines.join("\n");
}
